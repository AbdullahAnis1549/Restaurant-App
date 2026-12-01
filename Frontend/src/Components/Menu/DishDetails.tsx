import AppImage from '../Common/AppImage';
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  StatusBar,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Dish, DishAddon, DishVariant } from '../../types/dish';
import { useAppDispatch, useAppSelector } from '../../store';
import { addToCart } from '../../store/slices/cartSlice';
import { selectIsFavorite, toggleFavorite } from '../../store/slices/favoritesSlice';
import { selectIsAuthenticated } from '../../store/slices/authSlice';

type DishDetailsProps = {
  dish: Dish | null;
  onClose: () => void;
};

export default function DishDetails({ dish, onClose }: DishDetailsProps) {
  if (!dish) return null;
  return <DishDetailsContent key={String(dish._id || dish.id)} dish={dish} onClose={onClose} />;
}

function DishDetailsContent({ dish, onClose }: { dish: Dish; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<DishVariant | null>(dish.variants?.[0] || null);
  const [selectedAddons, setSelectedAddons] = useState<DishAddon[]>([]);
  const [instructions, setInstructions] = useState('');

  const dishId = (dish?._id || dish?.id) ?? -1;
  const favorite = useAppSelector(selectIsFavorite(dishId));
  const imageSource = typeof dish?.image === 'string' ? { uri: dish.image } : dish?.image;

  if (!dish) return null;

  const baseUnitPrice = selectedVariant ? selectedVariant.price : dish.price;
  const addonsTotal = selectedAddons.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
  const unitPrice = baseUnitPrice + addonsTotal;
  const totalPrice = unitPrice * quantity;

  const discount =
    dish.oldPrice && dish.oldPrice > dish.price
      ? Math.round((1 - dish.price / dish.oldPrice) * 100)
      : 0;

  const handleIncrement = () => setQuantity((q) => q + 1);
  const handleDecrement = () => setQuantity((q) => (q > 1 ? q - 1 : 1));

  const toggleAddon = (addon: DishAddon) => {
    setSelectedAddons((prev) => {
      const exists = prev.some((a) => a.name === addon.name);
      if (exists) {
        return prev.filter((a) => a.name !== addon.name);
      }
      return [...prev, addon];
    });
  };

  const handleFavoritePress = () => {
    if (!isAuthenticated) {
      onClose();
      router.push('/login');
      return;
    }
    dispatch(toggleFavorite(dishId));
  };

  const isAvailable = dish?.isAvailable !== false;

  const handleAdd = () => {
    if (!isAvailable) return;
    if (!isAuthenticated) {
      onClose();
      router.push('/login');
      return;
    }
    dispatch(
      addToCart({
        dish,
        quantity,
        selectedVariant: selectedVariant || undefined,
        selectedAddons,
        instructions: instructions.trim(),
      })
    );
    onClose();
  };

  return (
    <Modal
      visible={!!dish}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Hero Image Container */}
          <View style={styles.imageContainer}>
            <AppImage size="detail"
              source={imageSource}
              variants={dish.imageVariants}
              style={styles.image}
              resizeMode="cover"
            />

            {/* Back Button */}
            <TouchableOpacity
              style={[
                styles.iconButton,
                { top: insets.top > 0 ? insets.top + 8 : 20 },
              ]}
              onPress={onClose}
              activeOpacity={0.8}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={22} color="#F5C66B" />
            </TouchableOpacity>

            {/* Favorite Button */}
            <TouchableOpacity
              style={[
                styles.iconButton,
                styles.favoriteButton,
                { top: insets.top > 0 ? insets.top + 8 : 20 },
              ]}
              onPress={handleFavoritePress}
              activeOpacity={0.8}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={favorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Ionicons
                name={favorite ? 'heart' : 'heart-outline'}
                size={22}
                color={favorite ? '#FF5B64' : '#F5C66B'}
              />
            </TouchableOpacity>

            {dish.popular && (
              <View style={styles.popularBadge}>
                <Ionicons name="flame" size={13} color="#0A0907" />
                <Text style={styles.popularText}>Popular Choice</Text>
              </View>
            )}

            {!isAvailable && (
              <View style={styles.soldOutHeroBanner}>
                <Ionicons name="alert-circle" size={18} color="#FFFFFF" />
                <Text style={styles.soldOutHeroBannerText}>
                  CURRENTLY UNAVAILABLE / SOLD OUT TODAY
                </Text>
              </View>
            )}
          </View>

          {/* Details Content */}
          <View style={styles.content}>
            {/* Top Category & Diet Indicators */}
            <View style={styles.tagRow}>
              <Text style={styles.category}>
                {(typeof dish.category === 'object' && dish.category
                  ? dish.category.name
                  : String(dish.category || '')
                ).toUpperCase()}
              </Text>

              {dish.isVeg !== undefined && (
                <View style={[styles.dietBadge, dish.isVeg ? styles.vegBadge : styles.nonVegBadge]}>
                  <Text style={[styles.dietBadgeText, dish.isVeg ? styles.vegBadgeText : styles.nonVegBadgeText]}>
                    {dish.isVeg ? '● PURE VEG' : '● NON-VEG'}
                  </Text>
                </View>
              )}

              {dish.spicyLevel && dish.spicyLevel !== 'None' && (
                <View style={styles.spicyBadge}>
                  <Ionicons name="flame" size={12} color="#E45B48" />
                  <Text style={styles.spicyText}>{dish.spicyLevel}</Text>
                </View>
              )}
            </View>

            <Text style={styles.name}>{dish.name}</Text>

            <View style={styles.ratingRow}>
              <Ionicons name="star" size={17} color="#F5C66B" />
              <Text style={styles.rating}>{dish.rating.toFixed(1)}</Text>
              <Text style={styles.ratingLabel}>Customer rating</Text>
              {dish.prepTime && (
                <View style={styles.prepBadge}>
                  <Ionicons name="time-outline" size={14} color="#A89A7C" />
                  <Text style={styles.prepText}>{dish.prepTime}</Text>
                </View>
              )}
            </View>

            <View style={styles.priceRow}>
              <Text style={styles.price}>
                Rs. {unitPrice.toLocaleString('en-PK')}
              </Text>

              {dish.oldPrice != null && dish.oldPrice > dish.price && (
                <Text style={styles.oldPrice}>
                  Rs. {dish.oldPrice.toLocaleString('en-PK')}
                </Text>
              )}

              {discount > 0 && (
                <View style={styles.discountBadge}>
                  <Text style={styles.discountText}>Save {discount}%</Text>
                </View>
              )}
            </View>

            <View style={styles.divider} />

            {/* Description */}
            <Text style={styles.sectionTitle}>About this dish</Text>
            <Text style={styles.description}>{dish.description}</Text>

            {/* VARIANTS / SIZE SELECTION */}
            {dish.variants && dish.variants.length > 0 && (
              <View style={styles.customSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>1. Choose Serving Size</Text>
                  <Text style={styles.requiredPill}>Required</Text>
                </View>
                <View style={styles.optionsList}>
                  {dish.variants.map((v) => {
                    const isSelected = selectedVariant?.name === v.name;
                    return (
                      <TouchableOpacity
                        key={v.name}
                        style={[styles.optionCard, isSelected && styles.optionCardActive]}
                        onPress={() => setSelectedVariant(v)}
                        activeOpacity={0.8}
                      >
                        <View style={styles.optionLeft}>
                          <Ionicons
                            name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                            size={18}
                            color={isSelected ? '#F5C66B' : '#6E624E'}
                          />
                          <Text style={[styles.optionName, isSelected && styles.optionNameActive]}>
                            {v.name}
                          </Text>
                        </View>
                        <Text style={[styles.optionPrice, isSelected && styles.optionPriceActive]}>
                          Rs. {v.price}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* ADDONS / EXTRAS SELECTION */}
            {dish.addons && dish.addons.length > 0 && (
              <View style={styles.customSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>2. Add Extra Delights</Text>
                  <Text style={styles.optionalPill}>Optional</Text>
                </View>
                <View style={styles.optionsList}>
                  {dish.addons.map((a) => {
                    const isSelected = selectedAddons.some((sel) => sel.name === a.name);
                    return (
                      <TouchableOpacity
                        key={a.name}
                        style={[styles.optionCard, isSelected && styles.optionCardActive]}
                        onPress={() => toggleAddon(a)}
                        activeOpacity={0.8}
                      >
                        <View style={styles.optionLeft}>
                          <Ionicons
                            name={isSelected ? 'checkbox' : 'square-outline'}
                            size={18}
                            color={isSelected ? '#F5C66B' : '#6E624E'}
                          />
                          <Text style={[styles.optionName, isSelected && styles.optionNameActive]}>
                            {a.name}
                          </Text>
                        </View>
                        <Text style={[styles.optionPrice, isSelected && styles.optionPriceActive]}>
                          +Rs. {a.price}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* SPECIAL COOKING INSTRUCTIONS */}
            <View style={styles.customSection}>
              <Text style={styles.sectionTitle}>Special Chef Instructions</Text>
              <TextInput
                style={styles.instructionInput}
                placeholder="e.g. Less spicy, extra napkins, no pickles..."
                placeholderTextColor="#706552"
                value={instructions}
                onChangeText={setInstructions}
                multiline
                maxLength={150}
              />
            </View>

            {/* Info Cards */}
            <View style={styles.infoRow}>
              <View style={styles.infoCard}>
                <View style={styles.infoIcon}>
                  <Ionicons name="restaurant-outline" size={20} color="#F5C66B" />
                </View>
                <View style={styles.infoTextContainer}>
                  <Text style={styles.infoTitle}>Freshly Prepared</Text>
                  <Text style={styles.infoDescription}>Cooked fresh upon your order</Text>
                </View>
              </View>

              <View style={styles.infoCard}>
                <View style={styles.infoIcon}>
                  <Ionicons name="flame-outline" size={20} color="#F5C66B" />
                </View>
                <View style={styles.infoTextContainer}>
                  <Text style={styles.infoTitle}>Nutritional Info</Text>
                  <Text style={styles.infoDescription}>{dish.calories ?? 'Premium gourmet ingredients'}</Text>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Bottom Bar */}
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: insets.bottom > 0 ? insets.bottom + 12 : 20 },
          ]}
        >
          {isAvailable ? (
            <>
              {/* Quantity Controls */}
              <View style={styles.quantityContainer}>
                <TouchableOpacity
                  style={styles.quantityBtn}
                  onPress={handleDecrement}
                  activeOpacity={0.7}
                >
                  <Ionicons name="remove" size={18} color="#FFF0CC" />
                </TouchableOpacity>
                <Text style={styles.quantityText}>{quantity}</Text>
                <TouchableOpacity
                  style={styles.quantityBtn}
                  onPress={handleIncrement}
                  activeOpacity={0.7}
                >
                  <Ionicons name="add" size={18} color="#FFF0CC" />
                </TouchableOpacity>
              </View>

              {/* Add to Cart Button */}
              <TouchableOpacity
                style={styles.addButton}
                activeOpacity={0.8}
                onPress={handleAdd}
                accessibilityRole="button"
              >
                <Ionicons name="cart-outline" size={20} color="#0A0907" />
                <Text style={styles.addButtonText}>
                  Add to Feast • Rs. {totalPrice.toLocaleString('en-PK')}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={[styles.addButton, styles.soldOutBottomBtn]}>
              <Ionicons name="ban-outline" size={20} color="#FF5B64" />
              <Text style={styles.soldOutBottomBtnText}>
                Currently Sold Out Today
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0907',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 320,
    backgroundColor: '#1E1910',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  iconButton: {
    position: 'absolute',
    left: 18,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(10, 9, 7, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(245, 198, 107, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  favoriteButton: {
    left: undefined,
    right: 18,
  },
  popularBadge: {
    position: 'absolute',
    bottom: 16,
    left: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5C66B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  popularText: {
    color: '#0A0907',
    fontSize: 12,
    fontWeight: '800',
  },
  content: {
    padding: 20,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  category: {
    color: '#D4AF37',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  dietBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dietBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  vegBadge: {
    backgroundColor: 'rgba(46, 125, 50, 0.2)',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  vegBadgeText: {
    color: '#81C784',
    fontSize: 9.5,
    fontWeight: '800',
  },
  nonVegBadge: {
    backgroundColor: 'rgba(198, 40, 40, 0.2)',
    borderWidth: 1,
    borderColor: '#E53935',
  },
  nonVegBadgeText: {
    color: '#EF9A9A',
    fontSize: 9.5,
    fontWeight: '800',
  },
  spicyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#2A1813',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#602B1D',
  },
  spicyText: {
    color: '#E45B48',
    fontSize: 10,
    fontWeight: '700',
  },
  name: {
    color: '#FFF0CC',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 10,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  rating: {
    color: '#FFF0CC',
    fontSize: 15,
    fontWeight: '800',
  },
  ratingLabel: {
    color: '#A89A7C',
    fontSize: 13,
  },
  prepBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E1810',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginLeft: 8,
  },
  prepText: {
    color: '#A89A7C',
    fontSize: 11.5,
    fontWeight: '600',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  price: {
    color: '#F5C66B',
    fontSize: 26,
    fontWeight: '900',
  },
  oldPrice: {
    color: '#A89A7C',
    fontSize: 16,
    textDecorationLine: 'line-through',
  },
  discountBadge: {
    backgroundColor: '#E45B48',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  discountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: '#262014',
    marginVertical: 18,
  },
  sectionTitle: {
    color: '#FFF0CC',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
  },
  description: {
    color: '#C5B79D',
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 16,
  },
  customSection: {
    marginBottom: 20,
    backgroundColor: '#13100B',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#262014',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  requiredPill: {
    backgroundColor: '#3D2808',
    color: '#F5C66B',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  optionalPill: {
    backgroundColor: '#1F1B14',
    color: '#8A7E6B',
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  optionsList: {
    gap: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1B160E',
    borderWidth: 1,
    borderColor: '#2E2516',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  optionCardActive: {
    borderColor: '#F5C66B',
    backgroundColor: '#261F12',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionName: {
    color: '#C5B79D',
    fontSize: 13,
    fontWeight: '600',
  },
  optionNameActive: {
    color: '#FFF0CC',
    fontWeight: '700',
  },
  optionPrice: {
    color: '#A89A7C',
    fontSize: 12.5,
    fontWeight: '700',
  },
  optionPriceActive: {
    color: '#F5C66B',
  },
  instructionInput: {
    backgroundColor: '#1B160E',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2E2516',
    color: '#FFF0CC',
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 55,
    textAlignVertical: 'top',
  },
  infoRow: {
    gap: 10,
    marginTop: 6,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15120C',
    borderWidth: 1,
    borderColor: '#2D2516',
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  infoIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#221B0F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTextContainer: {
    flex: 1,
  },
  infoTitle: {
    color: '#FFF0CC',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  infoDescription: {
    color: '#A89A7C',
    fontSize: 11,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 14,
    backgroundColor: '#15120C',
    borderTopWidth: 1,
    borderTopColor: '#282114',
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1D1810',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#382D1B',
    paddingHorizontal: 4,
    height: 48,
  },
  quantityBtn: {
    width: 34,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantityText: {
    color: '#FFF0CC',
    fontSize: 15,
    fontWeight: '800',
    minWidth: 24,
    textAlign: 'center',
  },
  addButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F5C66B',
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 12,
  },
  addButtonText: {
    color: '#0A0907',
    fontSize: 13.5,
    fontWeight: '900',
  },
  soldOutHeroBanner: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#C62828',
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  soldOutHeroBannerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  soldOutBottomBtn: {
    backgroundColor: '#2A1818',
    borderWidth: 1,
    borderColor: '#7A2222',
  },
  soldOutBottomBtnText: {
    color: '#FF7B7B',
    fontSize: 14,
    fontWeight: '800',
  },
});
