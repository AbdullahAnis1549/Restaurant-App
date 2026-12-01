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
import { useAppDispatch, useAppSelector } from '../store';
import { postLoginDestination, safeAuthRedirect } from '../utils/authNavigation';
import { clearAuthError } from '../store/slices/authSlice';

export default function ResetPasswordScreen() {
  const currentAccount = useAppSelector(state => state.auth.user);
  const dispatch = useAppDispatch();
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (redirectTimer.current) clearTimeout(redirectTimer.current);
  }, []);

  const returnToLogin = () => {
    if (redirectTimer.current) clearTimeout(redirectTimer.current);
    redirectTimer.current = null;
    dispatch(clearAuthError());
    router.dismissTo({ pathname: '/login', params: { redirect: safeAuthRedirect(params.redirect) } });
  };
  const params = useLocalSearchParams<{ token?: string; email?: string; redirect?: string }>();
  const resetToken = useMemo(() => String(params.token || ''), [params.token]);
  const email = useMemo(() => String(params.email || '').toLowerCase(), [params.email]);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (currentAccount) return;
    if (!resetToken) {
      router.replace('/forgot-password');
    }
  }, [resetToken, currentAccount]);

  const handleReset = async () => {
    if (loading || success) return;
    setError(null);
    setSuccess(null);

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Password and Confirm Password must match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', {
        resetToken,
        newPassword,
        confirmPassword,
      });
      dispatch(clearAuthError());
      setSuccess(res?.data?.message || 'Your password has been reset successfully.');
      redirectTimer.current = setTimeout(returnToLogin, 1200);
    } catch (err: any) {
      setError(err?.message || 'Unable to reset password. Please request a new code.');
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
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color="#F5C66B" />
          </TouchableOpacity>
          <View style={styles.iconWrap}>
            <Ionicons name="key-outline" size={30} color="#0A0907" />
          </View>
          <Text style={styles.title}>Create New Password</Text>
          <Text style={styles.subtitle}>Set a new password for your account and sign in again securely.</Text>
          {email ? <Text style={styles.emailHint}>{email}</Text> : null}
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
            <Text style={styles.label}>NEW PASSWORD</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={18} color="#A89A7C" />
              <TextInput
                style={styles.input}
                placeholder="Enter new password"
                placeholderTextColor="#666"
                secureTextEntry={!showNew}
                value={newPassword}
                onChangeText={setNewPassword}
              />
              <TouchableOpacity onPress={() => setShowNew((v) => !v)}>
                <Ionicons name={showNew ? 'eye-off-outline' : 'eye-outline'} size={19} color="#A89A7C" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>CONFIRM PASSWORD</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={18} color="#A89A7C" />
              <TextInput
                style={styles.input}
                placeholder="Confirm new password"
                placeholderTextColor="#666"
                secureTextEntry={!showConfirm}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
              <TouchableOpacity onPress={() => setShowConfirm((v) => !v)}>
                <Ionicons name={showConfirm ? 'eye-off-outline' : 'eye-outline'} size={19} color="#A89A7C" />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleReset} disabled={loading || Boolean(success)} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color="#0A0907" /> : <Text style={styles.primaryBtnText}>Reset Password</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={returnToLogin}>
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
  backBtn: { position: 'absolute', left: 0, top: 4, width: 38, height: 38, borderRadius: 19, backgroundColor: '#1E1910', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#3D311A' },
  iconWrap: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#D4AF37', alignItems: 'center', justifyContent: 'center', marginTop: 10, marginBottom: 10 },
  title: { color: '#FFF0CC', fontSize: 24, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: '#8A806E', fontSize: 12.5, marginTop: 6, textAlign: 'center', lineHeight: 18 },
  emailHint: { color: '#F5C66B', fontSize: 12, marginTop: 6, fontWeight: '600' },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255, 91, 100, 0.12)', borderColor: '#FF5B64', borderWidth: 1, padding: 12, borderRadius: 10, marginBottom: 14 },
  errorText: { color: '#FF8A91', fontSize: 12.5, flex: 1 },
  successBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(78, 202, 119, 0.12)', borderColor: '#4ECA77', borderWidth: 1, padding: 12, borderRadius: 10, marginBottom: 14 },
  successText: { color: '#8FE0A8', fontSize: 12.5, flex: 1 },
  form: { gap: 14 },
  inputGroup: { gap: 6 },
  label: { color: '#C7B693', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#15110A', borderWidth: 1, borderColor: '#382D19', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  input: { flex: 1, color: '#FFF0CC', fontSize: 14, padding: 0 },
  primaryBtn: { backgroundColor: '#D4AF37', borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryBtnText: { color: '#0A0907', fontSize: 15, fontWeight: '800' },
  secondaryBtn: { alignItems: 'center', paddingVertical: 10 },
  secondaryBtnText: { color: '#F5C66B', fontSize: 13, fontWeight: '700' },
});
