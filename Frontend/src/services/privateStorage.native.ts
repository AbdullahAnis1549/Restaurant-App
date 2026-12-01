import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { createPrivateStorage } from './privateStorageCore';
const deviceKey = 'zaykora.private-cache.key.v1';
type CryptoSDK = typeof import('expo-crypto');
type CacheKey = Awaited<ReturnType<CryptoSDK['AESEncryptionKey']['generate']>>;
const base64 = (value: string) => btoa(unescape(encodeURIComponent(value)));
const text = (value: string) => decodeURIComponent(escape(atob(value)));
async function modules() {
 if (!requireOptionalNativeModule('ExpoSecureStore') || !requireOptionalNativeModule('ExpoCryptoAES')) throw new Error('Secure cache encryption is unavailable. Update Expo Go or use a compatible installed app.');
 const [secure, crypto] = await Promise.all([import('expo-secure-store'), import('expo-crypto')]); return {secure, crypto};
}
let keyQueue: Promise<CacheKey | null> = Promise.resolve(null);
function encryptionKey(create: boolean): Promise<CacheKey | null> {
 const result = keyQueue.catch(() => null).then(async cached => {
  const {secure, crypto} = await modules(); if (cached) return cached;
  const encoded = await secure.getItemAsync(deviceKey);
  if (encoded) return crypto.AESEncryptionKey.import(encoded, 'hex');
  if (!create) return null;
  const generated = await crypto.AESEncryptionKey.generate(crypto.AESKeySize.AES256);
  await secure.setItemAsync(deviceKey, await generated.encoded('hex'), {keychainAccessible: secure.WHEN_UNLOCKED_THIS_DEVICE_ONLY});
  return generated;
 }); keyQueue = result; return result;
}
const privateStorage = createPrivateStorage(AsyncStorage, {
 async seal(value, context) {
  const {crypto} = await modules(), key = await encryptionKey(true);
  if (!key) throw new Error('Secure cache key could not be created.');
  const sealed = await crypto.aesEncryptAsync(base64(value), key, {additionalData: base64('zaykora.private.v1:' + context), tagLength:16});
  return sealed.combined('base64');
 },
 async open(value, context) {
  const {crypto} = await modules(), key = await encryptionKey(false);
  if (!key) throw new Error('This device no longer has its private cache key. Sign in again to sync saved account data.');
  const sealed = crypto.AESSealedData.fromCombined(value, {ivLength:12, tagLength:16});
  return text(await crypto.aesDecryptAsync(sealed, key, {output:'base64', additionalData:base64('zaykora.private.v1:' + context)}));
 },
});

export default privateStorage;
export async function migratePrivateCaches() {
 const keys = await AsyncStorage.getAllKeys();
 const privateKey = (key: string) => key === '@zaykora_sec_auth_user_v2' || key === '@zaykora_cart' || key.startsWith('@zaykora_cart_') || key.startsWith('@zaykora_favorites') || key.startsWith('@zaykora_checkout_draft') || key.startsWith('@zaykora_account_sync_v1_');
 for (const key of keys.filter(privateKey)) {
  const value = await AsyncStorage.getItem(key);
  if (value !== null && !value.startsWith('zvault')) await privateStorage.getItem(key);
 }
}
