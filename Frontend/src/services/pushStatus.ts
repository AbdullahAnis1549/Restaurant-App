let status = 'Checking notification access...';
const listeners = new Set<() => void>();
export const getPushStatus = () => status;
export const subscribePushStatus = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const setPushStatus = (next: string) => { status = next; listeners.forEach(listener => listener()); };
