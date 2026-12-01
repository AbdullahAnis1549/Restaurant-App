// Browser preview remains a separate storage boundary; native uses privateStorage.native.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
export default AsyncStorage;

export const migratePrivateCaches = async () => {};
