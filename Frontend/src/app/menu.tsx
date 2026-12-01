import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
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
import { useLocalSearchParams } from 'expo-router';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchDishes, selectDishesList } from '../store/slices/dishSlice';
import { fetchCategories, selectCategoriesList } from '../store/slices/categorySlice';
import { Dish } from '../types/dish';
import DishCard from '../Components/Common/DishCard';
import DishDetails from '../Components/Menu/DishDetails';

const SORT_OPTIONS = [
  'Popular',
  'Price: Low to High',
  'Price: High to Low',
  'Rating',
];

type MenuParams = { category?: string; search?: string; sort?: string };
export default function Menu() {
  const params = useLocalSearchParams<MenuParams>();
  return <MenuContent key={JSON.stringify([params.category, params.search, params.sort])} params={params} />;
}

function MenuContent({ params }: { params: MenuParams }) {

  const dispatch = useAppDispatch();
  const categories = useAppSelector(selectCategoriesList);
  const allDishes = useAppSelector(selectDishesList);
  const categoryNames = useMemo(() => ['All', ...categories.map((c) => c.name)], [categories]);

  const [categoryChoice, setSelectedCategory] = useState<string | null>(null);
  const selectedCategory = categoryChoice ?? categoryNames.find(name => name.toLowerCase() === params.category?.toLowerCase()) ?? 'All';
  const [search, setSearch] = useState(params.search || '');
  const [sortBy, setSortBy] = useState(params.sort && SORT_OPTIONS.includes(params.sort) ? params.sort : 'Popular');
  const [showSortOptions, setShowSortOptions] = useState(false);
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);

  useEffect(() => {
    if (allDishes.length === 0) {
      dispatch(fetchDishes());
    }
    if (categories.length === 0) {
      dispatch(fetchCategories());
    }
  }, [dispatch, allDishes.length, categories.length]);

  const filteredDishes = useMemo(() => {
    let result = allDishes.filter((dish) => {
      const catName =
        typeof dish.category === 'object' && dish.category
          ? dish.category.name
          : String(dish.category || '');

      const matchesCategory =
        selectedCategory === 'All' || catName.toLowerCase() === selectedCategory.toLowerCase();

      const matchesSearch =
        dish.name.toLowerCase().includes(search.toLowerCase()) ||
        catName.toLowerCase().includes(search.toLowerCase()) ||
        dish.description.toLowerCase().includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });

    if (sortBy === 'Price: Low to High') {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'Price: High to Low') {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'Rating') {
      result.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === 'Popular') {
      result.sort((a, b) => Number(b.popular ?? false) - Number(a.popular ?? false));
    }

    return result;
  }, [allDishes, selectedCategory, search, sortBy]);

  const renderHeader = () => (
    <View>
      {/* Compact Page Title */}
      <View style={styles.headingRow}>
        <View>
          <Text style={styles.eyebrow}>DISCOVER OUR MENU</Text>
          <Text style={styles.title}>Our Menu</Text>
        </View>

        <View style={styles.countBadge}>
          <Ionicons name="restaurant-outline" size={16} color="#F5C66B" />
          <Text style={styles.countBadgeText}>{filteredDishes.length} Items</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={19} color="#A89A7C" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search your favorite dish..."
          placeholderTextColor="#8D8069"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color="#A89A7C" />
          </TouchableOpacity>
        )}
      </View>

      {/* Categories Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryContainer}
      >
        {categoryNames.map((category) => {
          const isSelected = selectedCategory === category;
          return (
            <TouchableOpacity
              key={category}
              activeOpacity={0.8}
              style={[
                styles.categoryButton,
                isSelected && styles.selectedCategory,
              ]}
              onPress={() => setSelectedCategory(category)}
            >
              <Text
                style={[
                  styles.categoryText,
                  isSelected && styles.selectedCategoryText,
                ]}
              >
                {category}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Filter Summary & Sort Selector */}
      <View style={styles.filterRow}>
        <Text style={styles.categoryHeading}>
          {selectedCategory === 'All' ? 'All Dishes' : selectedCategory}
        </Text>

        <TouchableOpacity
          style={styles.sortButton}
          activeOpacity={0.8}
          onPress={() => setShowSortOptions(!showSortOptions)}
        >
          <Ionicons name="swap-vertical-outline" size={15} color="#F5C66B" />
          <Text style={styles.sortButtonText}>{sortBy}</Text>
          <Ionicons
            name={showSortOptions ? 'chevron-up' : 'chevron-down'}
            size={13}
            color="#F5C66B"
          />
        </TouchableOpacity>
      </View>

      {/* Sort Options Dropdown */}
      {showSortOptions && (
        <View style={styles.sortDropdown}>
          {SORT_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option}
              style={styles.sortOption}
              onPress={() => {
                setSortBy(option);
                setShowSortOptions(false);
              }}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortBy === option && styles.activeSortText,
                ]}
              >
                {option}
              </Text>
              {sortBy === option && (
                <Ionicons name="checkmark" size={16} color="#F5C66B" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name="search-outline" size={36} color="#F5C66B" />
      </View>
      <Text style={styles.emptyTitle}>No dishes found</Text>
      <Text style={styles.emptyDescription}>
        We couldn&apos;t find matches for &quot;{search}&quot;. Try searching for pizza, burger, pasta, or clear your filters.
      </Text>
      <TouchableOpacity
        style={styles.resetButton}
        activeOpacity={0.8}
        onPress={() => {
          setSearch('');
          setSelectedCategory('All');
        }}
      >
        <Text style={styles.resetButtonText}>Show All Dishes</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Virtualized FlatList for Low-End Android & Memory Optimization */}
      <FlatList
        data={filteredDishes}
        keyExtractor={(item) => String(item._id || item.id)}
        numColumns={2}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        windowSize={5}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={Platform.OS === 'android'}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        renderItem={({ item }) => (
          <View style={styles.cardItemWrapper}>
            <DishCard
              dish={item}
              fullWidth
              onPress={() => setSelectedDish(item)}
            />
          </View>
        )}
      />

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
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardItemWrapper: {
    width: '48.5%',
  },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  eyebrow: {
    color: '#D4AF37',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 2,
    marginBottom: 4,
  },
  title: {
    color: '#FFF0CC',
    fontSize: 24,
    fontWeight: 'bold',
  },
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1E180D',
    borderWidth: 1,
    borderColor: '#3D3018',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  countBadgeText: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14120D',
    borderWidth: 1,
    borderColor: '#2B2414',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    color: '#FFF0CC',
    fontSize: 14,
  },
  categoryContainer: {
    paddingBottom: 16,
    gap: 8,
  },
  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#14120D',
    borderWidth: 1,
    borderColor: '#2B2414',
  },
  selectedCategory: {
    backgroundColor: '#F5C66B',
    borderColor: '#F5C66B',
  },
  categoryText: {
    color: '#8A7E68',
    fontSize: 13,
    fontWeight: '600',
  },
  selectedCategoryText: {
    color: '#0A0907',
    fontWeight: 'bold',
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryHeading: {
    color: '#FFF0CC',
    fontSize: 17,
    fontWeight: 'bold',
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#14120D',
    borderWidth: 1,
    borderColor: '#2B2414',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  sortButtonText: {
    color: '#F5C66B',
    fontSize: 12,
    fontWeight: '600',
  },
  sortDropdown: {
    backgroundColor: '#14120D',
    borderWidth: 1,
    borderColor: '#2B2414',
    borderRadius: 10,
    marginBottom: 16,
    overflow: 'hidden',
  },
  sortOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#221C10',
  },
  sortOptionText: {
    color: '#A89A7C',
    fontSize: 13,
  },
  activeSortText: {
    color: '#F5C66B',
    fontWeight: 'bold',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#1E180D',
    borderWidth: 1,
    borderColor: '#3D3018',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#FFF0CC',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emptyDescription: {
    color: '#8A7E68',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  resetButton: {
    backgroundColor: '#F5C66B',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  resetButtonText: {
    color: '#0A0907',
    fontSize: 13,
    fontWeight: 'bold',
  },
});
