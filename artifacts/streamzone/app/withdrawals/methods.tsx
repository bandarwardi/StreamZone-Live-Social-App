import React from 'react';
import { useRouter } from 'expo-router';
import colors from '@/constants/colors';
import { PayoutMethodsScreen } from '@/components/withdrawals/PayoutMethodsScreen';

export default function PayoutMethodsRoute() {
  const router = useRouter();
  return <PayoutMethodsScreen palette={colors.dark} onBack={() => router.back()} />;
}
