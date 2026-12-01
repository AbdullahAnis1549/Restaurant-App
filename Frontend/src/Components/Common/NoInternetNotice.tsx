import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { networkService } from '../../services/networkService';

export default function NoInternetNotice() {
  const [isOnline, setIsOnline] = useState(true);
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    const unsubscribe = networkService.subscribe((online) => {
      setIsOnline(online);
    });
    return () => unsubscribe();
  }, []);

  const handleRetry = async () => {
    setIsRetrying(true);
    await networkService.checkConnectivity();
    setTimeout(() => setIsRetrying(false), 800);
  };

  if (isOnline) return null;

  return (
    <View style={styles.bannerContainer}>
      <View style={styles.bannerLeft}>
        <Ionicons name="cloud-offline" size={18} color="#FFD166" />
        <Text style={styles.bannerText}>
          Offline: Reconnecting to restaurant server...
        </Text>
      </View>
      <TouchableOpacity
        style={styles.retryBtn}
        onPress={handleRetry}
        disabled={isRetrying}
      >
        {isRetrying ? (
          <ActivityIndicator size="small" color="#0A0907" />
        ) : (
          <Text style={styles.retryBtnText}>Retry</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerContainer: {
    backgroundColor: '#3D2808',
    borderColor: '#F5C66B',
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 9999,
    width: '100%',
    overflow: 'hidden',
  },
  bannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 10,
  },
  bannerText: {
    color: '#FFF0CC',
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  retryBtn: {
    backgroundColor: '#F5C66B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retryBtnText: {
    color: '#0A0907',
    fontSize: 12,
    fontWeight: 'bold',
  },
});
