import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useAppDispatch, useAppSelector } from '../store';
import {
  fetchOrderById,
  selectOrderError,
  selectOrderLoading,
  selectTrackedOrder,
} from '../store/slices/orderSlice';
import { selectIsAuthenticated } from '../store/slices/authSlice';


import {
  displayOrderStatus,
  getPaymentMethodLabel,
  isOrderPaid,
} from '../utils/orderStatus';



const STATUS_STEPS = [
  {
    key: 'Confirmed',
    title: 'Order Confirmed',
    icon: 'checkmark-circle-outline',
    desc: 'Your order has been placed successfully. Estimated delivery is 30–60 minutes.',
  },
  {
    key: 'Delivered',
    title: 'Delivered Successfully',
    icon: 'gift-outline',
    desc: 'Delivered to your doorstep. Bon appétit!',
  },
];

export default function OrderTrackScreen() {
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const trackedOrder = useAppSelector(selectTrackedOrder);
  const loading = useAppSelector(selectOrderLoading);
  const error = useAppSelector(selectOrderError);

  useEffect(() => {
    if (isAuthenticated && orderId) {
      dispatch(fetchOrderById(orderId));
    }
  }, [dispatch, orderId, isAuthenticated]);

  const handleRefresh = () => {
    if (orderId) {
      dispatch(fetchOrderById(orderId));
    }
  };

  const supportNumber=useAppSelector(state=>state.settings.data?.whatsappNumber);
  const handleWhatsAppSupport = () => {
    if(!supportNumber){router.push('/chat');return;}
    // Open clean WhatsApp chat directly without prefilled rigid text
    const whatsappUrl = `https://wa.me/${supportNumber}`;
    Linking.openURL(whatsappUrl).catch(() => {});
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.centerContainer}>
        <StatusBar barStyle="light-content" />
        <Ionicons name="lock-closed-outline" size={48} color="#F5C66B" />
        <Text style={styles.emptyTitle}>Sign In Required</Text>
        <Text style={styles.emptySubtitle}>Please sign in to track your orders.</Text>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => router.push({ pathname: '/login', params: { redirect: orderId ? '/order-track?orderId=' + encodeURIComponent(orderId) : '/orders' } })}
        >
          <Text style={styles.actionBtnText}>Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading && !trackedOrder) {
    return (
      <View style={styles.centerContainer}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator size="large" color="#F5C66B" />
        <Text style={styles.loadingText}>Fetching Live Order Status...</Text>
      </View>
    );
  }

  if (!trackedOrder || error) {
    return (
      <View style={styles.centerContainer}>
        <StatusBar barStyle="light-content" />
        <Ionicons name="alert-circle-outline" size={48} color="#FF5B64" />
        <Text style={styles.emptyTitle}>Order Not Found</Text>
        <Text style={styles.emptySubtitle}>
          {error || 'We could not locate this order. Please verify your order ID.'}
        </Text>
        <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/profile')}>
          <Text style={styles.actionBtnText}>View My Orders</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Determine active step index
  const getStepIndex = (status: string) => {
    if (status === 'Delivered') return 1;
    return 0;
  };

  const activeStep = getStepIndex(trackedOrder.status);
  const isPickup = trackedOrder.orderType === 'Pickup';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="chevron-back" size={24} color="#FFF0CC" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerEyebrow}>LIVE TRACKING</Text>
          <Text style={styles.headerTitle}>
            #{String(trackedOrder._id || trackedOrder.id).slice(-8).toUpperCase()}
          </Text>
        </View>
        <TouchableOpacity onPress={handleRefresh} disabled={loading}>
          <Ionicons
            name="refresh-circle-outline"
            size={26}
            color={loading ? '#736550' : '#F5C66B'}
          />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Estimated Arrival Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroEyebrow}>
              {isPickup ? 'ESTIMATED PICKUP TIME' : 'ESTIMATED ARRIVAL'}
            </Text>
            <Text style={styles.heroTime}>
              {trackedOrder.status === 'Delivered'
                ? 'Completed'
                : trackedOrder.estimatedTime || '30-60 min'}
            </Text>
            <View style={styles.heroStatusBadge}>
              <View style={styles.pulsingDot} />
              <Text style={styles.heroStatusText}>{displayOrderStatus(trackedOrder.status)}</Text>
            </View>
          </View>
          <View style={styles.heroIconBox}>
            <Ionicons
              name={isPickup ? 'storefront' : 'bicycle'}
              size={36}
              color="#0A0907"
            />
          </View>
        </View>

        {/* In-House Rider Notification Card */}
        {trackedOrder.status !== 'Delivered' && (
          <View style={styles.riderNoticeCard}>
            <View style={styles.riderNoticeHeader}>
              <Ionicons name="bicycle" size={18} color="#F5C66B" />
              <Text style={styles.riderNoticeTitle}>Delivery Update</Text>
            </View>
            <Text style={styles.riderNoticeDesc}>
              Our delivery rider will contact you when your order is on the way. Estimated time is 30–60 minutes.
            </Text>
            <View style={styles.riderPaymentBadge}>
              <Text style={styles.riderPaymentText}>
                {trackedOrder.paymentMethod === 'Cash on Delivery'
                  ? `💵 Cash on Delivery · Payment Pending · Keep Rs. ${trackedOrder.grandTotal?.toLocaleString('en-PK')} ready`
                  : `💳 Card Payment · ${isOrderPaid(trackedOrder) ? 'Paid' : 'Pending'} · Rs. ${trackedOrder.grandTotal?.toLocaleString('en-PK')}`}
              </Text>
            </View>
          </View>
        )}

        {/* Live Stepper */}
        <View style={styles.stepperCard}>
          <Text style={styles.sectionTitle}>PROGRESS TIMELINE</Text>

          <View style={styles.stepsContainer}>
            {STATUS_STEPS.map((step, idx) => {
              const isPassed = idx <= activeStep;
              const isCurrent = idx === activeStep;
              const title =
                isPickup && step.key === 'Delivered' ? 'Collected Successfully' : step.title;
              const desc =
                isPickup && step.key === 'Confirmed'
                  ? 'Your order is confirmed. Please collect it at the restaurant counter in about 15–20 minutes.'
                  : step.desc;

              return (
                <View key={step.key} style={styles.stepRow}>
                  {/* Left Column: Icon & Line */}
                  <View style={styles.stepIndicatorCol}>
                    <View
                      style={[
                        styles.stepCircle,
                        isPassed && styles.stepCirclePassed,
                        isCurrent && styles.stepCircleCurrent,
                      ]}
                    >
                      <Ionicons
                        name={isPassed ? 'checkmark' : (step.icon as any)}
                        size={14}
                        color={isPassed ? '#0A0907' : '#736550'}
                      />
                    </View>
                    {idx < STATUS_STEPS.length - 1 && (
                      <View
                        style={[
                          styles.stepLine,
                          idx < activeStep && styles.stepLinePassed,
                        ]}
                      />
                    )}
                  </View>

                  {/* Right Column: Text details */}
                  <View style={styles.stepDetails}>
                    <Text
                      style={[
                        styles.stepTitle,
                        isPassed && styles.stepTitlePassed,
                        isCurrent && styles.stepTitleCurrent,
                      ]}
                    >
                      {title}
                    </Text>
                    <Text style={styles.stepDesc}>{desc}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Order Items Card */}
        <View style={styles.summaryCard}>
          <Text style={styles.sectionTitle}>ORDER SUMMARY</Text>

          <View style={styles.itemsList}>
            {trackedOrder.items.map((item, idx) => (
              <View key={idx} style={styles.itemRow}>
                <View style={styles.itemQuantityBadge}>
                  <Text style={styles.itemQuantityText}>{item.quantity}x</Text>
                </View>
                <View style={styles.itemMain}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  {item.selectedVariant && (
                    <Text style={styles.itemSubDetail}>
                      Size: {item.selectedVariant.name}
                    </Text>
                  )}
                  {item.selectedAddons && item.selectedAddons.length > 0 && (
                    <Text style={styles.itemSubDetail}>
                      + {item.selectedAddons.map((a) => a.name).join(', ')}
                    </Text>
                  )}
                  {Boolean(item.instructions) && (
                    <Text style={styles.itemInstructions}>
                      Note: &quot;{item.instructions}&quot;
                    </Text>
                  )}
                </View>
                <Text style={styles.itemPrice}>
                  Rs. {(item.price * item.quantity).toLocaleString('en-PK')}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.divider} />

          {/* Pricing Breakdown */}
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Subtotal</Text>
            <Text style={styles.billValue}>
              Rs. {trackedOrder.subtotal?.toLocaleString('en-PK')}
            </Text>
          </View>

          {Boolean(trackedOrder.discount) && (
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { color: '#4ECA77' }]}>
                Discount ({trackedOrder.promoCode || 'PROMO'})
              </Text>
              <Text style={[styles.billValue, { color: '#4ECA77' }]}>
                - Rs. {trackedOrder.discount?.toLocaleString('en-PK')}
              </Text>
            </View>
          )}

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>
              Delivery Fee {isPickup ? '(Pickup)' : ''}
            </Text>
            <Text style={styles.billValue}>
              {trackedOrder.deliveryFee === 0 ? 'FREE' : `Rs. ${trackedOrder.deliveryFee}`}
            </Text>
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Grand Total</Text>
            <Text style={styles.totalValue}>
              Rs. {trackedOrder.grandTotal?.toLocaleString('en-PK')}
            </Text>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.sectionTitle}>PAYMENT</Text>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Method</Text>
            <Text style={styles.billValue}>{getPaymentMethodLabel(trackedOrder.paymentMethod)}</Text>
          </View>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Status</Text>
            <Text style={[styles.billValue, { color: isOrderPaid(trackedOrder) ? '#4ECA77' : '#FFA726' }]}>
              {isOrderPaid(trackedOrder) ? 'Paid' : 'Pending'}
            </Text>
          </View>
        </View>

        {/* Delivery / Pickup Address Details */}
        <View style={styles.summaryCard}>
          <Text style={styles.sectionTitle}>
            {isPickup ? 'PICKUP LOCATION' : 'DELIVERY DESTINATION'}
          </Text>

          <View style={styles.addressRow}>
            <Ionicons
              name={isPickup ? 'storefront-outline' : 'location-outline'}
              size={20}
              color="#F5C66B"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.addressText}>{trackedOrder.deliveryAddress}</Text>
              <Text style={styles.phoneText}>Contact: {trackedOrder.customerPhone}</Text>
              {Boolean(trackedOrder.notes) && (
                <Text style={styles.notesText}>Note: &quot;{trackedOrder.notes}&quot;</Text>
              )}
            </View>
          </View>
        </View>

        {/* Support & Action Buttons */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.whatsappSupportBtn}
            activeOpacity={0.8}
            onPress={handleWhatsAppSupport}
          >
            <Ionicons name="logo-whatsapp" size={19} color="#FFFFFF" />
            <Text style={styles.whatsappSupportBtnText}>WhatsApp Support</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuBtn}
            activeOpacity={0.8}
            onPress={() => router.push('/menu')}
          >
            <Text style={styles.menuBtnText}>Browse Menu</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0907',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#282114',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerEyebrow: {
    color: '#F5C66B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  headerTitle: {
    color: '#FFF0CC',
    fontSize: 15,
    fontWeight: '800',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  heroCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E1910',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#3D311A',
  },
  heroLeft: {
    gap: 4,
  },
  heroEyebrow: {
    color: '#A08E73',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroTime: {
    color: '#FFF0CC',
    fontSize: 26,
    fontWeight: '900',
  },
  heroStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  pulsingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4ECA77',
  },
  heroStatusText: {
    color: '#F5C66B',
    fontSize: 12.5,
    fontWeight: '700',
  },
  heroIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F5C66B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  riderNoticeCard: {
    backgroundColor: '#19150E',
    borderWidth: 1,
    borderColor: '#3D311A',
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  riderNoticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  riderNoticeTitle: {
    color: '#FFF0CC',
    fontSize: 14,
    fontWeight: '700',
  },
  riderNoticeDesc: {
    color: '#C2B69D',
    fontSize: 12.5,
    lineHeight: 18,
  },
  riderPaymentBadge: {
    backgroundColor: '#261F13',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#3D311A',
  },
  riderPaymentText: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: '600',
  },
  stepperCard: {
    backgroundColor: '#15110A',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2F2615',
  },
  sectionTitle: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 14,
  },
  stepsContainer: {
    paddingLeft: 4,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepIndicatorCol: {
    alignItems: 'center',
    width: 24,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#1E1910',
    borderWidth: 1.5,
    borderColor: '#3D311A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepCirclePassed: {
    backgroundColor: '#F5C66B',
    borderColor: '#F5C66B',
  },
  stepCircleCurrent: {
    borderWidth: 2,
    borderColor: '#FFF0CC',
  },
  stepLine: {
    width: 2,
    height: 38,
    backgroundColor: '#282114',
  },
  stepLinePassed: {
    backgroundColor: '#F5C66B',
  },
  stepDetails: {
    flex: 1,
    paddingBottom: 22,
  },
  stepTitle: {
    color: '#736550',
    fontSize: 13.5,
    fontWeight: '700',
  },
  stepTitlePassed: {
    color: '#FFF0CC',
  },
  stepTitleCurrent: {
    color: '#F5C66B',
    fontWeight: '800',
  },
  stepDesc: {
    color: '#8A806E',
    fontSize: 11,
    marginTop: 2,
  },
  summaryCard: {
    backgroundColor: '#15110A',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2F2615',
  },
  itemsList: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  itemQuantityBadge: {
    backgroundColor: 'rgba(245, 198, 107, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  itemQuantityText: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: '800',
  },
  itemMain: {
    flex: 1,
  },
  itemName: {
    color: '#FFF0CC',
    fontSize: 13.5,
    fontWeight: '700',
  },
  itemSubDetail: {
    color: '#A08E73',
    fontSize: 10.5,
    marginTop: 1,
  },
  itemInstructions: {
    color: '#D4AF37',
    fontSize: 10,
    fontStyle: 'italic',
    marginTop: 1,
  },
  itemPrice: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#282114',
    marginVertical: 12,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  billLabel: {
    color: '#8A806E',
    fontSize: 12.5,
  },
  billValue: {
    color: '#FFF0CC',
    fontSize: 12.5,
    fontWeight: '600',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#282114',
  },
  totalLabel: {
    color: '#FFF0CC',
    fontSize: 14,
    fontWeight: '800',
  },
  totalValue: {
    color: '#F5C66B',
    fontSize: 16,
    fontWeight: '900',
  },
  addressRow: {
    flexDirection: 'row',
    gap: 12,
  },
  addressText: {
    color: '#FFF0CC',
    fontSize: 13,
    lineHeight: 18,
  },
  phoneText: {
    color: '#8A806E',
    fontSize: 12,
    marginTop: 4,
  },
  notesText: {
    color: '#F5C66B',
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  whatsappSupportBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#25D366',
    paddingVertical: 13,
    borderRadius: 12,
  },
  whatsappSupportBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  menuBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#3D311A',
    paddingVertical: 13,
    borderRadius: 12,
  },
  menuBtnText: {
    color: '#FFF0CC',
    fontSize: 13.5,
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#0A0907',
  },
  emptyTitle: {
    color: '#FFF0CC',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 12,
  },
  emptySubtitle: {
    color: '#8A806E',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    maxWidth: '80%',
  },
  loadingText: {
    color: '#F5C66B',
    fontSize: 13,
    marginTop: 12,
    fontWeight: '600',
  },
  actionBtn: {
    backgroundColor: '#F5C66B',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnText: {
    color: '#0A0907',
    fontSize: 13.5,
    fontWeight: '800',
  },
  riderCard: {
    backgroundColor: '#1E1910',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#F5C66B40',
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  riderAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F5C66B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderRoleLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#F5C66B',
    letterSpacing: 1,
    marginBottom: 2,
  },
  riderNameText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFF0CC',
  },
  riderPhoneText: {
    fontSize: 12.5,
    color: '#D4C4A8',
    marginTop: 2,
  },
  callRiderBtn: {
    backgroundColor: '#F5C66B',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  callRiderBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0A0907',
  },
  counterReadyCard: {
    backgroundColor: '#102416',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#4ECA7760',
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  counterReadyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#4ECA77',
    marginBottom: 2,
  },
  counterReadySub: {
    fontSize: 12,
    color: '#C4E8CD',
    lineHeight: 16,
  },
});
