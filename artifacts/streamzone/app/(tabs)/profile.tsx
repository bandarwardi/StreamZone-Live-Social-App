import React, { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import colors from '@/constants/colors';
import { BottomNav, ProfileScreen } from '@/components/StreamZoneApp';
import { useAuth } from '@/store/authStore';
import { useStreamStore } from '@/store/useStreamStore';

export default function ProfileRoute() {
  const router = useRouter();
  const activeTab = useStreamStore((state) => state.activeTab);
  const { refreshProfile } = useAuth();
  // The function changes with every profile update, so depending on it would refresh in a loop.
  const refresh = useRef(refreshProfile);
  useEffect(() => { refresh.current = refreshProfile; });
  useFocusEffect(useCallback(() => { void refresh.current(); }, []));
  const open = (screen: string) => {
    if (screen === 'home') router.replace('/(tabs)');
    else if (screen === 'auth') router.replace('/auth');
    else router.push(`/${screen}` as never);
  };
  return <><ProfileScreen palette={colors.dark} onNavigate={open} onTheme={() => {}} /><BottomNav activeTab={activeTab} palette={colors.dark} onTab={(tab) => router.replace(`/(tabs)/${tab === 'home' ? '' : tab}` as never)} onGoLive={() => router.push('/go-live')} /></>;
}