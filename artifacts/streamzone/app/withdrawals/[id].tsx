import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import colors from '@/constants/colors';
import { WithdrawalDetailsScreen } from '@/components/WithdrawalDetailsScreen';

export default function WithdrawalDetailsRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const withdrawalId = Array.isArray(params.id) ? params.id[0] ?? '' : params.id ?? '';

  return (
    <WithdrawalDetailsScreen
      withdrawalId={withdrawalId}
      palette={colors.dark}
      onBack={() => router.back()}
    />
  );
}
