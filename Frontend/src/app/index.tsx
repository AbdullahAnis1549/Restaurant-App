import {fetchRestaurantSettings} from '../store/slices/settingsSlice';
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Searchbar from '../Components/Home/Searchbar';
import Banner from '../Components/Home/Banner';
import Categories from '../Components/Home/Categories';
import PopularDishes from '../Components/Home/PopularDishes';
import ChefSpecial from '../Components/Home/ChefSpecial';
import DishDetails from '../Components/Menu/DishDetails';
import FloatingWhatsApp from '../Components/Common/FloatingWhatsApp';
import { Dish } from '../types/dish';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchDishes } from '../store/slices/dishSlice';
import { fetchCategories } from '../store/slices/categorySlice';

export default function Index() {
  const dispatch = useAppDispatch();
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const isAdmin = useAppSelector((state) => state.auth.isAdmin);

  // Redirect admin users to admin panel
  useEffect(() => {
    if (isAuthenticated && isAdmin) {
      router.replace('/admin' as any);
    }
  }, [isAuthenticated, isAdmin]);

  // Sync dishes and categories with Backend API on load
  const loadData = useCallback(async () => {
    await Promise.all([
      dispatch(fetchRestaurantSettings()),
      dispatch(fetchDishes()),
      dispatch(fetchCategories()),
    ]);
  }, [dispatch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#F5C66B"
            colors={['#F5C66B']}
          />
        }
      >
        <Searchbar />
        <Banner />
        <Categories />
        <PopularDishes onSelectDish={setSelectedDish} />
        <ChefSpecial onSelectDish={setSelectedDish} />
      </ScrollView>

      {/* Dish Details Modal */}
      <DishDetails
        dish={selectedDish}
        onClose={() => setSelectedDish(null)}
      />

      {/* Floating WhatsApp Support Button on Home */}
      <FloatingWhatsApp label="Chat on WhatsApp" bottomOffset={16} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0907',
  },
  scrollContent: {
    paddingBottom: 25,
  },
});
