import { secureApiUrl } from '../utils/apiSecurity';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Local IP or emulator address
export const API_BASE_URL = secureApiUrl(process.env.EXPO_PUBLIC_API_URL || Platform.select({
  android: 'http://192.168.1.6:5000/api',
  ios: 'http://localhost:5000/api',
  default: 'http://localhost:5000/api',
}), typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production');

const DEFAULT_TIMEOUT_MS = 12000;
const rateLimitUntil = { general: 0, auth: 0, orders: 0 };
function rateLimitError(until: number) {
 const seconds = Math.max(1, Math.ceil((until - Date.now()) / 1000));
 return Object.assign(new Error('Too many requests. Please wait ' + seconds + ' seconds before retrying.'), { status: 429, retryAfterSeconds: seconds });
}
const CACHE_KEYS = {
  DISHES: '@zaykora_cache_dishes',
  CATEGORIES: '@zaykora_cache_categories',
  SETTINGS: '@zaykora_cache_settings',
}

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
export const setUnauthorizedHandler = (handler: () => void) => { unauthorizedHandler = handler; };
const inFlightRequests = new Map<string, Promise<any>>();

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const getAuthToken = () => authToken;

interface RequestOptions {
  headers?: Record<string, string>;
  params?: Record<string, any>;
  timeoutMs?: number;
}

const buildUrl = (endpoint: string, params?: Record<string, any>): string => {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  let url = `${API_BASE_URL}${cleanEndpoint}`;

  if (params && Object.keys(params).length > 0) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        searchParams.append(key, String(val));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
  }

  return url;
};

// Robust fetch with configurable timeout and standard error transformation
const fetchWithTimeout = async (url: string, options: RequestInit, timeoutMs = DEFAULT_TIMEOUT_MS) => {
  const authRequest = /\/auth\/(login|register|mfa\/verify|google(?:\/|$)|forgot-password|verify-reset-otp|reset-password)/.test(url);
  const orderRequest = options.method === 'POST' && /\/orders(?:[/?]|$)/.test(url);
  const until = Math.max(rateLimitUntil.general, authRequest ? rateLimitUntil.auth : 0, orderRequest ? rateLimitUntil.orders : 0);
  if (until > Date.now()) throw rateLimitError(until);
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(id);
    if (response.status === 429) {
      const body = await response.clone().json().catch(() => ({}));
      const retry = Number(response.headers.get('Retry-After') || body.retryAfterSeconds || 60);
      const delay = Number.isFinite(retry) ? Math.min(900, Math.max(1, retry)) : 60;
      const scope = response.headers.get('X-RateLimit-Scope');
      const bucket = scope === 'auth' || scope === 'orders' ? scope : 'general';
      rateLimitUntil[bucket] = Date.now() + delay * 1000;
      throw rateLimitError(rateLimitUntil[bucket]);
    }
    const authorization = (options.headers as Record<string, string> | undefined)?.Authorization;
    // A failed login or password re-verification must not expire a valid session.
    const publicAuthRequest = /\/auth\/(?:login|register|mfa\/verify|google(?:\/link)?|forgot-password|verify-reset-otp|reset-password)(?:[/?]|$)/.test(url);
    const blocked = response.status === 403 && (await response.clone().json().catch(() => ({}))).code === 'ACCOUNT_BLOCKED';
    if ((response.status === 401 || blocked) && !publicAuthRequest && authToken && authorization === 'Bearer ' + authToken) unauthorizedHandler?.();
    return response;
  } catch (err: any) {
    clearTimeout(id);
    if (err.name === 'AbortError' || err.message?.includes('aborted')) {
      throw new Error('Network request timed out. Please check your connection and try again.');
    }
    if (err.message === 'Network request failed' || err.name === 'TypeError') {
      throw new Error('Unable to connect to the restaurant server. Please check your internet connection.');
    }
    throw err;
  }
};

export const api = {
  // Caching utilities for offline & slow connection resilience
  async cacheDishes(dishes: any[]): Promise<void> {
    try {
      if (Array.isArray(dishes)) {
        await AsyncStorage.setItem(CACHE_KEYS.DISHES, JSON.stringify(dishes));
      }
    } catch  {}
  },

  async getCachedDishes(): Promise<any[]> {
    try {
      const data = await AsyncStorage.getItem(CACHE_KEYS.DISHES);
      return data ? JSON.parse(data) : [];
    } catch  {
      return [];
    }
  },

  async cacheCategories(categories: any[]): Promise<void> {
    try {
      if (Array.isArray(categories)) {
        await AsyncStorage.setItem(CACHE_KEYS.CATEGORIES, JSON.stringify(categories));
      }
    } catch  {}
  },

  async getCachedCategories(): Promise<any[]> {
    try {
      const data = await AsyncStorage.getItem(CACHE_KEYS.CATEGORIES);
      return data ? JSON.parse(data) : [];
    } catch  {
      return [];
    }
  },

  async get<T = any>(endpoint: string, options?: RequestOptions): Promise<{ data: T; status: number }> {
    const url = buildUrl(endpoint, options?.params);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options?.headers || {}),
    };

    const response = await fetchWithTimeout(url, { method: 'GET', headers }, options?.timeoutMs);
    const data = await response.json();

    if (!response.ok) {
      throw Object.assign(new Error(data.message || `Request failed with status ${response.status}`), { status: response.status });
    }

    // Auto-cache dishes or categories when successfully fetched
    if (endpoint === '/dishes' && Array.isArray(data.data)) {
      this.cacheDishes(data.data);
    } else if (endpoint === '/categories' && Array.isArray(data.data)) {
      this.cacheCategories(data.data);
    }

    return { data, status: response.status };
  },

  async post<T = any>(endpoint: string, body?: any, options?: RequestOptions): Promise<{ data: T; status: number }> {
    const url = buildUrl(endpoint, options?.params);

    // Duplicate submission guard for POST requests (prevents accidental double orders)
    const requestKey = `${url}_${options?.headers?.Authorization || authToken || ''}_${JSON.stringify(body || {})}`;
    if (inFlightRequests.has(requestKey)) {
      return inFlightRequests.get(requestKey);
    }

    const isFormData = Boolean(
      body && (
        (typeof FormData !== 'undefined' && body instanceof FormData) ||
        typeof (body as any).append === 'function' ||
        (body as any)._parts !== undefined
      )
    );

    const headers: Record<string, string> = {
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options?.headers || {}),
    };

    const promise = (async () => {
      try {
        const response = await fetchWithTimeout(
          url,
          {
            method: 'POST',
            headers,
            body: isFormData ? body : JSON.stringify(body || {}),
          },
          options?.timeoutMs ?? (isFormData ? 60000 : undefined)
        );

        const data = await response.json();
        if (!response.ok) {
          throw Object.assign(new Error(data.message || `Request failed with status ${response.status}`), { status: response.status });
        }

        return { data, status: response.status };
      } finally {
        inFlightRequests.delete(requestKey);
      }
    })();

    inFlightRequests.set(requestKey, promise);
    return promise;
  },

  async put<T = any>(endpoint: string, body?: any, options?: RequestOptions): Promise<{ data: T; status: number }> {
    const url = buildUrl(endpoint, options?.params);
    const isFormData = Boolean(
      body && (
        (typeof FormData !== 'undefined' && body instanceof FormData) ||
        typeof (body as any).append === 'function' ||
        (body as any)._parts !== undefined
      )
    );

    const headers: Record<string, string> = {
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options?.headers || {}),
    };

    const response = await fetchWithTimeout(
      url,
      {
        method: 'PUT',
        headers,
        body: isFormData ? body : JSON.stringify(body || {}),
      },
      options?.timeoutMs ?? (isFormData ? 60000 : undefined)
    );

    const data = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error(data.message || `Request failed with status ${response.status}`), { status: response.status });
    }

    return { data, status: response.status };
  },

  async delete<T = any>(endpoint: string, options?: RequestOptions): Promise<{ data: T; status: number }> {
    const url = buildUrl(endpoint, options?.params);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options?.headers || {}),
    };

    const response = await fetchWithTimeout(url, { method: 'DELETE', headers }, options?.timeoutMs);
    const data = await response.json();

    if (!response.ok) {
      throw Object.assign(new Error(data.message || `Request failed with status ${response.status}`), { status: response.status });
    }

    return { data, status: response.status };
  },

  async patch<T = any>(endpoint: string, body?: any, options?: RequestOptions): Promise<{ data: T; status: number }> {
    const url = buildUrl(endpoint, options?.params);
    const isFormData = Boolean(
      body && (
        (typeof FormData !== 'undefined' && body instanceof FormData) ||
        typeof (body as any).append === 'function' ||
        (body as any)._parts !== undefined
      )
    );

    const headers: Record<string, string> = {
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options?.headers || {}),
    };

    const response = await fetchWithTimeout(
      url,
      {
        method: 'PATCH',
        headers,
        body: isFormData ? body : JSON.stringify(body || {}),
      },
      options?.timeoutMs ?? (isFormData ? 60000 : undefined)
    );

    const data = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error(data.message || `Request failed with status ${response.status}`), { status: response.status });
    }

    return { data, status: response.status };
  },
};

export default api;
