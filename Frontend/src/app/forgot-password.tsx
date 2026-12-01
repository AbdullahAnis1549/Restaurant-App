import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, type Href, router, useLocalSearchParams } from 'expo-router';
import { useAppSelector } from '../store';
import { postLoginDestination, safeAuthRedirect } from '../utils/authNavigation';
import { api } from '../services/api';

export default function ForgotPasswordScreen() {
  const currentAccount = useAppSelector(state => state.auth.user);
  const params = useLocalSearchParams<{ redirect?: string }>();
  const redirect = safeAuthRedirect(params.redirect);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSendCode = async () => {
    setError(null);
    setSuccess(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: cleanEmail });
      const message =
        res?.data?.message ||
        'If an account exists for this email, a verification code has been sent.';
      setSuccess(message);
      router.push({
        pathname: '/verify-reset-otp',
        params: { email: cleanEmail, redirect },
      } as any);
    } catch {
      // Keep generic fallback; backend is designed to return generic responses
      setError('Unable to send verification code right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (currentAccount) return <Redirect href={postLoginDestination(currentAccount.role, params.redirect) as Href} />;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.dismissTo({ pathname: '/login', params: { redirect } })}>
            <Ionicons name="arrow-back" size={22} color="#F5C66B" />
          </TouchableOpacity>
          <View style={styles.iconWrap}>
            <Ionicons name="mail-unread-outline" size={30} color="#0A0907" />
          </View>
          <Text style={styles.title}>Forgot Password?</Text>
          <Text style={styles.subtitle}>
            Enter your registered email address. We&apos;ll send you a verification code.
          </Text>
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color="#FF5B64" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
        {success ? (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={18} color="#4ECA77" />
            <Text style={styles.successText}>{success}</Text>
          </View>
        ) : null}

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>REGISTERED EMAIL ADDRESS</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="mail-outline" size={18} color="#A89A7C" />
              <TextInput
                style={styles.input}
                placeholder="e.g. member@zaykora.com"
                placeholderTextColor="#666"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleSendCode} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color="#0A0907" /> : <Text style={styles.primaryBtnText}>Send Verification Code</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.dismissTo({ pathname: '/login', params: { redirect } })}>
            <Text style={styles.secondaryBtnText}>Back to Login</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0907' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 20, position: 'relative' },
  backBtn: {
    position: 'absolute',
    left: 0,
    top: 4,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E1910',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3D311A',
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#D4AF37',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 10,
  },
  title: { color: '#FFF0CC', fontSize: 24, fontWeight: '800' },
  subtitle: { color: '#8A806E', fontSize: 12.5, marginTop: 6, textAlign: 'center', lineHeight: 18, maxWidth: '90%' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 91, 100, 0.12)',
    borderColor: '#FF5B64',
    borderWidth: 1,
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  errorText: { color: '#FF8A91', fontSize: 12.5, flex: 1 },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(78, 202, 119, 0.12)',
    borderColor: '#4ECA77',
    borderWidth: 1,
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  successText: { color: '#8FE0A8', fontSize: 12.5, flex: 1 },
  form: { gap: 14 },
  inputGroup: { gap: 6 },
  label: { color: '#C7B693', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#15110A',
    borderWidth: 1,
    borderColor: '#382D19',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  input: { flex: 1, color: '#FFF0CC', fontSize: 14, padding: 0 },
  primaryBtn: {
    backgroundColor: '#D4AF37',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#0A0907', fontSize: 15, fontWeight: '800' },
  secondaryBtn: { alignItems: 'center', paddingVertical: 10 },
  secondaryBtnText: { color: '#F5C66B', fontSize: 13, fontWeight: '700' },
});
