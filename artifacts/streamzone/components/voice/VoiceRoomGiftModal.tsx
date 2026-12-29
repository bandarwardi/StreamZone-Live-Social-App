import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors, { ThemeColors } from '@/constants/colors';
import { getActiveGifts } from '@/services/api';
import { useStreamStore } from '@/store/useStreamStore';
import { useAuth } from '@/store/authStore';
import { SeatData } from './VoiceRoomSeat';

interface Props {
  visible: boolean;
  onClose: () => void;
  seats: SeatData[];
  initialTargetSeatIndex?: number;
  onSendGift: (gift: any, targetSeatIndex: number) => Promise<void>;
  palette?: ThemeColors;
}

export const VoiceRoomGiftModal: React.FC<Props> = ({
  visible,
  onClose,
  seats,
  initialTargetSeatIndex = 0,
  onSendGift,
  palette = colors.dark,
}) => {
  const { user } = useAuth();
  const coins = useStreamStore((state) => state.coins);
  const [targetIndex, setTargetIndex] = useState<number>(initialTargetSeatIndex);
  const [giftList, setGiftList] = useState<any[]>([]);
  const [selectedGift, setSelectedGift] = useState<any>(null);
  const [isSending, setIsSending] = useState(false);
  const [comboMultiplier, setComboMultiplier] = useState<number>(1);

  // Filter occupied seats for target selection (exclude current user so nobody can send gifts to themselves)
  const availableTargets = seats.filter(
    (s) => (s.index === 0 || !!s.userId) && s.userId !== user?._id?.toString(),
  );

  // Sync initialTargetSeatIndex whenever modal opens
  useEffect(() => {
    if (visible) {
      const isTargetValid = availableTargets.some((s) => s.index === initialTargetSeatIndex);
      if (isTargetValid) {
        setTargetIndex(initialTargetSeatIndex);
      } else if (availableTargets.length > 0) {
        setTargetIndex(availableTargets[0].index);
      } else {
        setTargetIndex(-1);
      }
    }
  }, [visible, initialTargetSeatIndex, seats, user?._id]);

  // Load server gifts if available
  useEffect(() => {
    getActiveGifts()
      .then((serverGifts) => {
        if (serverGifts && serverGifts.length > 0) {
          const mapped = serverGifts.map((g: any) => ({
            id: g._id,
            label: g.name,
            name: g.name,
            icon: 'gift',
            price: g.price,
            color: '#f423a0',
            imageUrl: g.imageUrl,
            animationUrl: g.animationUrl,
          }));
          setGiftList(mapped);
          setSelectedGift(mapped[0]);
        }
      })
      .catch(() => {});
  }, []);

  const handleSend = async () => {
    if (!selectedGift) return;

    if (targetIndex < 0) {
      Alert.alert('Notice', 'No recipient selected. You cannot send gifts to yourself.');
      return;
    }

    const totalCost = selectedGift.price * comboMultiplier;
    if (coins < totalCost) {
      Alert.alert('Insufficient Coins', 'You do not have enough coins to send this gift', [
        { text: 'OK' },
      ]);
      return;
    }

    setIsSending(true);
    try {
      for (let i = 0; i < comboMultiplier; i++) {
        await onSendGift(selectedGift, targetIndex);
      }
      onClose();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send gift');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.modalSheet, { backgroundColor: '#181622' }]} onPress={(e) => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.coinsRow}>
              <Ionicons name="cash" size={18} color="#FBBF24" />
              <Text style={styles.coinsAmount}>{coins.toLocaleString()}</Text>
              <Text style={styles.coinsLabel}>Coins</Text>
            </View>

            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
          </View>

          {/* Target Seat Selector */}
          <Text style={[styles.sectionTitle, { color: palette.mutedForeground }]}>
            Send Gift To:
          </Text>
          {availableTargets.length === 0 ? (
            <View style={{ paddingVertical: 12, paddingHorizontal: 4 }}>
              <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
                No other members in seats to receive gifts right now.
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.targetsScroll}
            >
              {availableTargets.map((seat) => {
                const isSelected = seat.index === targetIndex;
                const avatar =
                  seat.avatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(seat.displayName || 'Seat')}&background=EC4899&color=fff&bold=true`;
                return (
                  <Pressable
                    key={seat.index}
                    onPress={() => setTargetIndex(seat.index)}
                    style={[
                      styles.targetCard,
                      isSelected && styles.targetCardSelected,
                    ]}
                  >
                    <Image
                      source={{ uri: avatar }}
                      style={styles.targetAvatar}
                    />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.targetName,
                        isSelected && { color: '#F43F5E', fontWeight: '700' },
                      ]}
                    >
                      {seat.index === 0
                        ? '👑 Host'
                        : seat.displayName || `Seat ${seat.index}`}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Gift Grid */}
          <ScrollView contentContainerStyle={styles.giftGrid}>
            {giftList.length === 0 ? (
              <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 40, width: '100%' }}>
                <ActivityIndicator size="small" color="#EC4899" />
                <Text style={{ color: '#94a3b8', fontSize: 13, marginTop: 8 }}>Loading gifts...</Text>
              </View>
            ) : (
              giftList.map((gift) => {
              const isSelected = selectedGift?.id === gift.id;
              return (
                <Pressable
                  key={gift.id}
                  onPress={() => setSelectedGift(gift)}
                  style={[
                    styles.giftCard,
                    isSelected && styles.giftCardSelected,
                  ]}
                >
                  {gift.imageUrl ? (
                    <Image source={{ uri: gift.imageUrl }} style={styles.giftImage} />
                  ) : (
                    <View style={[styles.giftIconCircle, { backgroundColor: gift.color || '#ec4899' }]}>
                      <Ionicons name="gift" size={24} color="#fff" />
                    </View>
                  )}
                  <Text numberOfLines={1} style={styles.giftName}>
                    {gift.name || gift.label}
                  </Text>
                  <View style={styles.priceRow}>
                    <Ionicons name="cash" size={11} color="#FBBF24" />
                    <Text style={styles.giftPrice}>{gift.price}</Text>
                  </View>
                </Pressable>
              );
            }))}
          </ScrollView>

          {/* Multiplier and Send Bar */}
          <View style={styles.footer}>
            <View style={styles.multipliersRow}>
              {[1, 5, 10, 99].map((mult) => (
                <Pressable
                  key={mult}
                  onPress={() => setComboMultiplier(mult)}
                  style={[
                    styles.multBtn,
                    comboMultiplier === mult && styles.multBtnSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.multText,
                      comboMultiplier === mult && styles.multTextSelected,
                    ]}
                  >
                    x{mult}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              onPress={handleSend}
              disabled={isSending}
              style={[
                styles.sendBtn,
                isSending && { opacity: 0.6 },
              ]}
            >
              {isSending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.sendBtnText}>
                  Send ({((selectedGift?.price || 0) * comboMultiplier).toLocaleString()})
                </Text>
              )}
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
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '75%',
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  coinsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  coinsAmount: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  coinsLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
  },
  closeBtn: {
    padding: 6,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 20,
    marginTop: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  targetsScroll: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 10,
  },
  targetCard: {
    alignItems: 'center',
    padding: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1.5,
    borderColor: 'transparent',
    width: 72,
  },
  targetCardSelected: {
    borderColor: '#F43F5E',
    backgroundColor: 'rgba(244,63,94,0.15)',
  },
  targetAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginBottom: 4,
  },
  targetName: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  giftGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 8,
    justifyContent: 'space-between',
  },
  giftCard: {
    width: '23%',
    aspectRatio: 0.88,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
    padding: 4,
  },
  giftCardSelected: {
    borderColor: '#EC4899',
    backgroundColor: 'rgba(236,72,153,0.15)',
  },
  giftImage: {
    width: 42,
    height: 42,
    resizeMode: 'contain',
  },
  giftIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  giftName: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  giftPrice: {
    color: '#FBBF24',
    fontSize: 10,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  multipliersRow: {
    flexDirection: 'row',
    gap: 6,
  },
  multBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  multBtnSelected: {
    backgroundColor: '#EC4899',
  },
  multText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '700',
  },
  multTextSelected: {
    color: '#fff',
  },
  sendBtn: {
    backgroundColor: '#EC4899',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    minWidth: 120,
    alignItems: 'center',
  },
  sendBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default VoiceRoomGiftModal;
