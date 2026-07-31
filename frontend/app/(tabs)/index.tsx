import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { HomeContent, type HomeData } from '@/src/components/home/HomeContent';
import { api } from '@/src/api';
import { getUserId } from '@/src/user';
import { useAuth } from '@/src/context/AuthContext';

export default function Home() {
  const { user } = useAuth();
  const [data, setData] = useState<HomeData | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const uid = await getUserId();
      const h = await api.home(uid);
      setData(h);
    } catch {
      // On error, keep whatever we had (or null) — the component renders
      // the zero/empty state safely for a null data prop.
    }
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    try { await load(); } finally { setRefreshing(false); }
  };

  // Pull a display name from the Supabase session user metadata if available.
  const displayName: string | null =
    (user?.user_metadata as any)?.full_name ??
    (user?.user_metadata as any)?.name ??
    user?.email?.split('@')[0] ??
    null;

  return (
    <HomeContent
      data={data}
      displayName={displayName}
      onRefresh={onRefresh}
      refreshing={refreshing}
    />
  );
}
