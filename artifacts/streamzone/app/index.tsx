import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import colors from '@/constants/colors';
import { BRAND } from '@/constants/brand';
import { useAuth } from '@/store/authStore';

export default function SplashScreen() {
  const router = useRouter();
  const { isAuthenticated, isInitializing, user } = useAuth();
  const progressAnim = useRef(new Animated.Value(0.15)).current;
  const hasNavigated = useRef(false);

  // Smooth looping animation for the loading bar
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(progressAnim, {
          toValue: 0.92,
          duration: 1100,
          useNativeDriver: false,
        }),
        Animated.timing(progressAnim, {
          toValue: 0.25,
          duration: 900,
          useNativeDriver: false,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [progressAnim]);

  // Guaranteed navigation
  useEffect(() => {
    const doNavigate = () => {
      if (hasNavigated.current) return;
      hasNavigated.current = true;
      if (!isAuthenticated) {
        router.replace('/auth');
      } else if (!user?.isProfileComplete) {
        router.replace('/setup');
      } else {
        router.replace('/(tabs)');
      }
    };

    if (!isInitializing) {
      const timer = setTimeout(doNavigate, 1200);
      return () => clearTimeout(timer);
    }

    // Safety fallback: never get stuck on splash screen for more than 2.8 seconds
    const fallbackTimer = setTimeout(doNavigate, 2800);
    return () => clearTimeout(fallbackTimer);
  }, [isAuthenticated, isInitializing, user, router]);

  return (
    <LinearGradient
      colors={[colors.dark.background, '#2a093a', colors.dark.background]}
      style={styles.root}
    >
      <StatusBar style="light" />

      <View style={styles.brandBox}>
        <LinearGradient
          colors={[colors.dark.pink, colors.dark.purple]}
          style={styles.logoBadge}
        >
          <Text style={styles.logoBadgeText}>{BRAND.initial}</Text>
        </LinearGradient>
        <Text style={styles.title}>{BRAND.wordmark}</Text>
        <Text style={styles.subtitle}>{BRAND.tagline || 'Live beyond the ordinary'}</Text>
      </View>

      <View style={styles.loader}>
        <Animated.View
          style={[
            styles.loaderFill,
            {
              width: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  brandBox: { alignItems: 'center' },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#ec4899',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 10,
  },
  logoBadgeText: {
    color: '#fff',
    fontSize: 42,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  title: {
    color: '#fff',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 4,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    marginTop: 8,
    letterSpacing: 0.5,
  },
  loader: {
    width: 110,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    marginTop: 38,
  },
  loaderFill: {
    height: '100%',
    backgroundColor: colors.dark.primary,
    borderRadius: 2,
  },
});