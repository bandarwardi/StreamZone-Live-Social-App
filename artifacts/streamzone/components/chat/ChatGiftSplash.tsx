import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  ZoomIn,
  ZoomOut,
  SlideInUp,
  SlideOutUp,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/StreamZoneApp';

export interface GiftSplashData {
  giftName: string;
  senderName: string;
  senderAvatar?: string;
  giftImage?: string;
  count?: number;
  totalPrice?: number;
}

interface Props {
  data: GiftSplashData | null;
  onDismiss: () => void;
}

export const ChatGiftSplash: React.FC<Props> = ({ data, onDismiss }) => {
  useEffect(() => {
    if (!data) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, 3200);
    return () => clearTimeout(timer);
  }, [data]);

  if (!data) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(300)}
      exiting={FadeOut.duration(300)}
      style={styles.overlay}
      pointerEvents="box-none"
    >
      <Pressable onPress={onDismiss} style={styles.container}>
        {/* Glowing Aura Effect */}
        <Animated.View
          entering={ZoomIn.duration(400)}
          exiting={ZoomOut.duration(300)}
          style={styles.glowAura}
        />

        {/* Gift Image with spring pop */}
        <Animated.View
          entering={ZoomIn.springify().damping(12)}
          exiting={ZoomOut.duration(250)}
          style={styles.giftImageWrap}
        >
          {data.giftImage ? (
            <Image
              source={{ uri: data.giftImage }}
              style={styles.giftImage}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="gift" size={72} color="#FBBF24" />
          )}

          {data.count && data.count > 1 && (
            <View style={styles.comboBadge}>
              <Text style={styles.comboText}>x{data.count}</Text>
            </View>
          )}
        </Animated.View>

        {/* Banner Card */}
        <Animated.View
          entering={SlideInUp.duration(350)}
          exiting={SlideOutUp.duration(250)}
          style={styles.bannerCard}
        >
          <View style={styles.senderRow}>
            <Avatar
              uri={data.senderAvatar}
              size={32}
              ring
            />
            <View style={styles.senderTextWrap}>
              <Text style={styles.senderName} numberOfLines={1}>
                {data.senderName}
              </Text>
              <Text style={styles.sentLabel}>
                sent {data.count && data.count > 1 ? `${data.count}x ` : ''}
                <Text style={styles.giftHighlight}>{data.giftName}</Text>
              </Text>
            </View>
          </View>

          {data.totalPrice && (
            <View style={styles.priceBadge}>
              <Ionicons name="cash" size={13} color="#FBBF24" />
              <Text style={styles.priceText}>{data.totalPrice.toLocaleString()}</Text>
            </View>
          )}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowAura: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(244, 35, 160, 0.25)',
    shadowColor: '#F423A0',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 30,
    elevation: 20,
  },
  giftImageWrap: {
    width: 110,
    height: 110,
    borderRadius: 24,
    backgroundColor: 'rgba(24, 22, 38, 0.95)',
    borderWidth: 2,
    borderColor: '#FBBF24',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 24,
    marginBottom: 14,
    overflow: 'visible',
  },
  giftImage: {
    width: 90,
    height: 90,
    borderRadius: 18,
  },
  comboBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#F423A0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  comboText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(19, 17, 30, 0.94)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 12,
  },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  senderTextWrap: {
    maxWidth: 160,
  },
  senderName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  sentLabel: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 11,
    marginTop: 1,
  },
  giftHighlight: {
    color: '#FBBF24',
    fontWeight: '700',
  },
  priceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.3)',
  },
  priceText: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '800',
  },
});

export default ChatGiftSplash;
