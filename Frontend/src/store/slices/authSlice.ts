import { ensureSessionStorageAvailable } from '../../services/sessionVault';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { signInWithGoogle, signOutGoogle } from '../../services/googleAuth';
import { api, getAuthToken, setAuthToken } from '../../services/api';
import { clearAuthSession, saveAuthSession, loadAuthSession, loadCartStorage, loadFavoritesStorage } from '../../utils/storage';
import { isStoredTokenCurrent } from '../../utils/authNavigation';
import type { CartItem } from '../../types/dish';

export interface SavedAddress {
  label: string;
  address: string;
  phone?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  googleConnected?: boolean;
  emailVerified?: boolean;
  mfaEnabled?: boolean;
  phone?: string;
  address?: string;
  savedAddresses?: SavedAddress[];
}

export interface AuthState {
  pendingMfa: string | null;
  initialized: boolean;
  initializing: boolean;
  activeRequestId: string | null;
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  pendingMfa: null,
  initialized: false,
  initializing: false,
  activeRequestId: null,
  user: null,
  token: null,
  isAuthenticated: false,
  isAdmin: false,
  loading: false,
  error: null,
};

export interface HydratedSession { token: string; user: User; cart: CartItem[]; favorites: (number | string)[] }
async function hydrateSession(session: { token: string; user: User }): Promise<HydratedSession> {
 if (!session.token || !session.user?.id || !['user', 'admin'].includes(session.user.role)) throw new Error('Invalid login response. Please try again.');
 await ensureSessionStorageAvailable();
 const [cart, favorites] = await Promise.all([loadCartStorage(session.user.id), loadFavoritesStorage(session.user.id)]);
 return { ...session, cart, favorites };
}
const mayAuthenticate = (_: unknown, { getState }: { getState: () => unknown }) => {
 const auth = (getState() as { auth: AuthState }).auth;
 return !auth.loading && !auth.isAuthenticated;
};
export const initializeSession = createAsyncThunk('auth/initializeSession', async (_, { getState, requestId }) => {
 const active = () => (getState() as { auth: AuthState }).auth.activeRequestId === requestId;
 const session = await loadAuthSession();
 if (!active()) return null;
 if (!session || !isStoredTokenCurrent(session.token)) { await clearAuthSession(); return null; }
 try {
  const response = await api.get<{ user: User }>('/auth/profile', { headers: { Authorization: 'Bearer ' + session.token } });
  if (!active()) return null;
  if (String(response.data.user?.id) !== String(session.user.id)) { await clearAuthSession(); return null; }
  return await hydrateSession({ token: session.token, user: response.data.user });
 } catch (error) {
  if (!active()) return null;
  // Offline customers retain their local cart. Admin privileges require server verification.
  const status = (error as { status?: number }).status;
  if (status === 401 || status === 403 || session.user.role === 'admin') { await clearAuthSession(); return null; }
  try { return await hydrateSession(session); } catch { if (active()) await clearAuthSession(); return null; }
 }
}, { condition: (_, { getState }) => { const auth = (getState() as { auth: AuthState }).auth; return !auth.initialized && !auth.initializing; } });
export const loginUser = createAsyncThunk('auth/loginUser', async (credentials: { email: string; password: string }, { rejectWithValue }) => {
 try { const response = await api.post('/auth/login', credentials); if (response.data.mfaRequired) return rejectWithValue({ challengeId: response.data.challengeId }); return await hydrateSession(response.data); }
 catch (error) { return rejectWithValue(error instanceof Error ? error.message : 'Login failed'); }
}, { condition: mayAuthenticate });
export const loginWithGoogle = createAsyncThunk('auth/loginWithGoogle', async (_, { rejectWithValue }) => {
 try {
  const idToken = await signInWithGoogle(); if (!idToken) return { cancelled: true as const };
  const response = await api.post<{ token: string; user: User; mfaRequired?: boolean; challengeId?: string }>('/auth/google', { idToken });
  if (response.data.mfaRequired) return rejectWithValue({ challengeId: response.data.challengeId });
  return { cancelled: false as const, ...await hydrateSession(response.data) };
 } catch (error) { await signOutGoogle(); return rejectWithValue(error instanceof Error ? error.message : 'Google sign-in failed'); }
}, { condition: (_: void, tools) => mayAuthenticate(_, tools) });
export const registerUser = createAsyncThunk('auth/registerUser', async (data: { name: string; email: string; password: string; phone?: string; address?: string }, { rejectWithValue }) => {
 try { const response = await api.post('/auth/register', data); return await hydrateSession(response.data); }
 catch (error) { return rejectWithValue(error instanceof Error ? error.message : 'Registration failed'); }
}, { condition: mayAuthenticate });

export const completeMfaLogin = createAsyncThunk('auth/completeMfaLogin', async (code: string, { getState, rejectWithValue }) => {
 try { const challengeId = (getState() as { auth: AuthState }).auth.pendingMfa; if (!challengeId) throw new Error('Start sign-in again.'); const response = await api.post('/auth/mfa/verify', { challengeId, code }); return await hydrateSession(response.data); }
 catch (error) { return rejectWithValue(error instanceof Error ? error.message : 'Verification failed'); }
}, { condition: mayAuthenticate });
export const fetchUserProfile = createAsyncThunk(
  'auth/fetchUserProfile',
  async (_, { rejectWithValue }) => {
    try {
      const sessionToken = getAuthToken();
      const response = await api.get('/auth/profile');
      if (getAuthToken() !== sessionToken) return rejectWithValue('Session changed. Please try again.');
      return response.data.user;
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to fetch user profile');
    }
  }
);

export const updateUserProfile = createAsyncThunk(
  'auth/updateUserProfile',
  async (
    profileData: { name?: string; phone?: string; address?: string; savedAddresses?: SavedAddress[]; password?: string; currentPassword?: string },
    { rejectWithValue }
  ) => {
    try {
      const sessionToken = getAuthToken();
      const response = await api.put('/auth/profile', profileData);
      if (getAuthToken() !== sessionToken) return rejectWithValue('Session changed. Please try again.');
      const updatedUser = response.data.user;
      return { user: updatedUser as User, token: response.data.token as string | undefined };
    } catch (err: any) {
      return rejectWithValue(err.message || 'Failed to update profile');
    }
  }
);

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    cancelMfa: state => { state.pendingMfa = null; state.error = null; state.loading = false; state.activeRequestId = null; },
    applySecuritySession: (state, action: PayloadAction<{user: User; token?: string}>) => { if (!state.isAuthenticated || state.user?.id !== action.payload.user.id) return; state.user = action.payload.user; if (action.payload.token) { state.token = action.payload.token; setAuthToken(action.payload.token); } if (state.token) void saveAuthSession(state.token, state.user).catch(() => {}); },
    restoreSession: (
      state,
      action: PayloadAction<HydratedSession>
    ) => {
      state.initialized = true;
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.isAuthenticated = true;
      state.isAdmin = action.payload.user.role === 'admin';
      state.loading = false;
      state.error = null;
      setAuthToken(action.payload.token);
    },
    logout: (state) => {
      state.initialized = true;
      state.initializing = false;
      state.activeRequestId = null;
      state.loading = false;
      state.error = null;
      state.pendingMfa = null;
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.isAdmin = false;
      setAuthToken(null);
      void clearAuthSession().catch(error => console.warn('[Session logout]', error.message));
    },
    clearAuthError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(initializeSession.pending, (state, action) => { state.initializing = true; state.activeRequestId = action.meta.requestId; });
    builder.addCase(initializeSession.fulfilled, (state, action) => {
      if (state.activeRequestId !== action.meta.requestId) return;
      state.activeRequestId = null; state.initialized = true; state.initializing = false; state.error = null;
      if (action.payload) {
        state.token = action.payload.token; state.user = action.payload.user;
        state.isAuthenticated = true; state.isAdmin = action.payload.user.role === 'admin';
        setAuthToken(action.payload.token); void saveAuthSession(action.payload.token, action.payload.user).catch(() => {});
      }
    });
    builder.addCase(initializeSession.rejected, (state, action) => { if (state.activeRequestId !== action.meta.requestId) return; state.activeRequestId = null; state.initialized = true; state.initializing = false; });
    const pending = (state: AuthState, action: { meta: { requestId: string } }) => { state.loading = true; state.error = null; state.activeRequestId = action.meta.requestId; };
    const accepted = (state: AuthState, session: HydratedSession) => {
      state.loading = false; state.activeRequestId = null; state.error = null; state.initialized = true;
      state.pendingMfa = null;
      state.token = session.token; state.user = session.user; state.isAuthenticated = true; state.isAdmin = session.user.role === 'admin';
      setAuthToken(session.token); void saveAuthSession(session.token, session.user).catch(error => console.warn('[Session storage]', error.message));
    };
    const rejected = (state: AuthState, action: { payload?: unknown; meta: { requestId: string } }) => {
      if (state.activeRequestId !== action.meta.requestId) return;
      if (action.payload && typeof action.payload === 'object' && 'challengeId' in action.payload && typeof action.payload.challengeId === 'string') { state.pendingMfa = action.payload.challengeId; state.loading = false; state.activeRequestId = null; state.error = null; return; }
      state.loading = false; state.activeRequestId = null; state.error = typeof action.payload === 'string' ? action.payload : 'Unable to sign in. Please try again.';
    };
    builder.addCase(completeMfaLogin.pending, pending).addCase(completeMfaLogin.fulfilled, (state, action) => { if (state.activeRequestId === action.meta.requestId) accepted(state, action.payload); }).addCase(completeMfaLogin.rejected, rejected);
    builder.addCase(loginUser.pending, pending).addCase(registerUser.pending, pending).addCase(loginWithGoogle.pending, pending);
    builder.addCase(loginUser.fulfilled, (state, action) => { if (state.activeRequestId === action.meta.requestId) accepted(state, action.payload); });
    builder.addCase(registerUser.fulfilled, (state, action) => { if (state.activeRequestId === action.meta.requestId) accepted(state, action.payload); });
    builder.addCase(loginWithGoogle.fulfilled, (state, action) => {
      if (state.activeRequestId !== action.meta.requestId) return;
      if (action.payload.cancelled) { state.loading = false; state.activeRequestId = null; state.error = null; }
      else accepted(state, action.payload);
    });
    builder.addCase(loginUser.rejected, rejected).addCase(registerUser.rejected, rejected).addCase(loginWithGoogle.rejected, rejected);

    // Profile
    builder.addCase(fetchUserProfile.fulfilled, (state, action) => {
      state.user = action.payload;
      state.isAdmin = action.payload.role === 'admin';
    });
    builder.addCase(updateUserProfile.fulfilled, (state, action) => {
      state.user = action.payload.user;
      state.isAdmin = action.payload.user.role === 'admin';
      if (action.payload.token) { state.token = action.payload.token; setAuthToken(action.payload.token); }
      if (state.token) void saveAuthSession(state.token, action.payload.user).catch(error => console.warn('[Session storage]', error.message));
    });
  },
});

export const { restoreSession, logout, clearAuthError, cancelMfa, applySecuritySession } = authSlice.actions;

export const selectCurrentUser = (state: { auth: AuthState }) => state.auth.user;
export const selectIsAuthenticated = (state: { auth: AuthState }) => state.auth.isAuthenticated;
export const selectIsAdmin = (state: { auth: AuthState }) => state.auth.isAdmin;
export const selectAuthLoading = (state: { auth: AuthState }) => state.auth.loading;
export const selectAuthError = (state: { auth: AuthState }) => state.auth.error;

export default authSlice.reducer;
