import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors, { ThemeColors } from '@/constants/colors';

export interface GifterItem {
  user: {
    userId: string;
    displayName: string;
    avatarUrl?: string;
    currentLevel?: number;
  };
  totalCoins: number;
}

interface Props {
  topGifters: GifterItem[];
  palette?: ThemeColors;
  onPressGifter?: (gifter: GifterItem) => void;
}

const BADGE_COLORS = ['#F59E0B', '#9CA3AF', '#D97706']; // Gold, Silver, Bronze

export const VoiceRoomTopGifters: React.FC<Props> = ({
  topGifters,
  palette = colors.dark,
  onPressGifter,
}) => {
  if (!topGifters || topGifters.length === 0) {
    return (
      <View style={[styles.emptyContainer, { borderColor: palette.border }]}>
        <Ionicons name="trophy-outline" size={14} color={palette.mutedForeground} />
        <Text style={[styles.emptyText, { color: palette.mutedForeground }]}>
          Top Contributors Leaderboard
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { borderColor: palette.border }]}>
      <View style={styles.titleRow}>
        <Ionicons name="trophy" size={14} color="#F59E0B" />
        <Text style={[styles.title, { color: palette.foreground }]}>Top Gifters</Text>
      </View>

      <View style={styles.giftersRow}>
        {topGifters.slice(0, 3).map((item, idx) => (
          <Pressable
            key={item.user.userId || idx}
            onPress={() => onPressGifter?.(item)}
            style={styles.gifterItem}
          >
            <View style={styles.avatarContainer}>
              <Image
                source={{
                  uri:
                    item.user.avatarUrl ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(item.user.displayName || 'User')}&background=EC4899&color=fff&bold=true`,
                }}
                style={[
                  styles.avatar,
                  { borderColor: BADGE_COLORS[idx] || '#666' },
                ]}
              />
              <View
                style={[
                  styles.rankBadge,
                  { backgroundColor: BADGE_COLORS[idx] || '#444' },
                ]}
              >
                <Text style={styles.rankText}>{idx + 1}</Text>
              </View>
            </View>
            <Text
              numberOfLines={1}
              style={[styles.gifterName, { color: palette.foreground }]}
            >
              {item.user.displayName || 'User'}
            </Text>
            <View style={styles.coinsBadge}>
              <Ionicons name="diamond" size={10} color="#38BDF8" />
              <Text style={styles.coinsText}>{item.totalCoins}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 12,
    marginHorizontal: 12,
    marginVertical: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  emptyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 12,
    marginVertical: 4,
    paddingVertical: 6,
  },
  emptyText: {
    fontSize: 11,
    fontWeight: '500',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  title: {
    fontSize: 11,
    fontWeight: '700',
  },
  giftersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  gifterItem: {
    alignItems: 'center',
    width: 68,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  rankBadge: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: {
    color: '#000',
    fontSize: 8,
    fontWeight: '800',
  },
  gifterName: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  coinsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 1,
  },
  coinsText: {
    color: '#38BDF8',
    fontSize: 9,
    fontWeight: '700',
  },
});

export default VoiceRoomTopGifters;
