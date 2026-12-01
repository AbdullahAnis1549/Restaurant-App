import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { store, useAppSelector } from '../../store';
import { startAccountSync } from '../../services/accountSync';
export default function AccountDataSync() {
 const { token, user } = useAppSelector(state => state.auth);
 const [notice, setNotice] = useState<{ owner: string; message: string } | null>(null);
 useEffect(() => {
  if (!token || !user?.id || user.role !== 'user') return;
  const sync = startAccountSync(store, user.id, token, message => setNotice({ owner: token, message }));
  return sync.stop;
 }, [token, user?.id, user?.role]);
 const message = notice?.owner === token ? notice.message : '';
 if (!message) return null;
 return <View style={{ backgroundColor: '#292012', paddingHorizontal: 16, paddingVertical: 8 }}><Text style={{ color: '#F5C66B', fontSize: 12 }}>{message}</Text></View>;
}
