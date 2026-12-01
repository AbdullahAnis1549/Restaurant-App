import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useAppSelector } from '../store';
import { selectCartTotalCount } from '../store/slices/cartSlice';
import { selectIsAuthenticated } from '../store/slices/authSlice';

export default function Bottombar() {
  const pathname = usePathname();
  const totalCount = useAppSelector(selectCartTotalCount);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  const isHome = pathname === '/' || pathname === '/index';
  const isMenu = pathname === '/menu';
  const isOrders = pathname === '/orders';
  const isCart = pathname === '/cart';
  const isProfile = pathname === '/profile';

  return (
    <View style={styles.container}>
      {/* Menu Tab */}
      <TouchableOpacity
        style={styles.tabBtn}
        onPress={() => router.push('/menu')}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel="Menu"
      >
        <Ionicons
          name={isMenu ? 'restaurant' : 'restaurant-outline'}
          size={24}
          color={isMenu ? '#F5C66B' : '#A89A7C'}
        />
        <Text style={[styles.tabLabel, isMenu && styles.activeTabLabel]}>
          Menu
        </Text>
      </TouchableOpacity>

      {/* Orders Tab (Replacing duplicate Saved icon) */}
      <TouchableOpacity
        style={styles.tabBtn}
        onPress={() => router.push('/orders' as any)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel="My Orders"
      >
        <View style={styles.iconWrapper}>
          <Ionicons
            name={isOrders ? 'receipt' : 'receipt-outline'}
            size={24}
            color={isOrders ? '#F5C66B' : '#A89A7C'}
          />
        </View>
        <Text style={[styles.tabLabel, isOrders && styles.activeTabLabel]}>
          Orders
        </Text>
      </TouchableOpacity>

      {/* Center Home Button */}
      <TouchableOpacity
        style={[styles.homeBtn, isHome ? styles.homeBtnActive : styles.homeBtnInactive]}
        onPress={() => router.push('/')}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Home"
      >
        <Ionicons
          name="home"
          size={25}
          color={isHome ? '#0A0907' : '#F5C66B'}
        />
      </TouchableOpacity>

      {/* Cart Tab */}
      <TouchableOpacity
        style={styles.tabBtn}
        onPress={() => router.push('/cart')}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel="Cart"
      >
        <View style={styles.iconWrapper}>
          <Ionicons
            name={isCart ? 'cart' : 'cart-outline'}
            size={24}
            color={isCart ? '#F5C66B' : '#A89A7C'}
          />
          {isAuthenticated && totalCount > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>{totalCount}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.tabLabel, isCart && styles.activeTabLabel]}>
          Cart
        </Text>
      </TouchableOpacity>

      {/* Profile Tab */}
      <TouchableOpacity
        style={styles.tabBtn}
        onPress={() => router.push('/profile')}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel="Profile"
      >
        <Ionicons
          name={isProfile ? 'person' : 'person-outline'}
          size={24}
          color={isProfile ? '#F5C66B' : '#A89A7C'}
        />
        <Text style={[styles.tabLabel, isProfile && styles.activeTabLabel]}>
          Profile
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 56,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#0F0D09',
    borderTopWidth: 1,
    borderTopColor: '#251E13',
    paddingHorizontal: 8,
  },
  tabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    minWidth: 50,
  },
  iconWrapper: {
    position: 'relative',
  },
  tabLabel: {
    fontSize: 10,
    color: '#8D8069',
    fontWeight: '600',
    marginTop: 2,
  },
  activeTabLabel: {
    color: '#F5C66B',
    fontWeight: '800',
  },
  homeBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -20,
    borderWidth: 2,
    elevation: 4,
  },
  homeBtnActive: {
    backgroundColor: '#F5C66B',
    borderColor: '#F5C66B',
  },
  homeBtnInactive: {
    backgroundColor: '#1E1910',
    borderColor: '#4A3B1F',
  },
  tabBadge: {
    position: 'absolute',
    top: -3,
    right: -8,
    backgroundColor: '#E45B48',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
});
