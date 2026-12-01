import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '../../store';
import { fetchUserProfile } from '../../store/slices/authSlice';
import { api } from '../../services/api';
import { signInWithGoogle, signOutGoogle } from '../../services/googleAuth';
import GoogleAuthButton from './GoogleAuthButton';
export default function GoogleAccountLink() {
 const dispatch = useAppDispatch();
 const user = useAppSelector(state => state.auth.user);
 const [open, setOpen] = useState(false), [password, setPassword] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
 if (!user || user.role !== 'user') return null;
 const connect = async () => {
  setError('');
  if (!password) return setError('Enter your restaurant account password.');
  setBusy(true);
  try {
   const idToken = await signInWithGoogle(); if (!idToken) return;
   await api.post('/auth/google/link', { idToken, password });
   await dispatch(fetchUserProfile()).unwrap(); setOpen(false);
  } catch (e) { await signOutGoogle(); setError(e instanceof Error ? e.message : String(e)); }
  finally { setBusy(false); setPassword(''); }
 };
 return <View style={styles.card}>
  <View style={styles.row}><Ionicons name={user.googleConnected ? 'checkmark-circle-outline' : 'shield-checkmark-outline'} color="#F5C66B" size={24} /><View style={styles.grow}><Text style={styles.title}>Google sign-in</Text><Text style={styles.muted}>{user.googleConnected ? 'Google is connected to your account.' : 'Connect your Google account for quicker sign-in.'}</Text></View></View>
  {!user.googleConnected && !open && <TouchableOpacity onPress={() => setOpen(true)} style={styles.connect}><Text style={styles.gold}>Connect Google account</Text><Ionicons name="arrow-forward" color="#F5C66B" size={16} /></TouchableOpacity>}
  {open && !user.googleConnected && <View><Text style={styles.muted}>Choose Google account: {user.email}</Text><TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="Current restaurant account password" placeholderTextColor="#A6977C" accessibilityLabel="Current restaurant account password" editable={!busy} />{!!error && <Text style={styles.error}>{error}</Text>}<GoogleAuthButton onPress={() => void connect()} loading={busy} disabled={busy} /><TouchableOpacity disabled={busy} onPress={() => { setOpen(false); setPassword(''); setError(''); }}><Text style={styles.cancel}>Cancel</Text></TouchableOpacity></View>}
 </View>;
}
const styles=StyleSheet.create({card:{backgroundColor:'#15120C',borderWidth:1,borderColor:'#40331F',padding:17,borderRadius:16,marginBottom:18},row:{flexDirection:'row',alignItems:'center',gap:12},grow:{flex:1,minWidth:0},title:{color:'#FFF0CC',fontSize:15,fontWeight:'700'},muted:{color:'#B4A58B',fontSize:12,lineHeight:20,marginTop:6},connect:{flexDirection:'row',alignItems:'center',gap:10,paddingTop:15,marginTop:14,borderTopWidth:1,borderColor:'#302719'},gold:{color:'#F5C66B',fontSize:12,fontWeight:'600',flex:1},input:{backgroundColor:'#201B12',borderWidth:1,borderColor:'#493820',padding:13,borderRadius:12,color:'#FFF0CC',marginTop:13,fontSize:13},error:{color:'#FFAD9D',fontSize:12,lineHeight:20,marginTop:12},cancel:{color:'#A6977C',textAlign:'center',padding:12,fontSize:12}});
