import React from 'react';
import { useRouter } from 'expo-router';
import { LeaderboardScreen } from '@/components/Leaderboard/LeaderboardScreen';
import colors from '@/constants/colors';

export default function LeaderboardsRoute() {
  const router = useRouter();
  return <LeaderboardScreen palette={colors.dark} onBack={() => router.back()} />;
}
