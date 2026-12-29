import React from 'react';
import { useRouter } from 'expo-router';
import { NotificationsScreen } from '@/components/NotificationsScreen';
import colors from '@/constants/colors';

export default function NotificationsRoute() {
  const router = useRouter();

  const handleNavigate = (screen: string, data?: any) => {
    if (screen === 'withdrawal') {
      if (!/^[a-f\d]{24}$/i.test(data?.withdrawalId ?? '')) return;
      router.push({
        pathname: '/withdrawals/[id]',
        params: { id: data.withdrawalId },
      });
      return;
    }
    if (screen === 'room' && data?.broadcastId) {
      router.push({
        pathname: '/room/[mode]',
        params: { mode: 'room', broadcastId: data.broadcastId },
      });
    } else {
      router.push(`/${screen}` as never);
    }
  };

  return (
    <NotificationsScreen
      palette={colors.dark}
      onBack={() => router.back()}
      onNavigate={handleNavigate}
    />
  );
}
