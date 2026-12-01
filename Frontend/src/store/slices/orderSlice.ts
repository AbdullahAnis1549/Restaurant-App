import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import { Order } from '../../types/dish';
import { logout } from './authSlice';

export interface PromoResult {
  code: string;
  discount: number;
  freeDelivery: boolean;
  message: string;
}

interface OrderState {
  orders: Order[];
  currentOrder: Order | null;
  trackedOrder: Order | null;
  activePromo: PromoResult | null;
  promoLoading: boolean;
  promoError: string | null;
  loading: boolean;
  success: boolean;
  error: string | null;
}

const initialState: OrderState = {
  orders: [],
  currentOrder: null,
  trackedOrder: null,
  activePromo: null,
  promoLoading: false,
  promoError: null,
  loading: false,
  success: false,
  error: null,
};

// Async thunk to apply promo code
export const applyPromoCode = createAsyncThunk(
  'orders/applyPromoCode',
  async ({ promoCode, subtotal }: { promoCode: string; subtotal: number }, { rejectWithValue }) => {
    try {
      const response = await api.post('/orders/apply-promo', { promoCode, subtotal });
      return {
        code: promoCode.trim().toUpperCase(),
        discount: response.data.discount || 0,
        freeDelivery: Boolean(response.data.freeDelivery),
        message: response.data.message || 'Promo applied!',
      } as PromoResult;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Invalid promo code');
    }
  }
);

// Async thunk to place order
export const placeOrder = createAsyncThunk(
  'orders/placeOrder',
  async (orderData: Partial<Order> & { requestId: string; expectedTotal: number }, { rejectWithValue }) => {
    try {
      const response = await api.post('/orders', orderData);
      return response.data.data as Order;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Failed to place order');
    }
  }
);

// Async thunk to get user orders
export const fetchMyOrders = createAsyncThunk(
  'orders/fetchMyOrders',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/orders/my-orders');
      return response.data.data as Order[];
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Failed to fetch orders');
    }
  }
);

// Async thunk to track single order by ID
export const fetchOrderById = createAsyncThunk(
  'orders/fetchOrderById',
  async (orderId: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/orders/${orderId}`);
      return response.data.data as Order;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Order not found');
    }
  }
);

export const orderSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {
    resetOrderState: (state) => {
      state.success = false;
      state.error = null;
      state.currentOrder = null;
    },
    clearPromo: (state) => {
      state.activePromo = null;
      state.promoError = null;
    },
    clearTrackedOrder: (state) => {
      state.trackedOrder = null;
    },
  },
  extraReducers: (builder) => {
    // Apply promo
    builder.addCase(applyPromoCode.pending, (state) => {
      state.promoLoading = true;
      state.promoError = null;
    });
    builder.addCase(applyPromoCode.fulfilled, (state, action: PayloadAction<PromoResult>) => {
      state.promoLoading = false;
      state.activePromo = action.payload;
      state.promoError = null;
    });
    builder.addCase(applyPromoCode.rejected, (state, action) => {
      state.promoLoading = false;
      state.activePromo = null;
      state.promoError = action.payload as string;
    });

    // Place order
    builder.addCase(placeOrder.pending, (state) => {
      state.loading = true;
      state.error = null;
      state.success = false;
    });
    builder.addCase(placeOrder.fulfilled, (state, action) => {
      state.loading = false;
      state.success = true;
      state.currentOrder = action.payload as any;
      state.orders.unshift(action.payload as any);
      state.activePromo = null;
    });
    builder.addCase(placeOrder.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
      state.success = false;
    });

    // Fetch my orders
    builder.addCase(fetchMyOrders.fulfilled, (state, action) => {
      state.orders = action.payload as any;
    });

    // Fetch order by id
    builder.addCase(fetchOrderById.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchOrderById.fulfilled, (state, action) => {
      state.loading = false;
      state.trackedOrder = action.payload as any;
    });
    builder.addCase(fetchOrderById.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // Logout
    builder.addCase(logout, (state) => {
      state.orders = [];
      state.currentOrder = null;
      state.trackedOrder = null;
      state.activePromo = null;
      state.promoError = null;
      state.success = false;
      state.error = null;
    });
  },
});

export const { resetOrderState, clearPromo, clearTrackedOrder } = orderSlice.actions;

export const selectOrders = (state: { orders: OrderState }) => state.orders.orders;
export const selectCurrentOrder = (state: { orders: OrderState }) => state.orders.currentOrder;
export const selectTrackedOrder = (state: { orders: OrderState }) => state.orders.trackedOrder;
export const selectActivePromo = (state: { orders: OrderState }) => state.orders.activePromo;
export const selectPromoLoading = (state: { orders: OrderState }) => state.orders.promoLoading;
export const selectPromoError = (state: { orders: OrderState }) => state.orders.promoError;
export const selectOrderLoading = (state: { orders: OrderState }) => state.orders.loading;
export const selectOrderSuccess = (state: { orders: OrderState }) => state.orders.success;
export const selectOrderError = (state: { orders: OrderState }) => state.orders.error;

export default orderSlice.reducer;
