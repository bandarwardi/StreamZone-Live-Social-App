import React from 'react';
import { useRouter } from 'expo-router';
import { HistoryScreen } from '@/components/StreamZoneApp';
import colors from '@/constants/colors';

export default function HistoryRoute() {
  const router = useRouter();
  return <HistoryScreen palette={colors.dark} onBack={() => router.back()} />;
}
