import { requireOptionalNativeModule } from 'expo';
const key = 'zaykora.session.token.v3';
async function secureStore() {
 if (!requireOptionalNativeModule('ExpoSecureStore')) throw new Error('This app needs a compatible secure-storage module. Reopen it in compatible Expo Go or a development app.');
 return import('expo-secure-store');
}
export const ensureSessionStorageAvailable = async () => { await secureStore(); if (!requireOptionalNativeModule('ExpoCryptoAES')) throw new Error('Secure cache encryption is unavailable. Update Expo Go or use a compatible installed app.'); await (await import('./privateStorage')).migratePrivateCaches(); };
export const readSessionToken = async () => (await secureStore()).getItemAsync(key);
export const writeSessionToken = async (token: string) => { const store = await secureStore(); await store.setItemAsync(key, token, { keychainAccessible: store.WHEN_UNLOCKED_THIS_DEVICE_ONLY }); };
export const deleteSessionToken = async () => { if (requireOptionalNativeModule('ExpoSecureStore')) await (await secureStore()).deleteItemAsync(key); };
