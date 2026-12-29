import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Pressable,
  ScrollView,
  TextInput,
  Animated,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import colors, { ThemeColors } from '@/constants/colors';
import { useAuth } from '@/store/authStore';
import { useStreamStore } from '@/store/useStreamStore';
import { socketService } from '@/services/socketService';
import {
  getVoiceRoomById,
  sendVoiceRoomHeartbeat,
  endVoiceRoomApi,
  getVoiceRoomRequests,
} from '@/services/api';
import AgoraVoiceRoom, { AgoraVoiceRoomRef } from '../AgoraVoiceRoom';
import VoiceRoomSeat, { SeatData } from './VoiceRoomSeat';
import VoiceRoomTopGifters, { GifterItem } from './VoiceRoomTopGifters';
import VoiceRoomGiftModal from './VoiceRoomGiftModal';
import VoiceRoomControlsModal from './VoiceRoomControlsModal';
import VoiceRoomRequestsModal, { SeatRequestItem } from './VoiceRoomRequestsModal';
import VoiceRoomViewersModal from './VoiceRoomViewersModal';

interface Props {
  roomId: string;
  palette?: ThemeColors;
  onClose?: () => void;
}

export const VoiceRoomScreen: React.FC<Props> = ({
  roomId,
  palette = colors.dark,
  onClose,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const agoraRef = useRef<AgoraVoiceRoomRef>(null);
  const chatScrollRef = useRef<ScrollView>(null);

  // StreamStore
  const coins = useStreamStore((state) => state.coins);
  const diamonds = useStreamStore((state) => state.diamonds);
  const sendGiftLocal = useStreamStore((state) => state.sendGift);
  const setBalances = useStreamStore((state) => state.setBalances);

  // Room State
  const [roomData, setRoomData] = useState<any>(null);
  const [seats, setSeats] = useState<SeatData[]>([]);
  const [viewerCount, setViewerCount] = useState(0);
  const [topGifters, setTopGifters] = useState<GifterItem[]>([]);
  const [isHost, setIsHost] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [speakingUids, setSpeakingUids] = useState<number[]>([]);

  // Modals & Popups
  const [giftModalVisible, setGiftModalVisible] = useState(false);
  const [giftTargetIndex, setGiftTargetIndex] = useState(0);
  const [selectedSeatForControls, setSelectedSeatForControls] = useState<SeatData | null>(null);
  const [controlsModalVisible, setControlsModalVisible] = useState(false);
  const [requestsModalVisible, setRequestsModalVisible] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<SeatRequestItem[]>([]);
  const [activeGiftBanner, setActiveGiftBanner] = useState<any>(null);
  const [viewersModalVisible, setViewersModalVisible] = useState(false);
  const [inviteTargetSeatIndex, setInviteTargetSeatIndex] = useState(1);

  // Helper to compute deterministic Agora UID matching backend
  const getAgoraUid = (userId?: string | null): number => {
    if (!userId) return 0;
    let uid = 0;
    for (let i = 0; i < userId.length; i++) {
      uid = (uid << 5) - uid + userId.charCodeAt(i);
      uid |= 0;
    }
    return Math.abs(uid) || 1;
  };

  // Chat
  const [chatFeed, setChatFeed] = useState<any[]>([
    {
      _id: 'welcome',
      sender: { displayName: 'System' },
      text: 'Welcome to the voice room! Be respectful and enjoy the conversation.',
      type: 'system',
    },
  ]);
  const [chatMessage, setChatMessage] = useState('');
  const [isInputExpanded, setIsInputExpanded] = useState(false);

  // Gift animation banner anim value
  const giftBannerAnim = useRef(new Animated.Value(-100)).current;

  // Determine if current user is currently occupying a seat
  const mySeat = useMemo(() => {
    if (!user?._id) return null;
    return seats.find(
      (s) => s.userId && s.userId.toString() === user._id.toString(),
    );
  }, [seats, user?._id]);

  const isOnSeat = !!mySeat;

  // 1. Initial Data Fetch & Heartbeat
  useEffect(() => {
    let isMounted = true;

    getVoiceRoomById(roomId)
      .then((room) => {
        if (!isMounted || !room) return;
        setRoomData(room);
        setSeats(room.seats || []);
        setViewerCount(room.viewerCount || 0);

        const hostId =
          (room.host as any)?._id?.toString() || room.host?.toString();
        const userIsHost = user?._id?.toString() === hostId;
        setIsHost(userIsHost);

        if (userIsHost) {
          getVoiceRoomRequests(roomId)
            .then((reqs) => {
              if (isMounted) setPendingRequests(reqs || []);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        console.error('Error fetching voice room:', err);
        Alert.alert('Error', 'Failed to load voice room data');
        handleClose();
      });

    // Heartbeat every 25s
    const heartbeatTimer = setInterval(() => {
      sendVoiceRoomHeartbeat(roomId).catch(() => {});
    }, 25000);

    return () => {
      isMounted = false;
      clearInterval(heartbeatTimer);
    };
  }, [roomId, user?._id]);

  // 2. Socket.io Subscriptions
  useEffect(() => {
    socketService.joinVoiceRoom(roomId);

    const handleRoomState = (data: any) => {
      if (data.room) setRoomData(data.room);
      if (data.seats) setSeats(data.seats);
      if (data.topGifters) setTopGifters(data.topGifters);
    };

    const handleSeatsUpdated = (data: any) => {
      if (data.seats) setSeats(data.seats);
    };

    const handleViewerCount = (count: number) => {
      setViewerCount(count);
    };

    const handleMessage = (msg: any) => {
      setChatFeed((prev) => [...prev.slice(-25), msg]);
    };

    const handleGiftReceived = (data: any) => {
      if (data.topGifters) setTopGifters(data.topGifters);
      if (data.recipient?._id === user?._id) {
        setBalances({ diamonds: diamonds + (data.gift?.price || 0) });
      }

      // Trigger floating banner animation
      setActiveGiftBanner(data);
      Animated.sequence([
        Animated.spring(giftBannerAnim, {
          toValue: 20,
          useNativeDriver: true,
        }),
        Animated.delay(2600),
        Animated.timing(giftBannerAnim, {
          toValue: -100,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setActiveGiftBanner(null);
      });
    };

    const handleSeatRequestReceived = (data: any) => {
      if (isHost) {
        setPendingRequests((prev) => [...prev, data.request]);
      }
    };

    const handleSeatRequestAccepted = (data: any) => {
      Alert.alert('Request Accepted! 🎉', `You can now speak on seat #${data.seatIndex}`);
      agoraRef.current?.setRole('publisher');
    };

    const handleSeatRequestRejected = () => {
      Alert.alert('Request Declined', 'Your request to take a seat was declined by the host');
    };

    const handleSeatInviteReceived = (data: any) => {
      Alert.alert(
        'Seat Invitation 🎤',
        `The host invited you to take seat #${data.seatIndex}. Do you accept?`,
        [
          {
            text: 'Decline',
            style: 'cancel',
            onPress: () => {
              socketService.rejectSeatInvite(roomId, data.seatIndex);
            },
          },
          {
            text: 'Accept',
            onPress: () => {
              socketService.acceptSeatInvite(roomId, data.seatIndex);
              agoraRef.current?.setRole('publisher');
            },
          },
        ],
      );
    };

    const handleSeatInviteRejected = (data: any) => {
      if (isHost) {
        Alert.alert(
          'Invitation Declined',
          `${data.user?.displayName || 'User'} declined the invitation to seat #${data.seatIndex}`,
        );
      }
    };

    const handleSeatKicked = () => {
      Alert.alert('Notice', 'You have been removed from the seat');
      agoraRef.current?.setRole('subscriber');
    };

    const handleSeatMuteChanged = (data: any) => {
      setIsMicMuted(data.isMuted);
      agoraRef.current?.muteAudio(data.isMuted);
    };

    const handleVoiceHostDisconnected = (data: any) => {
      setChatFeed((prev) => [
        ...prev,
        {
          _id: `host-dc-${Date.now()}`,
          sender: { displayName: 'System' },
          text: 'Host disconnected... waiting for reconnection',
          type: 'system',
        },
      ]);
    };

    const handleVoiceHostReconnected = () => {
      setChatFeed((prev) => [
        ...prev,
        {
          _id: `host-rc-${Date.now()}`,
          sender: { displayName: 'System' },
          text: 'Host has reconnected to the room!',
          type: 'system',
        },
      ]);
    };

    const handleVoiceRoomEnded = (data: any) => {
      const msg =
        data?.reason === 'admin_forced'
          ? 'This voice room was ended by administration'
          : 'Voice room has ended';
      Alert.alert('Notice', msg, [{ text: 'OK', onPress: handleClose }]);
    };

    // Register listeners
    socketService.on('voiceRoomState', handleRoomState);
    socketService.on('seatsUpdated', handleSeatsUpdated);
    socketService.on('voiceRoomViewerCount', handleViewerCount);
    socketService.on('voiceRoomMessage', handleMessage);
    socketService.on('voiceRoomGiftReceived', handleGiftReceived);
    socketService.on('seatRequestReceived', handleSeatRequestReceived);
    socketService.on('seatRequestAccepted', handleSeatRequestAccepted);
    socketService.on('seatRequestRejected', handleSeatRequestRejected);
    socketService.on('seatInviteReceived', handleSeatInviteReceived);
    socketService.on('seatInviteRejected', handleSeatInviteRejected);
    socketService.on('seatKicked', handleSeatKicked);
    socketService.on('seatMuteChanged', handleSeatMuteChanged);
    socketService.on('voiceHostDisconnected', handleVoiceHostDisconnected);
    socketService.on('voiceHostReconnected', handleVoiceHostReconnected);
    socketService.on('voiceRoomEnded', handleVoiceRoomEnded);

    return () => {
      socketService.leaveVoiceRoom(roomId);
      socketService.off('voiceRoomState', handleRoomState);
      socketService.off('seatsUpdated', handleSeatsUpdated);
      socketService.off('voiceRoomViewerCount', handleViewerCount);
      socketService.off('voiceRoomMessage', handleMessage);
      socketService.off('voiceRoomGiftReceived', handleGiftReceived);
      socketService.off('seatRequestReceived', handleSeatRequestReceived);
      socketService.off('seatRequestAccepted', handleSeatRequestAccepted);
      socketService.off('seatRequestRejected', handleSeatRequestRejected);
      socketService.off('seatInviteReceived', handleSeatInviteReceived);
      socketService.off('seatInviteRejected', handleSeatInviteRejected);
      socketService.off('seatKicked', handleSeatKicked);
      socketService.off('seatMuteChanged', handleSeatMuteChanged);
      socketService.off('voiceHostDisconnected', handleVoiceHostDisconnected);
      socketService.off('voiceHostReconnected', handleVoiceHostReconnected);
      socketService.off('voiceRoomEnded', handleVoiceRoomEnded);
    };
  }, [roomId, isHost]);

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      router.back();
    }
  };

  const handleHostEndRoom = () => {
    Alert.alert('End Room', 'Are you sure you want to end this voice room for everyone?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'End',
        style: 'destructive',
        onPress: async () => {
          try {
            await endVoiceRoomApi(roomId);
            socketService.endVoiceRoom(roomId);
            handleClose();
          } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to end room');
          }
        },
      },
    ]);
  };

  // Seat Click handler
  const handleSeatPress = (seat: SeatData) => {
    setSelectedSeatForControls(seat);
    setControlsModalVisible(true);
  };

  // Mic Toggle
  const handleToggleMic = () => {
    const newMuted = agoraRef.current?.toggleMic() ?? !isMicMuted;
    setIsMicMuted(newMuted);
  };

  // Leave Seat
  const handleLeaveSeat = () => {
    if (!mySeat) return;
    socketService.leaveSeat(roomId, mySeat.index);
    agoraRef.current?.setRole('subscriber');
  };

  // Request Seat
  const handleRequestSeat = (targetSeatIndex = -1) => {
    socketService.requestSeat(roomId, targetSeatIndex);
    Alert.alert('Request Sent', 'Your request has been sent to the host for approval');
  };

  // Send Gift
  const handleSendGift = async (gift: any, targetSeatIndex: number) => {
    sendGiftLocal(gift.price);
    await socketService.sendVoiceRoomGift(roomId, gift, targetSeatIndex);
  };

  // Send Chat Message
  const handleSendMessage = () => {
    if (!chatMessage.trim()) return;
    socketService.sendVoiceRoomMessage(roomId, chatMessage.trim());
    setChatMessage('');
    setIsInputExpanded(false);
  };

  // Host Controls Actions
  const handleHostMuteToggle = (seat: SeatData) => {
    setSeats((prev) =>
      prev.map((s) =>
        s.index === seat.index ? { ...s, isMuted: !seat.isMuted } : s,
      ),
    );
    socketService.muteSeat(roomId, seat.index, !seat.isMuted);
  };

  const handleHostKickSeat = (seat: SeatData) => {
    setSeats((prev) =>
      prev.map((s) =>
        s.index === seat.index
          ? {
              ...s,
              userId: null,
              displayName: null,
              username: null,
              avatarUrl: null,
              isMuted: false,
            }
          : s,
      ),
    );
    socketService.kickSeat(roomId, seat.index);
  };

  const handleHostLockToggle = (seat: SeatData) => {
    setSeats((prev) =>
      prev.map((s) =>
        s.index === seat.index ? { ...s, isLocked: !seat.isLocked } : s,
      ),
    );
    socketService.lockSeat(roomId, seat.index, !seat.isLocked);
  };

  const handleAcceptRequest = (request: SeatRequestItem) => {
    // Find first empty non-locked seat if requested index is -1
    let seatIndex = request.seatIndex;
    if (seatIndex < 0 || seats[seatIndex]?.userId) {
      const firstAvailable = seats.find(
        (s) => s.index !== 0 && !s.userId && !s.isLocked,
      );
      if (!firstAvailable) {
        Alert.alert('Notice', 'No seats available at the moment');
        return;
      }
      seatIndex = firstAvailable.index;
    }

    socketService.acceptSeatRequest(
      roomId,
      request._id,
      request.user._id,
      seatIndex,
    );
    setPendingRequests((prev) => prev.filter((r) => r._id !== request._id));
  };

  const handleRejectRequest = (request: SeatRequestItem) => {
    socketService.rejectSeatRequest(roomId, request._id, request.user._id);
    setPendingRequests((prev) => prev.filter((r) => r._id !== request._id));
  };

  return (
    <View style={styles.container}>
      {/* Background Gradient */}
      <LinearGradient
        colors={['#1E153A', '#0F0C1B', '#07050E']}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Agora Audio Component (invisible) */}
      <AgoraVoiceRoom
        ref={agoraRef}
        roomId={roomId}
        isHost={isHost}
        isOnSeat={isOnSeat}
        onSpeakingUsersChange={setSpeakingUids}
      />

      <SafeAreaView style={styles.safeArea}>
        {/* HEADER BAR */}
        <View style={styles.header}>
          {/* Room Profile Pill */}
          <View style={styles.roomPill}>
            <Image
              source={{
                uri:
                  roomData?.coverUrl ||
                  roomData?.host?.avatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(roomData?.title || 'Voice')}&background=EC4899&color=fff&bold=true`,
              }}
              style={styles.roomCover}
            />
            <View style={styles.roomInfo}>
              <Text numberOfLines={1} style={styles.roomTitle}>
                {roomData?.title || 'Voice Party'}
              </Text>
              <Text style={styles.roomCategory}>
                {roomData?.category || 'ChitChat'}
              </Text>
            </View>
          </View>

          {/* Right Header Actions */}
          <View style={styles.headerActions}>
            {/* Viewers Pill */}
            <View style={styles.viewersPill}>
              <Ionicons name="eye" size={13} color="#fff" />
              <Text style={styles.viewersCount}>{viewerCount}</Text>
            </View>

            {/* Host Requests Badge (if host) */}
            {isHost && (
              <Pressable
                onPress={() => setRequestsModalVisible(true)}
                style={styles.requestsBtn}
              >
                <Ionicons name="hand-right" size={16} color="#10B981" />
                {pendingRequests.length > 0 && (
                  <View style={styles.requestsBadge}>
                    <Text style={styles.requestsBadgeText}>
                      {pendingRequests.length}
                    </Text>
                  </View>
                )}
              </Pressable>
            )}

            {/* Close / End Button */}
            <Pressable
              onPress={isHost ? handleHostEndRoom : handleClose}
              style={[styles.closeBtn, isHost && { backgroundColor: 'rgba(239,68,68,0.25)' }]}
            >
              <Ionicons
                name={isHost ? 'power' : 'close'}
                size={18}
                color={isHost ? '#EF4444' : '#fff'}
              />
            </Pressable>
          </View>
        </View>

        {/* TOP GIFTERS LEADERBOARD STRIP */}
        <VoiceRoomTopGifters topGifters={topGifters} palette={palette} />

        {/* FLOATING GIFT ANIMATION BANNER */}
        {activeGiftBanner && (
          <Animated.View
            style={[
              styles.floatingGiftBanner,
              { transform: [{ translateY: giftBannerAnim }] },
            ]}
          >
            <Image
              source={{
                uri:
                  activeGiftBanner.sender?.avatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(activeGiftBanner.sender?.displayName || 'User')}&background=F43F5E&color=fff&bold=true`,
              }}
              style={styles.bannerAvatar}
            />
            <View style={styles.bannerTextContainer}>
              <Text numberOfLines={1} style={styles.bannerSender}>
                {activeGiftBanner.sender?.displayName || 'User'}
              </Text>
              <Text numberOfLines={1} style={styles.bannerAction}>
                Sent {activeGiftBanner.gift?.name} to {activeGiftBanner.recipient?.displayName}
              </Text>
            </View>
            <View style={styles.bannerGiftIcon}>
              <Ionicons name="gift" size={20} color="#FBBF24" />
            </View>
          </Animated.View>
        )}

        {/* SEATS GRID */}
        <View style={styles.seatsContainer}>
          <ScrollView
            contentContainerStyle={styles.seatsGrid}
            showsVerticalScrollIndicator={false}
          >
            {seats.map((seat) => (
              <VoiceRoomSeat
                key={seat.index}
                seat={seat}
                isHostSeat={seat.index === 0}
                isSpeaking={
                  seat.userId
                    ? speakingUids.includes(getAgoraUid(seat.userId))
                    : false
                }
                isCurrentUser={seat.userId === user?._id?.toString()}
                palette={palette}
                onPress={handleSeatPress}
              />
            ))}
          </ScrollView>
        </View>

        {/* CHAT MESSAGES FEED */}
        <View style={styles.chatSection}>
          <ScrollView
            ref={chatScrollRef}
            style={styles.chatScroll}
            contentContainerStyle={styles.chatContent}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() =>
              chatScrollRef.current?.scrollToEnd({ animated: false })
            }
          >
            {chatFeed.map((msg, idx) => (
              <View key={msg._id || idx} style={styles.chatBubble}>
                <Text style={styles.chatSender}>
                  {msg.sender?.displayName || 'User'}:
                </Text>
                <Text style={styles.chatText}>{msg.text}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* BOTTOM ACTION BAR */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? insets.bottom : 0}
        >
          {isInputExpanded ? (
            <View style={[styles.inputExpandedBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
              <TextInput
                value={chatMessage}
                onChangeText={setChatMessage}
                placeholder="Type a message..."
                placeholderTextColor="rgba(255,255,255,0.4)"
                autoFocus
                style={styles.textInput}
                onSubmitEditing={handleSendMessage}
              />
              <Pressable onPress={handleSendMessage} style={styles.sendMsgBtn}>
                <Ionicons name="paper-plane" size={18} color="#fff" />
              </Pressable>
              <Pressable
                onPress={() => setIsInputExpanded(false)}
                style={styles.cancelInputBtn}
              >
                <Ionicons name="close" size={18} color="#fff" />
              </Pressable>
            </View>
          ) : (
            <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
              {/* Chat Input Trigger */}
              <Pressable
                onPress={() => setIsInputExpanded(true)}
                style={styles.chatInputPill}
              >
                <Ionicons name="chatbubble-outline" size={16} color="rgba(255,255,255,0.7)" />
                <Text style={styles.chatInputPlaceholder}>Say something...</Text>
              </Pressable>

              {/* Center Action: Mic toggle (if on seat/host) OR Request Seat button */}
              {isHost || isOnSeat ? (
                <Pressable
                  onPress={handleToggleMic}
                  style={[
                    styles.circleBtn,
                    isMicMuted ? styles.micMutedBtn : styles.micActiveBtn,
                  ]}
                >
                  <Ionicons
                    name={isMicMuted ? 'mic-off' : 'mic'}
                    size={20}
                    color="#fff"
                  />
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => handleRequestSeat()}
                  style={styles.requestSeatBtn}
                >
                  <Ionicons name="hand-right" size={16} color="#fff" />
                  <Text style={styles.requestSeatText}>Take Mic</Text>
                </Pressable>
              )}

              {/* Leave Seat button (if guest on seat) */}
              {isOnSeat && !isHost && (
                <Pressable onPress={handleLeaveSeat} style={styles.leaveSeatBtn}>
                  <Ionicons name="exit-outline" size={18} color="#fff" />
                </Pressable>
              )}

              {/* Gift Button */}
              <Pressable
                onPress={() => {
                  setGiftTargetIndex(0); // default host
                  setGiftModalVisible(true);
                }}
                style={styles.giftBtn}
              >
                <LinearGradient
                  colors={['#F43F5E', '#BE185D']}
                  style={styles.giftBtnGradient}
                >
                  <Ionicons name="gift" size={20} color="#fff" />
                </LinearGradient>
              </Pressable>
            </View>
          )}
        </KeyboardAvoidingView>

        {/* MODALS */}
        <VoiceRoomGiftModal
          visible={giftModalVisible}
          onClose={() => setGiftModalVisible(false)}
          seats={seats}
          initialTargetSeatIndex={giftTargetIndex}
          onSendGift={handleSendGift}
          palette={palette}
        />

        <VoiceRoomControlsModal
          visible={controlsModalVisible}
          onClose={() => setControlsModalVisible(false)}
          seat={selectedSeatForControls}
          isHost={isHost}
          isCurrentUser={
            selectedSeatForControls?.userId === user?._id?.toString()
          }
          onMuteToggle={handleHostMuteToggle}
          onKickSeat={handleHostKickSeat}
          onLockToggle={handleHostLockToggle}
          onOpenGift={(seat) => {
            setGiftTargetIndex(seat.index);
            setGiftModalVisible(true);
          }}
          onRequestSeat={(seat) => handleRequestSeat(seat.index)}
          onInviteToSeat={(seat) => {
            setInviteTargetSeatIndex(seat.index);
            setViewersModalVisible(true);
          }}
          palette={palette}
        />

        <VoiceRoomRequestsModal
          visible={requestsModalVisible}
          onClose={() => setRequestsModalVisible(false)}
          requests={pendingRequests}
          onAccept={handleAcceptRequest}
          onReject={handleRejectRequest}
          palette={palette}
        />

        <VoiceRoomViewersModal
          visible={viewersModalVisible}
          onClose={() => setViewersModalVisible(false)}
          seatIndex={inviteTargetSeatIndex}
          roomId={roomId}
          onInvite={(viewer, seatIdx) => {
            socketService.inviteToSeat(
              roomId,
              viewer.userId || viewer._id,
              seatIdx,
            );
            Alert.alert(
              'Invitation Sent 🎤',
              `Invited ${viewer.displayName || viewer.username || 'user'} to seat #${seatIdx}`,
            );
          }}
          palette={palette}
        />
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#07050E',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  roomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 22,
    padding: 4,
    paddingRight: 12,
    maxWidth: '55%',
  },
  roomCover: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  roomInfo: {
    marginLeft: 8,
  },
  roomTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  roomCategory: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  viewersPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 14,
  },
  viewersCount: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  requestsBtn: {
    position: 'relative',
    backgroundColor: 'rgba(16,185,129,0.2)',
    padding: 8,
    borderRadius: 18,
  },
  requestsBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  requestsBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
  },
  closeBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    padding: 8,
    borderRadius: 18,
  },
  floatingGiftBanner: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(244,63,94,0.92)',
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    zIndex: 999,
  },
  bannerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  bannerTextContainer: {
    flex: 1,
    marginLeft: 10,
  },
  bannerSender: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  bannerAction: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 11,
  },
  bannerGiftIcon: {
    paddingRight: 10,
  },
  seatsContainer: {
    flex: 1,
    paddingTop: 10,
  },
  seatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  chatSection: {
    height: 160,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  chatScroll: {
    flex: 1,
  },
  chatContent: {
    gap: 6,
    paddingBottom: 4,
  },
  chatBubble: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignSelf: 'flex-start',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: '85%',
  },
  chatSender: {
    color: '#F43F5E',
    fontWeight: '700',
    fontSize: 12,
    marginRight: 4,
  },
  chatText: {
    color: '#fff',
    fontSize: 12,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  chatInputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chatInputPlaceholder: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  micActiveBtn: {
    backgroundColor: '#10B981',
  },
  micMutedBtn: {
    backgroundColor: '#EF4444',
  },
  requestSeatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#10B981',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  requestSeatText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  leaveSeatBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(239,68,68,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  giftBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  giftBtnGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputExpandedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 8,
    backgroundColor: '#181528',
  },
  textInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    color: '#fff',
    fontSize: 14,
  },
  sendMsgBtn: {
    backgroundColor: '#EC4899',
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelInputBtn: {
    padding: 6,
  },
});

export default VoiceRoomScreen;
