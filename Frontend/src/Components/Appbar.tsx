import AppImage from './Common/AppImage';
import React from 'react';
import {  StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppSelector } from '../store';
import { selectCartTotalCount } from '../store/slices/cartSlice';
import { selectFavoritesCount } from '../store/slices/favoritesSlice';
import { selectIsAuthenticated } from '../store/slices/authSlice';

export default function Appbar() {
  const settings=useAppSelector(state=>state.settings.data);
  const totalCount = useAppSelector(selectCartTotalCount);
  const favoritesCount = useAppSelector(selectFavoritesCount);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  return (
    <View style={styles.container}>
      {/* Brand Section */}
      <TouchableOpacity
        style={styles.brandContainer}
        activeOpacity={0.8}
        onPress={() => router.push('/')}
      >
        {settings?.logo?<AppImage size="logo" source={{uri:settings.logo}} variants={settings.logoVariants} style={styles.logo}/>:<View style={[styles.logo,{alignItems:'center',justifyContent:'center'}]}><Ionicons name="restaurant-outline" size={23} color="#F5C66B"/></View>}
        <View style={styles.brandTextWrapper}>
          <Text numberOfLines={1} style={styles.title}>{settings?.restaurantName || 'Restaurant'}</Text>
          <Text style={styles.tagline}>GOOD FOOD • GREAT MOOD</Text>
        </View>
      </TouchableOpacity>

      {/* Right Actions: Favorites & Cart */}
      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('./notifications')} accessibilityRole="button" accessibilityLabel="Offers and notifications"><Ionicons name="notifications-outline" size={24} color="#F5C66B" /></TouchableOpacity>
        {/* Favorites */}
        <TouchableOpacity
          style={styles.actionBtn}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => router.push('/favorites')}
          accessibilityRole="button"
          accessibilityLabel="Favorites"
        >
          <Ionicons name="heart-outline" size={26} color="#F5C66B" />
          {isAuthenticated && favoritesCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{favoritesCount}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Cart */}
        <TouchableOpacity
          style={styles.actionBtn}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => router.push('/cart')}
          accessibilityRole="button"
          accessibilityLabel="Shopping Cart"
        >
          <Ionicons name="cart-outline" size={26} color="#F5C66B" />
          {isAuthenticated && totalCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{totalCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0A0907',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1A160F',
  },
  brandContainer: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#F5C66B',
  },
  brandTextWrapper: {
    flexShrink: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#F5C66B',
    letterSpacing: 0.3,
  },
  tagline: {
    fontSize: 8.5,
    color: '#FFF0CC',
    letterSpacing: 1.2,
    marginTop: 1,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionBtn: {
    position: 'relative',
    padding: 2,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -7,
    backgroundColor: '#E45B48',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#0A0907',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
  },
});
