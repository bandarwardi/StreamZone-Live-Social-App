import React, { useEffect, useState } from 'react';
import { getInitialNotification, getMessaging, onNotificationOpenedApp } from '@react-native-firebase/messaging';
import { usePathname, useRouter, useSegments } from 'expo-router';
import { Platform } from 'react-native';
import { useAuth } from '@/store/authStore';

type Destination = { kind: 'withdrawal'; id: string } | { kind: 'income' };

function readDestination(data?: Record<string, string>): Destination | null {
  if (!data) return null;
  let extra: Record<string, unknown> = {};
  if (data.extra) {
    try {
      const parsed = JSON.parse(data.extra);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) extra = parsed;
    } catch {
      extra = {};
    }
  }
  const type = data.type ?? String(extra.type ?? '');
  const withdrawalId = data.withdrawalId ?? String(extra.withdrawalId ?? '');
  if (type === 'WITHDRAWAL_UPDATED' && /^[a-f\d]{24}$/i.test(withdrawalId)) {
    return { kind: 'withdrawal', id: withdrawalId };
  }
  if (type === 'EARNINGS_AVAILABLE') return { kind: 'income' };
  return null;
}

export function FinancialNotificationListener() {
  const router = useRouter();
  const pathname = usePathname();
  const segments = useSegments();
  const { user, isInitializing } = useAuth();
  const [pending, setPending] = useState<Destination | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    const messaging = getMessaging();
    const handleOpen = (message: { data?: Record<string, string> }) => {
      if (!active) return;
      const destination = readDestination(message.data);
      if (destination) setPending(destination);
    };
    const unsubscribe = onNotificationOpenedApp(messaging, handleOpen);
    void getInitialNotification(messaging).then((message) => {
      if (message) handleOpen(message);
    }).catch(() => {});
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!pending || isInitializing) return;
    if (!user?._id) {
      if (pathname !== '/auth') router.replace('/auth');
      return;
    }
    if (!user.isProfileComplete) {
      if (pathname !== '/setup') router.replace('/setup');
      return;
    }
    if (segments[0] === 'index') return;
    if (pending.kind === 'withdrawal') {
      router.push({ pathname: '/withdrawals/[id]', params: { id: pending.id } });
    } else {
      router.push('/income');
    }
    setPending(null);
  }, [pending, isInitializing, user, pathname, segments, router]);

  return null;
}
