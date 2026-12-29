import React from 'react';
import { useRouter } from 'expo-router';
import { SettingsScreen } from '@/components/SettingsScreen';
import colors from '@/constants/colors';

export default function SettingsRoute() {
  const router = useRouter();
  return (
    <SettingsScreen
      palette={colors.dark}
      onBack={() => router.back()}
      onEditProfile={() => router.push('/setup')}
      onOpenWithdrawals={() => router.push('/withdrawals')}
      onSignedOut={() => {
        // Leave no signed-in screen behind the sign-in page.
        if (router.canDismiss()) router.dismissAll();
        router.replace('/auth');
      }}
    />
  );
}
