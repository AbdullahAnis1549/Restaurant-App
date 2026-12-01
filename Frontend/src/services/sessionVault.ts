import AsyncStorage from '@react-native-async-storage/async-storage';
const key = '@zaykora_web_session_token_v3';
// Browser preview retains its existing storage behavior; native uses Keychain/Keystore.
export const ensureSessionStorageAvailable = async () => {};
export const readSessionToken = () => AsyncStorage.getItem(key);
export const writeSessionToken = (token: string) => AsyncStorage.setItem(key, token);
export const deleteSessionToken = () => AsyncStorage.removeItem(key);
