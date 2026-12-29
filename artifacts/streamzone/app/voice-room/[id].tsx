import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import VoiceRoomScreen from '@/components/voice/VoiceRoomScreen';
import colors from '@/constants/colors';

export default function VoiceRoomRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  if (!id) return null;

  return (
    <VoiceRoomScreen
      roomId={id}
      palette={colors.dark}
      onClose={() => router.back()}
    />
  );
}
