import React from 'react';
import { useRouter } from 'expo-router';
import colors from '@/constants/colors';
import { WithdrawScreen } from '@/components/withdrawals/WithdrawScreen';

export default function NewWithdrawalRoute() {
  const router = useRouter();
  return (
    <WithdrawScreen
      palette={colors.dark}
      onBack={() => router.back()}
      onManageMethods={() => router.push('/withdrawals/methods')}
      onHistory={() => router.push('/withdrawals')}
      onOpenWithdrawal={(id) => router.replace({ pathname: '/withdrawals/[id]', params: { id } })}
    />
  );
}
