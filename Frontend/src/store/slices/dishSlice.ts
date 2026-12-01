import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import { Dish } from '../../types/dish';

interface DishState {
  items: Dish[];
  loading: boolean;
  error: string | null;
  selectedCategory: string;
  searchQuery: string;
}

const initialState: DishState = {
  items: [],
  loading: false,
  error: null,
  selectedCategory: 'All',
  searchQuery: '',
};

// Async thunk with offline caching fallback
export const fetchDishes = createAsyncThunk(
  'dishes/fetchDishes',
  async (
    params: { category?: string; search?: string; sort?: string; popular?: boolean; special?: boolean } | undefined,
    { rejectWithValue }
  ) => {
    try {
      const response = await api.get('/dishes', { params });
      return response.data.data as Dish[];
    } catch (err: any) {
      // Fallback: Attempt to load from offline cache
      const cached = await api.getCachedDishes();
      if (cached && cached.length > 0) {
        return cached as Dish[];
      }
      return rejectWithValue(err.message || 'Failed to fetch dishes');
    }
  }
);

// Admin Action: Create Dish via API (Multipart FormData)
export const createDish = createAsyncThunk(
  'dishes/createDish',
  async (formData: any, { rejectWithValue }) => {
    try {
      const response = await api.post('/dishes', formData);
      return response.data.data as Dish;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to create dish');
    }
  }
);

// Admin Action: Update Dish via API
export const updateDish = createAsyncThunk(
  'dishes/updateDish',
  async ({ id, formData }: { id: string | number; formData: any }, { rejectWithValue }) => {
    try {
      const response = await api.put(`/dishes/${id}`, formData);
      return response.data.data as Dish;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to update dish');
    }
  }
);

// Admin Action: Delete Dish via API
export const deleteDish = createAsyncThunk(
  'dishes/deleteDish',
  async (id: string | number, { rejectWithValue }) => {
    try {
      await api.delete(`/dishes/${id}`);
      return id;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to delete dish');
    }
  }
);

export const dishSlice = createSlice({
  name: 'dishes',
  initialState,
  reducers: {
    setSelectedCategory: (state, action: PayloadAction<string>) => {
      state.selectedCategory = action.payload;
    },
    setSearchQuery: (state, action: PayloadAction<string>) => {
      state.searchQuery = action.payload;
    },
  },
  extraReducers: (builder) => {
    // Fetch Dishes
    builder.addCase(fetchDishes.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchDishes.fulfilled, (state, action) => {
      state.loading = false;
      state.items = (action.payload || []) as any;
    });
    builder.addCase(fetchDishes.rejected, (state, action) => {
      state.loading = false;
      state.error = (action.payload as string) || 'Could not load from server';
    });

    // Create Dish
    builder.addCase(createDish.fulfilled, (state, action) => {
      state.items.unshift(action.payload as any);
    });

    // Update Dish
    builder.addCase(updateDish.fulfilled, (state, action) => {
      const index = state.items.findIndex(
        (d) => d.id === action.payload.id || d._id === action.payload._id
      );
      if (index !== -1) {
        state.items[index] = action.payload as any;
      }
    });

    // Delete Dish
    builder.addCase(deleteDish.fulfilled, (state, action) => {
      state.items = state.items.filter(
        (d) => d.id !== action.payload && d._id !== action.payload
      );
    });
    builder.addMatcher(action => /^admin\/(createDish|updateDish|deleteDish|toggleDishAvailability|updateCategory)\/fulfilled$/.test(action.type), (state, action: any) => {
      const item = action.payload, id = String(item?._id || item?.id || item?.dishId || item);
      if (action.type === 'admin/createDish/fulfilled') state.items.unshift(item);
      else if (action.type === 'admin/deleteDish/fulfilled') state.items = state.items.filter(d => String(d._id || d.id) !== id);
      else if (action.type === 'admin/updateCategory/fulfilled') state.items.forEach(d => { if (typeof d.category === 'object' && String(d.category._id || d.category.id) === id) d.category = item; });
      else { const index = state.items.findIndex(d => String(d._id || d.id) === id); if (index >= 0) state.items[index] = action.type === 'admin/toggleDishAvailability/fulfilled' ? { ...state.items[index], isAvailable: item.isAvailable } : item; }
    });
  },
});

export const { setSelectedCategory, setSearchQuery } = dishSlice.actions;

export const selectDishesList = (state: { dishes: DishState }) => state.dishes.items;
export const selectDishesLoading = (state: { dishes: DishState }) => state.dishes.loading;
export const selectDishesError = (state: { dishes: DishState }) => state.dishes.error;
export const selectSelectedCategory = (state: { dishes: DishState }) => state.dishes.selectedCategory;
export const selectSearchQuery = (state: { dishes: DishState }) => state.dishes.searchQuery;

export default dishSlice.reducer;
