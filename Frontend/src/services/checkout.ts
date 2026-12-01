import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { api } from './api';
export type HostedCheckout = { paid?: boolean; url?: string; sessionId?: string; orderId?: string };
export async function createHostedCheckout(orderId: string): Promise<HostedCheckout> {
 const response = await api.post<HostedCheckout>('/payment/create-checkout-session', { orderId, platform: Platform.OS });
 return response.data;
}
export async function openHostedCheckout(url: string) {
 const target = new URL(url);
 if (target.protocol !== 'https:' || target.hostname !== 'checkout.stripe.com') throw new Error('The payment provider returned an invalid checkout address.');
 if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.assign(url);
 else await WebBrowser.openBrowserAsync(url);
}
