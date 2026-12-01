import AsyncStorage from './privateStorage';
import { AppState } from 'react-native';
import type { UnknownAction } from '@reduxjs/toolkit';
import type { RootState } from '../store';
import { setCart } from '../store/slices/cartSlice';
import { setFavorites } from '../store/slices/favoritesSlice';
import { api, getAuthToken } from './api';
import { emptyAccountState, rebaseAccountState, sameAccountState, type AccountState } from '../utils/accountState';
type SyncRecord = { version: 1; baseline: AccountState; local: AccountState; migrating: boolean };
type SyncStore = { getState: () => RootState; subscribe: (listener: () => void) => () => void; dispatch: (action: UnknownAction) => unknown };
type Remote = AccountState & { revision: number };
const writes = new Map<string, Promise<void>>();
const read = (store: SyncStore): AccountState => ({ cart: store.getState().cart.items, favoriteIds: store.getState().favorites.favoriteIds });
export function startAccountSync(store: SyncStore, userId: string, token: string, onError: (message: string) => void = () => {}) {
 const key = '@zaykora_account_sync_v1_' + userId;
 const initial = read(store);
 let baseline = emptyAccountState(), local = initial, migrating = true;
 let ready = false, applying = false, busy = false, disposed = false;
 let timer: ReturnType<typeof setTimeout> | undefined;
 const active = () => !disposed && getAuthToken() === token && store.getState().auth.user?.id === userId;
 const persist = () => {
  const record = JSON.stringify({ version: 1, baseline, local, migrating } satisfies SyncRecord);
  const queued = (writes.get(key) || Promise.resolve()).catch(() => {}).then(() => AsyncStorage.setItem(key, record));
  writes.set(key, queued); void queued.catch(() => {});
 };
 const publish = () => {
  if (!active()) return;
  applying = true;
  store.dispatch(setCart(local.cart)); store.dispatch(setFavorites(local.favoriteIds));
  applying = false;
 };
 const schedule = (delay = 400) => { if (timer) clearTimeout(timer); if (active()) timer = setTimeout(() => { void sync(); }, delay); };
 async function sync() {
  if (!ready || busy || !active()) return;
  busy = true;
  try {
   for (let attempt = 0; attempt < 3 && active(); attempt++) {
    const response = await api.get<{ data: Remote }>('/customer-state', { headers: { Authorization: 'Bearer ' + token }, timeoutMs: 8000 });
    if (!active()) return;
    const remote = response.data.data;
    const captured = local;
    const wanted = rebaseAccountState(baseline, captured, remote, migrating);
    let acknowledged: AccountState = remote;
    if (!sameAccountState(wanted, remote)) {
     try {
      const saved = await api.put<{ data: Remote }>('/customer-state', { ...wanted, expectedRevision: remote.revision }, { headers: { Authorization: 'Bearer ' + token }, timeoutMs: 8000 });
      acknowledged = saved.data.data;
     } catch (error) { if ((error as { status?: number }).status === 409) continue; throw error; }
    }
    if (!active()) return;
    local = rebaseAccountState(captured, local, acknowledged);
    baseline = acknowledged; migrating = false;
    persist(); publish(); onError('');
    if (!sameAccountState(baseline, local)) schedule();
    return;
   }
   if (active()) schedule(1200);
  } catch {
   if (active()) onError('Cart and favourites are saved on this device. Account sync will retry when the server is reachable.');
  } finally { busy = false; }
 }
 const unsubscribe = store.subscribe(() => {
  if (!ready || applying || !active()) return;
  const next = read(store);
  if (sameAccountState(local, next)) return;
  local = next; persist(); schedule();
 });
 const resume = () => { if (AppState.currentState !== 'background' && (typeof document === 'undefined' || !document.hidden)) void sync(); };
 const appState = AppState.addEventListener('change', state => { if (state === 'active') resume(); });
 const browserWindow = typeof window !== 'undefined' && typeof window.addEventListener === 'function' && typeof window.removeEventListener === 'function' ? window : null;
 const browserDocument = typeof document !== 'undefined' && typeof document.addEventListener === 'function' && typeof document.removeEventListener === 'function' ? document : null;
 browserWindow?.addEventListener('focus', resume);
 browserDocument?.addEventListener('visibilitychange', resume);
 const interval = setInterval(resume, 20000);
 void (async () => {
  try {
   await writes.get(key)?.catch(() => {});
   const saved = await AsyncStorage.getItem(key);
   if (!active()) return;
   const record = saved ? JSON.parse(saved) as SyncRecord : null;
   const valid = record?.version === 1 && Array.isArray(record.local?.cart) && Array.isArray(record.local?.favoriteIds) && Array.isArray(record.baseline?.cart) && Array.isArray(record.baseline?.favoriteIds);
   if (valid) { baseline = record.baseline; local = rebaseAccountState(initial, read(store), record.local); migrating = record.migrating; }
   else local = read(store);
  } catch { if (!active()) return; baseline = emptyAccountState(); migrating = true; local = read(store); }
  if (!active()) return;
  ready = true; persist(); publish(); void sync();
 })();
 return {
  refresh: resume,
  stop: () => { disposed = true; unsubscribe(); appState.remove(); if (timer) clearTimeout(timer); clearInterval(interval); browserWindow?.removeEventListener('focus', resume); browserDocument?.removeEventListener('visibilitychange', resume); },
 };
}
