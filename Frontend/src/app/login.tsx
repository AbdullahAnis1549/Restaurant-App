import AppImage from '../Components/Common/AppImage';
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
import { Redirect, type Href, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAppDispatch, useAppSelector } from '../store';
import {
  clearAuthError, completeMfaLogin, cancelMfa,
  loginUser,
  loginWithGoogle,
  registerUser,
  selectAuthError,
  selectAuthLoading,
  selectIsAuthenticated,
  selectCurrentUser,
} from '../store/slices/authSlice';
import GoogleAuthButton from '../Components/Common/GoogleAuthButton';
import { postLoginDestination, safeAuthRedirect } from '../utils/authNavigation';

export default function LoginScreen() {
  const dispatch = useAppDispatch();
  const settings=useAppSelector(state=>state.settings.data);
  const params = useLocalSearchParams<{ redirect?: string }>();

  const challenge = useAppSelector(state => state.auth.pendingMfa);
  const [securityCode, setSecurityCode] = useState('');
  const loading = useAppSelector(selectAuthLoading);
  const error = useAppSelector(selectAuthError);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);

  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [activeSignIn, setActiveSignIn] = useState<'password' | 'google' | null>(null);

  // Login errors belong to one attempt, not the next visit after password recovery.
  useFocusEffect(React.useCallback(() => {
    dispatch(clearAuthError());
    setLocalError(null);
    setPassword('');
  }, [dispatch]));

  const handleGoogleSignIn = async () => {
    if (loading || activeSignIn) return;
    setLocalError(null); dispatch(clearAuthError()); setActiveSignIn('google');
    try { await dispatch(loginWithGoogle()); } finally { setActiveSignIn(null); }
  };
  const handleSubmit = async () => {
    if (loading || activeSignIn) return;
    setLocalError(null); dispatch(clearAuthError());
    if (isSignUp && (!name.trim() || !email.trim() || !password)) { setLocalError('Please fill in your name, email, and password.'); return; }
    if (!isSignUp && (!email.trim() || !password)) { setLocalError('Please enter your email and password.'); return; }
    setActiveSignIn('password');
    try {
      if (isSignUp) await dispatch(registerUser({ name: name.trim(), email: email.trim(), password, phone: phone.trim(), address: address.trim() }));
      else await dispatch(loginUser({ email: email.trim(), password }));
    } finally { setActiveSignIn(null); }
  };
  // One destination after the complete session (including saved data) is ready.
  if (isAuthenticated && currentUser) return <Redirect href={postLoginDestination(currentUser.role, params.redirect) as Href} />;

  if (challenge) return <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled"><Text style={styles.brandTitle}>Two-step verification</Text><Text style={styles.brandSubtitle}>Enter the 6-digit code from your authenticator, or a recovery code. Each code can only be used once.</Text>{error ? <Text style={styles.errorText}>{error}</Text> : null}<TextInput accessibilityLabel="Authenticator or recovery code" style={[styles.input, {color:'#fff', borderColor:'#514126', borderWidth:1, marginVertical:20, minHeight:52, paddingHorizontal:12}]} value={securityCode} onChangeText={setSecurityCode} autoCapitalize="none" autoCorrect={false} maxLength={39} placeholder="Authenticator or recovery code" placeholderTextColor="#A89A7C"/><TouchableOpacity style={styles.submitBtn} disabled={loading || !securityCode.trim()} onPress={() => { void dispatch(completeMfaLogin(securityCode.trim())); }}><Text style={styles.submitBtnText}>{loading ? 'Verifying...' : 'Verify and sign in'}</Text></TouchableOpacity><TouchableOpacity style={{padding:20}} disabled={loading} onPress={() => {setSecurityCode('');setPassword('');dispatch(cancelMfa());}}><Text style={styles.forgotPasswordText}>Back to sign in</Text></TouchableOpacity></ScrollView></KeyboardAvoidingView>;
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar barStyle="light-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={22} color="#F5C66B" />
          </TouchableOpacity>

          <View style={styles.brandIconWrapper}>
            {settings?.logo?<AppImage size="logo" source={{uri:settings.logo}} style={{width:52,height:52,borderRadius:12}}/>:<Ionicons name="restaurant" size={32} color="#0A0907" />}
          </View>
          <Text style={styles.brandTitle}>{settings?.restaurantName || 'Welcome'}</Text>
          <Text style={styles.brandSubtitle}>
            {isSignUp
              ? 'Create an account to order your favourites'
              : 'Sign in to access your orders and rewards'}
          </Text>
        </View>

        {/* Auth Mode Toggle Tabs */}
        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[styles.toggleBtn, !isSignUp && styles.activeToggleBtn]}
            onPress={() => {
              setIsSignUp(false);
              setLocalError(null);
              dispatch(clearAuthError());
            }}
          >
            <Text style={[styles.toggleText, !isSignUp && styles.activeToggleText]}>
              Sign In
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toggleBtn, isSignUp && styles.activeToggleBtn]}
            onPress={() => {
              setIsSignUp(true);
              setLocalError(null);
              dispatch(clearAuthError());
            }}
          >
            <Text style={[styles.toggleText, isSignUp && styles.activeToggleText]}>
              Create Account
            </Text>
          </TouchableOpacity>
        </View>

        {/* Error Message Banner */}
        {(localError || error) && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color="#FF5B64" />
            <Text style={styles.errorText}>{localError || error}</Text>
          </View>
        )}

        {/* Form Inputs */}
        <View style={styles.form}>
          {isSignUp && (
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>FULL NAME *</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="person-outline" size={18} color="#A89A7C" />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Alexander Vance"
                  placeholderTextColor="#666"
                  value={name}
                  onChangeText={setName}
                />
              </View>
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>EMAIL ADDRESS *</Text>
            <View style={styles.inputWrapper}>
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

          {isSignUp && (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>PHONE NUMBER *</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="call-outline" size={18} color="#A89A7C" />
                  <TextInput
                    style={styles.input}
                    placeholder="Your phone number"
                    placeholderTextColor="#666"
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>DELIVERY ADDRESS *</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="location-outline" size={18} color="#A89A7C" />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. House and street address"
                    placeholderTextColor="#666"
                    value={address}
                    onChangeText={setAddress}
                  />
                </View>
              </View>
            </>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>PASSWORD *</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="lock-closed-outline" size={18} color="#A89A7C" />
              <TextInput
                style={styles.input}
                placeholder="Enter your secret password"
                placeholderTextColor="#666"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color="#A89A7C"
                />
              </TouchableOpacity>
            </View>
          </View>

          {!isSignUp && (
            <TouchableOpacity
              style={styles.forgotPasswordLink}
              onPress={() => {
                dispatch(clearAuthError());
                setLocalError(null);
                router.push({ pathname: '/forgot-password', params: { redirect: safeAuthRedirect(params.redirect) } });
              }}
            >
              <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
            </TouchableOpacity>
          )}

          {/* Submit Button */}
          <TouchableOpacity
            style={styles.submitBtn}
            activeOpacity={0.85}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading && activeSignIn === 'password' ? (
              <ActivityIndicator color="#0A0907" size="small" />
            ) : (
              <>
                <Text style={styles.submitBtnText}>
                  {isSignUp ? 'Create Account' : 'Sign In Now'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#0A0907" />
              </>
            )}
          </TouchableOpacity>
          <GoogleAuthButton onPress={() => void handleGoogleSignIn()} loading={loading && activeSignIn === 'google'} disabled={loading || activeSignIn !== null} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0907',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
    position: 'relative',
  },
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
  },
  brandIconWrapper: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#D4AF37',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 10,
  },
  brandTitle: {
    color: '#FFF0CC',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  brandSubtitle: {
    color: '#8A806E',
    fontSize: 12.5,
    marginTop: 4,
    textAlign: 'center',
    maxWidth: '80%',
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#18140D',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  activeToggleBtn: {
    backgroundColor: '#D4AF37',
  },
  toggleText: {
    color: '#8A806E',
    fontSize: 13,
    fontWeight: '700',
  },
  activeToggleText: {
    color: '#0A0907',
  },
  errorBanner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(255, 91, 100, 0.12)',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  errorText: {
    color: '#FF8A91',
    fontSize: 12.5,
    lineHeight: 18,
    minWidth: 0,
    flexShrink: 1,
    flex: 1,
  },
  form: {
    gap: 14,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    color: '#C7B693',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#16120C',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  input: {
    flex: 1,
    color: '#FFF0CC',
    fontSize: 14,
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  forgotPasswordLink: {
    alignSelf: 'flex-end',
    marginTop: 2,
    marginBottom: 2,
  },
  forgotPasswordText: {
    color: '#F5C66B',
    fontSize: 12.5,
    fontWeight: '700',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#D4AF37',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 10,
  },
  submitBtnText: {
    color: '#0A0907',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
