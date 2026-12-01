import { useEffect } from 'react';
import { useAppSelector } from '../../store';
import { setPushStatus } from '../../services/pushStatus';
import { startCustomerPush } from '../../services/pushNotifications';
export default function NotificationRegistration() {
 const { token, user } = useAppSelector(state => state.auth);
 useEffect(() => {
  if (!token || user?.role !== 'user') return;
  let disposed = false;
  let stop: (() => void) | undefined;
  void startCustomerPush(token, setPushStatus).then(cleanup => { if (disposed) cleanup(); else stop = cleanup; });
  return () => { disposed = true; stop?.(); };
 }, [token, user?.role]);
 return null;
}
