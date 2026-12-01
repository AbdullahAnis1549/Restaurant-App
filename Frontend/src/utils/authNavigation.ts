const customerRoutes = new Set(['/', '/profile', '/menu', '/cart', '/favorites', '/orders', '/order-track', '/chat', '/notifications', '/payment-result']);
const adminRoutes = new Set(['/admin', '/admin-chat', '/admin-notifications']);
export function safeAuthRedirect(value: unknown): string | undefined {
 if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes(String.fromCharCode(92)) || /[\u0000-\u0020]/.test(value)) return undefined;
 const path = value.split(/[?#]/)[0];
 return customerRoutes.has(path) || adminRoutes.has(path) ? value : undefined;
}
export function postLoginDestination(role: 'user' | 'admin', value?: unknown): string {
 const redirect = safeAuthRedirect(value), path = redirect?.split(/[?#]/)[0];
 if (role === 'admin') return redirect && adminRoutes.has(path!) ? redirect : '/admin';
 return redirect && customerRoutes.has(path!) ? redirect : '/profile';
}
export function isStoredTokenCurrent(token: string): boolean {
 try {
  const part = token.split('.')[1];
  const payload = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
  return typeof payload.exp === 'number' && Number.isFinite(payload.exp) && payload.exp * 1000 > Date.now();
 } catch { return false; }
}
