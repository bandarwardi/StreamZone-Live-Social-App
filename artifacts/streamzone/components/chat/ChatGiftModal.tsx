import React, { useState, useEffect, useRef } from 'react';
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
import { ThemeColors } from '@/constants/colors';
import { getActiveGifts, getMyProfile } from '@/services/api';
import { useStreamStore } from '@/store/useStreamStore';
import { useAuth } from '@/store/authStore';
import { Avatar } from '@/components/StreamZoneApp';
import { useRouter } from 'expo-router';

export interface GiftItem {
  id: string;
  name: string;
  price: number;
  imageUrl?: string;
  color?: string;
  iconName?: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  receiver: any;
  onSendGift: (giftData: any) => Promise<void>;
  palette: ThemeColors;
}

export const ChatGiftModal: React.FC<Props> = ({
  visible,
  onClose,
  receiver,
  onSendGift,
  palette,
}) => {
  const router = useRouter();
  const { user, refreshProfile } = useAuth();
  const coins = useStreamStore((state) => state.coins);

  const [giftList, setGiftList] = useState<GiftItem[]>([]);
  const [selectedGift, setSelectedGift] = useState<GiftItem | null>(null);
  const [combo, setCombo] = useState<number>(1);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingGifts, setIsLoadingGifts] = useState(false);
  const [giftLoadError, setGiftLoadError] = useState<string | null>(null);
  const [serverCoins, setServerCoins] = useState(Number(user?.coins ?? coins));
  const requestIdRef = useRef<{ key: string; id: string } | null>(null);

  useEffect(() => {
    if (!visible) return;
    let current = true;
    setIsLoadingGifts(true);
    setGiftLoadError(null);

    Promise.allSettled([getActiveGifts(), refreshProfile()]).then(([giftsResult, profileResult]) => {
      if (!current) return;
      if (profileResult.status === 'fulfilled' && profileResult.value) {
        const balance = Number(profileResult.value.coins ?? 0);
        setServerCoins(balance);
        useStreamStore.getState().setBalances({ coins: balance });
      } else {
        setServerCoins(Number(user?.coins ?? 0));
      }

      if (giftsResult.status === 'fulfilled') {
        const rawGifts = Array.isArray(giftsResult.value)
          ? giftsResult.value
          : Array.isArray(giftsResult.value?.data) ? giftsResult.value.data : [];
        const mapped: GiftItem[] = rawGifts
          .filter((gift: any) => gift?._id && Number(gift.price) > 0)
          .map((gift: any) => ({
            id: gift._id,
            name: gift.name,
            price: Number(gift.price),
            imageUrl: gift.imageUrl,
            iconName: 'gift',
            color: '#f423a0',
          }));
        setGiftList(mapped);
        setSelectedGift((previous) => mapped.find((gift) => gift.id === previous?.id) || mapped[0] || null);
        if (mapped.length === 0) setGiftLoadError('There are no active gifts available right now.');
      } else {
        setGiftList([]);
        setSelectedGift(null);
        setGiftLoadError('Could not load gifts. Check your connection and retry.');
      }
    }).finally(() => {
      if (current) setIsLoadingGifts(false);
    });

    return () => { current = false; };
  // Refresh only when the sheet opens or the signed-in account changes. A refreshed
  // profile creates a new context value, so depending on refreshProfile itself
  // would cause this effect to fetch repeatedly while the sheet remains open.
  }, [visible, user?._id]);

  const totalCost = (selectedGift?.price || 0) * combo;

  const handleSend = async () => {
    if (!selectedGift || isLoadingGifts || giftLoadError) return;

    if (receiver?._id === user?._id) {
      Alert.alert('Notice', 'You cannot send gifts to yourself.');
      return;
    }

    if (serverCoins < totalCost) {
      Alert.alert(
        'Insufficient Coins',
        `You need ${totalCost.toLocaleString()} coins, but currently have ${serverCoins.toLocaleString()} coins. Open your wallet to add coins.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Wallet',
            onPress: () => {
              onClose();
              router.push('/wallet');
            },
          },
        ]
      );
      return;
    }

    setIsSending(true);
    try {
      const requestKey = `${selectedGift.id}:${combo}`;
      if (!requestIdRef.current || requestIdRef.current.key !== requestKey) {
        requestIdRef.current = {
          key: requestKey,
          id: `chatgift_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`,
        };
      }
      const requestId = requestIdRef.current.id;
      await onSendGift({
        id: selectedGift.id,
        name: selectedGift.name,
        price: selectedGift.price,
        count: combo,
        totalPrice: totalCost,
        imageUrl: selectedGift.imageUrl,
        icon: selectedGift.imageUrl,
        requestId,
      });
      requestIdRef.current = null;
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
        <Pressable style={[styles.sheet, { backgroundColor: '#13111e', borderColor: palette.border }]} onPress={(e) => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.walletBar}>
              <View style={styles.coinBadge}>
                <Ionicons name="cash" size={16} color="#FBBF24" />
                <Text style={styles.coinsText}>{serverCoins.toLocaleString()}</Text>
              </View>
              <Pressable 
                style={styles.rechargeBtn} 
                onPress={() => {
                  onClose();
                  router.push('/wallet');
                }}
              >
                <Text style={styles.rechargeText}>+ Recharge</Text>
              </Pressable>
            </View>

            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
          </View>

          {/* Receiver Info */}
          {receiver && (
            <View style={styles.receiverBar}>
              <Text style={styles.sendToLabel}>Send to:</Text>
              <Avatar uri={receiver.avatarUrl} size={24} ring />
              <Text style={styles.receiverName} numberOfLines={1}>
                {receiver.displayName || receiver.username || 'User'}
              </Text>
            </View>
          )}

          {/* Gifts Grid */}
          <ScrollView 
            contentContainerStyle={styles.giftsGrid} 
            showsVerticalScrollIndicator={false}
          >
            {isLoadingGifts && <ActivityIndicator size="large" color="#F423A0" style={styles.giftListStatus} />}
            {!isLoadingGifts && giftLoadError && (
              <View style={styles.giftListStatus}>
                <Text style={styles.giftLoadError}>{giftLoadError}</Text>
                <Pressable style={styles.retryBtn} onPress={() => {
                  setGiftLoadError(null);
                  setIsLoadingGifts(true);
                  Promise.allSettled([getActiveGifts(), refreshProfile()]).then(([giftsResult, profileResult]) => {
                    if (profileResult.status === 'fulfilled' && profileResult.value) {
                      const balance = Number(profileResult.value.coins ?? 0);
                      setServerCoins(balance);
                      useStreamStore.getState().setBalances({ coins: balance });
                    }
                    if (giftsResult.status !== 'fulfilled') {
                      setGiftList([]);
                      setSelectedGift(null);
                      setGiftLoadError('Could not load gifts. Check your connection and retry.');
                      return;
                    }
                    const raw = Array.isArray(giftsResult.value) ? giftsResult.value : giftsResult.value?.data || [];
                    const mapped: GiftItem[] = raw.filter((gift: any) => gift?._id && Number(gift.price) > 0).map((gift: any) => ({ id: gift._id, name: gift.name, price: Number(gift.price), imageUrl: gift.imageUrl, iconName: 'gift', color: '#f423a0' }));
                    setGiftList(mapped);
                    setSelectedGift(mapped[0] || null);
                    if (mapped.length === 0) setGiftLoadError('There are no active gifts available right now.');
                  }).finally(() => setIsLoadingGifts(false));
                }}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            )}
            {giftList.map((gift) => {
              const isSelected = selectedGift?.id === gift.id;
              return (
                <Pressable
                  key={gift.id}
                  style={[
                    styles.giftCard,
                    isSelected && styles.giftCardSelected,
                  ]}
                  onPress={() => setSelectedGift(gift)}
                >
                  <View style={styles.imageContainer}>
                    {gift.imageUrl ? (
                      <Image
                        source={{ uri: gift.imageUrl }}
                        style={styles.giftImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <Ionicons
                        name={(gift.iconName as any) || 'gift'}
                        size={32}
                        color={gift.color || '#F423A0'}
                      />
                    )}
                  </View>
                  <Text style={styles.giftName} numberOfLines={1}>
                    {gift.name}
                  </Text>
                  <View style={styles.priceRow}>
                    <Ionicons name="cash" size={12} color="#FBBF24" />
                    <Text style={styles.priceText}>{gift.price.toLocaleString()}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Footer: Multipliers and Send Button */}
          <View style={styles.footer}>
            <View style={styles.comboRow}>
              {[1, 5, 10, 99].map((multiplier) => (
                <Pressable
                  key={multiplier}
                  style={[
                    styles.comboBtn,
                    combo === multiplier && styles.comboBtnActive,
                  ]}
                  onPress={() => setCombo(multiplier)}
                >
                  <Text
                    style={[
                      styles.comboText,
                      combo === multiplier && styles.comboTextActive,
                    ]}
                  >
                    x{multiplier}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={[styles.sendBtn, (isSending || isLoadingGifts || !selectedGift || !!giftLoadError || totalCost <= 0) && { opacity: 0.45 }]}
              onPress={handleSend}
              disabled={isSending || isLoadingGifts || !selectedGift || !!giftLoadError || totalCost <= 0}
            >
              {isSending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <View style={styles.sendBtnContent}>
                  <Text style={styles.sendBtnText}>Send</Text>
                  <View style={styles.sendTotalBadge}>
                    <Ionicons name="cash" size={12} color="#FBBF24" />
                    <Text style={styles.sendTotalText}>{totalCost.toLocaleString()}</Text>
                  </View>
                </View>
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
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 32,
    maxHeight: '75%',
    borderTopWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  walletBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.3)',
  },
  coinsText: {
    color: '#FBBF24',
    fontSize: 14,
    fontWeight: '700',
  },
  rechargeBtn: {
    backgroundColor: '#F423A0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  rechargeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiverBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 14,
  },
  sendToLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
  },
  receiverName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  giftsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 16,
  },
  giftCard: {
    width: '23%',
    aspectRatio: 0.85,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    padding: 6,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  giftCardSelected: {
    borderColor: '#F423A0',
    backgroundColor: 'rgba(244, 35, 160, 0.15)',
  },
  imageContainer: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  giftImage: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
  },
  giftListStatus: {
    width: '100%',
    minHeight: 110,
    alignItems: 'center',
    justifyContent: 'center',
  },
  giftLoadError: {
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  retryBtn: {
    backgroundColor: '#F423A0',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 18,
  },
  retryText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12,
  },
  giftName: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'center',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  priceText: {
    color: '#FBBF24',
    fontSize: 10,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  comboRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  comboBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  comboBtnActive: {
    backgroundColor: '#F423A0',
  },
  comboText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '700',
  },
  comboTextActive: {
    color: '#ffffff',
  },
  sendBtn: {
    backgroundColor: '#F423A0',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    minWidth: 110,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sendBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  sendTotalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  sendTotalText: {
    color: '#FBBF24',
    fontSize: 11,
    fontWeight: '700',
  },
});

export default ChatGiftModal;
