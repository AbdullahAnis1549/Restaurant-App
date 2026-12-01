import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {deliveryPreview} from '../utils/deliveryPreview';
import AppImage from '../Components/Common/AppImage';
import React, { useRef, useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { cartLineKey } from '../utils/cartLine';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { store, useAppDispatch, useAppSelector } from '../store';
import {
  clearCart,
  setCart,
  selectCartItems,
  selectCartSubtotal,
  selectCartTotalCount,
  updateQuantity,
} from '../store/slices/cartSlice';
import {
  applyPromoCode,
  clearPromo,
  placeOrder,
  selectActivePromo,
  selectPromoError,
  selectPromoLoading,
} from '../store/slices/orderSlice';
import { selectCurrentUser, selectIsAuthenticated } from '../store/slices/authSlice';
import { api, getAuthToken } from '../services/api';
import { ensureMobilePaymentAvailable, payForOrder } from '../services/mobilePayment';
import { sameCartContents } from '../utils/checkoutCart';
import { clearCartStorage, clearCheckoutDraft, loadCheckoutDraft, saveCheckoutDraft } from '../utils/storage';

export default function CartScreen() {
  const accountKey = useAppSelector(state => state.auth.user?.id || 'guest');
  return <CartContent key={accountKey} />;
}

function CartContent() {
  const dispatch = useAppDispatch();
  const { coupon } = useLocalSearchParams<{ coupon?: string }>();
  const incomingCoupon = typeof coupon === 'string' ? coupon : '';
  const items = useAppSelector(selectCartItems);
  const subtotal = useAppSelector(selectCartSubtotal);
  const totalCount = useAppSelector(selectCartTotalCount);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);
  const sessionToken = useAppSelector(state => state.auth.token);

  const activePromo = useAppSelector(selectActivePromo);
  const promoLoading = useAppSelector(selectPromoLoading);
  const promoError = useAppSelector(selectPromoError);

  // Modals & Flow States
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [orderPlacedData, setOrderPlacedData] = useState<any>(null);
  const [pendingCardOrderId, setPendingCardOrderId] = useState<string | null>(null);
  const [pendingFingerprint, setPendingFingerprint] = useState<string | null>(null);
  const submission = useRef<{ id: string; fingerprint: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Checkout Form Details
  const [orderType, setOrderType] = useState<'Delivery' | 'Pickup'>('Delivery');
  const [address, setAddress] = useState(currentUser?.savedAddresses?.[0]?.address || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Stripe / Card' | 'Cash on Delivery'>('Stripe / Card');

  const [draftReady, setDraftReady] = useState(false);
  React.useEffect(() => {
    let active = true;
    void loadCheckoutDraft(currentUser?.id).then(draft => {
      if (!active) return;
      if (draft) {
        if (draft.requestId && draft.requestFingerprint) submission.current = { id: draft.requestId, fingerprint: draft.requestFingerprint };
        setAddress(draft.address || currentUser?.savedAddresses?.[0]?.address || '');
        setPhone(draft.phone || currentUser?.phone || ''); setNotes(draft.notes || '');
        setPendingCardOrderId(draft.pendingOrderId || null); setPendingFingerprint(draft.pendingFingerprint || null);
        setOrderType(draft.orderType || 'Delivery'); setPaymentMethod(draft.paymentMethod === 'Cash on Delivery' ? 'Cash on Delivery' : 'Stripe / Card');
      }
      setDraftReady(true);
    });
    return () => { active = false; };
  }, [currentUser?.id, currentUser?.phone, currentUser?.savedAddresses]);
  React.useEffect(() => {
    if (!draftReady || !currentUser?.id || isProcessing || orderPlacedData) return;
    const timer = setTimeout(() => { void saveCheckoutDraft({ requestId: submission.current?.id, requestFingerprint: submission.current?.fingerprint, address, phone, notes, orderType, paymentMethod, pendingOrderId: pendingCardOrderId || undefined, pendingFingerprint: pendingFingerprint || undefined }, currentUser.id); }, 250);
    return () => clearTimeout(timer);
  }, [address, phone, notes, orderType, paymentMethod, draftReady, currentUser?.id, isProcessing, orderPlacedData, pendingCardOrderId, pendingFingerprint]);

  // Promo Input
  const [promoDraft, setPromoDraft] = useState<{ source: string; value: string } | null>(null);
  const promoInput = promoDraft?.source === incomingCoupon ? promoDraft.value : incomingCoupon;
  const setPromoInput = (value: string) => setPromoDraft({ source: incomingCoupon, value });

  const restaurantSettings=useAppSelector(state=>state.settings.data);
  const deliveryRevision=JSON.stringify([restaurantSettings?.deliveryFee,restaurantSettings?.minOrderAmount,restaurantSettings?.maxOrderAmount,restaurantSettings?.freeDeliveryThreshold,restaurantSettings?.deliverySlabs]);
  const quoteKey = JSON.stringify({ deliveryRevision, items: items.map(item => ({ dish: String(item.dish._id || item.dish.id), quantity: item.quantity, selectedVariant: item.selectedVariant ? { name: item.selectedVariant.name } : undefined, selectedAddons: (item.selectedAddons || []).map(addon => ({ name: addon.name })), instructions: item.instructions || '' })), orderType, paymentMethod, promoCode: activePromo?.code || '' });
  const [quoteState, setQuoteState] = useState<{ key: string; data?: { grandTotal: number; subtotal: number; deliveryFee: number; discount: number; pickupAddress: string; restaurantName?: string }; error?: string } | null>(null);
  const [quoteRefresh, setQuoteRefresh] = useState(0);
  React.useEffect(() => {
    if (!showCheckoutModal || !sessionToken) return;
    let active = true;
    void api.post('/orders/quote', JSON.parse(quoteKey)).then(response => { if (active && getAuthToken() === sessionToken) { setQuoteState({ key: quoteKey, data: response.data.data }); if (Array.isArray(response.data.data.cart)) dispatch(setCart(response.data.data.cart)); } }).catch(error => { if (active) setQuoteState({ key: quoteKey, error: error.message }); });
    return () => { active = false; };
  }, [showCheckoutModal, sessionToken, quoteKey, quoteRefresh, dispatch]);
  const quote = quoteState?.key === quoteKey ? quoteState.data : undefined;
  const quoteError = quoteState?.key === quoteKey ? quoteState.error : '';
  const quoteLoading = showCheckoutModal && quoteState?.key !== quoteKey;
  const isPickup = orderType === 'Pickup';
  const discountAmount = quote?.discount ?? activePromo?.discount ?? 0;
  const deliveryFee = quote?.deliveryFee ?? deliveryPreview(subtotal,restaurantSettings,isPickup,!!activePromo?.freeDelivery);
  const grandTotal = quote?.grandTotal ?? (deliveryFee===null?null:Math.max(0, subtotal - discountAmount + deliveryFee));
  const freeThreshold=restaurantSettings?.freeDeliveryThreshold;

  // Step 1: User clicks "Proceed to Checkout"
  const handleProceedToCheckout = () => {
    // Sold-out check: Ensure no item in cart is unavailable
    const soldOutItem = items.find((i) => i.dish.isAvailable === false);
    if (soldOutItem) {
      alert(`"${soldOutItem.dish.name}" is currently sold out today. Please remove it from your cart before checking out.`);
      return;
    }

    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    setShowCheckoutModal(true);
  };

  const handleApplyPromo = () => {
    if (!promoInput.trim()) return;
    dispatch(applyPromoCode({ promoCode: promoInput.trim(), subtotal }));
  };

  // Step 2: Finalize Order with Stripe Payment
  const handleConfirmOrder = async () => {
    if (isProcessing || !draftReady) return;
    if (!quote) { setQuoteRefresh(value => value + 1); setCheckoutError(quoteError || 'Please wait for your confirmed total, then try again.'); return; }
    setCheckoutError(null);
    if (orderType === 'Delivery' && !address.trim()) {
      setCheckoutError('Please enter your delivery address.');
      return;
    }
    if (!phone.trim()) {
      setCheckoutError('Please enter your contact phone number.');
      return;
    }

    setIsProcessing(true);
    try {
      if (paymentMethod === 'Stripe / Card' && quote.grandTotal > 0) await ensureMobilePaymentAvailable();
      let orderId = paymentMethod === 'Stripe / Card' ? pendingCardOrderId : null;
      let createdOrder: any = null;

      const orderPayload = {
          customerName: currentUser?.name || 'Valued Member',
          customerPhone: phone.trim(),
          deliveryAddress: isPickup ? quote.pickupAddress : address.trim(),
          orderType,
          items: items.map((i) => {
            const unitPrice =
              (i.selectedVariant?.price ?? i.dish.price) +
              (i.selectedAddons?.reduce((sum, a) => sum + (Number(a.price) || 0), 0) || 0);
            return {
              dish: (i.dish._id || i.dish.id) as string,
              name: i.dish.name,
              quantity: i.quantity,
              price: unitPrice,
              image: typeof i.dish.image === 'string' ? i.dish.image : '',
              selectedVariant: i.selectedVariant,
              selectedAddons: i.selectedAddons,
              instructions: i.instructions,
            };
          }),
          subtotal,
          deliveryFee: quote.deliveryFee,
          discount: discountAmount,
          promoCode: activePromo?.code,
          grandTotal: quote.grandTotal,
          expectedTotal: quote.grandTotal,
          paymentMethod,
          notes: notes.trim(),
        };

      const fingerprint = JSON.stringify({ ...JSON.parse(quoteKey), customerName: orderPayload.customerName, customerPhone: orderPayload.customerPhone, deliveryAddress: isPickup ? '' : address.trim(), notes: notes.trim() });
      const pendingOrderFingerprint = JSON.stringify([fingerprint, quote.grandTotal]);
      if (orderId && pendingFingerprint !== pendingOrderFingerprint) {
        setPendingCardOrderId(null); setPendingFingerprint(null); submission.current = null;
        throw new Error('Order details changed. Review the updated total and continue again. The earlier unpaid order remains in your history.');
      }
      if (!orderId) {
        if (!submission.current || submission.current.fingerprint !== fingerprint) submission.current = { id: randomUUID(), fingerprint };
        await saveCheckoutDraft({ requestId: submission.current.id, requestFingerprint: fingerprint, address, phone, notes, orderType, paymentMethod, pendingOrderId: pendingCardOrderId || undefined, pendingFingerprint: pendingFingerprint || undefined }, currentUser?.id, true);
        const result = await dispatch(placeOrder({ ...orderPayload, requestId: submission.current.id }));
        if (!placeOrder.fulfilled.match(result)) {
          setQuoteState(null); setQuoteRefresh(value => value + 1);
          setCheckoutError((result.payload as string) || 'Failed to place order. Please try again.');
          return;
        }

        if (getAuthToken() !== sessionToken) return;
        createdOrder = result.payload;
        if (paymentMethod === 'Cash on Delivery' || createdOrder.isPaid) {
          setOrderPlacedData(createdOrder);
          dispatch(clearCart());
          dispatch(clearPromo());
          void clearCartStorage(currentUser?.id);
          clearCheckoutDraft(currentUser?.id);
          setShowCheckoutModal(false);
          return;
        }

        orderId = String(createdOrder._id || createdOrder.id);
        if (Math.round(createdOrder.grandTotal * 100) !== Math.round(quote.grandTotal * 100)) {
          submission.current = null; setPendingCardOrderId(null); setPendingFingerprint(null);
          await saveCheckoutDraft({ address, phone, notes, orderType, paymentMethod }, currentUser?.id);
          throw new Error('An earlier unpaid checkout has a different total. It remains in Orders. Review this updated total and continue again.');
        }
        setPendingCardOrderId(orderId); setPendingFingerprint(pendingOrderFingerprint);
        await saveCheckoutDraft({ requestId: submission.current?.id, requestFingerprint: submission.current?.fingerprint, address, phone, notes, orderType, paymentMethod, pendingOrderId: orderId, pendingFingerprint: pendingOrderFingerprint }, currentUser?.id);
      }

      if (!orderId) {
        throw new Error('Order could not be created. Please try again.');
      }

      const checkout = await payForOrder(orderId, { name: currentUser?.name, email: currentUser?.email, phone: phone.trim(), merchantDisplayName: quote.restaurantName || restaurantSettings?.restaurantName });
      if (getAuthToken() !== sessionToken) return;
      if (checkout.paid) {
        const response = await api.get('/orders/' + orderId);
        if (getAuthToken() !== sessionToken) return;
        const verifiedOrder = response.data.data;
        if (!verifiedOrder?.isPaid) throw new Error('Payment is still being verified. Check your order before trying again.');
        setOrderPlacedData(verifiedOrder); setPendingCardOrderId(null); setPendingFingerprint(null);
        if (sameCartContents(store.getState().cart.items, verifiedOrder.items || [])) {
          dispatch(clearCart()); dispatch(clearPromo()); await clearCartStorage(currentUser?.id);
        }
        await clearCheckoutDraft(currentUser?.id); setShowCheckoutModal(false);
        return;
      }
      if (checkout.cancelled) setCheckoutError('Payment cancelled. Your cart is saved; you can try again.');
    } catch (err: any) {
      setCheckoutError(err.message || 'Payment processing failed. Please check your credentials.');
    } finally {
      setIsProcessing(false);
    }
  };

  // SUCCESS RECEIPT SCREEN
  if (orderPlacedData) {
    const orderId = orderPlacedData._id || orderPlacedData.id;
    return (
      <View style={styles.centerContainer}>
        <StatusBar barStyle="light-content" />
        <View style={styles.successCircle}>
          <Ionicons name="checkmark-done" size={44} color="#0A0907" />
        </View>

        <Text style={styles.successTitle}>Order Confirmed!</Text>
        <Text style={styles.orderIdBadge}>
          ORDER #{String(orderId).slice(-8).toUpperCase()}
        </Text>

        <View style={styles.receiptBox}>
          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>Order Type:</Text>
            <View style={styles.typeBadge}>
              <Text style={styles.typeBadgeText}>
                {orderPlacedData.orderType === 'Pickup' ? '🛍️ SELF-PICKUP' : '🛵 HOME DELIVERY'}
              </Text>
            </View>
          </View>

          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>Payment Status:</Text>
            <View style={styles.paidBadge}>
              <Ionicons name="shield-checkmark" size={12} color="#0A0907" />
              <Text style={styles.paidText}>
                {orderPlacedData.paymentMethod === 'Cash on Delivery'
                  ? 'COD · PAYMENT PENDING'
                  : orderPlacedData.isPaid || orderPlacedData.paymentStatus === 'Paid'
                  ? 'CARD · PAID'
                  : 'CARD · PENDING'}
              </Text>
            </View>
          </View>

          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>{orderPlacedData.isPaid ? 'Total Paid:' : 'Amount Due:'}</Text>
            <Text style={styles.receiptValueBold}>Rs. {orderPlacedData.grandTotal?.toLocaleString('en-PK')}</Text>
          </View>

          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>Estimated Time:</Text>
            <Text style={[styles.receiptValue, { color: '#F5C66B', fontWeight: '700' }]}>
              {orderPlacedData.estimatedTime || '30-60 min'}
            </Text>
          </View>

          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>Delivery / Pickup:</Text>
            <Text style={styles.receiptValue} numberOfLines={2}>
              {orderPlacedData.deliveryAddress}
            </Text>
          </View>

          <View style={styles.receiptRow}>
            <Text style={styles.receiptLabel}>Confirmation Sent To:</Text>
            <Text style={styles.receiptValue}>{orderPlacedData.customerEmail}</Text>
          </View>
        </View>

        <Text style={styles.successSubtitle}>
          Your order has been placed successfully. Estimated delivery is 30–60 minutes. Our delivery rider will contact you when your order is on the way. A confirmation email has been sent to you.
        </Text>

        {/* Primary CTA: Track Live Order */}
        <TouchableOpacity
          style={styles.trackOrderBtn}
          activeOpacity={0.85}
          onPress={() => {
            setOrderPlacedData(null);
            router.push({
              pathname: '/order-track' as any,
              params: { orderId: String(orderId) },
            });
          }}
        >
          <Ionicons name="navigate-circle" size={22} color="#0A0907" />
          <Text style={styles.trackOrderBtnText}>Track Order Live</Text>
        </TouchableOpacity>

        {/* Secondary CTA: Back to Home */}
        <TouchableOpacity
          style={styles.secondaryHomeBtn}
          activeOpacity={0.8}
          onPress={() => {
            setOrderPlacedData(null);
            router.push('/');
          }}
        >
          <Text style={styles.secondaryHomeBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // GUEST CART SCREEN
  if (!isAuthenticated) {
    return (
      <View style={styles.centerContainer}>
        <StatusBar barStyle="light-content" />
        <View style={styles.emptyIconCircle}>
          <Ionicons name="lock-closed-outline" size={42} color="#F5C66B" />
        </View>
        <Text style={styles.emptyTitle}>Sign In to View Cart</Text>
        <Text style={styles.emptySubtitle}>
          Sign in to add dishes to your cart, enjoy fast checkout, and track your orders.
        </Text>
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.8}
          onPress={() => router.push('/login?redirect=/cart')}
        >
          <Text style={styles.actionButtonText}>Sign In / Register</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, { marginTop: 12, backgroundColor: '#1A160F', borderWidth: 1, borderColor: '#382D19' }]}
          activeOpacity={0.8}
          onPress={() => router.push('/menu')}
        >
          <Text style={[styles.actionButtonText, { color: '#F5C66B' }]}>Explore Menu</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // EMPTY CART SCREEN
  if (items.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <StatusBar barStyle="light-content" />
        <View style={styles.emptyIconCircle}>
          <Ionicons name="bag-outline" size={42} color="#F5C66B" />
        </View>
        <Text style={styles.emptyTitle}>Your Cart is Empty</Text>
        <Text style={styles.emptySubtitle}>
          Explore our chefs&apos;s delicacies and add your favorite dishes to feast.
        </Text>
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.8}
          onPress={() => router.push('/menu')}
        >
          <Text style={styles.actionButtonText}>Explore Menu</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ACTIVE CART VIEW
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>YOUR CART</Text>
            <Text style={styles.title}>Your Cart ({totalCount})</Text>
          </View>

          <TouchableOpacity
            onPress={() => dispatch(clearCart())}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.clearText}>Clear All</Text>
          </TouchableOpacity>
        </View>

        {/* Cart Items List */}
        <View style={styles.itemList}>
          {items.map((item) => {
            const imageSource =
              typeof item.dish.image === 'string'
                ? { uri: item.dish.image }
                : item.dish.image;

            const unitBase = item.selectedVariant?.price || item.dish.price;
            const addonsTotal = (item.selectedAddons || []).reduce((sum, a) => sum + a.price, 0);
            const itemTotal = (unitBase + addonsTotal) * item.quantity;

            return (
              <View key={cartLineKey(item)} style={styles.cartCard}>
                <AppImage size="thumb"
                  source={imageSource}
                  style={styles.dishImage}
                  resizeMode="cover"
                />

                <View style={styles.itemInfo}>
                  <Text numberOfLines={1} style={styles.dishName}>
                    {item.dish.name}
                  </Text>

                  {/* Variant Badge */}
                  {item.selectedVariant && (
                    <View style={styles.variantBadge}>
                      <Text style={styles.variantBadgeText}>
                        Size: {item.selectedVariant.name}
                      </Text>
                    </View>
                  )}

                  {/* Addons List */}
                  {item.selectedAddons && item.selectedAddons.length > 0 && (
                    <View style={styles.addonsList}>
                      {item.selectedAddons.map((addon, aIdx) => (
                        <Text key={aIdx} style={styles.addonText}>
                          + {addon.name} (+Rs. {addon.price})
                        </Text>
                      ))}
                    </View>
                  )}

                  {/* Special Instruction */}
                  {Boolean(item.instructions) && (
                    <Text style={styles.instructionText} numberOfLines={1}>
                      Note: &quot;{item.instructions}&quot;
                    </Text>
                  )}

                  <Text style={styles.itemPrice}>
                    Rs. {itemTotal.toLocaleString('en-PK')}
                  </Text>
                </View>

                {/* Quantity Controls */}
                <View style={styles.quantityControls}>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() =>
                      dispatch(
                        updateQuantity({
                          lineKey: cartLineKey(item),
                          quantity: item.quantity - 1,
                        })
                      )
                    }
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Ionicons
                      name={item.quantity === 1 ? 'trash-outline' : 'remove'}
                      size={15}
                      color={item.quantity === 1 ? '#FF5B64' : '#FFF0CC'}
                    />
                  </TouchableOpacity>

                  <Text style={styles.qtyText}>{item.quantity}</Text>

                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() =>
                      dispatch(
                        updateQuantity({
                          lineKey: cartLineKey(item),
                          quantity: item.quantity + 1,
                        })
                      )
                    }
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Ionicons name="add" size={15} color="#FFF0CC" />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>

        {/* Promo Voucher Box */}
        <View style={styles.promoCard}>
          <View style={styles.promoHeader}>
            <Ionicons name="ticket-outline" size={18} color="#F5C66B" />
            <Text style={styles.promoTitle}>VOUCHER & PROMO CODE</Text>
          </View>

          {activePromo ? (
            <View style={styles.promoActiveBanner}>
              <View style={styles.promoActiveLeft}>
                <Ionicons name="checkmark-circle" size={20} color="#4ECA77" />
                <View>
                  <Text style={styles.promoActiveCode}>{activePromo.code} APPLIED</Text>
                  <Text style={styles.promoActiveDesc}>
                    {activePromo.freeDelivery
                      ? 'Free Delivery Applied'
                      : `You saved Rs. ${activePromo.discount.toLocaleString('en-PK')}!`}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => dispatch(clearPromo())}>
                <Ionicons name="close-circle" size={22} color="#FF5B64" />
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              <View style={styles.promoInputRow}>
                <TextInput
                  style={styles.promoInput}
                  placeholder="Enter your coupon code"
                  placeholderTextColor="#736550"
                  value={promoInput}
                  onChangeText={(val) => setPromoInput(val.toUpperCase())}
                  autoCapitalize="characters"
                />
                <TouchableOpacity
                  style={styles.promoApplyBtn}
                  onPress={handleApplyPromo}
                  disabled={promoLoading || !promoInput.trim()}
                >
                  {promoLoading ? (
                    <ActivityIndicator size="small" color="#0A0907" />
                  ) : (
                    <Text style={styles.promoApplyText}>Apply</Text>
                  )}
                </TouchableOpacity>
              </View>

              {promoError && (
                <Text style={styles.promoErrorText}>{promoError}</Text>
              )}


            </View>
          )}
        </View>

        {/* Bill Summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Bill Breakdown</Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Items Subtotal</Text>
            <Text style={styles.summaryValue}>Rs. {subtotal.toLocaleString('en-PK')}</Text>
          </View>

          {discountAmount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: '#4ECA77' }]}>Promo Discount</Text>
              <Text style={[styles.summaryValue, { color: '#4ECA77' }]}>
                - Rs. {discountAmount.toLocaleString('en-PK')}
              </Text>
            </View>
          )}

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              Delivery Fee {isPickup ? '(Pickup)' : ''}
            </Text>
            <Text style={styles.summaryValue}>
              {deliveryFee===null?'Calculated at checkout':deliveryFee===0?'FREE':`Rs. ${deliveryFee}`}
            </Text>
          </View>

          {!isPickup && typeof freeThreshold==='number' && subtotal < freeThreshold && !activePromo?.freeDelivery && (!restaurantSettings?.maxOrderAmount || freeThreshold<=restaurantSettings.maxOrderAmount) && (
            <Text style={styles.freeDeliveryTip}>
              Add Rs. {Math.max(0,(freeThreshold??0)-subtotal).toLocaleString('en-PK')} more for FREE Delivery!
            </Text>
          )}

          <View style={styles.divider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{quote?'Total Payable':'Estimated Total'}</Text>
            <Text style={styles.totalValue}>{grandTotal===null?'Calculated at checkout':'Rs. '+(grandTotal??0).toLocaleString('en-PK')}</Text>
          </View>
        </View>

        {restaurantSettings && typeof restaurantSettings.minOrderAmount==='number' && <Text style={{color:'#AD9E81',paddingHorizontal:20,paddingBottom:12}}>Minimum order: Rs. {restaurantSettings.minOrderAmount.toLocaleString('en-PK')}{restaurantSettings.maxOrderAmount?' / Maximum: Rs. '+restaurantSettings.maxOrderAmount.toLocaleString('en-PK'):''}. Delivery rules use the item subtotal before coupons.</Text>}
        {/* Checkout CTA */}
        <TouchableOpacity
          style={styles.checkoutBtn}
          accessibilityRole="button" accessibilityLabel="Proceed to checkout"
          activeOpacity={0.85}
          onPress={handleProceedToCheckout}
        >
          <View style={styles.checkoutBtnLeft}>
            <Text style={styles.checkoutBtnPrice}>{grandTotal===null?'Review total at checkout':'Rs. '+grandTotal.toLocaleString('en-PK')}</Text>
            <Text style={styles.checkoutBtnSubtitle}>Tap to configure delivery & pay</Text>
          </View>

          <View style={styles.checkoutBtnRight}>
            <Text style={styles.checkoutBtnText}>Checkout</Text>
            <Ionicons name="arrow-forward" size={18} color="#0A0907" />
          </View>
        </TouchableOpacity>
      </ScrollView>

      {/* MODAL 1: AUTHENTICATION REQUIRED (LOGIN GATE) */}
      <Modal
        visible={showAuthModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAuthModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.authModalCard}>
            <View style={styles.lockIconCircle}>
              <Ionicons name="lock-closed" size={30} color="#F5C66B" />
            </View>

            <Text style={styles.authModalTitle}>Login Required</Text>
            <Text style={styles.authModalSubtitle}>
              To ensure order authenticity and deliver your order, you must sign in or register before placing an order.
            </Text>

            <TouchableOpacity
              style={styles.authModalPrimaryBtn}
              activeOpacity={0.85}
              onPress={() => {
                setShowAuthModal(false);
                router.push('/login?redirect=/cart');
              }}
            >
              <Text style={styles.authModalPrimaryText}>Sign In / Create Account</Text>
              <Ionicons name="arrow-forward" size={16} color="#0A0907" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.authModalCancelBtn}
              onPress={() => setShowAuthModal(false)}
            >
              <Text style={styles.authModalCancelText}>Cancel & Continue Browsing</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL 2: ROYAL CHECKOUT & STRIPE PAYMENT SHEET */}
      <Modal
        visible={showCheckoutModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => { if (!isProcessing) setShowCheckoutModal(false); }}
      >
        <SafeAreaProvider>
        <SafeAreaView style={styles.checkoutSheet} edges={['top', 'bottom', 'left', 'right']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <StatusBar barStyle="light-content" />

          {/* Header */}
          <View style={styles.sheetHeader}>
            <View>
              <Text style={styles.sheetEyebrow}>SECURE CHECKOUT</Text>
              <Text style={styles.sheetTitle}>Payment & Delivery</Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowCheckoutModal(false)}
              disabled={isProcessing || quoteLoading}
            >
              <Ionicons name="close-circle" size={28} color="#8A806E" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.sheetContent}>
            {(checkoutError || quoteError) && (
              <View style={styles.sheetErrorBanner}>
                <Ionicons name="alert-circle" size={16} color="#FF5B64" />
                <Text style={styles.sheetErrorText}>{checkoutError || quoteError}</Text>
              </View>
            )}

            {quoteError && <TouchableOpacity accessibilityRole="button" onPress={()=>{setCheckoutError(null);setQuoteRefresh(value=>value+1);}} style={{padding:12}}><Text style={{color:'#F5C66B'}}>Retry confirmed total</Text></TouchableOpacity>}
            {/* ORDER TYPE TOGGLE */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeader}>1. ORDER FULFILLMENT</Text>
              <View style={styles.orderTypeToggle}>
                <TouchableOpacity
                  style={[
                    styles.orderTypeBtn,
                    orderType === 'Delivery' && styles.orderTypeBtnActive,
                  ]}
                  onPress={() => setOrderType('Delivery')}
                >
                  <Ionicons
                    name="bicycle"
                    size={18}
                    color={orderType === 'Delivery' ? '#0A0907' : '#F5C66B'}
                  />
                  <Text
                    style={[
                      styles.orderTypeBtnText,
                      orderType === 'Delivery' && styles.orderTypeBtnTextActive,
                    ]}
                  >
                    Home Delivery
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.orderTypeBtn,
                    orderType === 'Pickup' && styles.orderTypeBtnActive,
                  ]}
                  onPress={() => setOrderType('Pickup')}
                >
                  <Ionicons
                    name="storefront-outline"
                    size={18}
                    color={orderType === 'Pickup' ? '#0A0907' : '#F5C66B'}
                  />
                  <Text
                    style={[
                      styles.orderTypeBtnText,
                      orderType === 'Pickup' && styles.orderTypeBtnTextActive,
                    ]}
                  >
                    Self-Pickup (Free)
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Delivery Details or Pickup Instructions */}
              {orderType === 'Delivery' ? (
                <>
                  {/* Saved addresses picker if available */}
                  {currentUser?.savedAddresses && currentUser.savedAddresses.length > 0 && (
                    <View style={styles.savedAddressesContainer}>
                      <Text style={styles.savedAddressesLabel}>QUICK SELECT SAVED ADDRESS:</Text>
                      <View style={styles.savedAddressesRow}>
                        {currentUser.savedAddresses.map((sa, sIdx) => (
                          <TouchableOpacity
                            key={sIdx}
                            style={[
                              styles.savedAddressChip,
                              address === sa.address && styles.savedAddressChipActive,
                            ]}
                            onPress={() => setAddress(sa.address)}
                          >
                            <Ionicons
                              name="location-sharp"
                              size={12}
                              color={address === sa.address ? '#0A0907' : '#F5C66B'}
                            />
                            <Text
                              style={[
                                styles.savedAddressChipText,
                                address === sa.address && styles.savedAddressChipTextActive,
                              ]}
                            >
                              {sa.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>DELIVERY ADDRESS *</Text>
                    <TextInput
                      style={styles.sheetInput}
                      value={address}
                      onChangeText={setAddress}
                      placeholder="Street address, building, floor/flat #"
                      placeholderTextColor="#736550"
                    />
                  </View>
                </>
              ) : (
                <View style={styles.pickupInfoCard}>
                  <Ionicons name="location" size={20} color="#F5C66B" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickupBranchTitle}>{restaurantSettings?.restaurantName || 'Pickup counter'}</Text>
                    <Text style={styles.pickupBranchAddress}>
                      {quote?.pickupAddress || restaurantSettings?.address || 'Pickup address is not configured'}
                    </Text>
                    <Text style={styles.pickupBranchNote}>{restaurantSettings?.openingHours || 'Confirm collection time with the restaurant'}</Text>
                  </View>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>CONTACT PHONE NUMBER *</Text>
                <TextInput
                  style={styles.sheetInput}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="e.g. 0300 1234567"
                  placeholderTextColor="#736550"
                  keyboardType="phone-pad"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>SPECIAL KITCHEN / DELIVERY NOTES</Text>
                <TextInput
                  style={[styles.sheetInput, { height: 60, textAlignVertical: 'top' }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="e.g. Extra cutlery, ring doorbell twice..."
                  placeholderTextColor="#736550"
                  multiline
                />
              </View>
            </View>

            {/* Payment Method Selector */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeader}>2. SELECT PAYMENT METHOD</Text>

              {/* Stripe Card Option */}
              <TouchableOpacity
                style={[
                  styles.paymentOption,
                  paymentMethod === 'Stripe / Card' && styles.paymentOptionActive,
                ]}
                onPress={() => setPaymentMethod('Stripe / Card')}
              >
                <View style={styles.paymentLeft}>
                  <Ionicons
                    name={paymentMethod === 'Stripe / Card' ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color="#F5C66B"
                  />
                  <View>
                    <View style={styles.paymentBadgeRow}>
                      <Text style={styles.paymentTitle}>Credit / Debit Card</Text>
                      <View style={styles.stripeBadge}>
                        <Text style={styles.stripeBadgeText}>STRIPE</Text>
                      </View>
                    </View>
                    <Text style={styles.paymentSub}>Secure in-app card payment</Text>
                  </View>
                </View>

                <View style={styles.cardIconsRow}>
                  <Ionicons name="card" size={20} color="#F5C66B" />
                </View>
              </TouchableOpacity>

              {/* Cash On Delivery Option */}
              <TouchableOpacity
                style={[
                  styles.paymentOption,
                  paymentMethod === 'Cash on Delivery' && styles.paymentOptionActive,
                ]}
                onPress={() => setPaymentMethod('Cash on Delivery')}
              >
                <View style={styles.paymentLeft}>
                  <Ionicons
                    name={paymentMethod === 'Cash on Delivery' ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color="#F5C66B"
                  />
                  <View>
                    <Text style={styles.paymentTitle}>
                      {orderType === 'Pickup' ? 'Pay at Counter (Cash/POS)' : 'Cash on Delivery'}
                    </Text>
                    <Text style={styles.paymentSub}>
                      {orderType === 'Pickup'
                        ? 'Pay when you collect your order'
                        : 'Pay in cash when your order is delivered'}
                    </Text>
                  </View>
                </View>

                <Ionicons name="cash-outline" size={20} color="#F5C66B" />
              </TouchableOpacity>
            </View>

            {paymentMethod === 'Stripe / Card' && <View style={styles.cardFormContainer}>
              <View style={styles.cardFormHeader}><Ionicons name="lock-closed-outline" size={20} color="#F5C66B" /><Text style={styles.cardFormTitle}>SECURE IN-APP PAYMENT</Text></View>
              <Text style={styles.testCardNoticeText}>Enter card details in the secure payment panel inside the mobile app. Your order is confirmed after payment is verified. Cancelling keeps your cart saved.</Text>
            </View>}

            {/* Final Pay Button */}
            <TouchableOpacity
              style={styles.payNowBtn}
              activeOpacity={0.85}
              disabled={isProcessing || !quote}
              onPress={handleConfirmOrder}
            >
              {isProcessing || quoteLoading ? (
                <View style={styles.processingRow}>
                  <ActivityIndicator color="#0A0907" size="small" />
                  <Text style={styles.payNowBtnText}>{quoteLoading ? 'Confirming total...' : 'Processing Payment...'}</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.payNowBtnText}>
                    {paymentMethod === 'Stripe / Card'
                      ? `Pay Rs. ${(grandTotal??0).toLocaleString('en-PK')} securely`
                      : `Confirm Order • Rs. ${(grandTotal??0).toLocaleString('en-PK')}`}
                  </Text>
                  <Ionicons name="lock-closed" size={16} color="#0A0907" />
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
        </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0907',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  eyebrow: {
    color: '#F5C66B',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  title: {
    color: '#FFF0CC',
    fontSize: 22,
    fontWeight: '800',
  },
  clearText: {
    color: '#FF5B64',
    fontSize: 12.5,
    fontWeight: '600',
  },
  itemList: {
    gap: 12,
    marginBottom: 16,
  },
  cartCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15110A',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#2F2615',
  },
  dishImage: {
    width: 68,
    height: 68,
    borderRadius: 10,
    backgroundColor: '#1E1910',
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  dishName: {
    color: '#FFF0CC',
    fontSize: 14.5,
    fontWeight: '700',
  },
  variantBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(245, 198, 107, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 3,
  },
  variantBadgeText: {
    color: '#F5C66B',
    fontSize: 10,
    fontWeight: '700',
  },
  addonsList: {
    marginTop: 2,
  },
  addonText: {
    color: '#A08E73',
    fontSize: 10,
  },
  instructionText: {
    color: '#D4AF37',
    fontSize: 10.5,
    fontStyle: 'italic',
    marginTop: 2,
  },
  itemPrice: {
    color: '#F5C66B',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 4,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1F1A11',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#382D19',
  },
  qtyBtn: {
    padding: 4,
  },
  qtyText: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: '700',
    minWidth: 18,
    textAlign: 'center',
  },
  promoCard: {
    backgroundColor: '#15110A',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2F2615',
    marginBottom: 16,
  },
  promoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  promoTitle: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  promoInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  promoInput: {
    flex: 1,
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#382D19',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: '700',
  },
  promoApplyBtn: {
    backgroundColor: '#F5C66B',
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  promoApplyText: {
    color: '#0A0907',
    fontSize: 13,
    fontWeight: '800',
  },
  promoErrorText: {
    color: '#FF5B64',
    fontSize: 11,
    marginTop: 6,
  },
  promoChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  promoChip: {
    backgroundColor: 'rgba(245, 198, 107, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 198, 107, 0.3)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  promoChipText: {
    color: '#F5C66B',
    fontSize: 10,
    fontWeight: '700',
  },
  promoActiveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(78, 202, 119, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(78, 202, 119, 0.4)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  promoActiveLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  promoActiveCode: {
    color: '#4ECA77',
    fontSize: 13,
    fontWeight: '800',
  },
  promoActiveDesc: {
    color: '#D0E9D4',
    fontSize: 11,
    marginTop: 2,
  },
  summaryCard: {
    backgroundColor: '#15110A',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2F2615',
    marginBottom: 16,
  },
  summaryTitle: {
    color: '#FFF0CC',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    color: '#8A806E',
    fontSize: 13,
  },
  summaryValue: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: '600',
  },
  freeDeliveryTip: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
    marginBottom: 6,
  },
  divider: {
    height: 1,
    backgroundColor: '#282114',
    marginVertical: 10,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    color: '#FFF0CC',
    fontSize: 15,
    fontWeight: '800',
  },
  totalValue: {
    color: '#F5C66B',
    fontSize: 18,
    fontWeight: '900',
  },
  checkoutBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F5C66B',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    marginBottom: 10,
  },
  checkoutBtnLeft: {},
  checkoutBtnPrice: {
    color: '#0A0907',
    fontSize: 16,
    fontWeight: '900',
  },
  checkoutBtnSubtitle: {
    color: '#3D311A',
    fontSize: 10.5,
    fontWeight: '600',
  },
  checkoutBtnRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkoutBtnText: {
    color: '#0A0907',
    fontSize: 15,
    fontWeight: '800',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#0A0907',
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1E1910',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3D311A',
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#FFF0CC',
    fontSize: 20,
    fontWeight: '800',
  },
  emptySubtitle: {
    color: '#8A806E',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    maxWidth: '80%',
  },
  actionButton: {
    backgroundColor: '#F5C66B',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  actionButtonText: {
    color: '#0A0907',
    fontSize: 14,
    fontWeight: '800',
  },
  successCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#F5C66B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  successTitle: {
    color: '#FFF0CC',
    fontSize: 22,
    fontWeight: '900',
  },
  orderIdBadge: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    backgroundColor: '#1F1A11',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3D311A',
    marginTop: 8,
    marginBottom: 14,
  },
  receiptBox: {
    width: '100%',
    backgroundColor: '#15110A',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2F2615',
    gap: 10,
    marginBottom: 14,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptLabel: {
    color: '#8A806E',
    fontSize: 12.5,
  },
  receiptValue: {
    color: '#FFF0CC',
    fontSize: 12.5,
    maxWidth: '60%',
    textAlign: 'right',
  },
  receiptValueBold: {
    color: '#F5C66B',
    fontSize: 15,
    fontWeight: '800',
  },
  paidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#4ECA77',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  paidText: {
    color: '#0A0907',
    fontSize: 10.5,
    fontWeight: '800',
  },
  typeBadge: {
    backgroundColor: 'rgba(245, 198, 107, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(245, 198, 107, 0.3)',
  },
  typeBadgeText: {
    color: '#F5C66B',
    fontSize: 10.5,
    fontWeight: '800',
  },
  successSubtitle: {
    color: '#8A806E',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 18,
  },
  trackOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F5C66B',
    width: '100%',
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  trackOrderBtnText: {
    color: '#0A0907',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryHomeBtn: {
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#3D311A',
    width: '100%',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryHomeBtnText: {
    color: '#FFF0CC',
    fontSize: 13.5,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  authModalCard: {
    backgroundColor: '#15110A',
    borderRadius: 18,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3D311A',
  },
  lockIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#201A10',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3D311A',
    marginBottom: 14,
  },
  authModalTitle: {
    color: '#FFF0CC',
    fontSize: 20,
    fontWeight: '800',
  },
  authModalSubtitle: {
    color: '#8A806E',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 18,
  },
  authModalPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F5C66B',
    width: '100%',
    paddingVertical: 13,
    borderRadius: 12,
    marginBottom: 10,
  },
  authModalPrimaryText: {
    color: '#0A0907',
    fontSize: 14,
    fontWeight: '800',
  },
  authModalCancelBtn: {
    paddingVertical: 8,
  },
  authModalCancelText: {
    color: '#8A806E',
    fontSize: 12.5,
  },
  checkoutSheet: {
    flex: 1,
    backgroundColor: '#0A0907',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#282114',
  },
  sheetEyebrow: {
    color: '#F5C66B',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  sheetTitle: {
    color: '#FFF0CC',
    fontSize: 20,
    fontWeight: '800',
  },
  sheetContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  sheetErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#3D1518',
    borderWidth: 1,
    borderColor: '#7A2228',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sheetErrorText: {
    color: '#FFB8BC',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  sectionCard: {
    backgroundColor: '#15110A',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2F2615',
    gap: 12,
  },
  sectionHeader: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  orderTypeToggle: {
    flexDirection: 'row',
    backgroundColor: '#1E1910',
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: '#382D19',
    gap: 6,
  },
  orderTypeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 8,
  },
  orderTypeBtnActive: {
    backgroundColor: '#F5C66B',
  },
  orderTypeBtnText: {
    color: '#A08E73',
    fontSize: 12.5,
    fontWeight: '700',
  },
  orderTypeBtnTextActive: {
    color: '#0A0907',
  },
  savedAddressesContainer: {
    gap: 6,
  },
  savedAddressesLabel: {
    color: '#8A806E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  savedAddressesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  savedAddressChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#382D19',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  savedAddressChipActive: {
    backgroundColor: '#F5C66B',
    borderColor: '#F5C66B',
  },
  savedAddressChipText: {
    color: '#FFF0CC',
    fontSize: 11.5,
    fontWeight: '700',
  },
  savedAddressChipTextActive: {
    color: '#0A0907',
  },
  pickupInfoCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: 'rgba(245, 198, 107, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245, 198, 107, 0.25)',
    borderRadius: 10,
    padding: 12,
  },
  pickupBranchTitle: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: '700',
  },
  pickupBranchAddress: {
    color: '#8A806E',
    fontSize: 11.5,
    marginTop: 2,
  },
  pickupBranchNote: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    color: '#8A806E',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  sheetInput: {
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#382D19',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFF0CC',
    fontSize: 13.5,
  },
  paymentOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#382D19',
    borderRadius: 12,
    padding: 12,
  },
  paymentOptionActive: {
    borderColor: '#F5C66B',
    backgroundColor: '#241D12',
  },
  paymentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paymentBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paymentTitle: {
    color: '#FFF0CC',
    fontSize: 13.5,
    fontWeight: '700',
  },
  stripeBadge: {
    backgroundColor: '#6772E5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  stripeBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800',
  },
  paymentSub: {
    color: '#8A806E',
    fontSize: 11,
    marginTop: 2,
  },
  cardIconsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  cardFormContainer: {
    backgroundColor: '#16130B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#3D311A',
    gap: 12,
  },
  cardFormHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#282114',
    paddingBottom: 8,
  },
  cardFormTitle: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  cardInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#382D19',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  cardFieldInput: {
    flex: 1,
    color: '#FFF0CC',
    fontSize: 13.5,
    padding: 0,
  },
  testCardNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(245, 198, 107, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245, 198, 107, 0.25)',
    borderRadius: 8,
    padding: 10,
    marginTop: 4,
  },
  testCardNoticeText: {
    flex: 1,
    color: '#F5C66B',
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
  },
  stripeBox: {
    backgroundColor: '#16130B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#3D311A',
    gap: 12,
  },
  stripeBoxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#282114',
    paddingBottom: 8,
  },
  stripeBoxTitle: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  secureCheckoutMessage: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  secureCheckoutText: {
    flex: 1,
    color: '#A89A7C',
    fontSize: 13,
    lineHeight: 19,
  },
  payNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F5C66B',
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 6,
  },
  processingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  payNowBtnText: {
    color: '#0A0907',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
