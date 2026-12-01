import PrivateStorage from '../services/privateStorage';
import { readSessionToken, writeSessionToken, deleteSessionToken } from '../services/sessionVault';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../store/slices/authSlice';
import { CartItem } from '../types/dish';

const AUTH_TOKEN_KEY = '@zaykora_sec_auth_token_v2';
const AUTH_USER_KEY = '@zaykora_sec_auth_user_v2';
const CHECKOUT_DRAFT_KEY = '@zaykora_checkout_draft';

// Legacy/global fallback keys (for anonymous sessions)
const CART_KEY = '@zaykora_cart';
const FAVORITES_KEY = '@zaykora_favorites';
const BACKUP_CART_KEY = '@zaykora_cart_backup';

// User-scoped storage keys to isolate cart/favorites per user
const getCartKey = (userId: string) => `@zaykora_cart_${userId}`;
const getFavoritesKey = (userId: string) => `@zaykora_favorites_${userId}`;
const getBackupCartKey = (userId: string) => `@zaykora_cart_backup_${userId}`;

// Lightweight obfuscation layer for mobile storage
const encodeSecureData = (rawText: string): string => {
  try {
    const salt = 'ZAYKORA_SALT_9921_';
    const combined = salt + rawText;
    if (typeof btoa !== 'undefined') {
      return btoa(unescape(encodeURIComponent(combined)));
    }
    // Fallback simple cipher
    return combined.split('').map((c) => String.fromCharCode(c.charCodeAt(0) ^ 42)).join('');
  } catch  {
    return rawText;
  }
};

const decodeSecureData = (encodedText: string): string => {
  try {
    const salt = 'ZAYKORA_SALT_9921_';
    let decoded = '';
    if (typeof atob !== 'undefined') {
      decoded = decodeURIComponent(escape(atob(encodedText)));
    } else {
      decoded = encodedText.split('').map((c) => String.fromCharCode(c.charCodeAt(0) ^ 42)).join('');
    }
    if (decoded.startsWith(salt)) {
      return decoded.slice(salt.length);
    }
    return decoded;
  } catch  {
    return encodedText;
  }
};

// Session operations are serialized so logout cannot race with a queued save.
const SIGNED_OUT_KEY = '@zaykora_signed_out_v3';
let sessionQueue: Promise<unknown> = Promise.resolve();
function sessionOperation<T>(operation: () => Promise<T>): Promise<T> {
 const next = sessionQueue.catch(() => {}).then(operation); sessionQueue = next; return next;
}
export const saveAuthSession = (token: string, user: User) => sessionOperation(async () => {
 await writeSessionToken(token);
 await PrivateStorage.setItem(AUTH_USER_KEY, encodeSecureData(JSON.stringify(user)));
 await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
 await AsyncStorage.removeItem(SIGNED_OUT_KEY);
});
export const loadAuthSession = (): Promise<{ token: string; user: User } | null> => sessionOperation(async () => {
 try {
  if (await AsyncStorage.getItem(SIGNED_OUT_KEY)) return null;
  let token = await readSessionToken();
  const rawUser = await PrivateStorage.getItem(AUTH_USER_KEY);
  if (!rawUser) return null;
  const user = JSON.parse(decodeSecureData(rawUser));
  if (!token) {
   const old = await AsyncStorage.getItem(AUTH_TOKEN_KEY); if (!old) return null;
   token = decodeSecureData(old);
   await writeSessionToken(token); await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
  }
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  if (String(payload.id) !== String(user.id)) return null;
  return { token, user };
 } catch { return null; }
});
export const clearAuthSession = () => sessionOperation(async () => {
 await AsyncStorage.setItem(SIGNED_OUT_KEY, '1');
 await Promise.all([deleteSessionToken(), AsyncStorage.removeItem(AUTH_TOKEN_KEY), PrivateStorage.removeItem(AUTH_USER_KEY)]);
});

// 2. Cart Storage & Backups (user-scoped)
export const saveCartStorage = async (items: CartItem[], userId?: string) => {
  try {
    const plainItems = Array.isArray(items) ? JSON.parse(JSON.stringify(items)) : [];
    const data = JSON.stringify(plainItems);
    const cartKey = userId ? getCartKey(userId) : CART_KEY;
    const backupKey = userId ? getBackupCartKey(userId) : BACKUP_CART_KEY;
    await PrivateStorage.setItem(cartKey, data);
    if (plainItems.length > 0) {
      await PrivateStorage.setItem(backupKey, data);
    } else {
      await PrivateStorage.removeItem(backupKey);
    }
  } catch (err) {
    console.warn('[Storage] Failed to save cart:', err);
  }
};

export const loadCartStorage = async (userId?: string): Promise<CartItem[]> => {
  try {
    const cartKey = userId ? getCartKey(userId) : CART_KEY;
    const backupKey = userId ? getBackupCartKey(userId) : BACKUP_CART_KEY;
    const data = await PrivateStorage.getItem(cartKey);
    if (data !== null) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        if (parsed.length > 0) return parsed;
        // Explicit empty cart (e.g. after checkout/clear) should stay empty
        return [];
      }
    }
    const backup = await PrivateStorage.getItem(backupKey);
    if (backup) {
      const parsedBackup = JSON.parse(backup);
      if (Array.isArray(parsedBackup) && parsedBackup.length > 0) return parsedBackup;
    }

    return [];
  } catch  {
    return [];
  }
};

export const restoreCartBackup = async (userId?: string): Promise<CartItem[]> => {
  try {
    const backupKey = userId ? getBackupCartKey(userId) : BACKUP_CART_KEY;
    const backup = await PrivateStorage.getItem(backupKey);
    if (backup) {
      const parsed = JSON.parse(backup);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    return [];
  } catch  {
    return [];
  }
};

export const clearActiveCartStorage = async (userId?: string) => {
  try {
    const cartKey = userId ? getCartKey(userId) : CART_KEY;
    await PrivateStorage.removeItem(cartKey);
  } catch  {}
};

export const clearCartStorage = async (userId?: string) => {
  try {
    const cartKey = userId ? getCartKey(userId) : CART_KEY;
    const backupKey = userId ? getBackupCartKey(userId) : BACKUP_CART_KEY;
    const removals: Promise<void>[] = [
      PrivateStorage.setItem(cartKey, JSON.stringify([])),
      PrivateStorage.removeItem(backupKey),
    ];
    // Remove legacy/global keys so stale pre-migration data cannot resurrect after checkout/clear
    if (userId) {
      removals.push(PrivateStorage.removeItem(CART_KEY));
      removals.push(PrivateStorage.removeItem(BACKUP_CART_KEY));
    }
    await Promise.all(removals);
  } catch  {}
};

export const clearActiveFavoritesStorage = async (userId?: string) => {
  try {
    const favKey = userId ? getFavoritesKey(userId) : FAVORITES_KEY;
    await PrivateStorage.removeItem(favKey);
  } catch  {}
};

export const restoreFavoritesBackup = async (userId?: string): Promise<(number | string)[]> => {
  try {
    const favKey = userId ? getFavoritesKey(userId) : FAVORITES_KEY;
    const data = await PrivateStorage.getItem(favKey);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    return [];
  } catch  {
    return [];
  }
};

// 3. User Input Preservation for Slow/Offline Checkout
export interface CheckoutDraft {
  requestId?: string;
  requestFingerprint?: string;
  pendingOrderId?: string;
  pendingFingerprint?: string;
  address: string;
  phone: string;
  notes: string;
  orderType: 'Delivery' | 'Pickup';
  paymentMethod: string;
}

export const saveCheckoutDraft = async (draft: CheckoutDraft, userId?: string, required = false) => {
  try {
    await PrivateStorage.setItem(userId ? CHECKOUT_DRAFT_KEY + '_' + userId : CHECKOUT_DRAFT_KEY, JSON.stringify(draft));
  } catch { if (required) throw new Error('Could not securely save checkout. Please check device storage and try again.'); }
};

export const loadCheckoutDraft = async (userId?: string): Promise<CheckoutDraft | null> => {
  try {
    const data = await PrivateStorage.getItem(userId ? CHECKOUT_DRAFT_KEY + '_' + userId : CHECKOUT_DRAFT_KEY);
    return data ? JSON.parse(data) : null;
  } catch  {
    return null;
  }
};

export const clearCheckoutDraft = async (userId?: string) => {
  try {
    await PrivateStorage.removeItem(userId ? CHECKOUT_DRAFT_KEY + '_' + userId : CHECKOUT_DRAFT_KEY);
  } catch  {}
};

// 4. Favorites Storage (user-scoped)
export const saveFavoritesStorage = async (favoriteIds: (number | string)[], userId?: string) => {
  try {
    const plainIds = Array.isArray(favoriteIds) ? [...favoriteIds] : [];
    const favKey = userId ? getFavoritesKey(userId) : FAVORITES_KEY;
    await PrivateStorage.setItem(favKey, JSON.stringify(plainIds));
  } catch  {}
};

export const loadFavoritesStorage = async (userId?: string): Promise<(number | string)[]> => {
  try {
    const favKey = userId ? getFavoritesKey(userId) : FAVORITES_KEY;
    const data = await PrivateStorage.getItem(favKey);
    if (data !== null) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        if (parsed.length > 0) return parsed;
        return [];
      }
    }

    return [];
  } catch  {
    return [];
  }
};
