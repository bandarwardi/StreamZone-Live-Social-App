import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Image, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors, { ThemeColors } from '@/constants/colors';

export interface SeatData {
  index: number;
  userId: string | null;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  isMuted: boolean;
  isLocked: boolean;
}

interface Props {
  seat: SeatData;
  isHostSeat?: boolean;
  isSpeaking?: boolean;
  isCurrentUser?: boolean;
  palette?: ThemeColors;
  onPress: (seat: SeatData) => void;
}

export const VoiceRoomSeat: React.FC<Props> = ({
  seat,
  isHostSeat = false,
  isSpeaking = false,
  isCurrentUser = false,
  palette = colors.dark,
  onPress,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isSpeaking) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 350,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 350,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isSpeaking]);

  const isOccupied = !!seat.userId;

  return (
    <Pressable
      onPress={() => onPress(seat)}
      style={({ pressed }) => [
        styles.container,
        { opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={styles.avatarWrapper}>
        {/* Animated speaking ring */}
        {isSpeaking && (
          <Animated.View
            style={[
              styles.speakingRing,
              {
                transform: [{ scale: pulseAnim }],
                borderColor: '#10B981', // Emerald active speaker ring
              },
            ]}
          />
        )}

        {/* Avatar / Empty / Locked state */}
        {isOccupied ? (
          <Image
            source={{
              uri:
                seat.avatarUrl ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(seat.displayName || seat.username || 'Seat')}&background=EC4899&color=fff&bold=true`,
            }}
            style={[
              styles.avatar,
              isHostSeat && styles.hostBorder,
              isCurrentUser && styles.currentUserBorder,
            ]}
          />
        ) : seat.isLocked ? (
          <View style={styles.lockedSeat}>
            <Ionicons name="lock-closed" size={22} color="#EF4444" />
          </View>
        ) : (
          <View style={[styles.emptySeat, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
            <Ionicons name="add" size={24} color={palette.mutedForeground} />
          </View>
        )}

        {/* Host Crown */}
        {isHostSeat && (
          <View style={styles.crownBadge}>
            <Ionicons name="ribbon" size={13} color="#F59E0B" />
          </View>
        )}

        {/* Seat Index Badge (for non-host seats) */}
        {!isHostSeat && (
          <View style={[styles.seatNumberBadge, seat.isLocked && { backgroundColor: '#EF4444' }]}>
            <Text style={styles.seatNumberText}>{seat.index}</Text>
          </View>
        )}

        {/* Muted Mic Indicator */}
        {isOccupied && seat.isMuted && (
          <View style={styles.mutedBadge}>
            <Ionicons name="mic-off" size={11} color="#fff" />
          </View>
        )}
      </View>

      {/* Label */}
      <Text
        numberOfLines={1}
        style={[
          styles.nameLabel,
          {
            color: isCurrentUser
              ? palette.primary
              : isOccupied
              ? palette.foreground
              : seat.isLocked
              ? '#EF4444'
              : palette.mutedForeground,
          },
        ]}
      >
        {isHostSeat
          ? seat.displayName || 'Host'
          : isOccupied
          ? seat.displayName || seat.username || 'User'
          : seat.isLocked
          ? 'Locked'
          : `Seat ${seat.index}`}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginHorizontal: 8,
    marginVertical: 10,
    width: 68,
  },
  avatarWrapper: {
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#333',
  },
  emptySeat: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
  },
  lockedSeat: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderWidth: 1.5,
    borderColor: '#EF4444',
  },
  speakingRing: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2.5,
  },
  hostBorder: {
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  currentUserBorder: {
    borderWidth: 2,
    borderColor: '#EC4899',
  },
  crownBadge: {
    position: 'absolute',
    top: -6,
    right: -2,
    backgroundColor: '#1E1B4B',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  seatNumberBadge: {
    position: 'absolute',
    bottom: -2,
    left: -2,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  seatNumberText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },
  mutedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 9,
    width: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameLabel: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    width: '100%',
  },
});

export default VoiceRoomSeat;
