import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import { Category } from '../../types/dish';

interface CategoryState {
  items: Category[];
  loading: boolean;
  error: string | null;
}

const initialState: CategoryState = {
  items: [],
  loading: false,
  error: null,
};

// Async thunk to fetch categories from backend API
export const fetchCategories = createAsyncThunk(
  'categories/fetchCategories',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/categories');
      return response.data.data as Category[];
    } catch (err: any) {
      const cached = await api.getCachedCategories();
      if (cached && cached.length > 0) {
        return cached as Category[];
      }
      console.warn('[fetchCategories Error]:', err.message);
      return rejectWithValue(err.message || 'Failed to fetch categories');
    }
  }
);

export const categorySlice = createSlice({
  name: 'categories',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(fetchCategories.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchCategories.fulfilled, (state, action) => {
      state.loading = false;
      state.items = action.payload as any;
    });
    builder.addCase(fetchCategories.rejected, (state, action) => {
      state.loading = false;
      state.error = (action.payload as string) || 'Failed to load categories';
    });
    builder.addMatcher(action => /^admin\/(createCategory|updateCategory|deleteCategory)\/fulfilled$/.test(action.type), (state, action: any) => {
      const item = action.payload, id = String(item?._id || item?.id || item);
      if (action.type === 'admin/deleteCategory/fulfilled') state.items = state.items.filter(c => String(c._id || c.id) !== id);
      else { const index = state.items.findIndex(c => String(c._id || c.id) === id); if (index >= 0) state.items[index] = item; else state.items.push(item); }
    });
  },
});

export const selectCategoriesList = (state: { categories: CategoryState }) => state.categories.items;
export const selectCategoriesLoading = (state: { categories: CategoryState }) => state.categories.loading;

export default categorySlice.reducer;
