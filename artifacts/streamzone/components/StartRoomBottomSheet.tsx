import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import colors, { ThemeColors } from '@/constants/colors';
import { getMyActiveBroadcast, getMyActiveVoiceRoom } from '@/services/api';

interface Props {
  visible: boolean;
  onClose: () => void;
  palette?: ThemeColors;
}

export const StartRoomBottomSheet: React.FC<Props> = ({
  visible,
  onClose,
  palette = colors.dark,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [activeVoiceRoom, setActiveVoiceRoom] = useState<any>(null);
  const [activeVideoRoom, setActiveVideoRoom] = useState<any>(null);

  useEffect(() => {
    if (visible) {
      getMyActiveVoiceRoom()
        .then((room) => setActiveVoiceRoom(room))
        .catch(() => setActiveVoiceRoom(null));

      getMyActiveBroadcast()
        .then((bc) => setActiveVideoRoom(bc))
        .catch(() => setActiveVideoRoom(null));
    }
  }, [visible]);

  const handleStartVoice = () => {
    onClose();
    router.push('/create-voice-room');
  };

  const handleStartVideo = () => {
    onClose();
    router.push('/go-live');
  };

  const handleResumeVoice = () => {
    onClose();
    if (activeVoiceRoom?._id) {
      router.push({
        pathname: '/voice-room/[id]',
        params: { id: activeVoiceRoom._id },
      });
    }
  };

  const handleResumeVideo = () => {
    onClose();
    if (activeVideoRoom?._id) {
      router.push({
        pathname: '/room/[mode]',
        params: {
          mode: 'room',
          broadcastId: activeVideoRoom._id,
          channelName: activeVideoRoom.channelName,
          isBroadcaster: 'true',
        },
      });
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom + 16, 28) },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Handle bar */}
          <View style={styles.handleBar} />

          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Start Broadcasting</Text>
              <Text style={styles.subtitle}>Choose what kind of room you want to start</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
          </View>

          {/* Ongoing Room Alert Banner (if exists) */}
          {activeVoiceRoom && (
            <Pressable onPress={handleResumeVoice} style={styles.activeRoomBanner}>
              <View style={styles.activeDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.activeRoomTitle} numberOfLines={1}>
                  Resume Voice Room: {activeVoiceRoom.title}
                </Text>
                <Text style={styles.activeRoomSubtitle}>
                  You have an active party room running. Tap to rejoin.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#10B981" />
            </Pressable>
          )}

          {activeVideoRoom && (
            <Pressable onPress={handleResumeVideo} style={styles.activeRoomBanner}>
              <View style={styles.activeDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.activeRoomTitle} numberOfLines={1}>
                  Resume Live Broadcast: {activeVideoRoom.title}
                </Text>
                <Text style={styles.activeRoomSubtitle}>
                  Your video broadcast is still live. Tap to resume.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#10B981" />
            </Pressable>
          )}

          {/* Options Grid */}
          <View style={styles.cardsContainer}>
            {/* 1. Voice Room Card */}
            <Pressable
              onPress={handleStartVoice}
              style={({ pressed }) => [
                styles.optionCard,
                pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
              ]}
            >
              <LinearGradient
                colors={['#2D1445', '#170B28']}
                style={styles.cardGradient}
              >
                <View style={[styles.iconPill, { backgroundColor: '#EC4899' }]}>
                  <Ionicons name="mic" size={28} color="#fff" />
                </View>
                <View style={styles.cardTexts}>
                  <Text style={styles.cardTitle}>Voice Party Room</Text>
                  <Text style={styles.cardDesc}>
                    Multi-seat audio lounge (4, 8, or 12 seats) with live animated gifts & speakers
                  </Text>
                </View>
                <Ionicons name="arrow-forward-circle" size={26} color="#EC4899" />
              </LinearGradient>
            </Pressable>

            {/* 2. Live Video Card */}
            <Pressable
              onPress={handleStartVideo}
              style={({ pressed }) => [
                styles.optionCard,
                pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
              ]}
            >
              <LinearGradient
                colors={['#191C4A', '#0D0E2B']}
                style={styles.cardGradient}
              >
                <View style={[styles.iconPill, { backgroundColor: '#6366F1' }]}>
                  <Ionicons name="videocam" size={28} color="#fff" />
                </View>
                <View style={styles.cardTexts}>
                  <Text style={styles.cardTitle}>Live Video Stream</Text>
                  <Text style={styles.cardDesc}>
                    Broadcast camera video with beauty filters, live interactive chat & PK battles
                  </Text>
                </View>
                <Ionicons name="arrow-forward-circle" size={26} color="#6366F1" />
              </LinearGradient>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#13111C',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  handleBar: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 18,
    padding: 6,
  },
  activeRoomBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16,185,129,0.15)',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    gap: 10,
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10B981',
  },
  activeRoomTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  activeRoomSubtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    marginTop: 1,
  },
  cardsContainer: {
    gap: 12,
  },
  optionCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cardGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
  },
  iconPill: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTexts: {
    flex: 1,
  },
  cardTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  cardDesc: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11.5,
    lineHeight: 16,
  },
});

export default StartRoomBottomSheet;
