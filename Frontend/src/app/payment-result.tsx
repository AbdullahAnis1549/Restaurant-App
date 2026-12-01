import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { store, useAppDispatch, useAppSelector } from '../store';
import { clearCart } from '../store/slices/cartSlice';
import { sameCartContents } from '../utils/checkoutCart';
import { clearPromo } from '../store/slices/orderSlice';
import { clearCartStorage, clearCheckoutDraft, loadCheckoutDraft } from '../utils/storage';

type PaymentState = 'loading' | 'paid' | 'cancelled' | 'error';

export default function PaymentResultScreen() {
  const params = useLocalSearchParams<{ session_id?: string; intent_id?: string; payment_intent?: string; cancelled?: string }>();
  const userId = useAppSelector(state => state.auth.user?.id);
  return <PaymentResultContent key={JSON.stringify([userId, params.session_id, params.intent_id, params.payment_intent, params.cancelled])} />;
}

function PaymentResultContent() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector(state => state.auth.user?.id);
  const { session_id: sessionId, intent_id: intentId, payment_intent: returnedIntentId, order_id: orderId, cancelled } =
    useLocalSearchParams<{ session_id?: string; intent_id?: string; payment_intent?: string; order_id?: string; cancelled?: string }>();
  const paymentIntentId = intentId || returnedIntentId;
  const paymentReference = paymentIntentId || sessionId;
  const [paymentState, setPaymentState] = useState<PaymentState>(
    cancelled === '1' ? 'cancelled' : paymentReference ? 'loading' : 'error'
  );
  const [errorMessage, setErrorMessage] = useState(
    !paymentReference && cancelled !== '1'
      ? 'We could not find a payment reference for this payment.'
      : ''
  );

  useEffect(() => {
    if (cancelled === '1' || !paymentReference || !userId) return;

    let active = true;
    const verify = () => api.post(paymentIntentId ? '/payment/confirm-payment-sheet' : '/payment/confirm-checkout-session', paymentIntentId ? { paymentIntentId } : { sessionId })
      .then(async response => {
        if (!active || store.getState().auth.user?.id !== userId) return;
        const confirmedId = response.data.data?.orderId;
        if (!confirmedId) throw new Error('The server did not confirm an order.');
        const result = await api.get('/orders/' + confirmedId);
        if (!active || store.getState().auth.user?.id !== userId) return;
        const order = result.data.data;
        if (!order?.isPaid) throw new Error('Payment is still being verified. Check your orders.');
        if (sameCartContents(store.getState().cart.items, order.items || [])) {
          dispatch(clearCart()); dispatch(clearPromo()); await clearCartStorage(userId);
        }
        const draft = await loadCheckoutDraft(userId);
        if (draft?.pendingOrderId === confirmedId) await clearCheckoutDraft(userId);
        if (active) setPaymentState('paid');
      })
      .catch((error: Error) => {
        if (!active) return;
        setErrorMessage(error.message || 'We could not confirm the payment. Please check your orders.');
        setPaymentState('error');
      });

    void verify();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') { setPaymentState('loading'); void verify(); } });
    return () => { active = false; subscription.remove(); };
  }, [cancelled, dispatch, paymentIntentId, paymentReference, sessionId, userId]);

  const isPaid = paymentState === 'paid';
  const isCancelled = paymentState === 'cancelled';

  if (!userId) {
    const query = new URLSearchParams();
    if (paymentIntentId) query.set('intent_id', paymentIntentId);
    if (sessionId) query.set('session_id', sessionId);
    if (orderId) query.set('order_id', orderId);
    if (cancelled) query.set('cancelled', cancelled);
    return <View style={styles.container}><Text style={styles.title}>Sign in to view your payment</Text><Text style={styles.message}>Your payment status will be checked after you sign in.</Text><TouchableOpacity style={styles.button} onPress={() => router.replace({ pathname: '/login', params: { redirect: '/payment-result?' + query.toString() } })}><Text style={styles.buttonText}>Sign in</Text></TouchableOpacity></View>;
  }

  return (
    <View style={styles.container}>
      <View style={[styles.iconCircle, isCancelled && styles.cancelledIcon]}>
        {paymentState === 'loading' ? (
          <ActivityIndicator size="large" color="#0A0907" />
        ) : (
          <Ionicons
            name={isPaid ? 'checkmark-done' : isCancelled ? 'close' : 'alert-circle'}
            size={40}
            color="#0A0907"
          />
        )}
      </View>

      <Text style={styles.title}>
        {paymentState === 'loading'
          ? 'Verifying your payment'
          : isPaid
            ? 'Payment confirmed'
            : isCancelled
              ? 'Payment cancelled'
              : 'Payment needs attention'}
      </Text>

      <Text style={styles.message}>
        {paymentState === 'loading'
          ? 'Please wait while we confirm your payment with Stripe.'
          : isPaid
            ? `Order #${String(orderId || '').slice(-8).toUpperCase()} is paid. Your confirmation email is on its way.`
            : isCancelled
              ? 'Your payment was not completed. Your order is still pending; you can return to your cart and try again.'
              : errorMessage}
      </Text>

      {paymentState !== 'loading' && (
        <TouchableOpacity
          style={styles.button}
          activeOpacity={0.85}
          onPress={() => router.replace(isCancelled ? '/cart' : '/')}
        >
          <Text style={styles.buttonText}>{isCancelled ? 'Return to Cart' : 'Back to Home'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0907',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#F5C66B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  cancelledIcon: {
    backgroundColor: '#D5A469',
  },
  title: {
    color: '#FFF0CC',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
  },
  message: {
    color: '#A89A7C',
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#F5C66B',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
    marginTop: 28,
  },
  buttonText: {
    color: '#0A0907',
    fontWeight: '800',
    fontSize: 15,
  },
});
