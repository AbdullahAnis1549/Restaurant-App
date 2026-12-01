import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppSelector } from '../../store';
export default function FloatingChat() {
 const { isAuthenticated, isAdmin } = useAppSelector(s => s.auth);
 return <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open restaurant chat" onPress={() => router.push(!isAuthenticated ? { pathname: '/login', params: { redirect: '/chat' } } : isAdmin ? './admin-chat' : './chat')} style={styles.button}><Ionicons name="chatbubbles" size={27} color="#17120A" /></TouchableOpacity>;
}
const styles = StyleSheet.create({ button: { position: 'absolute', right: 18, bottom: 140, width: 56, height: 56, borderRadius: 28, backgroundColor: '#F5C66B', borderWidth: 1, borderColor: '#FFE0A0', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, alignItems: 'center', justifyContent: 'center', elevation: 7, zIndex: 1000 } });
