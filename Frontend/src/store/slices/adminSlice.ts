import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../services/api';
import {
  Category,
  Customer,
  Dish,
  Notification,
  Order,
  PromoCode,
  RestaurantSettings,
} from '../../types/dish';
import type { RootState } from '../index';

export interface AdminState {
  orders: Order[];
  dishes: Dish[];
  categories: Category[];
  banners: any[];
  inquiries: any[];
  settings: RestaurantSettings | null;
  promos: PromoCode[];
  customers: Customer[];
  notifications: Notification[];
  unreadNotificationCount: number;
  reports: any | null;
  selectedCustomerOrders: Order[];
  loading: boolean;
  actionLoading: boolean;
  error: string | null;
  lastSyncedAt: string | null;
  reportRange: string;
  reportRequestId: string | null;
}

const initialState: AdminState = {
  orders: [],
  dishes: [],
  categories: [],
  banners: [],
  inquiries: [],
  settings: null,
  promos: [],
  customers: [],
  notifications: [],
  unreadNotificationCount: 0,
  reports: null,
  selectedCustomerOrders: [],
  loading: false,
  actionLoading: false,
  error: null,
  lastSyncedAt: null,
  reportRange: 'today',
  reportRequestId: null,
};

type DashboardData = Partial<Pick<AdminState, 'orders' | 'dishes' | 'categories' | 'settings' | 'promos' | 'customers' | 'notifications' | 'unreadNotificationCount' | 'reports' | 'inquiries' | 'banners'>>;
const arrayResources = [
 { key: 'orders', path: '/orders', label: 'Orders' },
 { key: 'dishes', path: '/dishes', label: 'Menu' },
 { key: 'categories', path: '/categories/admin', label: 'Categories' },
 { key: 'promos', path: '/promos', label: 'Coupons' },
 { key: 'customers', path: '/auth/users', label: 'Customers' },
 { key: 'notifications', path: '/notifications', label: 'Notifications' },
 { key: 'inquiries', path: '/contacts', label: 'Inquiries' },
 { key: 'banners', path: '/banners', label: 'Banners' },
] as const;
// Keep successful sections visible when another request fails. A failed response
// is never equivalent to an empty collection.
export const fetchAdminDashboard = createAsyncThunk(
 'admin/fetchAdminDashboard',
 async (_, { getState, rejectWithValue }) => {
  const reportRange = (getState() as RootState).admin.reportRange;
  const jobs = [...arrayResources, { key: 'settings', path: '/settings', label: 'Settings' }, { key: 'reports', path: '/orders/analytics/reports?range=' + encodeURIComponent(reportRange), label: 'Reports' }];
  let results: PromiseSettledResult<{ data: any }>[];
  try {
   const response = await api.get<{ results: { key: string; status: number; body: any }[] }>('/admin/dashboard', { params: { range: reportRange } });
   if (!Array.isArray(response.data.results)) throw new Error('Invalid admin dashboard response. Restart the backend.');
   results = jobs.map(job => {
    const section = response.data.results.find(result => result.key === job.key);
    return section && section.status >= 200 && section.status < 300
     ? { status: 'fulfilled' as const, value: { data: section.body } }
     : { status: 'rejected' as const, reason: new Error(section?.body?.message || 'Could not load this section.') };
   });
  } catch (error) { return rejectWithValue(error instanceof Error ? error.message : 'Could not load admin data.'); }
  const data: DashboardData = {}, failures: string[] = [];
  results.forEach((result, index) => {
   const job = jobs[index];
   if (result.status === 'rejected') { failures.push(job.label + ': ' + (result.reason?.message || 'Could not load data')); return; }
   const body = result.value.data;
   if (job.key === 'settings') {
    if (body?.data && typeof body.data === 'object' && !Array.isArray(body.data)) data.settings = body.data;
    else failures.push('Settings: Invalid server response');
   } else if (job.key === 'reports') {
    if (body?.metrics && typeof body.metrics === 'object') data.reports = body;
    else failures.push('Reports: Invalid server response');
   } else {
    const list = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : null;
    if (!list) { failures.push(job.label + ': Invalid server response'); return; }
    Object.assign(data, { [job.key]: list });
    if (job.key === 'notifications') data.unreadNotificationCount = Number.isFinite(body.unreadCount) ? body.unreadCount : list.filter((n: Notification) => !n.isRead).length;
   }
  });
  const error = failures.length ? 'Could not refresh ' + failures.join(' ? ') : null;
  if (!Object.keys(data).length) return rejectWithValue(error || 'Could not load admin data.');
  return { data, error, reportRange };
 },
 { condition: (_, { getState }) => { const state = getState() as RootState; return state.auth.isAuthenticated && state.auth.isAdmin && !state.admin.loading; } }
);

// 2. Order Management Thunks
export const updateOrderStatusThunk = createAsyncThunk(
  'admin/updateOrderStatus',
  async (
    payload: {
      orderId: string;
      status: string;
      cancellationReason?: string;
      isPaid?: boolean;
      paymentStatus?: 'Paid' | 'Pending';
    },
    { rejectWithValue }
  ) => {
    try {
      const body: any = { status: payload.status };
      if (payload.cancellationReason) body.cancellationReason = payload.cancellationReason;
      if (payload.isPaid !== undefined) body.isPaid = payload.isPaid;
      if (payload.paymentStatus !== undefined) body.paymentStatus = payload.paymentStatus;

      const res = await api.put(`/orders/${payload.orderId}/status`, body);
      return res.data?.data || res.data;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to update order status');
    }
  }
);

// 3. Menu Management Thunks
export const toggleDishAvailabilityThunk = createAsyncThunk(
  'admin/toggleDishAvailability',
  async (
    payload: { dishId: string; isAvailable: boolean },
    { rejectWithValue }
  ) => {
    try {
      await api.put(`/dishes/${payload.dishId}`, { isAvailable: payload.isAvailable });
      return payload;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to update dish availability');
    }
  }
);

export const createAdminDishThunk = createAsyncThunk(
  'admin/createDish',
  async (dishPayload: any, { rejectWithValue }) => {
    try {
      const res = await api.post('/dishes', dishPayload);
      return (res.data?.data || res.data) as Dish;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to create new dish');
    }
  }
);

export const updateAdminDishThunk = createAsyncThunk(
  'admin/updateDish',
  async (payload: { dishId: string; updates: any }, { rejectWithValue }) => {
    try {
      const res = await api.put(`/dishes/${payload.dishId}`, payload.updates);
      return (res.data?.data || res.data) as Dish;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to update dish');
    }
  }
);

export const deleteAdminDishThunk = createAsyncThunk(
  'admin/deleteDish',
  async (dishId: string, { rejectWithValue }) => {
    try {
      await api.delete(`/dishes/${dishId}`);
      return dishId;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to delete dish');
    }
  }
);

// 4. Category Management Thunks
export const createAdminCategoryThunk = createAsyncThunk(
  'admin/createCategory',
  async (catPayload: any, { rejectWithValue }) => {
    try {
      const res = await api.post('/categories', catPayload);
      return (res.data?.data || res.data) as Category;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to create category');
    }
  }
);

export const updateAdminCategoryThunk = createAsyncThunk(
  'admin/updateCategory',
  async (payload: { categoryId: string; updates: any }, { rejectWithValue }) => {
    try {
      const res = await api.put(`/categories/${payload.categoryId}`, payload.updates);
      return (res.data?.data || res.data) as Category;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to update category');
    }
  }
);

export const deleteAdminCategoryThunk = createAsyncThunk(
  'admin/deleteCategory',
  async (catId: string, { rejectWithValue }) => {
    try {
      await api.delete(`/categories/${catId}`);
      return catId;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to delete category');
    }
  }
);

// 5. Offers & Discounts Thunks
export const fetchAdminPromosThunk = createAsyncThunk(
  'admin/fetchPromos',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/promos');
      return (res.data?.data || res.data) as PromoCode[];
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to fetch promo codes');
    }
  }
);

export const createAdminPromoThunk = createAsyncThunk(
  'admin/createPromo',
  async (promoData: Partial<PromoCode>, { rejectWithValue }) => {
    try {
      const res = await api.post('/promos', promoData);
      return (res.data?.data || res.data) as PromoCode;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to create promo code');
    }
  }
);

export const updateAdminPromoThunk = createAsyncThunk(
  'admin/updatePromo',
  async (payload: { promoId: string; updates: Partial<PromoCode> }, { rejectWithValue }) => {
    try {
      const res = await api.put(`/promos/${payload.promoId}`, payload.updates);
      return (res.data?.data || res.data) as PromoCode;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to update promo code');
    }
  }
);

export const deleteAdminPromoThunk = createAsyncThunk(
  'admin/deletePromo',
  async (promoId: string, { rejectWithValue }) => {
    try {
      await api.delete(`/promos/${promoId}`);
      return promoId;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to delete promo code');
    }
  }
);

// 6. Customer Management Thunks
export const fetchAdminUsersThunk = createAsyncThunk(
  'admin/fetchUsers',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/auth/users');
      return (res.data?.data || res.data) as Customer[];
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to fetch registered customers');
    }
  }
);

export const toggleBlockUserThunk = createAsyncThunk(
  'admin/toggleBlockUser',
  async (userId: string, { rejectWithValue }) => {
    try {
      const res = await api.patch(`/auth/users/${userId}/block`);
      return res.data?.user || res.data;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to block/unblock user');
    }
  }
);

export const fetchUserOrdersThunk = createAsyncThunk(
  'admin/fetchUserOrders',
  async (userId: string, { rejectWithValue }) => {
    try {
      const res = await api.get(`/auth/users/${userId}/orders`);
      return (res.data?.data || res.data) as Order[];
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to fetch customer orders');
    }
  }
);

// 7. Notifications Thunks
export const fetchAdminNotificationsThunk = createAsyncThunk(
  'admin/fetchNotifications',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/notifications');
      return {
        notifications: (res.data?.data || []) as Notification[],
        unreadCount: res.data?.unreadCount || 0,
      };
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to fetch notifications');
    }
  }
);

export const markNotificationReadThunk = createAsyncThunk(
  'admin/markNotificationRead',
  async (id: string, { rejectWithValue }) => {
    try {
      await api.put(`/notifications/${id}/read`);
      return id;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to mark notification read');
    }
  }
);

export const markAllNotificationsReadThunk = createAsyncThunk(
  'admin/markAllNotificationsRead',
  async (_, { rejectWithValue }) => {
    try {
      await api.put('/notifications/read-all');
      return true;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to mark all read');
    }
  }
);

// 8. Analytics & Reports Thunk
export const fetchOrderReportsThunk = createAsyncThunk(
  'admin/fetchReports',
  async (range: string = 'today', { rejectWithValue }) => {
    try {
      const res = await api.get(`/orders/analytics/reports?range=${range}`);
      return res.data;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to fetch reports');
    }
  }
);

// 9. Restaurant Settings with Logo Thunk
export const updateSettingsThunk = createAsyncThunk(
  'admin/updateSettings',
  async (settingsPayload: any, { rejectWithValue }) => {
    try {
      const res = await api.put('/settings', settingsPayload);
      return (res.data?.data || res.data) as RestaurantSettings;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to update restaurant settings');
    }
  }
);

export const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {
    clearAdminError: (state) => {
      state.error = null;
    },
    clearSelectedCustomerOrders: (state) => {
      state.selectedCustomerOrders = [];
    },
  },
  extraReducers: (builder) => {
    // fetchAdminDashboard
    builder
      .addCase(fetchAdminDashboard.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAdminDashboard.fulfilled, (state, action) => {
        state.loading = false;
        const { reports, ...data } = action.payload.data;
        Object.assign(state, data);
        if (reports && action.payload.reportRange === state.reportRange && !state.reportRequestId) state.reports = reports;
        state.error = action.payload.error;
        state.lastSyncedAt = new Date().toISOString();
      })
      .addCase(fetchAdminDashboard.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // updateOrderStatusThunk
    builder
      .addCase(updateOrderStatusThunk.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(updateOrderStatusThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload;
        state.orders = state.orders.map((ord) =>
          String(ord._id || ord.id) === String(updated._id || updated.id) ? updated : ord
        );
      })
      .addCase(updateOrderStatusThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload as string;
      });

    // toggleDishAvailabilityThunk
    builder.addCase(toggleDishAvailabilityThunk.fulfilled, (state, action) => {
      const { dishId, isAvailable } = action.payload;
      state.dishes = state.dishes.map((d) =>
        String(d._id || d.id) === String(dishId) ? { ...d, isAvailable } : d
      );
    });

    // Dish CRUD
    builder
      .addCase(createAdminDishThunk.fulfilled, (state, action) => {
        state.dishes = [action.payload, ...state.dishes];
      })
      .addCase(updateAdminDishThunk.fulfilled, (state, action) => {
        const updated = action.payload;
        state.dishes = state.dishes.map((d) =>
          String(d._id || d.id) === String(updated._id || updated.id) ? updated : d
        );
      })
      .addCase(deleteAdminDishThunk.fulfilled, (state, action) => {
        state.dishes = state.dishes.filter(
          (d) => String(d._id || d.id) !== String(action.payload)
        );
      });

    // Category CRUD
    builder
      .addCase(createAdminCategoryThunk.fulfilled, (state, action) => {
        state.categories = [...state.categories, action.payload];
      })
      .addCase(updateAdminCategoryThunk.fulfilled, (state, action) => {
        const updated = action.payload;
        state.categories = state.categories.map((c) =>
          String(c._id || c.id) === String(updated._id || updated.id) ? updated : c
        );
      })
      .addCase(deleteAdminCategoryThunk.fulfilled, (state, action) => {
        state.categories = state.categories.filter(
          (c) => String(c._id || c.id) !== String(action.payload)
        );
      });

    // Promo CRUD
    builder
      .addCase(fetchAdminPromosThunk.fulfilled, (state, action) => {
        state.promos = action.payload;
      })
      .addCase(createAdminPromoThunk.fulfilled, (state, action) => {
        state.promos = [action.payload, ...state.promos];
      })
      .addCase(updateAdminPromoThunk.fulfilled, (state, action) => {
        const updated = action.payload;
        state.promos = state.promos.map((p) =>
          String(p._id || p.id) === String(updated._id || updated.id) ? updated : p
        );
      })
      .addCase(deleteAdminPromoThunk.fulfilled, (state, action) => {
        state.promos = state.promos.filter(
          (p) => String(p._id || p.id) !== String(action.payload)
        );
      });

    // Customers
    builder
      .addCase(fetchAdminUsersThunk.fulfilled, (state, action) => {
        state.customers = action.payload;
      })
      .addCase(toggleBlockUserThunk.fulfilled, (state, action) => {
        const updated = action.payload;
        state.customers = state.customers.map((c) =>
          String(c._id || c.id) === String(updated.id || updated._id)
            ? { ...c, isBlocked: updated.isBlocked }
            : c
        );
      })
      .addCase(fetchUserOrdersThunk.fulfilled, (state, action) => {
        state.selectedCustomerOrders = action.payload;
      });

    // Notifications
    builder
      .addCase(fetchAdminNotificationsThunk.fulfilled, (state, action) => {
        state.notifications = action.payload.notifications;
        state.unreadNotificationCount = action.payload.unreadCount;
      })
      .addCase(markNotificationReadThunk.fulfilled, (state, action) => {
        state.notifications = state.notifications.map((n) =>
          String(n._id || n.id) === String(action.payload) ? { ...n, isRead: true } : n
        );
        state.unreadNotificationCount = Math.max(0, state.unreadNotificationCount - 1);
      })
      .addCase(markAllNotificationsReadThunk.fulfilled, (state) => {
        state.notifications = state.notifications.map((n) => ({ ...n, isRead: true }));
        state.unreadNotificationCount = 0;
      });

    // Reports
    builder.addCase(fetchOrderReportsThunk.pending, (state, action) => {
      state.reportRange = action.meta.arg || 'today'; state.reportRequestId = action.meta.requestId;
    });
    builder.addCase(fetchOrderReportsThunk.fulfilled, (state, action) => {
      if (state.reportRequestId !== action.meta.requestId) return;
      state.reports = action.payload; state.reportRequestId = null;
    });
    builder.addCase(fetchOrderReportsThunk.rejected, (state, action) => {
      if (state.reportRequestId !== action.meta.requestId) return;
      state.reportRequestId = null; state.error = String(action.payload || 'Could not refresh reports.');
    });

    // Settings
    builder.addCase(updateSettingsThunk.fulfilled, (state, action) => {
      state.settings = action.payload;
    });
  },
});

export const { clearAdminError, clearSelectedCustomerOrders } = adminSlice.actions;

// Selectors
export const selectAdminOrders = (state: RootState) => state.admin?.orders ?? [];
export const selectAdminDishes = (state: RootState) => state.admin?.dishes ?? [];
export const selectAdminCategories = (state: RootState) => state.admin?.categories ?? [];
export const selectAdminSettings = (state: RootState) => state.admin?.settings ?? null;
export const selectAdminPromos = (state: RootState) => state.admin?.promos ?? [];
export const selectAdminCustomers = (state: RootState) => state.admin?.customers ?? [];
export const selectAdminNotifications = (state: RootState) => state.admin?.notifications ?? [];
export const selectAdminUnreadNotifCount = (state: RootState) => state.admin?.unreadNotificationCount ?? 0;
export const selectAdminReports = (state: RootState) => state.admin?.reports ?? null;
export const selectSelectedCustomerOrders = (state: RootState) => state.admin?.selectedCustomerOrders ?? [];
export const selectAdminInquiries = (state: RootState) => state.admin?.inquiries ?? [];
export const selectAdminLoading = (state: RootState) => state.admin?.loading ?? false;
export const selectAdminActionLoading = (state: RootState) => state.admin?.actionLoading ?? false;
export const selectAdminError = (state: RootState) => state.admin?.error ?? null;

export default adminSlice.reducer;
