import React from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppSelector } from '../../store';
import { selectIsAuthenticated } from '../../store/slices/authSlice';

interface FloatingWhatsAppProps {
  label?: string;
  bottomOffset?: number;
}

export default function FloatingWhatsApp({
  label = 'Chat on WhatsApp',
  bottomOffset = 20,
}: FloatingWhatsAppProps) {
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  const number=useAppSelector(state=>state.settings.data?.whatsappNumber);
  const handleOpenWhatsApp = () => {
    // Only registered and logged-in customers can initiate WhatsApp support
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }

    // Direct clean chat for verified logged-in member
    const whatsappUrl = `https://wa.me/${number}`;

    Linking.openURL(whatsappUrl).catch((err) => {
      console.warn('[WhatsApp open error]:', err.message);
    });
  };

  if(!number)return null;
  return (
    <View style={[styles.wrapper, { bottom: bottomOffset }]}>
      <TouchableOpacity
        style={styles.floatingButton}
        activeOpacity={0.85}
        onPress={handleOpenWhatsApp}
        accessibilityRole="button"
        accessibilityLabel="Chat on WhatsApp"
      >
        <Ionicons name="logo-whatsapp" size={24} color="#FFFFFF" />
        {label ? <Text style={styles.buttonLabel}>{label}</Text> : null}
        <View style={styles.onlineBadge} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: 16,
    zIndex: 999,
  },
  floatingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#25D366', // WhatsApp Official Green
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#34E072',
    elevation: 8,
    shadowColor: '#25D366',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    position: 'relative',
  },
  buttonLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  onlineBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#25D366',
  },
});
