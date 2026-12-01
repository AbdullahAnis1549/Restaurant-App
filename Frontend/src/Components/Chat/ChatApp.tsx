import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { io, Socket } from 'socket.io-client';
import { API_BASE_URL } from '../../services/api';
import { useAppSelector } from '../../store';
type Message = { _id: string; customer: string; sender: 'user' | 'admin'; text: string; createdAt: string; readAt: string | null };
type Chat = { _id: string; name: string; unread: number; lastText: string; updatedAt: string };
type Reply = { ok: boolean; error?: string; messages?: Message[]; chats?: Chat[]; message?: Message };
const time = (date: string) => new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export default function ChatApp({ admin = false }: { admin?: boolean }) {
 const { token, user } = useAppSelector(s => s.auth);
 const wide = useWindowDimensions().width >= 800;
 const brand=useAppSelector(state=>state.settings.data?.restaurantName)||'Restaurant';
 const [chats, setChats] = useState<Chat[]>([]), [selected, setSelected] = useState<Chat | null>(null);
 const [messages, setMessages] = useState<Message[]>([]), [draft, setDraft] = useState('');
 const [filter, setFilter] = useState('All'), [search, setSearch] = useState('');
 const [connected, setConnected] = useState(false), [loading, setLoading] = useState(false), [sending, setSending] = useState(false), [older, setOlder] = useState(false), [error, setError] = useState('');
 const socket = useRef<Socket | null>(null), list = useRef<FlatList<Message>>(null), active = useRef<string | null>(null), visible = useRef(AppState.currentState === 'active');
 const customerId = admin ? selected?._id : user?.id;
 useEffect(() => { active.current = customerId || null; }, [customerId]);
 const request = useCallback((event: string, data: object): Promise<Reply> => new Promise((resolve, reject) => {
  if (!socket.current?.connected) return reject(new Error('Chat disconnected. Reconnecting...'));
  socket.current.timeout(12000).emit(event, data, (err: Error | null, result: Reply) => {
   if (err || !result?.ok) reject(new Error(result?.error || 'Request timed out. Please try again.')); else resolve(result);
  });
 }), []);
 const refreshChats = useCallback(() => { if (admin) request('chat:list', {}).then(r => setChats(r.chats || [])).catch(e => setError(e.message)); }, [admin, request]);
 const markRead = useCallback((items: Message[], id: string) => {
  if (!visible.current) return;
  const incoming = items.filter(m => m.sender === (admin ? 'user' : 'admin') && !m.readAt);
  if (incoming.length) request('chat:read', { customerId: id, through: incoming[incoming.length - 1]._id }).catch(e => setError(e.message));
 }, [admin, request]);
 const load = useCallback(async (id: string, before?: string) => {
  setLoading(true); setError('');
  try {
   const result = await request('chat:history', { customerId: id, before });
   if (active.current !== id) return;
   const items = result.messages || [];
   setOlder(items.length === 60);
   setMessages(prev => {
    const merged = before ? [...items, ...prev] : [...items, ...prev.filter(m => !items.some(i => i._id === m._id))];
    return merged.sort((a,b) => a._id.localeCompare(b._id));
   });
   markRead(items, id);
  } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
 }, [request, markRead]);
 useEffect(() => {
  if (!token || (admin && user?.role !== 'admin')) return;
  const client = io(API_BASE_URL!.replace(/\/api\/?$/, ''), { auth: { token }, autoConnect: false }); socket.current = client;
  client.on('connect', () => { setConnected(true); setError(''); refreshChats(); if (active.current) void load(active.current); });
  client.on('disconnect', () => setConnected(false));
  client.on('connect_error', e => { setConnected(false); setError(e.message); });
  client.on('chat:message', (message: Message) => {
   refreshChats();
   if (String(message.customer) === active.current) {
    setMessages(prev => prev.some(m => m._id === message._id) ? prev : [...prev, message]); markRead([message], message.customer);
   }
  });
  client.on('chat:read', (receipt: { customerId: string; sender: string; through: string; readAt: string }) => {
   refreshChats(); if (receipt.customerId === active.current) setMessages(prev => prev.map(m => m.sender === receipt.sender && m._id <= receipt.through ? { ...m, readAt: receipt.readAt } : m));
  });
  const subscription = AppState.addEventListener('change', state => { visible.current = state === 'active'; if (state === 'active' && client.connected) { refreshChats(); if (active.current) void load(active.current); } });
  client.connect();
  return () => { subscription.remove(); client.disconnect(); socket.current = null; };
 }, [token, admin, user?.role, refreshChats, load, markRead]);
 useEffect(() => { if (customerId && socket.current?.connected) void load(customerId); }, [customerId, load]);
 const send = async () => {
  const text = draft.trim(); if (!text || !customerId || sending) return;
  setSending(true); setError('');
  try { const r = await request('chat:send', { customerId, text }); if (r.message && active.current === customerId) setMessages(prev => prev.some(m => m._id === r.message!._id) ? prev : [...prev, r.message!]); setDraft(''); }
  catch (e) { setError((e as Error).message); } finally { setSending(false); }
 };
 if (!token || (admin && user?.role !== 'admin')) {
  return <View style={styles.center}>
   <View style={styles.heroIcon}><Ionicons name="chatbubbles-outline" size={34} color="#F5C66B" /></View>
   <Text style={styles.emptyTitle}>A little help, whenever you need it</Text>
   <Text style={styles.emptyText}>Please sign in {admin ? 'as an administrator' : 'to speak with our restaurant team'}.</Text>
   <TouchableOpacity style={styles.primaryButton} onPress={() => router.replace({ pathname: '/login', params: { redirect: admin ? '/admin-chat' : '/chat' } })}><Text style={styles.primaryButtonText}>Sign in</Text></TouchableOpacity>
  </View>;
 }
 const showList = admin && (wide || !selected), showChat = !admin || wide || !!selected;
 const unreadCount = chats.reduce((total, conversation) => total + conversation.unread, 0);
 const filtered = chats.filter(c => (c.name || 'Customer').toLowerCase().includes(search.toLowerCase()) && (filter === 'All' || (filter === 'Unread' ? c.unread > 0 : c.unread === 0)));
 const goBack = () => {
  if (admin && selected && !wide) setSelected(null);
  else router.replace(admin ? '/admin' : '/');
 };
 return (
  <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
   <View style={[styles.workspace, wide && styles.workspaceWide]}>
    {showList && <View style={[styles.sidebar, wide && styles.sidebarWide]}>
     <View style={styles.inboxHeader}>
      <View style={styles.headerTop}>
       <TouchableOpacity style={styles.iconButton} accessibilityLabel="Back to admin panel" onPress={() => router.replace('/admin')}><Ionicons name="arrow-back" size={21} color="#F5C66B" /></TouchableOpacity>
       <Text style={styles.eyebrow}>{brand} / ADMIN</Text>
      </View>
      <View style={styles.inboxTitleRow}><View style={styles.grow}><Text style={styles.inboxTitle}>Conversations</Text><Text style={styles.supportingText}>A personal touch for every guest.</Text></View><View style={styles.inboxIcon}><Ionicons name="chatbubbles-outline" size={23} color="#F5C66B" /></View></View>
      <View style={styles.inboxSummary}><View style={[styles.statusDot, !connected && styles.offlineDot]} /><Text style={styles.summaryText}>{connected ? 'Connected' : 'Connecting...'}</Text><Text style={styles.summaryDivider}>/</Text><Text style={styles.summaryText}>{unreadCount} unread</Text></View>
     </View>
     <View style={styles.searchBox}><Ionicons name="search-outline" size={18} color="#A6977D" /><TextInput value={search} onChangeText={setSearch} placeholder="Search conversations" placeholderTextColor="#A6977D" style={styles.searchInput} accessibilityLabel="Search conversations" />{search.length > 0 && <TouchableOpacity accessibilityLabel="Clear search" onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color="#A6977D" /></TouchableOpacity>}</View>
     <View style={styles.filters}>{['All', 'Unread', 'Read'].map(f => <TouchableOpacity key={f} accessibilityRole="button" accessibilityState={{ selected: filter === f }} onPress={() => setFilter(f)} style={[styles.chip, filter === f && styles.activeChip]}><Text style={[styles.chipText, filter === f && styles.activeChipText]}>{f}{f === 'Unread' && unreadCount > 0 ? ' (' + unreadCount + ')' : ''}</Text></TouchableOpacity>)}</View>
     <FlatList
      style={styles.chatList} data={filtered} keyExtractor={c => c._id}
      ListEmptyComponent={<View style={styles.listEmpty}><Ionicons name={search ? 'search-outline' : 'chatbubble-ellipses-outline'} size={32} color="#8A795B" /><Text style={styles.listEmptyTitle}>{!connected ? 'Connecting to your inbox' : search ? 'No matching conversations' : filter === 'Unread' ? 'You are all caught up' : 'No conversations yet'}</Text><Text style={styles.emptyText}>{search ? 'Try another customer name.' : 'Customer messages will appear here.'}</Text></View>}
      renderItem={({ item }) => <TouchableOpacity
       activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={'Chat with ' + (item.name || 'Customer')}
       style={[styles.chatRow, selected?._id === item._id && styles.selectedChat]}
       onPress={() => { if (selected?._id !== item._id) { setMessages([]); setOlder(false); setSelected(item); setDraft(''); } }}
      >
       <View style={styles.avatar}><Text style={styles.avatarLetter}>{(item.name || 'C').slice(0, 1).toUpperCase()}</Text></View>
       <View style={styles.grow}><View style={styles.row}><Text numberOfLines={1} style={[styles.name, styles.grow]}>{item.name || 'Customer'}</Text><Text style={[styles.time, item.unread > 0 && styles.unreadTime]}>{time(item.updatedAt)}</Text></View><View style={styles.previewRow}><Text numberOfLines={1} style={[styles.preview, styles.grow]}>{item.lastText}</Text>{item.unread > 0 && <Text style={styles.badge}>{item.unread > 99 ? '99+' : item.unread}</Text>}</View></View>
      </TouchableOpacity>}
     />
     <View style={styles.inboxFooter}><Ionicons name="restaurant-outline" size={14} color="#AD956B" /><Text style={styles.footerText}>{brand} guest care</Text></View>
    </View>}
    {showChat && <View style={styles.conversation}>
     <View style={styles.header}>
      <TouchableOpacity style={styles.iconButton} accessibilityLabel={admin ? 'Back to conversations' : 'Back to restaurant'} onPress={goBack}><Ionicons name="arrow-back" size={21} color="#F5C66B" /></TouchableOpacity>
      <View style={styles.headerAvatar}><Ionicons name={admin && selected ? 'person-outline' : 'restaurant-outline'} color="#F5C66B" size={23} /></View>
      <View style={styles.grow}><Text style={styles.eyebrow}>{admin ? 'GUEST CONVERSATION' : brand+' guest care'}</Text><Text numberOfLines={1} style={styles.title}>{admin ? selected?.name || 'Customer support' : 'Restaurant support'}</Text><View style={styles.statusRow}><View style={[styles.statusDot, !connected && styles.offlineDot]} /><Text numberOfLines={1} style={styles.sub}>{connected ? (admin ? 'Connected to support inbox' : 'Connected to our team') : 'Reconnecting...'}</Text></View></View>
     </View>
     {!admin || selected ? <>
      <FlatList
       ref={list} style={styles.messages} contentContainerStyle={[styles.messageContent, wide && styles.messageContentWide]}
       data={messages} keyExtractor={m => m._id} keyboardShouldPersistTaps="handled"
       onContentSizeChange={() => { if (!older) list.current?.scrollToEnd({ animated: true }); }}
       ListHeaderComponent={<View><View style={styles.notice}><Ionicons name={admin ? 'chatbubble-outline' : 'restaurant-outline'} size={15} color="#CDB580" /><Text style={styles.noticeText}>{admin ? 'A great guest experience starts with a thoughtful reply.' : 'Orders, menu questions or a special request? We are here to help.'}</Text></View>{older && <TouchableOpacity style={styles.olderButton} onPress={() => customerId && !loading && void load(customerId, messages[0]?._id)}><Ionicons name="time-outline" size={14} color="#F5C66B" /><Text style={styles.olderText}>Earlier messages</Text></TouchableOpacity>}{loading && <ActivityIndicator style={{ margin: 16 }} color="#F5C66B" />}</View>}
       ListEmptyComponent={!loading ? <View style={styles.welcome}><View style={styles.heroIcon}><Ionicons name="chatbubble-ellipses-outline" size={32} color="#F5C66B" /></View><Text style={styles.emptyTitle}>{admin ? 'Start with a warm welcome' : 'Let us take care of you'}</Text><Text style={styles.emptyText}>{admin ? 'Reply to your guest here. Every message stays in this conversation.' : 'Send us a message about your order, a dish you love or your next visit.'}</Text></View> : undefined}
       renderItem={({ item, index }) => {
        const own = item.sender === (admin ? 'admin' : 'user');
        const day = new Date(item.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
        const first = index === 0 || new Date(messages[index - 1].createdAt).toDateString() !== new Date(item.createdAt).toDateString();
        return <View style={styles.messageRow}>{first && <View style={styles.dayRow}><View style={styles.dayLine} /><Text style={styles.day}>{day}</Text><View style={styles.dayLine} /></View>}<View style={[styles.bubble, own ? styles.outgoing : styles.incoming]}>{!own && <Text style={styles.senderLabel}>{admin ? selected?.name || 'Guest' : brand+' team'}</Text>}<Text selectable style={styles.messageText}>{item.text}</Text><View style={styles.meta}><Text style={styles.time}>{time(item.createdAt)}</Text>{own && <Ionicons accessibilityLabel={item.readAt ? 'Read' : 'Sent'} name="checkmark-done" size={16} color={item.readAt ? '#75BCD7' : '#AD9E81'} />}</View></View></View>;
       }}
      />
      <View style={styles.composerArea}>
       {!!error && <View style={styles.error}><Ionicons name="alert-circle-outline" size={18} color="#FFBBAD" /><Text style={styles.errorText}>{error}</Text><TouchableOpacity accessibilityLabel="Retry connection" onPress={() => { socket.current?.connect(); refreshChats(); if (customerId) void load(customerId); }}><Text style={styles.retryText}>Retry</Text></TouchableOpacity></View>}
       <View style={styles.composer}><View style={styles.inputWrap}><TextInput style={styles.input} placeholder={admin ? 'Write a reply...' : 'Write your message...'} placeholderTextColor="#A6977D" multiline maxLength={4000} value={draft} onChangeText={setDraft} accessibilityLabel="Message" /></View><TouchableOpacity accessibilityRole="button" accessibilityLabel="Send message" disabled={!connected || !draft.trim() || sending} onPress={() => void send()} style={[styles.send, (!connected || !draft.trim() || sending) && styles.sendDisabled]}>{sending ? <ActivityIndicator color="#17120A" /> : <Ionicons name="send" size={20} color="#17120A" />}</TouchableOpacity></View>
       <Text style={styles.composerHint}>{admin ? 'Thoughtful replies. Happier guests.' : 'A direct conversation with the restaurant team.'}</Text>
      </View>
     </> : <View style={styles.center}><View style={styles.heroIcon}><Ionicons name="chatbubbles-outline" size={38} color="#F5C66B" /></View><Text style={styles.eyebrow}>THE PERSONAL SIDE OF SERVICE</Text><Text style={styles.emptyTitle}>Every conversation matters</Text><Text style={styles.emptyText}>Select a guest from the inbox to read their messages and send a reply.</Text></View>}
    </View>}
   </View>
   {!!error && admin && !selected && <View style={styles.inboxError}><Text style={styles.errorText}>{error}</Text><TouchableOpacity onPress={() => { socket.current?.connect(); refreshChats(); }}><Text style={styles.retryText}>Retry</Text></TouchableOpacity></View>}
  </KeyboardAvoidingView>
 );
}
const styles = StyleSheet.create({
 root: { flex: 1, minWidth: 0, backgroundColor: '#0A0907' },
 workspace: { flex: 1, minWidth: 0, flexDirection: 'row', overflow: 'hidden' },
 workspaceWide: { width: '100%', maxWidth: 1440, alignSelf: 'center', marginVertical: 20, borderWidth: 1, borderColor: '#302719', borderRadius: 22 },
 grow: { flex: 1, minWidth: 0 },
 row: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
 sidebar: { flex: 1, minWidth: 0, backgroundColor: '#110F0B', borderRightWidth: 1, borderColor: '#302719' },
 sidebarWide: { width: 340, flexBasis: 340, flexGrow: 0, flexShrink: 0 },
 inboxHeader: { padding: 20, paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: '#282116' },
 headerTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 22 },
 iconButton: { width: 40, height: 40, flexShrink: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#241D12', borderRadius: 12, borderWidth: 1, borderColor: '#3A2F1D' },
 eyebrow: { color: '#B99A61', fontSize: 9, fontWeight: '700', letterSpacing: 1.5, flexShrink: 1 },
 inboxTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
 inboxTitle: { color: '#FFF0CC', fontSize: 26, fontWeight: '700', letterSpacing: -0.7 },
 supportingText: { color: '#AD9E85', fontSize: 12, lineHeight: 19, marginTop: 5 },
 inboxIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#2B2314', flexShrink: 0 },
 inboxSummary: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 18, flexWrap: 'wrap' },
 summaryText: { color: '#BCAE94', fontSize: 11 },
 summaryDivider: { color: '#55452C', marginHorizontal: 3 },
 statusDot: { height: 6, width: 6, borderRadius: 3, backgroundColor: '#8EC7A1', flexShrink: 0 },
 offlineDot: { backgroundColor: '#C79D56' },
 searchBox: { flexDirection: 'row', alignItems: 'center', gap: 9, margin: 16, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: '#302719', backgroundColor: '#1C1810', minHeight: 44 },
 searchInput: { flex: 1, minWidth: 0, paddingVertical: 12, color: '#FFF0CC', fontSize: 13 },
 filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 16 },
 chip: { borderRadius: 20, backgroundColor: '#1C1810', paddingHorizontal: 15, paddingVertical: 8, borderWidth: 1, borderColor: '#302719' },
 activeChip: { backgroundColor: '#352A17', borderColor: '#8A6C36' },
 chipText: { color: '#B4A58B', fontSize: 12, fontWeight: '600' },
 activeChipText: { color: '#F5C66B' },
 chatList: { flex: 1, minHeight: 0 },
 chatRow: { paddingVertical: 18, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: '#241E14', borderLeftWidth: 3, borderLeftColor: 'transparent' },
 selectedChat: { backgroundColor: '#231D12', borderLeftColor: '#F5C66B' },
 avatar: { width: 44, height: 44, flexShrink: 0, borderRadius: 15, backgroundColor: '#302718', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#554125' },
 avatarLetter: { color: '#F5C66B', fontSize: 19, fontWeight: '600' },
 name: { color: '#F5EAD5', fontSize: 14, fontWeight: '600' },
 time: { color: '#AD9E85', fontSize: 10, flexShrink: 0 },
 unreadTime: { color: '#F5C66B' },
 previewRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
 preview: { color: '#AD9E85', fontSize: 12, lineHeight: 18 },
 badge: { backgroundColor: '#F5C66B', color: '#19130A', fontSize: 10, fontWeight: '800', borderRadius: 12, minWidth: 20, textAlign: 'center', paddingHorizontal: 6, paddingVertical: 3, overflow: 'hidden' },
 inboxFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16, borderTopWidth: 1, borderColor: '#282116' },
 footerText: { color: '#AD956B', fontSize: 11 },
 conversation: { flex: 1, minWidth: 0, backgroundColor: '#0E0C09' },
 header: { minHeight: 100, backgroundColor: '#15120C', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 18, gap: 12, borderBottomWidth: 1, borderBottomColor: '#302719' },
 headerAvatar: { width: 44, height: 44, borderRadius: 15, flexShrink: 0, backgroundColor: '#2B2314', borderWidth: 1, borderColor: '#584323', alignItems: 'center', justifyContent: 'center' },
 title: { color: '#FFF0CC', fontSize: 17, fontWeight: '700', marginTop: 4, flexShrink: 1 },
 statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
 sub: { color: '#B6AA92', fontSize: 11, flexShrink: 1 },
 messages: { flex: 1, minWidth: 0 },
 messageContent: { padding: 16, paddingBottom: 24, flexGrow: 1 },
 messageContentWide: { paddingHorizontal: 32, width: '100%', maxWidth: 960, alignSelf: 'center' },
 notice: { alignSelf: 'center', width: '100%', maxWidth: 450, flexDirection: 'row', alignItems: 'flex-start', gap: 9, backgroundColor: '#1B170F', borderWidth: 1, borderColor: '#32291A', padding: 12, borderRadius: 12, marginBottom: 18 },
 noticeText: { flex: 1, minWidth: 0, color: '#BAAA8A', fontSize: 11, lineHeight: 18 },
 messageRow: { minWidth: 0, width: '100%' },
 bubble: { maxWidth: '86%', minWidth: 92, borderRadius: 16, padding: 13, marginVertical: 5, borderWidth: 1, overflow: 'hidden' },
 outgoing: { alignSelf: 'flex-end', backgroundColor: '#332817', borderColor: '#67502B', borderBottomRightRadius: 4 },
 incoming: { alignSelf: 'flex-start', backgroundColor: '#1B1811', borderColor: '#342C1D', borderBottomLeftRadius: 4 },
 senderLabel: { color: '#D8B775', fontSize: 10, fontWeight: '700', marginBottom: 5, flexShrink: 1 },
 messageText: { color: '#F7EFDF', fontSize: 14, lineHeight: 22, flexShrink: 1, minWidth: 0, ...(Platform.OS === 'web' ? { overflowWrap: 'anywhere' as const } : {}) },
 meta: { flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'flex-end', marginTop: 7 },
 dayRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 18, alignSelf: 'center', maxWidth: 300, width: '100%' },
 dayLine: { flex: 1, height: 1, backgroundColor: '#302719' },
 day: { color: '#AD9E85', fontSize: 10, fontWeight: '600' },
 composerArea: { backgroundColor: '#15120C', borderTopWidth: 1, borderTopColor: '#302719', paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10 },
 composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, width: '100%', maxWidth: 900, alignSelf: 'center' },
 inputWrap: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: '#40331F', borderRadius: 16, backgroundColor: '#201B12', overflow: 'hidden' },
 input: { minWidth: 0, color: '#FFF0CC', fontSize: 14, paddingHorizontal: 15, paddingVertical: 13, minHeight: 48, maxHeight: 130, textAlignVertical: 'top' },
 send: { width: 48, height: 48, flexShrink: 0, borderRadius: 15, backgroundColor: '#F5C66B', alignItems: 'center', justifyContent: 'center' },
 sendDisabled: { opacity: 0.4 },
 composerHint: { color: '#9C8C70', fontSize: 9, textAlign: 'center', marginTop: 9, lineHeight: 14 },
 center: { flex: 1, minWidth: 0, justifyContent: 'center', alignItems: 'center', padding: 28, gap: 15, backgroundColor: '#0E0C09' },
 welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 35, paddingHorizontal: 12, gap: 14 },
 heroIcon: { width: 80, height: 80, borderRadius: 26, backgroundColor: '#211B11', borderWidth: 1, borderColor: '#4A3920', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
 emptyTitle: { color: '#FFF0CC', fontSize: 22, lineHeight: 29, fontWeight: '600', textAlign: 'center', maxWidth: 350 },
 emptyText: { color: '#B3A389', fontSize: 12, lineHeight: 21, textAlign: 'center', maxWidth: 320 },
 listEmpty: { alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingVertical: 40 },
 listEmptyTitle: { color: '#E0CCAA', fontSize: 14, textAlign: 'center', fontWeight: '600' },
 primaryButton: { backgroundColor: '#F5C66B', paddingHorizontal: 28, paddingVertical: 13, borderRadius: 12 },
 primaryButtonText: { color: '#19130A', fontWeight: '700' },
 olderButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, padding: 12 },
 olderText: { color: '#F5C66B', fontSize: 11 },
 error: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#3A211B', borderWidth: 1, borderColor: '#704035', padding: 11, borderRadius: 12, marginBottom: 10 },
 errorText: { flex: 1, minWidth: 0, color: '#FFBBAD', fontSize: 12, lineHeight: 18 },
 retryText: { color: '#F5C66B', fontSize: 12, fontWeight: '700', padding: 6 },
 inboxError: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, backgroundColor: '#3A211B' },
});
