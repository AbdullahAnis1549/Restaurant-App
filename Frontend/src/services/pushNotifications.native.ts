import {cachedRestaurantSettings} from './restaurantSettings';
import { hasFirebaseMessaging } from './firebaseAvailability.native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { router } from 'expo-router';
import { api } from './api';
let session: { token: string; fcmToken: string } | null = null;
// RNFirebase forwards foreground messages as local notifications below. Suppress a
// second presentation if Expo also observes the original remote notification.
Notifications.setNotificationHandler({ handleNotification: async notification => {
 const trigger = notification.request.trigger;
 const remote = trigger != null && 'type' in trigger && trigger.type === 'push';
 return { shouldShowBanner: !remote, shouldShowList: !remote, shouldPlaySound: !remote, shouldSetBadge: false };
} });
const openInbox = () => router.push('./notifications');
export async function unregisterCurrentPushDevice() {
 const current = session; session = null;
 if (!current) return;
 await api.post('/notifications/devices/unregister', { token: current.fcmToken }, { headers: { Authorization: 'Bearer ' + current.token } });
 // Keep the installation token: a new account on this phone can rebind it.
 // Deleting it after an asynchronous logout could invalidate the new account's token.
}
export async function startCustomerPush(token: string, onStatus: (status: string) => void): Promise<() => void> {
 if (!hasFirebaseMessaging()) { onStatus('Install a development or production build to enable Firebase notifications.'); return () => {}; }
 const cleanup: (() => void)[] = [];
 let cancelled = false;
 try {
  const firebase = await import('@react-native-firebase/messaging');
  const messaging = firebase.getMessaging();
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('promotions', { name: 'Deals & coupons', importance: AndroidImportance.HIGH, sound: 'default', lightColor: '#F5C66B' });
  const permissions = await Notifications.requestPermissionsAsync();
  if (!permissions.granted && permissions.ios?.status !== IosAuthorizationStatus.PROVISIONAL) { onStatus('Notifications are off. Enable them in your phone settings to receive deals.'); return () => {}; }
  if (Platform.OS === 'ios') await firebase.registerDeviceForRemoteMessages(messaging);
  const register = async (fcmToken: string) => {
   if (cancelled) return;
   const previous = session;
   if (previous && previous.fcmToken !== fcmToken) await api.post('/notifications/devices/unregister', { token: previous.fcmToken }, { headers: { Authorization: 'Bearer ' + previous.token } });
   await api.post('/notifications/devices', { token: fcmToken, platform: Platform.OS }, { headers: { Authorization: 'Bearer ' + token } });
   if (cancelled) { await api.post('/notifications/devices/unregister', { token: fcmToken }, { headers: { Authorization: 'Bearer ' + token } }); return; }
   session = { token, fcmToken }; onStatus('Deals and coupon notifications are enabled on this device.');
  };
  const refresh = async () => {
   const permission = await Notifications.getPermissionsAsync();
   if (!permission.granted && permission.ios?.status !== IosAuthorizationStatus.PROVISIONAL) { await unregisterCurrentPushDevice(); onStatus('Notifications are off in your phone settings.'); return; }
   await register(await firebase.getToken(messaging));
  };
  await register(await firebase.getToken(messaging));
  cleanup.push(firebase.onTokenRefresh(messaging, value => { void register(value).catch(() => onStatus('Could not update this device. Reopen the app to retry.')); }));
  cleanup.push(firebase.onMessage(messaging, async message => {
   if (cancelled) return;
   await Notifications.scheduleNotificationAsync({ content: { title: message.notification?.title || (await cachedRestaurantSettings())?.restaurantName || 'Notification', body: message.notification?.body || '', data: message.data, sound: 'default' }, trigger: Platform.OS === 'android' ? { channelId: 'promotions' } : null });
  }));
  cleanup.push(firebase.onNotificationOpenedApp(messaging, openInbox));
  const response = Notifications.addNotificationResponseReceivedListener(openInbox); cleanup.push(() => response.remove());
  const appState = AppState.addEventListener('change', state => { if (state === 'active') void refresh().catch(() => onStatus('Could not register this device. Reopen the app to retry.')); }); cleanup.push(() => appState.remove());
  const initial = await firebase.getInitialNotification(messaging);
  const localResponse = await Notifications.getLastNotificationResponseAsync();
  if ((initial || localResponse?.notification.request.content.data?.campaignId) && !cancelled) { openInbox(); await Notifications.clearLastNotificationResponseAsync(); }
 } catch { onStatus('Push setup is incomplete. Check Firebase configuration and install a fresh app build.'); }
 return () => { cancelled = true; cleanup.forEach(fn => fn()); const current = session; if (current?.token === token) { session = null; void api.post('/notifications/devices/unregister', { token: current.fcmToken }, { headers: { Authorization: 'Bearer ' + token } }).catch(() => {}); } };
}
