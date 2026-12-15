import {fetchRestaurantSettings} from '../store/slices/settingsSlice';
import RestaurantSettingsSync from '../Components/Common/RestaurantSettingsSync';
import React, { useCallback, useEffect, useRef } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { ActivityIndicator, Platform, StatusBar, View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { store, useAppDispatch, useAppSelector } from '../store';
import { initializeSession } from '../store/slices/authSlice';
import Appbar from '../Components/Appbar';
import NotificationRegistration from '../Components/Common/NotificationRegistration';
import AccountDataSync from '../Components/Common/AccountDataSync';
import FloatingChat from '../Components/Common/FloatingChat';
import Bottombar from '../Components/Bottombar';
import NoInternetNotice from '../Components/Common/NoInternetNotice';

// Register before React renders so native startup does not reveal an intermediate frame.
if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
  SplashScreen.setOptions({ duration: 250, fade: true });
}

function AppInitializer({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const initialized = useAppSelector(state => state.auth.initialized);
  const splashDismissed = useRef(false);
  const onInitialLayout = useCallback(() => {
    if (Platform.OS === 'web' || !initialized || splashDismissed.current) return;
    splashDismissed.current = true;
    void SplashScreen.hideAsync().catch(() => {});
  }, [initialized]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = '#0A0907';
      document.body.style.backgroundColor = '#0A0907';
      document.documentElement.style.overflowX = 'hidden';
      document.body.style.overflowX = 'hidden';
      const root = document.getElementById('root');
      if (root) {
        root.style.backgroundColor = '#0A0907';
        root.style.minHeight = '100vh';
        root.style.overflowX = 'hidden';
      }
    }

    void dispatch(fetchRestaurantSettings());
    void dispatch(initializeSession());
  }, [dispatch]);

  if (!initialized) {
    if (Platform.OS !== 'web') return null;
    return <View style={{ flex: 1, backgroundColor: '#0A0907', alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#F5C66B" accessibilityLabel="Restoring session" /></View>;
  }
  return <View style={{ flex: 1, backgroundColor: '#0A0907' }} onLayout={onInitialLayout}>{children}</View>;
}

function MainLayout() {
  const pathname = usePathname();
  const isAdmin = useAppSelector(state => state.auth.isAuthenticated && state.auth.user?.role === 'admin');
  const isAuthenticated = useAppSelector(state => state.auth.isAuthenticated);
  // Admin is a 100% dedicated standalone management portal (no customer Appbar or Bottombar)
  const isChatScreen = pathname === '/chat' || pathname === '/admin-chat';
  const isAdminScreen = pathname === '/admin' || pathname.startsWith('/admin');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0A0907' }} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="light-content" />
      <RestaurantSettingsSync />
      <NoInternetNotice />
      <NotificationRegistration />
      <AccountDataSync />
      {!isAdminScreen && !isChatScreen && <Appbar />}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#0A0907' },
          animation: 'fade',
        }}
      >
        <Stack.Protected guard={isAdmin} redirectTo={isAuthenticated ? '/' : '/login'}>
          <Stack.Screen name="admin" />
          <Stack.Screen name="admin-chat" />
          <Stack.Screen name="admin-notifications" />
        </Stack.Protected>
      </Stack>
      {!isAdminScreen && !isChatScreen && <Bottombar />}
      {!isAdminScreen && !isChatScreen && <FloatingChat />}
    </SafeAreaView>
  );
}

export default function Layout() {
  return (
    <Provider store={store}>
      <AppInitializer>
        <MainLayout />
      </AppInitializer>
    </Provider>
  );
}
