import GoogleAccountLink from '../Components/Common/GoogleAccountLink';
import { signOutGoogle } from '../services/googleAuth';
import { unregisterCurrentPushDevice } from '../services/pushNotifications';

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useAppDispatch, useAppSelector } from '../store';
import {
  logout,
  selectCurrentUser,
  selectIsAuthenticated,
  updateUserProfile,
} from '../store/slices/authSlice';
import { clearCart } from '../store/slices/cartSlice';
import { clearFavorites } from '../store/slices/favoritesSlice';

export default function ProfileScreen() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);

  // Edit Profile Modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [editMessage, setEditMessage] = useState<string | null>(null);

  const openEditModal = () => {
    setEditName(currentUser?.name || '');
    setEditPhone(currentUser?.phone || '');
    setEditAddress(currentUser?.savedAddresses?.[0]?.address || '');
    setEditMessage(null);
    setShowEditModal(true);
  };

  const handleSaveProfile = async () => {
    setIsUpdating(true);
    setEditMessage(null);

    try {
      const savedAddresses = editAddress.trim()
        ? [
          {
            label: 'Primary Address',
            address: editAddress.trim(),
            isDefault: true,
          },
        ]
        : currentUser?.savedAddresses || [];

      await dispatch(
        updateUserProfile({
          name: editName.trim(),
          phone: editPhone.trim(),
          savedAddresses,
        })
      ).unwrap();

      setEditMessage('Profile updated successfully!');

      setTimeout(() => {
        setShowEditModal(false);
        setEditMessage(null);
      }, 1000);
    } catch (err: any) {
      setEditMessage(err || 'Failed to update profile');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleLogout = () => {
    void unregisterCurrentPushDevice().catch(() => {});
    void signOutGoogle();
    dispatch(logout());
    dispatch(clearCart());
    dispatch(clearFavorites());
    router.replace('/login');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Page Heading */}
        <View style={styles.headingRow}>
          <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
          <Text style={styles.title}>Account Profile</Text>
        </View>

        {/* Member Profile Card */}
        {isAuthenticated ? (
          <>
            <View style={styles.memberCard}>
              <View style={styles.avatarCircle}>
                <Ionicons name="person" size={28} color="#0A0907" />
              </View>

              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>
                  {currentUser?.name}
                </Text>

                <Text style={styles.memberEmail}>
                  {currentUser?.email}
                </Text>

                {currentUser?.phone ? (
                  <Text style={styles.memberPhone}>
                    {currentUser.phone}
                  </Text>
                ) : null}

                {currentUser?.savedAddresses?.[0]?.address ? (
                  <Text style={styles.memberAddress} numberOfLines={1}>
                    📍 {currentUser.savedAddresses[0].address}
                  </Text>
                ) : null}

                <View style={styles.badgeRow}>
                  <View style={styles.goldBadge}>
                    <Ionicons
                      name="shield-checkmark"
                      size={11}
                      color="#0A0907"
                    />

                    <Text style={styles.goldBadgeText}>
                      {currentUser?.role === 'admin'
                        ? 'CHEF ADMIN'
                        : 'MEMBER'}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.editProfileBtn}
                    onPress={openEditModal}
                  >
                    <Ionicons
                      name="pencil-sharp"
                      size={11}
                      color="#F5C66B"
                    />
                    <Text style={styles.editProfileText}>Edit</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <TouchableOpacity style={styles.orderHistoryBtn} onPress={() => router.push('/account-security' as Href)} accessibilityRole="button"><Ionicons name="shield-checkmark-outline" size={22} color="#F5C66B"/><View style={{flex:1, marginLeft:12}}><Text style={styles.orderHistoryTitle}>Account security</Text><Text style={styles.orderHistorySub}>Email verification and two-step login</Text></View><Ionicons name="chevron-forward" size={18} color="#F5C66B"/></TouchableOpacity>
            {/* Admin Portal */}
            {currentUser?.role === 'admin' && (
              <TouchableOpacity
                style={styles.adminPortalCTA}
                activeOpacity={0.85}
                onPress={() => router.push('/admin' as any)}
              >
                <View style={styles.adminPortalCTALeft}>
                  <Ionicons
                    name="shield-checkmark"
                    size={20}
                    color="#0A0907"
                  />

                  <View>
                    <Text style={styles.adminPortalCTATitle}>
                      Executive Control Portal
                    </Text>

                    <Text style={styles.adminPortalCTASub}>
                      Live Orders, Menu Inventory & Customer Support
                    </Text>
                  </View>
                </View>

                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color="#0A0907"
                />
              </TouchableOpacity>
            )}

            {/* Order History Shortcut */}
            <TouchableOpacity
              style={styles.orderHistoryBtn}
              activeOpacity={0.8}
              onPress={() => router.push('/orders')}
            >
              <View style={styles.orderHistoryLeft}>
                <View style={styles.orderHistoryIcon}>
                  <Ionicons
                    name="receipt-outline"
                    size={20}
                    color="#F5C66B"
                  />
                </View>

                <View style={styles.orderHistoryInfo}>
                  <Text style={styles.orderHistoryTitle}>
                    Order History
                  </Text>

                  <Text style={styles.orderHistorySub}>
                    View your past and active orders
                  </Text>
                </View>
              </View>

              <View style={styles.orderHistoryLink}>
                <Text style={styles.orderHistoryLinkText}>
                  View Order History
                </Text>

                <Ionicons
                  name="arrow-forward"
                  size={15}
                  color="#F5C66B"
                />
              </View>
            </TouchableOpacity>
          </>
        ) : (
          /* Guest Profile Card */
          <View style={styles.guestCard}>
            <View style={styles.guestIconCircle}>
              <Ionicons
                name="person-outline"
                size={32}
                color="#F5C66B"
              />
            </View>

            <Text style={styles.guestTitle}>Guest Visitor</Text>

            <Text style={styles.guestSubtitle}>
              Sign in to place orders, track live preparation, and access
              member benefits.
            </Text>

            <TouchableOpacity
              style={styles.signInBtn}
              activeOpacity={0.85}
              onPress={() => router.push('/login')}
            >
              <Text style={styles.signInBtnText}>
                Sign In / Register
              </Text>

              <Ionicons
                name="arrow-forward"
                size={16}
                color="#0A0907"
              />
            </TouchableOpacity>
          </View>
        )}

        <GoogleAccountLink />
        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={styles.menuActionBtn}
            activeOpacity={0.8}
            onPress={() => router.push('/menu')}
          >
            <Ionicons
              name="restaurant-outline"
              size={18}
              color="#F5C66B"
            />

            <Text style={styles.menuActionBtnText}>
              Explore Full Menu
            </Text>
          </TouchableOpacity>

          {isAuthenticated && (
            <TouchableOpacity
              style={styles.logoutBtn}
              activeOpacity={0.8}
              onPress={handleLogout}
            >
              <Ionicons
                name="log-out-outline"
                size={18}
                color="#FF5B64"
              />

              <Text style={styles.logoutBtnText}>
                Log Out of Account
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* EDIT PROFILE MODAL */}
      <Modal
        visible={showEditModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isUpdating) setShowEditModal(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>

              <TouchableOpacity
                onPress={() => setShowEditModal(false)}
                disabled={isUpdating}
              >
                <Ionicons
                  name="close-circle"
                  size={24}
                  color="#8A806E"
                />
              </TouchableOpacity>
            </View>

            {editMessage && (
              <View style={styles.modalMsgBox}>
                <Text style={styles.modalMsgText}>
                  {editMessage}
                </Text>
              </View>
            )}

            {/* Full Name */}
            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>
                FULL NAME
              </Text>

              <TextInput
                style={styles.modalInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter full name"
                placeholderTextColor="#736550"
              />
            </View>

            {/* Phone */}
            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>
                CONTACT PHONE
              </Text>

              <TextInput
                style={styles.modalInput}
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="0300 1234567"
                placeholderTextColor="#736550"
                keyboardType="phone-pad"
              />
            </View>

            {/* Address */}
            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>
                PRIMARY DELIVERY ADDRESS
              </Text>

              <TextInput
                style={[
                  styles.modalInput,
                  {
                    height: 64,
                    textAlignVertical: 'top',
                  },
                ]}
                value={editAddress}
                onChangeText={setEditAddress}
                placeholder="Default delivery address"
                placeholderTextColor="#736550"
                multiline
              />
            </View>

            {/* Save Button */}
            <TouchableOpacity
              style={styles.saveProfileBtn}
              activeOpacity={0.85}
              disabled={isUpdating}
              onPress={handleSaveProfile}
            >
              {isUpdating ? (
                <ActivityIndicator
                  size="small"
                  color="#0A0907"
                />
              ) : (
                <Text style={styles.saveProfileBtnText}>
                  Save Changes
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0907',
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },

  headingRow: {
    marginBottom: 20,
  },

  eyebrow: {
    color: '#F5C66B',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.5,
  },

  title: {
    color: '#FFF0CC',
    fontSize: 22,
    fontWeight: '800',
  },

  // Member Card
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15110A',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2F2615',
    marginBottom: 20,
  },

  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F5C66B',
    alignItems: 'center',
    justifyContent: 'center',
  },

  memberInfo: {
    marginLeft: 14,
    flex: 1,
  },

  memberName: {
    color: '#FFF0CC',
    fontSize: 16,
    fontWeight: '800',
  },

  memberEmail: {
    color: '#8A806E',
    fontSize: 12,
    marginTop: 2,
  },

  memberPhone: {
    color: '#A89A7C',
    fontSize: 11.5,
    marginTop: 2,
  },

  memberAddress: {
    color: '#736550',
    fontSize: 11,
    marginTop: 2,
  },

  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },

  goldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },

  goldBadgeText: {
    color: '#0A0907',
    fontSize: 9.5,
    fontWeight: '800',
  },

  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#3D311A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },

  editProfileText: {
    color: '#F5C66B',
    fontSize: 10,
    fontWeight: '700',
  },

  // Guest Card
  guestCard: {
    backgroundColor: '#15110A',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2F2615',
    marginBottom: 20,
  },

  guestIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1E1910',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3D311A',
    marginBottom: 12,
  },

  guestTitle: {
    color: '#FFF0CC',
    fontSize: 18,
    fontWeight: '800',
  },

  guestSubtitle: {
    color: '#8A806E',
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 18,
  },

  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
  },

  signInBtnText: {
    color: '#0A0907',
    fontSize: 13.5,
    fontWeight: '800',
  },

  // Order History Shortcut
  orderHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#15110A',
    borderWidth: 1,
    borderColor: '#382D19',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
  },

  orderHistoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 1,
  },

  orderHistoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#1E1910',
    alignItems: 'center',
    justifyContent: 'center',
  },

  orderHistoryInfo: {
    flexShrink: 1,
  },

  orderHistoryTitle: {
    color: '#FFF0CC',
    fontSize: 14,
    fontWeight: '800',
  },

  orderHistorySub: {
    color: '#8A806E',
    fontSize: 11,
    marginTop: 3,
  },

  orderHistoryLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginLeft: 8,
  },

  orderHistoryLinkText: {
    color: '#F5C66B',
    fontSize: 11,
    fontWeight: '700',
  },

  // Action Buttons
  actionsContainer: {
    gap: 12,
    marginTop: 8,
  },

  menuActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#18140D',
    borderWidth: 1,
    borderColor: '#382D19',
    paddingVertical: 14,
    borderRadius: 12,
  },

  menuActionBtnText: {
    color: '#F5C66B',
    fontSize: 14,
    fontWeight: '700',
  },

  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 91, 100, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 91, 100, 0.3)',
    paddingVertical: 14,
    borderRadius: 12,
  },

  logoutBtnText: {
    color: '#FF8A91',
    fontSize: 14,
    fontWeight: '700',
  },

  // Edit Profile Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  modalCard: {
    backgroundColor: '#15110A',
    borderRadius: 18,
    padding: 20,
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderColor: '#3D311A',
    gap: 12,
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },

  modalTitle: {
    color: '#FFF0CC',
    fontSize: 18,
    fontWeight: '800',
  },

  modalMsgBox: {
    backgroundColor: 'rgba(245, 198, 107, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 198, 107, 0.3)',
    borderRadius: 8,
    padding: 8,
  },

  modalMsgText: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },

  modalInputGroup: {
    gap: 6,
  },

  modalInputLabel: {
    color: '#8A806E',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  modalInput: {
    backgroundColor: '#1E1910',
    borderWidth: 1,
    borderColor: '#382D19',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#FFF0CC',
    fontSize: 13,
  },

  saveProfileBtn: {
    backgroundColor: '#F5C66B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },

  saveProfileBtnText: {
    color: '#0A0907',
    fontSize: 14,
    fontWeight: '800',
  },

  // Admin Portal
  adminPortalCTA: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F5C66B',
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
  },

  adminPortalCTALeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  adminPortalCTATitle: {
    color: '#0A0907',
    fontSize: 14,
    fontWeight: '800',
  },

  adminPortalCTASub: {
    color: '#302613',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
});
