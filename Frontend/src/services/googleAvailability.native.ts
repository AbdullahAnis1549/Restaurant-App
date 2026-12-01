import { TurboModuleRegistry, type TurboModule } from 'react-native';
export function hasGoogleSignIn(): boolean {
 try { return Boolean(TurboModuleRegistry.get<TurboModule>('RNGoogleSignin')); }
 catch { return false; }
}
