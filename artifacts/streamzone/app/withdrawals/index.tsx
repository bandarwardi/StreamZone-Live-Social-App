import React from 'react';
import { useRouter } from 'expo-router';
import colors from '@/constants/colors';
import { WithdrawalHistoryScreen } from '@/components/withdrawals/WithdrawalHistoryScreen';

export default function WithdrawalHistoryRoute() {
  const router = useRouter();
  return (
    <WithdrawalHistoryScreen
      palette={colors.dark}
      onBack={() => router.back()}
      onNew={() => router.push('/withdrawals/new')}
      onOpenWithdrawal={(id) => router.push({ pathname: '/withdrawals/[id]', params: { id } })}
    />
  );
}
