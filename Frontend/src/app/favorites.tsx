import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppDispatch, useAppSelector } from '../store';
import { selectFavoriteIds, setFavorites } from '../store/slices/favoritesSlice';
import { fetchDishes, selectDishesList, selectDishesLoading } from '../store/slices/dishSlice';
import { selectIsAuthenticated } from '../store/slices/authSlice';
import { Dish } from '../types/dish';
import DishCard from '../Components/Common/DishCard';
import DishDetails from '../Components/Menu/DishDetails';

export default function FavoritesScreen() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const favorites = useAppSelector(selectFavoriteIds);
  const allDishes = useAppSelector(selectDishesList);
  const dishesLoading = useAppSelector(selectDishesLoading);
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);

  useEffect(() => {
    if (allDishes.length === 0) {
      dispatch(fetchDishes());
    }
  }, [allDishes.length, dispatch]);

  // Purge any stale/deleted dish IDs from favorites that do not exist in the database
  useEffect(() => {
    if (allDishes.length > 0 && favorites.length > 0) {
      const validIds = favorites.filter((favId) =>
        allDishes.some((d) => String(d._id || d.id) === String(favId))
      );
      if (validIds.length !== favorites.length) {
        dispatch(setFavorites(validIds));
      }
    }
  }, [allDishes, favorites, dispatch]);

  const favoriteDishes = useMemo(() => {
    const ids = new Set(favorites.map(String));
    return allDishes.filter(d => ids.has(String(d._id || d.id)));
  }, [allDishes, favorites]);

  if (!isAuthenticated) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.centerContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="lock-closed-outline" size={42} color="#F5C66B" />
          </View>
          <Text style={styles.emptyTitle}>Sign In to View Favorites</Text>
          <Text style={styles.emptySubtitle}>
            Save your favorite dishes here so you can order them quickly anytime.
          </Text>
          <TouchableOpacity
            style={styles.actionButton}
            activeOpacity={0.8}
            onPress={() => router.push('/login?redirect=/favorites')}
          >
            <Text style={styles.actionButtonText}>Sign In Now</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Show clean spinner while initial dishes are fetching so "No favorites" doesn't flash
  if (dishesLoading && allDishes.length === 0) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#F5C66B" />
          <Text style={styles.loadingText}>Loading your favorites...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {favoriteDishes.length === 0 ? (
        <View style={styles.centerContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="heart-outline" size={44} color="#F5C66B" />
          </View>
          <Text style={styles.emptyTitle}>No favorites yet</Text>
          <Text style={styles.emptySubtitle}>
            Tap the heart icon on any dish to save it here for quick and easy ordering.
          </Text>
          <TouchableOpacity
            style={styles.actionButton}
            activeOpacity={0.8}
            onPress={() => router.push('/menu')}
          >
            <Text style={styles.actionButtonText}>Browse Menu</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={favoriteDishes}
          numColumns={2}
          keyExtractor={item => String(item._id || item.id)}
          contentContainerStyle={styles.scrollContent}
          columnWrapperStyle={{ justifyContent: 'space-between', marginBottom: 12 }}
          showsVerticalScrollIndicator={false}
          initialNumToRender={6}
          maxToRenderPerBatch={4}
          windowSize={5}
          updateCellsBatchingPeriod={50}
          removeClippedSubviews={Platform.OS === 'android'}
          ListHeaderComponent={<View style={styles.headingRow}>
            <View>
              <Text style={styles.eyebrow}>SAVED DISHES</Text>
              <Text style={styles.title}>Your Favorites ({favoriteDishes.length})</Text>
            </View>
          </View>}
          renderItem={({ item }) => <View style={{ width: '48.5%' }}><DishCard dish={item} fullWidth onPress={() => setSelectedDish(item)} /></View>}
        />
      )}

      {/* Dish Details Modal */}
      <DishDetails
        dish={selectedDish}
        onClose={() => setSelectedDish(null)}
      />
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
    marginBottom: 16,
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
  dishGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1E1910',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3D311A',
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#FFF0CC',
    fontSize: 20,
    fontWeight: '800',
  },
  emptySubtitle: {
    color: '#8A806E',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
    maxWidth: '80%',
  },
  actionButton: {
    backgroundColor: '#F5C66B',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  actionButtonText: {
    color: '#0A0907',
    fontSize: 14,
    fontWeight: '800',
  },
  loadingText: {
    color: '#F5C66B',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
  },
});
