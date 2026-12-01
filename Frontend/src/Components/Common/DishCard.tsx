import AppImage from './AppImage';
import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Dish } from '../../types/dish';
import { useAppDispatch, useAppSelector } from '../../store';
import { addToCart } from '../../store/slices/cartSlice';
import { selectIsFavorite, toggleFavorite } from '../../store/slices/favoritesSlice';
import { selectIsAuthenticated } from '../../store/slices/authSlice';

type DishCardProps = {
  dish: Dish;
  onPress: () => void;
  showSpecialBadge?: boolean;
  fullWidth?: boolean;
};

export default function DishCard({
  dish,
  onPress,
  showSpecialBadge = false,
  fullWidth = false,
}: DishCardProps) {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const dishId = dish._id || dish.id;
  const favorite = useAppSelector(selectIsFavorite(dishId));

  const imageSource = typeof dish.image === 'string' ? { uri: dish.image } : dish.image;

  const discount =
    dish.oldPrice && dish.oldPrice > dish.price
      ? Math.round((1 - dish.price / dish.oldPrice) * 100)
      : 0;

  const handleFavoritePress = () => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    dispatch(toggleFavorite(dishId));
  };

  const hasCustomizations =
    (Array.isArray(dish.variants) && dish.variants.length > 0) ||
    (Array.isArray(dish.addons) && dish.addons.length > 0);

  const isAvailable = dish.isAvailable !== false;

  const handleAddToCartPress = () => {
    if (!isAvailable) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    // If the dish has customization options (sizes or addons), opening the modal is standard
    if (hasCustomizations) {
      onPress();
      return;
    }
    dispatch(addToCart({ dish, quantity: 1 }));
  };

  return (
    <View style={[styles.card, fullWidth && styles.fullWidthCard]}>
      {/* Clickable Image Container */}
      <TouchableOpacity
        style={styles.imageContainer}
        activeOpacity={0.85}
        onPress={onPress}
        accessibilityLabel={`View details for ${dish.name}`}
      >
        <AppImage size="card"
          source={imageSource}
          variants={dish.imageVariants}
          style={[styles.image, !isAvailable && { opacity: 0.55 }]}
          contentFit="cover"
          cachePolicy="disk"
          transition={0}
        />

        {!isAvailable && (
          <View style={styles.soldOutBadge}>
            <Text style={styles.soldOutBadgeText}>SOLD OUT TODAY</Text>
          </View>
        )}

        {/* Badges */}
        <View style={styles.badgesWrapper}>
          {isAvailable && (dish.special || showSpecialBadge) && (
            <View style={styles.specialBadge}>
              <Text style={styles.specialBadgeText}>SPECIAL</Text>
            </View>
          )}

          {isAvailable && dish.popular && !dish.special && !showSpecialBadge && (
            <View style={styles.popularBadge}>
              <Ionicons name="flame" size={11} color="#0A0907" />
              <Text style={styles.popularBadgeText}>Popular</Text>
            </View>
          )}

          {isAvailable && discount > 0 && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountBadgeText}>{discount}% OFF</Text>
            </View>
          )}

          {isAvailable && dish.spicyLevel && dish.spicyLevel !== 'None' && (
            <View style={styles.spicyBadge}>
              <Ionicons name="flame" size={10} color="#FF6B4A" />
              <Text style={styles.spicyBadgeText}>{dish.spicyLevel}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>

      {/* Floating Favorite Button */}
      <TouchableOpacity
        style={styles.heartButton}
        activeOpacity={0.8}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        onPress={handleFavoritePress}
        accessibilityRole="button"
        accessibilityLabel={favorite ? "Remove from favorites" : "Add to favorites"}
      >
        <Ionicons
          name={favorite ? 'heart' : 'heart-outline'}
          size={18}
          color={favorite ? '#FF5B64' : '#FFF0CC'}
        />
      </TouchableOpacity>

      {/* Details Section */}
      <View style={styles.details}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onPress}
          style={styles.infoTouchable}
        >
          <View style={styles.headerRow}>
            {/* Dietary symbol */}
            <View
              style={[
                styles.dietaryBox,
                dish.isVeg ? styles.vegBox : styles.nonVegBox,
              ]}
            >
              <View
                style={[
                  styles.dietaryDot,
                  dish.isVeg ? styles.vegDot : styles.nonVegDot,
                ]}
              />
            </View>
            <Text style={styles.category} numberOfLines={1}>
              {(typeof dish.category === 'object' && dish.category
                ? dish.category.name
                : String(dish.category || '')
              ).toUpperCase()}
            </Text>
          </View>

          <Text numberOfLines={1} style={styles.name}>
            {dish.name}
          </Text>

          <View style={styles.ratingRow}>
            <Ionicons name="star" size={13} color="#F5C66B" />
            <Text style={styles.ratingText}>{dish.rating.toFixed(1)}</Text>
            {dish.prepTime && (
              <Text style={styles.prepTimeText}>• {dish.prepTime}</Text>
            )}
          </View>
        </TouchableOpacity>

        {/* Bottom Row: Price and Add Button */}
        <View style={styles.bottomRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onPress}
            style={styles.priceContainer}
          >
            <Text style={styles.price}>
              Rs. {dish.price.toLocaleString('en-PK')}
            </Text>
            {dish.oldPrice && dish.oldPrice > dish.price && (
              <Text style={styles.oldPrice}>
                Rs. {dish.oldPrice.toLocaleString('en-PK')}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.addButton, !isAvailable && styles.addButtonDisabled]}
            activeOpacity={isAvailable ? 0.8 : 1}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            onPress={handleAddToCartPress}
            disabled={!isAvailable}
            accessibilityRole="button"
            accessibilityLabel={isAvailable ? `Add ${dish.name} to cart` : `${dish.name} is sold out`}
          >
            <Ionicons
              name={!isAvailable ? "close" : hasCustomizations ? "options-outline" : "add"}
              size={18}
              color={!isAvailable ? "#8A806E" : "#0A0907"}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.2%',
    backgroundColor: '#15120C',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#302719',
    marginBottom: 14,
    position: 'relative',
  },
  fullWidthCard: {
    width: '100%',
  },
  imageContainer: {
    height: 125,
    width: '100%',
    position: 'relative',
    backgroundColor: '#201B12',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  badgesWrapper: {
    position: 'absolute',
    top: 8,
    left: 8,
    gap: 4,
    alignItems: 'flex-start',
  },
  specialBadge: {
    backgroundColor: '#F5C66B',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
  },
  specialBadgeText: {
    color: '#0A0907',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  popularBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  popularBadgeText: {
    color: '#0A0907',
    fontSize: 9,
    fontWeight: '800',
  },
  discountBadge: {
    backgroundColor: '#FF5B64',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  discountBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  spicyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(25, 12, 10, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 74, 0.4)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  spicyBadgeText: {
    color: '#FF8A65',
    fontSize: 8.5,
    fontWeight: '700',
  },
  heartButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(10, 9, 7, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 198, 107, 0.25)',
  },
  details: {
    padding: 10,
    justifyContent: 'space-between',
    flex: 1,
  },
  infoTouchable: {
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  dietaryBox: {
    width: 12,
    height: 12,
    borderWidth: 1.2,
    borderRadius: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  vegBox: {
    borderColor: '#4CAF50',
  },
  nonVegBox: {
    borderColor: '#E53935',
  },
  dietaryDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  vegDot: {
    backgroundColor: '#4CAF50',
  },
  nonVegDot: {
    backgroundColor: '#E53935',
  },
  category: {
    fontSize: 9,
    fontWeight: '700',
    color: '#F5C66B',
    letterSpacing: 0.8,
    flex: 1,
  },
  name: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFF0CC',
    marginBottom: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFF0CC',
  },
  prepTimeText: {
    fontSize: 10,
    color: '#A08E73',
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(48, 39, 25, 0.5)',
  },
  priceContainer: {
    flex: 1,
  },
  price: {
    fontSize: 13,
    fontWeight: '800',
    color: '#F5C66B',
  },
  oldPrice: {
    fontSize: 10,
    color: '#736550',
    textDecorationLine: 'line-through',
  },
  addButton: {
    backgroundColor: '#F5C66B',
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonDisabled: {
    backgroundColor: '#262017',
    borderWidth: 1,
    borderColor: '#3D311A',
  },
  soldOutBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#E53935',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    zIndex: 10,
  },
  soldOutBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
