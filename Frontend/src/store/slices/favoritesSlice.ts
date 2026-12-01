import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../index';
import { logout } from './authSlice';

interface FavoritesState {
  favoriteIds: (number | string)[];
}

const initialState: FavoritesState = {
  favoriteIds: [],
};

export const favoritesSlice = createSlice({
  name: 'favorites',
  initialState,
  reducers: {
    toggleFavorite: (state, action: PayloadAction<number | string>) => {
      const id = String(action.payload);
      const index = state.favoriteIds.findIndex((item) => String(item) === id);
      if (index >= 0) {
        state.favoriteIds.splice(index, 1);
      } else {
        // Only push if not already present
        state.favoriteIds.push(id);
      }
      // Guarantee uniqueness
      state.favoriteIds = Array.from(new Set(state.favoriteIds.map(String)));
    },
    setFavorites: (state, action: PayloadAction<(number | string)[]>) => {
      const unique = Array.from(new Set((action.payload || []).map(String)));
      state.favoriteIds = unique;
    },
    clearFavorites: (state) => {
      state.favoriteIds = [];
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logout, (state) => {
      state.favoriteIds = [];
    });
  },
});

export const { toggleFavorite, setFavorites, clearFavorites } = favoritesSlice.actions;

export const selectFavoriteIds = (state: RootState) =>
  state.favorites.favoriteIds;

export const selectFavoritesCount = (state: RootState) => {
  const unique = new Set((state.favorites.favoriteIds || []).map(String));
  return unique.size;
};

export const selectIsFavorite = (dishId: number | string) => (state: RootState) =>
  state.favorites.favoriteIds.some((id) => String(id) === String(dishId));

export default favoritesSlice.reducer;
