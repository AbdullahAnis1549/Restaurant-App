import AppImage from '../Common/AppImage';
import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useAppSelector } from '../../store';
import {
  selectCategoriesList,
  selectCategoriesLoading,
} from '../../store/slices/categorySlice';

export default function Categories() {
  const categories = useAppSelector(selectCategoriesList);
  const loading = useAppSelector(selectCategoriesLoading);

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <View>
          <Text style={styles.heading}>Explore Categories</Text>
          <Text style={styles.subtitle}>Find something delicious</Text>
        </View>

        <TouchableOpacity
          onPress={() => router.push('/menu')}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.viewAll}>View All</Text>
        </TouchableOpacity>
      </View>

      {loading && categories.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color="#F5C66B" size="small" />
          <Text style={styles.loadingText}>Loading categories...</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryList}
        >
          {categories.map((cat) => {
            const imageSource =
              typeof cat.image === 'string' && Boolean(cat.image)
                ? { uri: cat.image }
                : cat.image || null;

            return (
              <TouchableOpacity
                key={cat._id || cat.id}
                activeOpacity={0.75}
                style={styles.category}
                onPress={() => router.push(`/menu?category=${encodeURIComponent(cat.name)}`)}
                accessibilityRole="button"
                accessibilityLabel={`Category ${cat.name}`}
              >
                <View style={styles.imageWrapper}>
                  <AppImage size="thumb"
                    source={imageSource}
                    variants={cat.imageVariants}
                    style={styles.image}
                    resizeMode="cover"
                  />
                </View>

                <Text style={styles.categoryName}>{cat.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 18,
    marginBottom: 4,
  },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 14,
  },
  heading: {
    color: '#FFF0CC',
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  subtitle: {
    color: '#A89A7C',
    fontSize: 12,
    marginTop: 3,
  },
  viewAll: {
    color: '#F5C66B',
    fontSize: 12.5,
    fontWeight: '700',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  loadingText: {
    color: '#A89A7C',
    fontSize: 12,
  },
  categoryList: {
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  category: {
    width: 72,
    alignItems: 'center',
    marginRight: 12,
  },
  imageWrapper: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 1.5,
    borderColor: '#4A3A1B',
    padding: 3,
    backgroundColor: '#15120C',
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
  },
  categoryName: {
    marginTop: 8,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFF0CC',
    textAlign: 'center',
  },
});
