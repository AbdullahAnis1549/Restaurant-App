import { cartLineKey } from '../../utils/cartLine';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { CartItem, Dish, DishAddon, DishVariant } from '../../types/dish';
import type { RootState } from '../index';
import { logout } from './authSlice';

interface CartState {
  items: CartItem[];
}

const initialState: CartState = {
  items: [],
};

export const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    setCart: (state, action: PayloadAction<CartItem[]>) => {
      state.items = action.payload || [];
    },
    addToCart: (
      state,
      action: PayloadAction<{
        dish: Dish;
        quantity?: number;
        selectedVariant?: DishVariant;
        selectedAddons?: DishAddon[];
        instructions?: string;
      }>
    ) => {
      const { dish, quantity = 1, selectedVariant, selectedAddons, instructions } = action.payload;
      const key = cartLineKey({ dish, selectedVariant, selectedAddons });
      const existing = state.items.find(item => cartLineKey(item) === key);
      if (existing) {
        existing.quantity = Math.min(99, existing.quantity + Math.max(1, Math.trunc(quantity)));
        if (instructions) existing.instructions = instructions;
      } else {
        state.items.push({
          dish: dish as any,
          quantity,
          selectedVariant,
          selectedAddons,
          instructions,
        });
      }
    },
    removeFromCart: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter(item => cartLineKey(item) !== action.payload);
    },
    updateQuantity: (state, action: PayloadAction<{ lineKey: string; quantity: number }>) => {
      const { lineKey, quantity } = action.payload;
      if (!Number.isSafeInteger(quantity) || quantity > 99) return;
      if (quantity <= 0) state.items = state.items.filter(item => cartLineKey(item) !== lineKey);
      else { const item = state.items.find(item => cartLineKey(item) === lineKey); if (item) item.quantity = quantity; }
    },
    clearCart: (state) => {
      state.items = [];
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logout, (state) => {
      state.items = [];
    });
  },
});

export const { setCart, addToCart, removeFromCart, updateQuantity, clearCart } =
  cartSlice.actions;

export const selectCartItems = (state: RootState) => state.cart.items;

export const selectCartTotalCount = (state: RootState) =>
  state.cart.items.reduce((sum, item) => sum + item.quantity, 0);

export const selectCartSubtotal = (state: RootState) =>
  state.cart.items.reduce((sum, item) => {
    const basePrice = item.selectedVariant ? item.selectedVariant.price : item.dish.price;
    const addonsPrice = (item.selectedAddons || []).reduce((s, a) => s + (Number(a.price) || 0), 0);
    return sum + (basePrice + addonsPrice) * item.quantity;
  }, 0);

export default cartSlice.reducer;
