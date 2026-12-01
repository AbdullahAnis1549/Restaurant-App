import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { api } from '../services/api';
import { useAppSelector } from '../store';
import { postLoginDestination, safeAuthRedirect } from '../utils/authNavigation';

export default function VerifyResetOtpScreen() {
  const currentAccount = useAppSelector(state => state.auth.user);
  const params = useLocalSearchParams<{ email?: string; redirect?: string }>();
  const redirect = safeAuthRedirect(params.redirect);
  const email = useMemo(() => String(params.email || '').trim().toLowerCase(), [params.email]);

  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(60);
  const inputsRef = useRef<any[]>([]);

  useEffect(() => {
    if (currentAccount) return;
    if (!email) {
      router.replace('/forgot-password');
      return;
    }
    const t = setTimeout(() => inputsRef.current[0]?.focus?.(), 300);
    return () => clearTimeout(t);
  }, [email, currentAccount]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  const otp = digits.join('');

  const applyDigits = (raw: string, startIndex = 0) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) return;
    const next = [...digits];
    let cursor = startIndex;
    for (const ch of clean) {
      if (cursor > 5) break;
      next[cursor] = ch;
      cursor += 1;
    }
    setDigits(next);
    if (cursor <= 5) {
      inputsRef.current[cursor]?.focus?.();
    } else {
      inputsRef.current[5]?.blur?.();
    }
  };

  const handleChangeDigit = (value: string, index: number) => {
    if (value.length > 1) {
      applyDigits(value, index);
      return;
    }
    const clean = value.replace(/\D/g, '');
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) inputsRef.current[index + 1]?.focus?.();
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = '';
      setDigits(next);
      inputsRef.current[index - 1]?.focus?.();
    }
  };

  const handleVerify = async () => {
    setError(null);
    setInfo(null);
    if (!/^\d{6}$/.test(otp)) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-reset-otp', { email, otp });
      const resetToken = res?.data?.resetToken;
      if (!resetToken) {
        setError('Invalid or expired verification code.');
        return;
      }
      router.replace({
        pathname: '/reset-password',
        params: { token: resetToken, email, redirect },
      } as any);
    } catch (err: any) {
      setError(err?.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resending) return;
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setInfo(res?.data?.message || 'If an account exists for this email, a verification code has been sent.');
      setDigits(['', '', '', '', '', '']);
      setResendCooldown(60);
      setTimeout(() => inputsRef.current[0]?.focus?.(), 100);
    } catch {
      setError('Unable to resend code right now. Please try again.');
    } finally {
      setResending(false);
    }
  };

  if (currentAccount) return <Redirect href={postLoginDestination(currentAccount.role, params.redirect) as Href} />;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color="#F5C66B" />
          </TouchableOpacity>
          <View style={styles.iconWrap}>
            <Ionicons name="shield-checkmark-outline" size={30} color="#0A0907" />
          </View>
          <Text style={styles.title}>Verify Your Email</Text>
          <Text style={styles.subtitle}>Enter the 6-digit verification code sent to your email.</Text>
          {email ? <Text style={styles.emailHint} numberOfLines={1}>{email}</Text> : null}
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color="#FF5B64" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
        {info ? (
          <View style={styles.successBanner}>
            <Ionicons name="information-circle" size={18} color="#4ECA77" />
            <Text style={styles.successText}>{info}</Text>
          </View>
        ) : null}

        <View style={styles.otpSection}>
          <Text style={styles.otpLabel}>VERIFICATION CODE</Text>
          <View style={styles.otpRow}>
            {digits.map((d, i) => (
              <TextInput
                key={i}
                ref={(el) => { inputsRef.current[i] = el; }}
                style={[styles.otpInput, d ? styles.otpInputFilled : null]}
                keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
                maxLength={6}
                value={d}
                onChangeText={(v) => handleChangeDigit(v, i)}
                onKeyPress={(e) => handleKeyPress(e, i)}
                placeholder="•"
                placeholderTextColor="#665D4D"
                textContentType={i === 0 ? 'oneTimeCode' : 'none'}
                autoComplete={i === 0 ? 'sms-otp' : 'off'}
                selectTextOnFocus
              />
            ))}
          </View>
        </View>

        <TouchableOpacity style={[styles.primaryBtn, loading && styles.btnDisabled]} onPress={handleVerify} disabled={loading} activeOpacity={0.85}>
          {loading ? <ActivityIndicator color="#0A0907" /> : <Text style={styles.primaryBtnText}>Verify Code</Text>}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.resendBtn, (resendCooldown > 0 || resending) && styles.resendBtnDisabled]}
          onPress={handleResend}
          disabled={resendCooldown > 0 || resending}
          activeOpacity={0.8}
        >
          {resending ? (
            <ActivityIndicator color="#F5C66B" size="small" />
          ) : (
            <View style={styles.resendRow}>
              <Ionicons name="refresh-outline" size={16} color="#F5C66B" />
              <Text style={styles.resendText}>
                {resendCooldown > 0 ? `Resend Code in ${resendCooldown}s` : 'Resend Code'}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.noteBox}>
          <Text style={styles.note}>Code expires in 5 minutes. Maximum 5 incorrect attempts per code.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0907' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, flexGrow: 1 },
  header: { alignItems: 'center', marginBottom: 18, position: 'relative' },
  backBtn: {
    position: 'absolute', left: 0, top: 4, width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#1E1910', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#3D311A',
  },
  iconWrap: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#D4AF37', alignItems: 'center', justifyContent: 'center', marginTop: 10, marginBottom: 10 },
  title: { color: '#FFF0CC', fontSize: 24, fontWeight: '800' },
  subtitle: { color: '#8A806E', fontSize: 12.5, marginTop: 6, textAlign: 'center', lineHeight: 18, maxWidth: '92%' },
  emailHint: { color: '#F5C66B', fontSize: 12, marginTop: 6, fontWeight: '600', maxWidth: '90%' },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255, 91, 100, 0.12)', borderColor: '#FF5B64', borderWidth: 1, padding: 12, borderRadius: 10, marginBottom: 14 },
  errorText: { color: '#FF8A91', fontSize: 12.5, flex: 1 },
  successBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(78, 202, 119, 0.12)', borderColor: '#4ECA77', borderWidth: 1, padding: 12, borderRadius: 10, marginBottom: 14 },
  successText: { color: '#8FE0A8', fontSize: 12.5, flex: 1 },
  otpSection: { marginBottom: 18 },
  otpLabel: { color: '#C7B693', fontSize: 11, fontWeight: '700', letterSpacing: 0.5, marginBottom: 10, textAlign: 'center' },
  otpRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  otpInput: {
    width: 46, height: 56, borderRadius: 12, borderWidth: 1.5, borderColor: '#382D19', backgroundColor: '#15110A',
    color: '#FFF0CC', textAlign: 'center', fontSize: 22, fontWeight: '800',
  },
  otpInputFilled: { borderColor: '#D4AF37', backgroundColor: '#1C170D' },
  primaryBtn: { backgroundColor: '#D4AF37', borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  btnDisabled: { opacity: 0.7 },
  primaryBtnText: { color: '#0A0907', fontSize: 15, fontWeight: '800' },
  resendBtn: { marginTop: 12, alignItems: 'center', paddingVertical: 12, borderWidth: 1, borderColor: '#382D19', borderRadius: 10, backgroundColor: '#18140D' },
  resendBtnDisabled: { opacity: 0.6 },
  resendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resendText: { color: '#F5C66B', fontSize: 13, fontWeight: '700' },
  noteBox: { marginTop: 14 },
  note: { color: '#8A806E', fontSize: 12, textAlign: 'center', lineHeight: 18 },
});
