import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, AppState, FlatList, Linking, Platform, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { api } from '../services/api';
import { useAppSelector } from '../store';
import { getPushStatus, subscribePushStatus } from '../services/pushStatus';
type Notice = { _id: string; title: string; message: string; couponCode?: string; isRead: boolean; createdAt: string; type: string };
export default function NotificationsScreen() {
 const { token } = useAppSelector(state => state.auth);
 const status = useSyncExternalStore(subscribePushStatus, getPushStatus, getPushStatus);
 const [items, setItems] = useState<Notice[]>([]), [unread, setUnread] = useState(0), [loading, setLoading] = useState(true), [error, setError] = useState('');
 const load = useCallback(async () => {
  try { const result = await api.get<{ data: Notice[]; unreadCount: number }>('/notifications'); setItems(result.data.data); setUnread(result.data.unreadCount); setError(''); }
  catch (e) { setError((e as Error).message); } finally { setLoading(false); }
 }, []);
 useEffect(() => {
  if (!token) return;
  let disposed = false;
  void api.get<{ data: Notice[]; unreadCount: number }>('/notifications').then(result => { if (!disposed) { setItems(result.data.data); setUnread(result.data.unreadCount); } }).catch(e => { if (!disposed) setError(e.message); }).finally(() => { if (!disposed) setLoading(false); });
  const interval = setInterval(() => { void load(); }, 30000);
  const subscription = AppState.addEventListener('change', state => { if (state === 'active') void load(); });
  return () => { disposed = true; clearInterval(interval); subscription.remove(); };
 }, [token, load]);
 const markRead = async (item: Notice) => {
  if (item.isRead) return;
  try { await api.put('/notifications/' + item._id + '/read'); setItems(previous => previous.map(n => n._id === item._id ? { ...n, isRead: true } : n)); setUnread(previous => Math.max(0, previous - 1)); }
  catch (e) { setError((e as Error).message); }
 };
 const markAll = async () => { try { await api.put('/notifications/read-all'); await load(); } catch (e) { setError((e as Error).message); } };
 if (!token) return <View style={styles.empty}><Text style={styles.title}>Your offers, in one place</Text><Text style={styles.muted}>Sign in to view your notifications and personal coupons.</Text><TouchableOpacity onPress={() => router.replace('/login?redirect=/notifications')}><Text style={styles.gold}>Sign in</Text></TouchableOpacity></View>;
 return <View style={styles.root}>
  <FlatList
   data={items} keyExtractor={item => item._id} contentContainerStyle={styles.content}
   refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { setLoading(true); void load(); }} tintColor="#F5C66B" />}
   ListHeaderComponent={<View><View style={styles.top}><View style={styles.grow}><Text style={styles.eyebrow}>A LITTLE SOMETHING FOR YOU</Text><Text style={styles.title}>Offers & notifications</Text><Text style={styles.muted}>{unread} unread / offers, coupons and order updates</Text></View><Ionicons name="notifications-outline" size={27} color="#F5C66B" /></View>
    <View style={styles.settings}><Ionicons name="phone-portrait-outline" color="#F5C66B" size={21} /><View style={styles.grow}><Text style={styles.muted}>{status}</Text>{Platform.OS !== 'web' && <TouchableOpacity onPress={() => void Linking.openSettings()}><Text style={styles.gold}>Notification settings</Text></TouchableOpacity>}</View></View>
    {!!error && <Text style={styles.error}>{error}</Text>}<View style={styles.toolbar}><Text style={styles.sectionTitle}>Your inbox</Text><TouchableOpacity onPress={() => void markAll()} disabled={!unread}><Text style={[styles.gold, !unread && { opacity: 0.4 }]}>Mark all read</Text></TouchableOpacity></View>
   </View>}
   ListEmptyComponent={<View style={styles.empty}><Ionicons name="gift-outline" color="#B99A61" size={46} /><Text style={styles.sectionTitle}>Good things are on the way</Text><Text style={styles.muted}>Your latest offers and personal coupons will appear here.</Text>{loading && <ActivityIndicator color="#F5C66B" />}</View>}
   renderItem={({ item }) => <TouchableOpacity activeOpacity={0.85} style={[styles.notice, !item.isRead && styles.unread]} onPress={() => void markRead(item)} accessibilityLabel={item.title + (item.isRead ? ', read' : ', unread')}>
    <View style={styles.noticeTop}><View style={styles.noticeIcon}><Ionicons name={item.couponCode ? 'ticket-outline' : item.type === 'promotion' ? 'gift-outline' : 'notifications-outline'} color="#F5C66B" size={22} /></View><View style={styles.grow}><Text style={styles.noticeTitle}>{item.title}</Text><Text style={styles.date}>{new Date(item.createdAt).toLocaleString()}</Text></View>{!item.isRead && <View style={styles.dot} />}</View>
    <Text style={styles.body}>{item.message}</Text>
    {!!item.couponCode && <View style={styles.coupon}><View style={styles.grow}><Text style={styles.eyebrow}>YOUR COUPON</Text><Text selectable style={styles.code}>{item.couponCode}</Text></View><TouchableOpacity style={styles.useButton} onPress={() => { void markRead(item); router.push({ pathname: '/cart', params: { coupon: item.couponCode } }); }}><Text style={styles.useText}>Use coupon</Text><Ionicons name="arrow-forward" color="#17120A" size={16} /></TouchableOpacity></View>}
   </TouchableOpacity>}
  />
 </View>;
}
const styles=StyleSheet.create({root:{flex:1,backgroundColor:'#0A0907'},content:{width:'100%',maxWidth:850,alignSelf:'center',padding:16,paddingBottom:45,flexGrow:1},grow:{flex:1,minWidth:0},top:{flexDirection:'row',alignItems:'center',gap:14,paddingVertical:15},eyebrow:{color:'#B99A61',fontSize:9,letterSpacing:1.1,fontWeight:'700'},title:{color:'#FFF0CC',fontSize:24,fontWeight:'700',marginVertical:9},muted:{color:'#B3A389',fontSize:12,lineHeight:20},gold:{color:'#F5C66B',fontSize:12,fontWeight:'600',paddingVertical:9},settings:{flexDirection:'row',gap:12,alignItems:'flex-start',backgroundColor:'#1C170F',borderWidth:1,borderColor:'#40331F',borderRadius:14,padding:15,marginVertical:14},toolbar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginVertical:12},sectionTitle:{color:'#FFF0CC',fontSize:16,fontWeight:'600'},notice:{backgroundColor:'#15120C',borderWidth:1,borderColor:'#352A19',borderRadius:18,padding:17,marginBottom:12,minWidth:0},unread:{borderColor:'#8B6A32',backgroundColor:'#1D180F'},noticeTop:{flexDirection:'row',alignItems:'center',gap:12},noticeIcon:{width:42,height:42,borderRadius:12,backgroundColor:'#302617',alignItems:'center',justifyContent:'center'},noticeTitle:{color:'#FFF0CC',fontSize:15,fontWeight:'600',lineHeight:22},date:{color:'#AD9E85',fontSize:10,marginTop:4},dot:{height:7,width:7,borderRadius:4,backgroundColor:'#F5C66B'},body:{color:'#D0C0A3',fontSize:13,lineHeight:22,marginTop:14,flexShrink:1,...(Platform.OS==='web'?{overflowWrap:'anywhere' as const}:{})},coupon:{marginTop:16,paddingTop:15,borderTopWidth:1,borderColor:'#493820',flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'},code:{color:'#F5C66B',fontSize:17,letterSpacing:1,fontWeight:'700',marginTop:5,flexShrink:1},useButton:{backgroundColor:'#F5C66B',paddingHorizontal:12,paddingVertical:10,borderRadius:10,flexDirection:'row',alignItems:'center',gap:7},useText:{color:'#17120A',fontSize:12,fontWeight:'700'},empty:{flex:1,backgroundColor:'#0A0907',alignItems:'center',justifyContent:'center',padding:26,gap:15},error:{color:'#FFAD9D',fontSize:12,lineHeight:20,padding:12}});
