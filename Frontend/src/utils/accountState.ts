import type { CartItem } from '../types/dish';
import { cartLineKey } from './cartLine';
export { cartLineKey } from './cartLine';
export type AccountState = { cart: CartItem[]; favoriteIds: (string | number)[] };
export const emptyAccountState = (): AccountState => ({ cart: [], favoriteIds: [] });
const cartMap = (state: AccountState) => new Map(state.cart.map(item => [cartLineKey(item), item]));
export function sameAccountState(a: AccountState, b: AccountState): boolean {
 const canonical = (state: AccountState) => JSON.stringify({ cart: state.cart.map(item => [cartLineKey(item), item.quantity, item.instructions || '']).sort((x, y) => String(x[0]).localeCompare(String(y[0]))), favorites: [...new Set(state.favoriteIds.map(String))].sort() });
 return canonical(a) === canonical(b);
}
// Replay only this device's edits onto the latest server state. An empty cache
// does not erase another device's basket; explicit removals still sync.
export function rebaseAccountState(base: AccountState, local: AccountState, remote: AccountState, initialMigration = false): AccountState {
 const before = cartMap(base), current = cartMap(local), result = cartMap(remote);
 for (const key of new Set([...before.keys(), ...current.keys()])) {
  const old = before.get(key), next = current.get(key), server = result.get(key);
  if (!next) { result.delete(key); continue; }
  if (old && old.quantity === next.quantity && (old.instructions || '') === (next.instructions || '')) continue;
  // Absolute quantities make retries idempotent even if a successful response
  // was lost. Concurrent edits to the same line use the last accepted value.
  const quantity = initialMigration && !old ? Math.max(server?.quantity || 0, next.quantity) : Math.max(0, Math.min(99, next.quantity));
  if (!quantity) { result.delete(key); continue; }
  result.set(key, { ...(server || next), quantity, instructions: !old || (next.instructions || '') !== (old.instructions || '') ? next.instructions : server?.instructions });
 }
 const favorites = new Set(remote.favoriteIds.map(String));
 const oldFavorites = new Set(base.favoriteIds.map(String)), localFavorites = new Set(local.favoriteIds.map(String));
 for (const id of oldFavorites) if (!localFavorites.has(id)) favorites.delete(id);
 for (const id of localFavorites) if (!oldFavorites.has(id)) favorites.add(id);
 return { cart: [...result.values()], favoriteIds: [...favorites] };
}
