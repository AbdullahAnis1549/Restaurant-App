import { TurboModuleRegistry, type TurboModule } from 'react-native';
// Probe availability before importing RNFirebase: its module initializer throws
// when an Expo Go/older development binary does not contain these native modules.
export function hasFirebaseMessaging(): boolean {
 try {
  return Boolean(TurboModuleRegistry.get<TurboModule>('NativeRNFBTurboApp') && TurboModuleRegistry.get<TurboModule>('NativeRNFBTurboMessaging'));
 } catch { return false; }
}
