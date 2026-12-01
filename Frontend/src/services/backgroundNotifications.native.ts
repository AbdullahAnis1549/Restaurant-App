import { hasFirebaseMessaging } from './firebaseAvailability.native';
export function initializeBackgroundNotifications() {
 if (!hasFirebaseMessaging()) return;
 try {
  // Register before Expo Router mounts. FCM displays background notification payloads.
  // Load synchronously only after the Expo Go guard; static imports would crash Expo Go.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getMessaging, setBackgroundMessageHandler } = require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
  setBackgroundMessageHandler(getMessaging(), async () => {});
 } catch { console.info('[Push] Firebase native configuration is not available in this build.'); }
}
