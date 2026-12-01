import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppDispatch, useAppSelector } from '../store';
import { selectIsAuthenticated } from '../store/slices/authSlice';
import { addToCart } from '../store/slices/cartSlice';
import { payForOrder } from '../services/mobilePayment';
import { api, getAuthToken } from '../services/api';
import { displayOrderStatus, getPaymentMethodLabel, isOrderActive, isOrderPaid } from '../utils/orderStatus';

export default function OrdersScreen() {
  const sessionKey = useAppSelector(state => state.auth.token || 'guest');
  return <OrdersContent key={sessionKey} />;
}

function OrdersContent() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const sessionToken = useAppSelector(state => state.auth.token);

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(isAuthenticated);
  const [fetchError, setFetchError] = useState('');
  const [payingOrder, setPayingOrder] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'completed'>('all');

  const fetchOrders = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await api.get('/orders/my-orders');
      if (getAuthToken() !== sessionToken) return;
      setFetchError('');
      if (res.data?.data) {
        setOrders(res.data.data);
      }
    } catch (err: any) {
      if (getAuthToken() === sessionToken) setFetchError(err.message || 'Could not load your orders. Please refresh.');
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    void api.get('/orders/my-orders').then(res => { if (active && getAuthToken() === sessionToken) setOrders(res.data?.data || []); }).catch(error => { if (active && getAuthToken() === sessionToken) setFetchError(error.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isAuthenticated, sessionToken]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  };

  const resumePayment = async (orderId: string) => {
    if (payingOrder) return; setPayingOrder(orderId); setFetchError('');
    try {
      const checkout = await payForOrder(orderId);
      if (getAuthToken() !== sessionToken) return;
      if (checkout.paid) {
        await fetchOrders();
        if (checkout.paymentIntentId && getAuthToken() === sessionToken) router.push({ pathname: '/payment-result', params: { intent_id: checkout.paymentIntentId, order_id: orderId } });
      } else if (checkout.cancelled) setFetchError('Payment cancelled. Your order is unpaid; you can resume it here.');
    } catch (error) { if (getAuthToken() === sessionToken) setFetchError(error instanceof Error ? error.message : 'Could not open payment.'); }
    finally { setPayingOrder(null); }
  };

  const handleReorder = (order: any) => {
    order.items?.forEach((item: any) => {
      const dishObj =
        typeof item.dish === 'object' && item.dish !== null
          ? item.dish
          : {
              _id: item.dish || item._id,
              id: item.dish || item._id,
              name: item.name,
              price: item.price,
              image: item.image,
              rating: 4.8,
              category: 'Delicacy',
              description: '',
            };

      dispatch(
        addToCart({
          dish: dishObj,
          quantity: item.quantity || 1,
          selectedVariant: item.selectedVariant,
          selectedAddons: item.selectedAddons || [],
          instructions: item.instructions || '',
        })
      );
    });
    router.push('/cart');
  };

  const filteredOrders = orders.filter((ord) => {
    if (activeTab === 'active') return isOrderActive(ord.status);
    if (activeTab === 'completed') return ord.status === 'Delivered' || ord.status === 'Cancelled' || ord.status === 'Rejected';
    return true;
  });

  const activeCount = orders.filter((ord) => isOrderActive(ord.status)).length;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Screen Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>YOUR DINING HISTORY</Text>
          <Text style={styles.title}>My Orders</Text>
        </View>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={onRefresh}
          disabled={loading || refreshing}
        >
          <Ionicons
            name="refresh"
            size={18}
            color="#F5C66B"
            style={refreshing ? { transform: [{ rotate: '45deg' }] } : undefined}
          />
        </TouchableOpacity>
      </View>

      {!!fetchError && <Text accessibilityRole="alert" style={{ color: '#FF8A91', padding: 16 }}>{fetchError}</Text>}
      {!isAuthenticated ? (
        <View style={styles.guestCenter}>
          <View style={styles.guestIconCircle}>
            <Ionicons name="receipt-outline" size={42} color="#F5C66B" />
          </View>
          <Text style={styles.guestTitle}>Sign in to view orders</Text>
          <Text style={styles.guestSub}>
            Track your ongoing kitchen preparations, live courier delivery, and view past dining receipts.
          </Text>
          <TouchableOpacity
            style={styles.signInBtn}
            onPress={() => router.push('/login?redirect=/orders')}
          >
            <Text style={styles.signInBtnText}>Sign In to Account</Text>
            <Ionicons name="arrow-forward" size={16} color="#0A0907" />
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* Tabs Filter */}
          <View style={styles.tabsRow}>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'all' && styles.tabBtnActive]}
              onPress={() => setActiveTab('all')}
            >
              <Text style={[styles.tabText, activeTab === 'all' && styles.tabTextActive]}>
                All Orders ({orders.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'active' && styles.tabBtnActive]}
              onPress={() => setActiveTab('active')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={[styles.tabText, activeTab === 'active' && styles.tabTextActive]}>
                  Active
                </Text>
                {activeCount > 0 && (
                  <View style={styles.activeDotBadge}>
                    <Text style={styles.activeDotText}>{activeCount}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'completed' && styles.tabBtnActive]}
              onPress={() => setActiveTab('completed')}
            >
              <Text style={[styles.tabText, activeTab === 'completed' && styles.tabTextActive]}>
                Completed
              </Text>
            </TouchableOpacity>
          </View>

          {/* Orders Content */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F5C66B" />
            }
          >
            {loading && orders.length === 0 ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#F5C66B" />
                <Text style={styles.loadingText}>Fetching your orders...</Text>
              </View>
            ) : filteredOrders.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="receipt-outline" size={44} color="#382D19" />
                <Text style={styles.emptyTitle}>
                  {activeTab === 'active'
                    ? 'No Active Orders'
                    : activeTab === 'completed'
                    ? 'No Completed Orders'
                    : 'No Orders Yet'}
                </Text>
                <Text style={styles.emptySub}>
                  {activeTab === 'active'
                    ? 'You have no orders currently in kitchen or delivery.'
                    : 'Craving something delicious? Explore our menu and place your feast!'}
                </Text>
                <TouchableOpacity
                  style={styles.exploreBtn}
                  onPress={() => router.push('/menu')}
                >
                  <Text style={styles.exploreBtnText}>Explore Chef Menu</Text>
                  <Ionicons name="restaurant-outline" size={16} color="#0A0907" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.ordersList}>
                {filteredOrders.map((ord) => {
                  const orderId = ord._id || ord.id;
                  const isDelivered = ord.status === 'Delivered';
                  const isCancelled = ord.status === 'Cancelled' || ord.status === 'Rejected';
                  const paid = isOrderPaid(ord);

                  return (
                    <View key={orderId} style={styles.orderCard}>
                      {!paid && !isCancelled && !isDelivered && ord.paymentMethod === 'Stripe / Card' && <TouchableOpacity disabled={Boolean(payingOrder)} onPress={() => void resumePayment(String(orderId))} style={{ padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#67502B', borderRadius: 12 }}><Text style={{ color: '#F5C66B', fontWeight: '700' }}>{payingOrder === String(orderId) ? 'Opening secure checkout...' : 'Resume secure payment'}</Text></TouchableOpacity>}
                      <View style={styles.cardHeader}>
                        <View>
                          <Text style={styles.orderNumber}>
                            ORDER #{String(orderId).slice(-8).toUpperCase()}
                          </Text>
                          <Text style={styles.orderDate}>
                            {new Date(ord.createdAt).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}{' '}
                            • {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.statusBadge,
                            isDelivered
                              ? styles.badgeDelivered
                              : isCancelled
                              ? styles.badgeCancelled
                              : styles.badgeActive,
                          ]}
                        >
                          <Ionicons
                            name={
                              isDelivered
                                ? 'checkmark-circle'
                                : isCancelled
                                ? 'close-circle'
                                : 'time'
                            }
                            size={12}
                            color={isDelivered ? '#4ECA77' : isCancelled ? '#FF5B64' : '#F5C66B'}
                          />
                          <Text
                            style={[
                              styles.statusText,
                              isDelivered
                                ? styles.statusTextDelivered
                                : isCancelled
                                ? styles.statusTextCancelled
                                : styles.statusTextActive,
                            ]}
                          >
                            {displayOrderStatus(ord.status)}
                          </Text>
                        </View>
                      </View>

                      {/* Fulfillment & Address */}
                      <View style={styles.fulfillmentRow}>
                        <View style={styles.typeTag}>
                          <Ionicons
                            name={ord.orderType === 'Pickup' ? 'storefront-outline' : 'bicycle-outline'}
                            size={13}
                            color="#F5C66B"
                          />
                          <Text style={styles.typeTagText}>
                            {ord.orderType === 'Pickup' ? 'Self-Pickup' : 'Home Delivery'}
                          </Text>
                        </View>

                        <View style={[styles.paidTag, paid ? styles.paidTagDone : styles.paidTagPending]}>
                          <Ionicons
                            name={paid ? 'checkmark-circle' : 'time-outline'}
                            size={12}
                            color={paid ? '#4ECA77' : '#FFA726'}
                          />
                          <Text style={[styles.paidTagText, { color: paid ? '#4ECA77' : '#FFA726' }]}>
                            {paid ? `Paid (${getPaymentMethodLabel(ord.paymentMethod)})` : 'Payment Pending'}
                          </Text>
                        </View>
                      </View>

                      {/* Items Preview */}
                      <View style={styles.itemsBox}>
                        {(ord.items || []).map((i: any, idx: number) => (
                          <View key={idx} style={styles.itemLine}>
                            <Text style={styles.itemQty}>{i.quantity}x</Text>
                            <Text style={styles.itemName} numberOfLines={1}>
                              {i.name}
                              {i.selectedVariant ? ` (${i.selectedVariant.name})` : ''}
                            </Text>
                            <Text style={styles.itemPrice}>
                              Rs. {((i.price || 0) * (i.quantity || 1)).toLocaleString()}
                            </Text>
                          </View>
                        ))}
                      </View>

                      {/* Footer: Grand Total & Action Buttons */}
                      <View style={styles.cardFooter}>
                        <View>
                          <Text style={styles.totalLabel}>TOTAL AMOUNT</Text>
                          <Text style={styles.totalVal}>
                            Rs. {ord.grandTotal?.toLocaleString('en-PK')}
                          </Text>
                        </View>

                        <View style={styles.actionsGroup}>
                          <TouchableOpacity
                            style={styles.trackBtn}
                            onPress={() =>
                              router.push({
                                pathname: '/order-track' as any,
                                params: { orderId: String(orderId) },
                              })
                            }
                          >
                            <Ionicons name="navigate-outline" size={14} color="#0A0907" />
                            <Text style={styles.trackBtnText}>Track Order</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.reorderBtn}
                            onPress={() => handleReorder(ord)}
                          >
                            <Ionicons name="repeat-outline" size={14} color="#F5C66B" />
                            <Text style={styles.reorderBtnText}>Re-Order</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </>
      )}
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E1910',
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
    fontWeight: '900',
    marginTop: 2,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#382D19',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  guestIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#382D19',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  guestTitle: {
    color: '#FFF0CC',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  guestSub: {
    color: '#8A806E',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 10,
  },
  signInBtnText: {
    color: '#0A0907',
    fontSize: 14,
    fontWeight: '800',
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#18140C',
  },
  tabBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#16120B',
    borderWidth: 1,
    borderColor: '#2B2314',
  },
  tabBtnActive: {
    backgroundColor: '#261F12',
    borderColor: '#F5C66B',
  },
  tabText: {
    color: '#8A806E',
    fontSize: 12.5,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#F5C66B',
    fontWeight: '700',
  },
  activeDotBadge: {
    backgroundColor: '#F5C66B',
    borderRadius: 9,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  activeDotText: {
    color: '#0A0907',
    fontSize: 10,
    fontWeight: '900',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  loadingText: {
    color: '#A89A7C',
    fontSize: 13,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    color: '#FFF0CC',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 14,
  },
  emptySub: {
    color: '#8A806E',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 20,
  },
  exploreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  exploreBtnText: {
    color: '#0A0907',
    fontSize: 13.5,
    fontWeight: '800',
  },
  ordersList: {
    gap: 14,
  },
  orderCard: {
    backgroundColor: '#15110A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2B2314',
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: '#221B10',
    paddingBottom: 10,
  },
  orderNumber: {
    color: '#FFF0CC',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  orderDate: {
    color: '#8A806E',
    fontSize: 11,
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  badgeActive: {
    backgroundColor: 'rgba(245, 198, 107, 0.1)',
    borderColor: 'rgba(245, 198, 107, 0.3)',
  },
  badgeDelivered: {
    backgroundColor: 'rgba(78, 202, 119, 0.1)',
    borderColor: 'rgba(78, 202, 119, 0.3)',
  },
  badgeCancelled: {
    backgroundColor: 'rgba(255, 91, 100, 0.1)',
    borderColor: 'rgba(255, 91, 100, 0.3)',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextActive: {
    color: '#F5C66B',
  },
  statusTextDelivered: {
    color: '#4ECA77',
  },
  statusTextCancelled: {
    color: '#FF5B64',
  },
  fulfillmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 8,
  },
  typeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E1910',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#382D19',
  },
  typeTagText: {
    color: '#FFF0CC',
    fontSize: 11,
    fontWeight: '600',
  },
  paidTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  paidTagDone: {
    backgroundColor: 'rgba(78, 202, 119, 0.08)',
    borderColor: 'rgba(78, 202, 119, 0.25)',
  },
  paidTagPending: {
    backgroundColor: 'rgba(255, 167, 38, 0.08)',
    borderColor: 'rgba(255, 167, 38, 0.25)',
  },
  paidTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  itemsBox: {
    backgroundColor: '#1B160E',
    borderRadius: 8,
    padding: 10,
    gap: 5,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: '#241D12',
  },
  itemLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemQty: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: '700',
    width: 24,
  },
  itemName: {
    flex: 1,
    color: '#E0D4BA',
    fontSize: 12,
  },
  itemPrice: {
    color: '#A89A7C',
    fontSize: 11.5,
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#221B10',
  },
  totalLabel: {
    color: '#736550',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  totalVal: {
    color: '#F5C66B',
    fontSize: 16,
    fontWeight: '900',
    marginTop: 1,
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  trackBtnText: {
    color: '#0A0907',
    fontSize: 11.5,
    fontWeight: '800',
  },
  reorderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#F5C66B',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  reorderBtnText: {
    color: '#F5C66B',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
