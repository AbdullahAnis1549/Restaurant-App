import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useAppSelector } from '../../store';
import { selectDishesList } from '../../store/slices/dishSlice';
import { Dish } from '../../types/dish';
import DishCard from '../Common/DishCard';

type ChefSpecialProps = {
  onSelectDish: (dish: Dish) => void;
};

export default function ChefSpecial({ onSelectDish }: ChefSpecialProps) {
  const dishes = useAppSelector(selectDishesList);
  const specials = dishes.filter((d) => d.special).slice(0, 4);

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <View>
          <Text style={styles.heading}>Chef&apos;s Specials</Text>
          <Text style={styles.subtitle}>Handpicked culinary masterpieces</Text>
        </View>

        <TouchableOpacity
          onPress={() => router.push('/menu')}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.viewAll}>View All</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        {specials.map((dish) => (
          <DishCard
            key={dish._id || dish.id}
            dish={dish}
            showSpecialBadge
            onPress={() => onSelectDish(dish)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    marginTop: 28,
  },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  heading: {
    color: '#F8F8F8',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  subtitle: {
    color: '#8A857A',
    fontSize: 12,
    marginTop: 3,
  },
  viewAll: {
    color: '#D4AF37',
    fontSize: 13,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
});
