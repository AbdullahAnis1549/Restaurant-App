import settingsReducer from './slices/settingsSlice';
import {cacheRestaurantSettings} from '../services/restaurantSettings';
import { combineReducers, configureStore, type Middleware, type UnknownAction } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import cartReducer from './slices/cartSlice';
import favoritesReducer from './slices/favoritesSlice';
import dishReducer from './slices/dishSlice';
import categoryReducer from './slices/categorySlice';
import authReducer, { completeMfaLogin, loginUser, loginWithGoogle, registerUser, initializeSession, restoreSession, logout, type HydratedSession } from './slices/authSlice';
import orderReducer from './slices/orderSlice';
import adminReducer from './slices/adminSlice';
import { api as backendApi, setUnauthorizedHandler } from '../services/api';
import {
  saveCartStorage,
  saveFavoritesStorage,
} from '../utils/storage';

const appReducer = combineReducers({ settings: settingsReducer, dishes: dishReducer, categories: categoryReducer, cart: cartReducer, favorites: favoritesReducer, auth: authReducer, orders: orderReducer, admin: adminReducer });
export type RootState = ReturnType<typeof appReducer>;
function rootReducer(state: RootState | undefined, action: UnknownAction): RootState {
 let session: HydratedSession | null = null;
 if (loginUser.fulfilled.match(action) || registerUser.fulfilled.match(action) || completeMfaLogin.fulfilled.match(action)) {
  if (state?.auth.activeRequestId !== action.meta.requestId) return state!;
  session = action.payload;
 } else if (loginWithGoogle.fulfilled.match(action)) {
  if (state?.auth.activeRequestId !== action.meta.requestId) return state!;
  if (!action.payload.cancelled) session = action.payload;
 } else if (initializeSession.fulfilled.match(action) && state?.auth.activeRequestId === action.meta.requestId) session = action.payload;
 else if (restoreSession.match(action)) session = action.payload;
 const next = appReducer(state, action);
 if (state?.auth.token && next.auth.token && state.auth.token !== next.auth.token && !session) {
  next.admin = { ...next.admin, loading: false, actionLoading: false, reportRequestId: null };
  next.orders = { ...next.orders, loading: false, promoLoading: false };
 }
 if (session || logout.match(action)) return {
  ...next, cart: { items: session?.cart || [] }, favorites: { favoriteIds: [...new Set((session?.favorites || []).map(String))] },
  orders: orderReducer(undefined, { type: '@@session/reset' }), admin: adminReducer(undefined, { type: '@@session/reset' }),
 };
 return next;
}
// Late order/admin responses must never repopulate a signed-out or different account.
const sessionGuard: Middleware = api => {
 const requests = new Map<string, string | null>();
 return next => action => {
  if (logout.match(action)) { const token = (api.getState() as RootState).auth.token; if (token) void backendApi.post('/auth/logout', {}, { headers: { Authorization: 'Bearer ' + token } }).catch(() => {}); }
  const event = action as { type: string; meta?: { requestId?: string; requestStatus?: string } };
  if (/^(orders|admin)\//.test(event.type) && event.meta?.requestId) {
   const { requestId, requestStatus } = event.meta;
   const token = (api.getState() as RootState).auth.token;
   if (requestStatus === 'pending') requests.set(requestId, token);
   else if (requests.has(requestId)) { const owner = requests.get(requestId); requests.delete(requestId); if (owner !== token) return action; }
  }
  return next(action);
 };
};
export const store = configureStore({ reducer: rootReducer, middleware: getDefaultMiddleware => getDefaultMiddleware({ serializableCheck: false }).concat(sessionGuard) });

setUnauthorizedHandler(() => { store.dispatch(logout()); });

// Subscribe to store updates to reliably persist state without Immer proxy conflicts
let previousSettings = store.getState().settings.data;
let settingsWrites=Promise.resolve();
let prevCart = store.getState().cart.items;
let prevFavs = store.getState().favorites.favoriteIds;
let persistence = Promise.resolve();

store.subscribe(() => {
    const state = store.getState();
    if (state.settings.data && state.settings.data !== previousSettings) {const current=state.settings.data;previousSettings=current;settingsWrites=settingsWrites.catch(()=>{}).then(()=>cacheRestaurantSettings(current));void settingsWrites.catch(()=>{});}

    if (state.cart.items !== prevCart) {
      prevCart = state.cart.items;
      if (state.auth.isAuthenticated && state.auth.user) {
        const { items } = state.cart; const userId = state.auth.user.id;
        persistence = persistence.then(() => saveCartStorage(items, userId));
      }
    }

    if (state.favorites.favoriteIds !== prevFavs) {
      prevFavs = state.favorites.favoriteIds;
      if (state.auth.isAuthenticated && state.auth.user) {
        const ids = state.favorites.favoriteIds; const userId = state.auth.user.id;
        persistence = persistence.then(() => saveFavoritesStorage(ids, userId));
      }
    }
  });

export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
