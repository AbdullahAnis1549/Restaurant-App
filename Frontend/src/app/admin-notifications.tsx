import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppSelector } from '../store';
import { api } from '../services/api';
type Customer = { _id: string; name: string; email: string; hasApp: boolean };
type Coupon = { _id: string; code: string; title: string; isActive: boolean; validUntil: string; allowedUsers?: string[] };
type Campaign = { _id: string; title: string; status: string; recipientCount: number; inboxCount: number; pushAccepted: number; pushFailed: number; usersWithoutDevice: number; error?: string; couponCode?: string };
const requestKey = () => 'campaign_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
export default function AdminNotificationsScreen() {
 const { token, isAdmin } = useAppSelector(state => state.auth);
 const brand=useAppSelector(state=>state.settings.data?.restaurantName)||'Restaurant';
 const wide = useWindowDimensions().width >= 1000;
 const [title, setTitle] = useState(''), [message, setMessage] = useState('');
 const [audience, setAudience] = useState<'all' | 'selected'>('all');
 const [customers, setCustomers] = useState<Customer[]>([]), [selected, setSelected] = useState<Customer[]>([]), [search, setSearch] = useState('');
 const [coupons, setCoupons] = useState<Coupon[]>([]), [promoId, setPromoId] = useState('');
 const [campaigns, setCampaigns] = useState<Campaign[]>([]), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [creating, setCreating] = useState(false);
 const [error, setError] = useState(''), [feedback, setFeedback] = useState(''), [showCreate, setShowCreate] = useState(false);
 const [code, setCode] = useState(''), [discountType, setDiscountType] = useState('percentage'), [value, setValue] = useState('15'), [minimum, setMinimum] = useState('0'), [cap, setCap] = useState('0'), [days, setDays] = useState('7');
 const [loadedAt, setLoadedAt] = useState(0);
 const attempt = useRef<{ signature: string; key: string } | null>(null);
 const history = useCallback(async () => { const response = await api.get<{ data: Campaign[] }>('/notifications/campaigns'); setCampaigns(response.data.data); }, []);
 const load = useCallback(async () => {
  try { const [promos] = await Promise.all([api.get<{ data: Coupon[] }>('/promos'), history()]); setCoupons(promos.data.data); setLoadedAt(Date.now()); }
  catch (e) { setError((e as Error).message); } finally { setLoading(false); }
 }, [history]);
 useEffect(() => {
  if (!token || !isAdmin) return;
  let disposed = false;
  void Promise.all([api.get<{ data: Coupon[] }>('/promos'), api.get<{ data: Campaign[] }>('/notifications/campaigns')]).then(([promos, recent]) => {
   if (!disposed) { setCoupons(promos.data.data); setCampaigns(recent.data.data); setLoadedAt(Date.now()); }
  }).catch(e => { if (!disposed) setError(e.message); }).finally(() => { if (!disposed) setLoading(false); });
  return () => { disposed = true; };
 }, [token, isAdmin]);
 useEffect(() => {
  if (!token || !isAdmin) return;
  let cancelled = false;
  const timer = setTimeout(() => { void api.get<{ data: Customer[] }>('/notifications/campaigns/recipients', { params: { search } }).then(response => { if (!cancelled) setCustomers(response.data.data); }).catch(e => { if (!cancelled) setError(e.message); }); }, 250);
  return () => { cancelled = true; clearTimeout(timer); };
 }, [search, token, isAdmin]);
 const pending = campaigns.some(c => c.status === 'queued' || c.status === 'sending');
 useEffect(() => { if (!pending) return; const timer = setInterval(() => { void history().catch(e => setError(e.message)); }, 4000); return () => clearInterval(timer); }, [pending, history]);
 const toggleCustomer = (customer: Customer) => { setSelected(previous => previous.some(c => c._id === customer._id) ? previous.filter(c => c._id !== customer._id) : [...previous, customer]); setPromoId(''); };
 const createCoupon = async () => {
  setError(''); setFeedback('');
  if (!title.trim()) return setError('Add a notification title; it will also be the coupon title.');
  if (audience === 'selected' && !selected.length) return setError('Choose the customers who may use this coupon.');
  if (!Number.isFinite(Number(days)) || Number(days) < 1 || Number(days) > 365) return setError('Expiry must be between 1 and 365 days.');
  setCreating(true);
  try {
   const response = await api.post<{ data: Coupon }>('/promos', { code: code.trim().toUpperCase(), title: title.trim(), discountType, discountValue: discountType === 'freeDelivery' ? 0 : Number(value), minOrderAmount: Number(minimum), maxDiscount: Number(cap), validUntil: new Date(Date.now() + Number(days) * 86400000).toISOString(), allowedUsers: audience === 'selected' ? selected.map(c => c._id) : [] });
   setCoupons(previous => [response.data.data, ...previous]); setPromoId(response.data.data._id); setShowCreate(false); setFeedback('Coupon created and attached. Review your message, then send.');
  } catch (e) { setError((e as Error).message); } finally { setCreating(false); }
 };
 const send = async () => {
  setError(''); setFeedback('');
  if (!title.trim() || !message.trim()) return setError('Add a title and message.');
  if (audience === 'selected' && !selected.length) return setError('Select at least one customer.');
  setBusy(true);
  try {
   const payload = { title: title.trim(), message: message.trim(), audience, userIds: audience === 'selected' ? selected.map(c => c._id) : undefined, promoId: promoId || undefined };
   const signature = JSON.stringify(payload);
   if (attempt.current?.signature !== signature) attempt.current = { signature, key: requestKey() };
   await api.post('/notifications/campaigns', { ...payload, requestId: attempt.current!.key });
   setFeedback('Campaign queued. Delivery progress appears below.'); await history();
  } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
 };
 if (!token || !isAdmin) return <View style={styles.denied}><Text style={styles.title}>Administrator access required</Text><TouchableOpacity onPress={() => router.replace('/login')}><Text style={styles.gold}>Sign in</Text></TouchableOpacity></View>;
 const eligibleCoupons = coupons.filter(c => c.isActive && new Date(c.validUntil).getTime() > loadedAt && (!c.allowedUsers?.length || (audience === 'selected' && selected.length > 0 && selected.every(u => c.allowedUsers!.includes(u._id)))));
 const chosenCoupon = coupons.find(c => c._id === promoId);
 const finalMessage = message.trim() || 'Your next delicious moment starts here.';
 return <View style={styles.root}>
  <View style={styles.header}><TouchableOpacity accessibilityLabel="Back to admin" onPress={() => router.replace('/admin')} style={styles.iconButton}><Ionicons name="arrow-back" size={22} color="#F5C66B" /></TouchableOpacity><View style={styles.grow}><Text numberOfLines={1} style={styles.eyebrow}>{brand} / GUEST ENGAGEMENT</Text><Text style={styles.title}>Notifications & coupons</Text></View></View>
  <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
   <View style={[styles.columns, wide && styles.columnsWide]}>
    <View style={styles.mainColumn}>
     <View style={styles.card}><Text style={styles.sectionTitle}>1. Choose your audience</Text><Text style={styles.muted}>Reach signed-in app customers, or send a personal offer.</Text>
      <View style={styles.wrap}>{(['all', 'selected'] as const).map(option => <TouchableOpacity key={option} style={[styles.chip, audience === option && styles.chipActive]} onPress={() => { setAudience(option); setPromoId(''); }}><Ionicons name={option === 'all' ? 'people-outline' : 'person-outline'} size={16} color="#F5C66B" /><Text style={styles.chipText}>{option === 'all' ? 'All app users' : 'Selected customers'}</Text></TouchableOpacity>)}</View>
      {audience === 'all' ? <Text style={styles.hint}>Customers with an active app registration and an unexpired login session. The app can be closed.</Text> : <>
       <TextInput style={styles.input} placeholder="Search name or email" placeholderTextColor="#9C8C70" value={search} onChangeText={setSearch} />
       {selected.length > 0 && <View style={styles.wrap}>{selected.map(c => <TouchableOpacity key={c._id} style={styles.selectedChip} onPress={() => toggleCustomer(c)}><Text numberOfLines={1} style={[styles.chipText, { flexShrink: 1 }]}>{c.name}</Text><Ionicons name="close" size={16} color="#F5C66B" /></TouchableOpacity>)}</View>}
       <ScrollView style={styles.customerList} nestedScrollEnabled>{customers.map(c => <TouchableOpacity key={c._id} style={styles.customer} onPress={() => toggleCustomer(c)} accessibilityRole="checkbox" accessibilityState={{ checked: selected.some(u => u._id === c._id) }}><Ionicons name={selected.some(u => u._id === c._id) ? 'checkbox' : 'square-outline'} color="#F5C66B" size={21} /><View style={styles.grow}><Text numberOfLines={1} style={styles.text}>{c.name}</Text><Text numberOfLines={1} style={styles.small}>{c.email}</Text><Text style={styles.deviceStatus}>{c.hasApp ? 'App notifications registered' : 'Inbox only - no active push device'}</Text></View></TouchableOpacity>)}{!customers.length && <Text style={styles.muted}>No customers found. Search to see up to 100 matches.</Text>}</ScrollView><Text style={styles.hint}>{selected.length} selected / maximum 200. Choose one customer for an individual coupon.</Text>
      </>}
     </View>
     <View style={styles.card}><Text style={styles.sectionTitle}>2. Write your promotion</Text><Text style={styles.label}>Notification title</Text><TextInput style={styles.input} value={title} onChangeText={setTitle} maxLength={100} placeholder="A little treat for your next order" placeholderTextColor="#9C8C70" /><Text style={styles.label}>Message</Text><TextInput style={[styles.input, styles.messageInput]} value={message} onChangeText={setMessage} maxLength={500} multiline placeholder="Share a deal, a new menu favourite or a special thank-you." placeholderTextColor="#9C8C70" /><Text style={styles.counter}>{message.length}/500</Text></View>
     <View style={styles.card}><Text style={styles.sectionTitle}>3. Attach a coupon</Text><Text style={styles.muted}>Optional. Private coupons can only be redeemed by their assigned customers.</Text>
      <View style={styles.wrap}><TouchableOpacity style={[styles.chip, !promoId && styles.chipActive]} onPress={() => setPromoId('')}><Text style={styles.chipText}>No coupon</Text></TouchableOpacity>{eligibleCoupons.map(c => <TouchableOpacity key={c._id} style={[styles.chip, promoId === c._id && styles.chipActive]} onPress={() => setPromoId(c._id)}><Ionicons name={c.allowedUsers?.length ? 'lock-closed-outline' : 'pricetag-outline'} size={14} color="#F5C66B" /><Text style={styles.chipText}>{c.code}</Text></TouchableOpacity>)}</View>
      <TouchableOpacity style={styles.outlineButton} onPress={() => setShowCreate(!showCreate)}><Ionicons name={showCreate ? 'remove' : 'add'} size={18} color="#F5C66B" /><Text style={styles.gold}>{showCreate ? 'Close coupon form' : 'Create a new coupon'}</Text></TouchableOpacity>
      {showCreate && <View style={styles.couponForm}><Text style={styles.label}>Coupon code</Text><TextInput value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={32} style={styles.input} placeholder="GUEST15" placeholderTextColor="#9C8C70" /><View style={styles.wrap}>{['percentage', 'fixed', 'freeDelivery'].map(type => <TouchableOpacity key={type} onPress={() => setDiscountType(type)} style={[styles.chip, discountType === type && styles.chipActive]}><Text style={styles.chipText}>{type === 'percentage' ? 'Percentage' : type === 'fixed' ? 'Rs. discount' : 'Free delivery'}</Text></TouchableOpacity>)}</View>
       {discountType !== 'freeDelivery' && <><Text style={styles.label}>{discountType === 'percentage' ? 'Discount percentage (1-100)' : 'Discount amount (Rs.)'}</Text><TextInput value={value} onChangeText={setValue} keyboardType="decimal-pad" style={styles.input} /></>}
       <Text style={styles.label}>Minimum order (Rs.)</Text><TextInput value={minimum} onChangeText={setMinimum} keyboardType="decimal-pad" style={styles.input} /><Text style={styles.label}>Maximum discount (Rs., 0 for no cap)</Text><TextInput value={cap} onChangeText={setCap} keyboardType="decimal-pad" style={styles.input} /><Text style={styles.label}>Expires after days (1-365)</Text><TextInput value={days} onChangeText={setDays} keyboardType="number-pad" style={styles.input} /><Text style={styles.hint}>{audience === 'selected' ? 'Private: only the selected customers can use this coupon.' : 'Public: anyone with this code can use it.'} Coupons are reusable until expiry.</Text><TouchableOpacity disabled={creating} style={styles.outlineButton} onPress={() => void createCoupon()}>{creating ? <ActivityIndicator color="#F5C66B" /> : <Text style={styles.gold}>Create & attach coupon</Text>}</TouchableOpacity>
      </View>}
     </View>
    </View>
    <View style={[styles.previewColumn, wide && { width: 350, flexGrow: 0, flexShrink: 0 }]}>
     <View style={styles.card}><Text style={styles.eyebrow}>NOTIFICATION PREVIEW</Text><View style={styles.phonePreview}><View style={styles.previewBrand}><Ionicons name="restaurant-outline" size={19} color="#F5C66B" /><Text numberOfLines={1} style={[styles.small,{flexShrink:1,minWidth:0}]}>{brand} / now</Text></View><Text style={styles.previewTitle}>{title.trim() || 'Something delicious awaits'}</Text><Text style={styles.previewMessage}>{finalMessage}</Text>{chosenCoupon && <View style={styles.couponBadge}><Ionicons name="ticket-outline" size={18} color="#F5C66B" /><Text style={styles.gold}>{chosenCoupon.code}</Text></View>}</View><Text style={styles.hint}>{audience === 'all' ? 'All eligible app customers' : selected.length + ' selected customer(s)'}{chosenCoupon ? ' / coupon: ' + chosenCoupon.code : ''}</Text>
      {!!error && <Text style={styles.error}>{error}</Text>}{!!feedback && <Text style={styles.success}>{feedback}</Text>}
      <TouchableOpacity style={[styles.sendButton, (busy || creating) && { opacity: 0.5 }]} disabled={busy || creating} onPress={() => void send()}>{busy ? <ActivityIndicator color="#17120A" /> : <><Ionicons name="paper-plane-outline" size={18} color="#17120A" /><Text style={styles.sendText}>Send notification</Text></>}</TouchableOpacity><Text style={styles.hint}>Sends immediately through Firebase. Accepted counts are provider acknowledgements, not proof that a notification was displayed.</Text>
     </View>
     <View style={styles.card}><View style={styles.historyHeader}><Text style={[styles.sectionTitle, styles.grow]}>Recent campaigns</Text><TouchableOpacity accessibilityLabel="Refresh campaigns" onPress={() => void load()}><Ionicons name="refresh" color="#F5C66B" size={20} /></TouchableOpacity></View>{loading && <ActivityIndicator color="#F5C66B" />}{campaigns.map(c => <View key={c._id} style={styles.campaign}><Text style={styles.text}>{c.title}</Text><Text style={styles.campaignStatus}>{c.status.toUpperCase()}{c.couponCode ? ' / ' + c.couponCode : ''}</Text><Text style={styles.small}>{c.recipientCount} customers / {c.inboxCount} inbox</Text><Text style={styles.small}>{c.pushAccepted} push accepted / {c.pushFailed} failed</Text>{c.usersWithoutDevice > 0 && <Text style={styles.small}>{c.usersWithoutDevice} without active device</Text>}{!!c.error && <Text style={styles.error}>{c.error}</Text>}</View>)}{!campaigns.length && !loading && <Text style={styles.muted}>Your first campaign will appear here.</Text>}</View>
    </View>
   </View>
  </ScrollView>
 </View>;
}
const styles = StyleSheet.create({
 root:{flex:1,backgroundColor:'#0A0907'},grow:{flex:1,minWidth:0},header:{flexDirection:'row',alignItems:'center',gap:14,padding:18,borderBottomWidth:1,borderColor:'#302719',backgroundColor:'#15120C'},iconButton:{width:42,height:42,borderRadius:12,backgroundColor:'#2B2314',alignItems:'center',justifyContent:'center'},eyebrow:{fontSize:9,letterSpacing:1.4,color:'#B99A61',fontWeight:'700'},title:{fontSize:21,fontWeight:'700',color:'#FFF0CC',marginTop:5},content:{padding:16,paddingBottom:40,width:'100%',maxWidth:1300,alignSelf:'center'},columns:{gap:16},columnsWide:{flexDirection:'row',alignItems:'flex-start'},mainColumn:{flex:1,minWidth:0,gap:16},previewColumn:{minWidth:0,gap:16},card:{backgroundColor:'#15120C',borderWidth:1,borderColor:'#352A19',borderRadius:18,padding:18,minWidth:0},sectionTitle:{fontSize:16,color:'#FFF0CC',fontWeight:'700',marginBottom:9},muted:{fontSize:12,lineHeight:20,color:'#B4A58B'},hint:{color:'#A9987B',fontSize:11,lineHeight:18,marginTop:12},wrap:{flexDirection:'row',flexWrap:'wrap',gap:8,marginVertical:12},chip:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,paddingVertical:9,borderRadius:20,borderWidth:1,borderColor:'#40331F',backgroundColor:'#201B12',maxWidth:'100%'},chipActive:{borderColor:'#B08A45',backgroundColor:'#392C16'},chipText:{color:'#E8D5AF',fontSize:12,flexShrink:1},selectedChip:{flexDirection:'row',alignItems:'center',gap:5,borderRadius:9,padding:8,backgroundColor:'#392C16',maxWidth:'100%'},input:{backgroundColor:'#201B12',color:'#FFF0CC',borderWidth:1,borderColor:'#40331F',borderRadius:12,paddingHorizontal:13,paddingVertical:12,fontSize:14,minWidth:0},label:{color:'#C5B391',fontSize:12,marginBottom:8,marginTop:16},messageInput:{minHeight:100,textAlignVertical:'top'},counter:{color:'#9C8C70',fontSize:10,textAlign:'right',marginTop:7},customerList:{maxHeight:260},customer:{flexDirection:'row',alignItems:'center',gap:11,paddingVertical:13,borderBottomWidth:1,borderColor:'#302719'},text:{color:'#F5EAD5',fontSize:13,lineHeight:20},small:{color:'#AE9F84',fontSize:11,lineHeight:18},deviceStatus:{fontSize:10,color:'#C6AB72',marginTop:2},gold:{color:'#F5C66B',fontSize:12,fontWeight:'600'},outlineButton:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,borderWidth:1,borderColor:'#67502B',padding:12,borderRadius:12,marginTop:9},couponForm:{borderTopWidth:1,borderColor:'#352A19',marginTop:18,paddingTop:4},phonePreview:{backgroundColor:'#231D13',borderWidth:1,borderColor:'#493820',borderRadius:16,padding:16,marginTop:18},previewBrand:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:11},previewTitle:{color:'#FFF0CC',fontSize:15,fontWeight:'700',lineHeight:22},previewMessage:{color:'#D8C9AE',fontSize:13,lineHeight:21,marginTop:5,flexShrink:1},couponBadge:{flexDirection:'row',alignItems:'center',gap:9,backgroundColor:'#332817',padding:12,borderRadius:10,marginTop:14},sendButton:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,backgroundColor:'#F5C66B',padding:15,borderRadius:12,marginTop:18},sendText:{color:'#17120A',fontWeight:'700',fontSize:14},error:{color:'#FFAD9D',fontSize:12,lineHeight:19,marginTop:12},success:{color:'#A5D4B0',fontSize:12,lineHeight:19,marginTop:12},historyHeader:{flexDirection:'row',alignItems:'center',gap:12},campaign:{borderTopWidth:1,borderColor:'#352A19',paddingVertical:14},campaignStatus:{color:'#F5C66B',fontSize:10,letterSpacing:0.6,marginVertical:5},denied:{flex:1,backgroundColor:'#0A0907',alignItems:'center',justifyContent:'center',gap:20,padding:24},
});
