import { Linking } from 'react-native';
import { api, getAuthToken } from './api';
export type PaymentDetails = { name?: string; email?: string; phone?: string; merchantDisplayName?: string };
export type MobilePaymentResult = { paid: boolean; cancelled?: boolean; paymentIntentId?: string };
type SheetSetup = { paid: boolean; orderId: string; paymentIntentId?: string; clientSecret?: string; publishableKey?: string; testMode?: boolean };
let paymentOpen = false;
async function loadSdk() {
 try { return await import('@stripe/stripe-react-native'); }
 catch { throw new Error('This app does not include the Stripe native module yet. Use a compatible Expo Go or development app when ready to test card payment.'); }
}
export async function ensureMobilePaymentAvailable(): Promise<void> { await loadSdk(); }
export async function payForOrder(orderId: string, details: PaymentDetails = {}): Promise<MobilePaymentResult> {
 if (paymentOpen) throw new Error('A payment is already open. Please finish or cancel it first.');
 paymentOpen = true;
 const token = getAuthToken();
 let subscription: ReturnType<typeof Linking.addEventListener> | undefined;
 const assertSession = () => { if (!token || token !== getAuthToken()) throw new Error('Your session changed. Sign in again to continue payment.'); };
 try {
  const sdk = await loadSdk(); assertSession();
  const response = await api.post<SheetSetup>('/payment/payment-sheet', { orderId }, { timeoutMs: 30000 });
  assertSession();
  const setup = response.data;
  if (setup.paid) return { paid: true, paymentIntentId: setup.paymentIntentId };
  if (!setup.clientSecret || !setup.paymentIntentId || !setup.publishableKey?.startsWith('pk_')) throw new Error('Payment could not be prepared. Your cart is saved.');
  await sdk.initStripe({ publishableKey: setup.publishableKey, urlScheme: 'frontend' });
  subscription = Linking.addEventListener('url', ({ url }) => { void sdk.handleURLCallback(url); });
  const { error: initError } = await sdk.initPaymentSheet({
   merchantDisplayName: details.merchantDisplayName || 'Restaurant', paymentIntentClientSecret: setup.clientSecret,
   returnURL: 'frontend://payment-result?order_id=' + encodeURIComponent(orderId),
   defaultBillingDetails: {name:details.name,email:details.email,phone:details.phone}, allowsDelayedPaymentMethods: false, style: 'alwaysDark',
   appearance: { colors: { primary: '#F5C66B', background: '#0A0907', componentBackground: '#1D190F', componentBorder: '#67502B', componentDivider: '#382E1B', primaryText: '#FFF0CC', secondaryText: '#C7B58D', componentText: '#FFF0CC', placeholderText: '#A89A7C', icon: '#F5C66B', error: '#FF7070' }, shapes: { borderRadius: 12 }, primaryButton: { colors: { background: '#F5C66B', text: '#0A0907' } } },
  });
  if (initError) throw new Error(initError.message);
  assertSession();
  const { error } = await sdk.presentPaymentSheet();
  assertSession();
  if (error?.code === 'Canceled') return { paid: false, cancelled: true, paymentIntentId: setup.paymentIntentId };
  if (error) throw new Error(error.message);
  // SDK success alone never marks the order paid; the server checks Stripe.
  await api.post('/payment/confirm-payment-sheet', { paymentIntentId: setup.paymentIntentId }, { timeoutMs: 30000 });
  assertSession();
  return { paid: true, paymentIntentId: setup.paymentIntentId };
 } finally { subscription?.remove(); paymentOpen = false; }
}
