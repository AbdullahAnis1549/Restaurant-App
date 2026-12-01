import Constants from 'expo-constants';
import { hasGoogleSignIn } from './googleAvailability.native';
import { Platform } from 'react-native';
export async function signInWithGoogle(): Promise<string | null> {
 if (!hasGoogleSignIn()) throw new Error('Google sign-in needs an installed app build. It is not available in Expo Go.');
 const config = Constants.expoConfig?.extra?.googleSignIn;
 const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || config?.webClientId;
 const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || config?.iosClientId;
 if (!webClientId) throw new Error('Google sign-in is not configured yet. Follow GOOGLE_SIGN_IN_SETUP.md.');
 if (Platform.OS === 'ios' && !iosClientId) throw new Error('The iOS Google OAuth client is not configured yet.');
 try {
  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId, ...(iosClientId ? { iosClientId } : {}), offlineAccess: false });
  try {
   if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
   const response = await GoogleSignin.signIn();
   if (!isSuccessResponse(response)) return null;
   if (!response.data.idToken) throw new Error('Google did not return an ID token. Check the server OAuth client ID.');
   return response.data.idToken;
  } catch (error) {
   if (isErrorWithCode(error)) {
    if (error.code === statusCodes.SIGN_IN_CANCELLED) return null;
    if (error.code === statusCodes.IN_PROGRESS) throw new Error('Google sign-in is already in progress.');
    if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new Error('Update Google Play services, then try again.');
    if (error.code === '10' || error.code === 'DEVELOPER_ERROR') throw new Error('Google sign-in configuration does not match this app. Check Android SHA-1 and OAuth client IDs.');
   }
   throw error;
  }
 } catch (error) {
  if (error instanceof Error && /native module|TurboModule|RNGoogleSignin/i.test(error.message)) throw new Error('Install a fresh native build containing Google sign-in.');
  throw error;
 }
}
export async function signOutGoogle(): Promise<void> {
 if (!hasGoogleSignIn()) return;
 try { const { GoogleSignin } = await import('@react-native-google-signin/google-signin'); await GoogleSignin.signOut(); } catch { /* Local app logout must still complete. */ }
}
