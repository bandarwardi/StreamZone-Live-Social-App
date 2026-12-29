import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  ImageBackground,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  Alert,
  ActivityIndicator,
  AppState,
  Keyboard,
  RefreshControl,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { api } from '@/services/api';
import Reanimated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useStreamStore } from '@/store/useStreamStore';
import colors, { ThemeColors } from '@/constants/colors';
import { BRAND } from '@/constants/brand';
import { MessagesScreen, ChatScreen } from './DirectMessages';
import VoiceRoomScreen from './voice/VoiceRoomScreen';
import {
  createBroadcast,
  getMyActiveBroadcast,
  getMyActiveVoiceRoom,
  getBroadcastById,
  getPkStatus,
  endBroadcast,
  sendHeartbeat,
  getLiveBroadcasts,
  getLiveVoiceRooms,
  getActiveGifts,
  getActivePkLiveBroadcasts,
  getStoreItems,
  rechargeCoins,
  buyStoreItem,
  equipStoreItem,
  unequipStoreItem,
  getLevels,
  getMyProgress,
  getMyTransactions,
  getEconomySettings,
  TransactionRecord,
  CoinPackageItem,
} from '@/services/api';
import {
  confirmConversion,
  conversionQuote,
  conversionSettings,
  newConversion,
  recoverConversion,
  type ConversionReceipt,
  type ConversionSettings,
  type PendingConversion,
} from '@/services/conversions';
import { StartRoomBottomSheet } from './StartRoomBottomSheet';
import { socketService } from '@/services/socketService';
import { useAuth } from '@/store/authStore';
import AgoraVideoView, { AgoraVideoViewRef } from './AgoraVideoView';
import { PKBattleOverlay } from './PKBattleOverlay';
import { PKInviteSheet } from './PKInviteSheet';
import { PKInviteDialog } from './PKInviteDialog';
import { LeaderboardScreen } from './Leaderboard/LeaderboardScreen';
import { NotificationsScreen } from './NotificationsScreen';
import { getUnreadNotificationsCount, getBanners, AppBanner } from '@/services/api';
export { AgoraVideoView, LeaderboardScreen, NotificationsScreen };
export type { AgoraVideoViewRef };
type IconName = keyof typeof Ionicons.glyphMap;
type Screen =
  | 'home'
  | 'feed'
  | 'rooms'
  | 'messages'
  | 'profile'
  | 'wallet'
  | 'income'
  | 'history'
  | 'store'
  | 'free'
  | 'ranking'
  | 'room'
  | 'pk'
  | 'multi'
  | 'voice'
  | 'auth'
  | 'setup'
  | 'chat'
  | 'notifications';

type RoomMode = 'room' | 'pk' | 'multi' | 'voice';

declare var require: any;
declare var process: any;

export const icons3d = {
  mall: require('../assets/images/icons/3d_mall_bag_1787991119223.jpg'),
  crown: require('../assets/images/icons/3d_vip_crown_1787991130238.jpg'),
  chat: require('../assets/images/icons/3d_chat_bubble_1787991150623.jpg'),
  tasks: require('../assets/images/icons/3d_daily_tasks_1787991161075.jpg'),
  heart: require('../assets/images/icons/3d_heart_love_1787991139639.jpg'),
  badge: require('../assets/images/icons/3d_badge_icon_1787990972515.jpg'),
  wallet: require('../assets/images/icons/3d_wallet_coin_1787990983379.jpg'),
  trophy: require('../assets/images/icons/3d_trophy_leaderboard_1787991782963.jpg'),
  settings: require('../assets/images/icons/3d_settings_gear_1787991860945.jpg'),
};


export function Icon({ name, size = 20, color, style }: { name: IconName; size?: number; color: string; style?: object }) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}

export function Avatar({
  uri,
  size = 42,
  ring = false,
  style,
}: {
  uri?: string | null;
  size?: number;
  ring?: boolean;
  style?: object;
}) {
  const hasValidUri =
    typeof uri === 'string' &&
    uri.trim().length > 0 &&
    (uri.startsWith('http://') ||
      uri.startsWith('https://') ||
      uri.startsWith('file://') ||
      uri.startsWith('data:')) &&
    !uri.includes('pravatar.cc') &&
    !uri.includes('unsplash.com/photo') &&
    !uri.includes('via.placeholder.com');

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#27203b',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        },
        ring && { borderWidth: 2, borderColor: '#f423a0', padding: 2 },
        style,
      ]}
    >
      {hasValidUri ? (
        <Image
          source={{ uri: uri! }}
          style={{ width: '100%', height: '100%', borderRadius: size / 2 }}
        />
      ) : (
        <Ionicons name="person" size={Math.round(size * 0.52)} color="#9ca3af" />
      )}
    </View>
  );
}

export function PillButton({
  label,
  icon,
  onPress,
  palette,
  filled = true,
  small = false,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  palette: ThemeColors;
  filled?: boolean;
  small?: boolean;
}) {
  return (
    <Pressable
      testID={`button-${label.replace(/\s/g, '-').toLowerCase()}`}
      onPress={onPress}
      style={({ pressed }) => [
        small ? { paddingHorizontal: 12, paddingVertical: 7 } : { paddingHorizontal: 16, paddingVertical: 11 },
        styles.pill,
        filled ? { backgroundColor: palette.primary } : { backgroundColor: palette.secondary, borderWidth: 1, borderColor: palette.border },
        pressed && styles.pressed,
      ]}
    >
      {icon ? <Icon name={icon} size={small ? 14 : 16} color={palette.primaryForeground} /> : null}
      <Text style={[styles.pillText, { color: filled ? palette.primaryForeground : palette.foreground, fontSize: small ? 11 : 13 }]}>{label}</Text>
    </Pressable>
  );
}

export function Header({
  title,
  palette,
  onBack,
  right,
}: {
  title: string;
  palette: ThemeColors;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 6, backgroundColor: palette.panel }]}>
      <View style={styles.headerSide}>
        {onBack ? (
          <Pressable testID="button-back" onPress={onBack} style={styles.iconButton}>
            <Icon name="chevron-back" size={25} color={palette.foreground} />
          </Pressable>
        ) : null}
      </View>
      <Text style={[styles.headerTitle, { color: palette.foreground }]}>{title}</Text>
      <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

export function Logo({ palette }: { palette: ThemeColors }) {
  return (
    <View style={styles.logoWrap}>
      <LinearGradient colors={[palette.pink, palette.purple]} style={styles.logo}>
        <Text style={styles.logoText}>{BRAND.initial}</Text>
      </LinearGradient>
      <Text style={[styles.wordmark, { color: palette.foreground }]}>{BRAND.wordmark}</Text>
    </View>
  );
}

function SectionTitle({ title, action, onAction, palette }: { title: string; action?: string; onAction?: () => void; palette: ThemeColors }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={[styles.sectionTitle, { color: palette.foreground }]}>{title}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} style={styles.rowAction}>
          <Text style={[styles.rowActionText, { color: palette.primary }]}>{action}</Text>
          <Icon name="chevron-forward" size={14} color={palette.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

import { usePathname } from 'expo-router';

export function BottomNav({ activeTab, palette, onTab, onGoLive }: { activeTab?: string; palette: ThemeColors; onTab: (tab: 'home' | 'rooms' | 'messages' | 'profile') => void; onGoLive?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [startSheetVisible, setStartSheetVisible] = useState(false);
  
  // Determine active tab from pathname
  let currentTab = activeTab || 'home';
  if (pathname.includes('/rooms')) currentTab = 'rooms';
  else if (pathname.includes('/messages')) currentTab = 'messages';
  else if (pathname.includes('/profile')) currentTab = 'profile';

  const bottomPadding = Math.max(insets.bottom, 12);
  return (
    <>
      <View style={[
        styles.bottomNav, 
        { 
          backgroundColor: palette.panel, 
          borderTopColor: palette.border,
          paddingBottom: bottomPadding,
          height: 62 + bottomPadding,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }
      ]}>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
          <Pressable testID="tab-home" onPress={() => onTab('home')} style={styles.navItem}>
            <Icon name="home" size={23} color={currentTab === 'home' ? palette.primary : palette.mutedForeground} />
            <Text style={[styles.navLabel, { color: currentTab === 'home' ? palette.primary : palette.mutedForeground }]}>Home</Text>
          </Pressable>

          <Pressable testID="tab-rooms" onPress={() => onTab('rooms')} style={styles.navItem}>
            <Icon name="grid" size={23} color={currentTab === 'rooms' ? palette.primary : palette.mutedForeground} />
            <Text style={[styles.navLabel, { color: currentTab === 'rooms' ? palette.primary : palette.mutedForeground }]}>Rooms</Text>
          </Pressable>
        </View>

        <Pressable 
          testID="button-go-live" 
          onPress={() => setStartSheetVisible(true)} 
          style={({ pressed }) => [styles.liveButton, { backgroundColor: palette.panelAlt, borderColor: palette.primary }, pressed && styles.pressed]}
        >
          <LinearGradient colors={[palette.pink, palette.purple]} style={styles.liveButtonInner}>
            <Icon name="mic" size={25} color={palette.primaryForeground} />
          </LinearGradient>
        </Pressable>

        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
          <Pressable testID="tab-messages" onPress={() => onTab('messages')} style={styles.navItem}>
            <Icon name="chatbubbles" size={23} color={currentTab === 'messages' ? palette.primary : palette.mutedForeground} />
            <Text style={[styles.navLabel, { color: currentTab === 'messages' ? palette.primary : palette.mutedForeground }]}>Inbox</Text>
          </Pressable>

          <Pressable testID="tab-profile" onPress={() => onTab('profile')} style={styles.navItem}>
            <Avatar uri={user?.avatarUrl} size={23} ring={currentTab === 'profile'} />
            <Text style={[styles.navLabel, { color: currentTab === 'profile' ? palette.primary : palette.mutedForeground }]}>Profile</Text>
          </Pressable>
        </View>
      </View>
      <StartRoomBottomSheet
        visible={startSheetVisible}
        onClose={() => setStartSheetVisible(false)}
        palette={palette}
      />
    </>
  );
}

export function HomeScreen({
  palette,
  onNavigate,
  onOpenRoom,
  unreadNotifications = 0,
}: {
  palette: ThemeColors;
  onNavigate: (screen: Screen) => void;
  onOpenRoom: (mode: RoomMode, broadcastId?: string, channelName?: string) => void;
  unreadNotifications?: number;
}) {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState('Explore');
  const [query, setQuery] = useState('');
  const [activeBroadcasts, setActiveBroadcasts] = useState<any[]>([]);
  const [activeVoiceRooms, setActiveVoiceRooms] = useState<any[]>([]);
  const [activePkBroadcasts, setActivePkBroadcasts] = useState<any[]>([]);
  const [myActiveVoiceRoom, setMyActiveVoiceRoom] = useState<any>(null);
  const [banners, setBanners] = useState<AppBanner[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const bannerScrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const router = useRouter();

  const fetchRooms = React.useCallback(async () => {
    try {
      const [broadcasts, voiceRooms, myVoice, pkData, bannersData] = await Promise.allSettled([
        getLiveBroadcasts(),
        getLiveVoiceRooms(),
        getMyActiveVoiceRoom(),
        getActivePkLiveBroadcasts(),
        getBanners(),
      ]);

      if (broadcasts.status === 'fulfilled' && broadcasts.value) {
        setActiveBroadcasts(broadcasts.value);
      }
      if (voiceRooms.status === 'fulfilled' && (voiceRooms.value as any)?.data) {
        setActiveVoiceRooms((voiceRooms.value as any).data);
      }
      if (pkData.status === 'fulfilled' && Array.isArray(pkData.value)) {
        const battles = new Map<string, any>();
        for (const broadcast of pkData.value) {
          const pk = broadcast.pk;
          if (!pk || pk.status !== 'active' || !pk.opponentBroadcastId) continue;
          const opponentId = String(pk.opponentBroadcastId?._id || pk.opponentBroadcastId);
          const key = pk.battleId ? String(pk.battleId) : [String(broadcast._id), opponentId].sort().join(':');
          if (!battles.has(key) || pk.pkRole === 'hostA') battles.set(key, broadcast);
        }
        setActivePkBroadcasts([...battles.values()]);
      }
      if (myVoice.status === 'fulfilled' && myVoice.value) {
        setMyActiveVoiceRoom(myVoice.value);
      } else {
        setMyActiveVoiceRoom(null);
      }
      if (bannersData.status === 'fulfilled' && Array.isArray(bannersData.value)) {
        setBanners(bannersData.value);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    fetchRooms();
    const interval = setInterval(fetchRooms, 15000);
    return () => clearInterval(interval);
  }, [fetchRooms]);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => {
        const next = (prev + 1) % banners.length;
        bannerScrollRef.current?.scrollTo({
          x: next * (width - 32),
          animated: true,
        });
        return next;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [banners.length, width]);

  const onRefresh = async () => {
    setIsRefreshing(true);
    await fetchRooms();
    setIsRefreshing(false);
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (query.trim()) {
        api.get(`/users/search?q=${query}`).then((res: any) => {
          setSearchResults(res.data);
        }).catch(console.error);
      } else {
        setSearchResults([]);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  const filteredRooms = activeBroadcasts.filter((room) => room.title?.toLowerCase().includes(query.toLowerCase()) || room.broadcaster?.displayName?.toLowerCase().includes(query.toLowerCase()));
  const chips = ['Explore', 'Live rooms', 'Party', 'PK battle'];
  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 90 + insets.bottom }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={palette.primary}
            colors={[palette.primary]}
          />
        }
      >
        <View style={[styles.homeTop, { paddingTop: insets.top + 8 }]}>
          <Logo palette={palette} />
          <View style={styles.topActions}>
            <Pressable
              onPress={() => onNavigate('ranking')}
              style={[
                styles.roundAction,
                {
                  backgroundColor: 'rgba(251, 191, 36, 0.15)',
                  borderWidth: 1,
                  borderColor: 'rgba(251, 191, 36, 0.35)',
                },
              ]}
              accessibilityLabel="Leaderboards"
            >
              <Icon name="trophy" size={20} color={palette.gold} />
            </Pressable>
            <Pressable
              onPress={() => onNavigate('notifications')}
              style={[styles.roundAction, { backgroundColor: palette.secondary, position: 'relative' }]}
              accessibilityLabel="Notifications"
            >
              <Icon name="notifications-outline" size={20} color={palette.foreground} />
              {unreadNotifications > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    top: 2,
                    right: 2,
                    backgroundColor: '#EF4444',
                    borderRadius: 8,
                    minWidth: 16,
                    height: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 3,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '800' }}>
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
        <View style={[styles.searchBar, { backgroundColor: palette.secondary }]}>
          <Icon name="search" size={18} color={palette.mutedForeground} />
          <TextInput testID="input-search" value={query} onChangeText={setQuery} placeholder="Search people, rooms..." placeholderTextColor={palette.mutedForeground} style={[styles.searchInput, { color: palette.foreground }]} />
          {query.length > 0 ? <Pressable onPress={() => setQuery('')}><Icon name="close-circle" size={18} color={palette.mutedForeground} /></Pressable> : null}
        </View>

        {/* Active Voice Room Resumption Banner */}
        {myActiveVoiceRoom && (
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/voice-room/[id]',
                params: { id: myActiveVoiceRoom._id },
              })
            }
            style={{
              marginHorizontal: 16,
              marginBottom: 12,
              backgroundColor: '#1E1235',
              borderRadius: 16,
              borderWidth: 1.5,
              borderColor: '#10B981',
              padding: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: '#10B981',
              }}
            />
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: '#10B981',
                  fontSize: 11,
                  fontWeight: '800',
                  letterSpacing: 0.5,
                  marginBottom: 2,
                }}
              >
                🔴 LIVE NOW • TAP TO RETURN
              </Text>
              <Text
                style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}
                numberOfLines={1}
              >
                {myActiveVoiceRoom.title}
              </Text>
              <Text
                style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11.5 }}
              >
                Your voice party room is still active
              </Text>
            </View>
            <Icon name="chevron-forward" size={20} color="#10B981" />
          </Pressable>
        )}

        {/* Dynamic Banners Slider */}
        {banners.length > 0 ? (
          <View style={{ marginTop: 14 }}>
            <ScrollView
              ref={bannerScrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const offsetX = e.nativeEvent.contentOffset.x;
                const slideWidth = width - 32;
                const index = Math.round(offsetX / Math.max(1, slideWidth));
                setCurrentSlide(index);
              }}
              contentContainerStyle={{ paddingHorizontal: 16 }}
            >
              {banners.map((banner, index) => (
                <Pressable
                  key={banner._id || index}
                  onPress={() => {
                    if (banner.linkUrl) {
                      if (banner.linkUrl.startsWith('http://') || banner.linkUrl.startsWith('https://')) {
                        Linking.openURL(banner.linkUrl).catch(() => {});
                      } else if (banner.linkUrl === 'room' || banner.linkUrl === 'go-live') {
                        onOpenRoom('room');
                      } else {
                        onNavigate(banner.linkUrl as any);
                      }
                    }
                  }}
                  style={{
                    width: width - 32,
                    height: 145,
                    borderRadius: 20,
                    overflow: 'hidden',
                    position: 'relative',
                    backgroundColor: '#1f1338',
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                  }}
                >
                  <Image
                    source={{ uri: banner.imageUrl }}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="cover"
                  />
                  <LinearGradient
                    colors={['transparent', 'rgba(15, 7, 28, 0.88)']}
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: 0,
                      padding: 14,
                    }}
                  >
                    {banner.title ? (
                      <Text
                        style={{
                          color: '#fff',
                          fontSize: 15,
                          fontWeight: '800',
                          textShadowColor: 'rgba(0,0,0,0.6)',
                          textShadowOffset: { width: 0, height: 1 },
                          textShadowRadius: 3,
                        }}
                        numberOfLines={1}
                      >
                        {banner.title}
                      </Text>
                    ) : null}
                  </LinearGradient>
                </Pressable>
              ))}
            </ScrollView>

            {/* Slider Dots Indicator */}
            {banners.length > 1 && (
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 8,
                }}
              >
                {banners.map((_, i) => (
                  <View
                    key={i}
                    style={{
                      width: currentSlide === i ? 18 : 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: currentSlide === i ? palette.primary : 'rgba(255, 255, 255, 0.25)',
                    }}
                  />
                ))}
              </View>
            )}
          </View>
        ) : (
          <LinearGradient
            colors={['#4c1d95', '#be185d', '#e11d48']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.bannerCard}
          >
            <View style={{ flex: 1 }}>
              <View style={styles.bannerBadge}>
                <Text style={styles.bannerBadgeText}>✨ LIVE SOCIAL HUB</Text>
              </View>
              <Text style={styles.bannerTitle}>Stream, Connect & Earn</Text>
              <Text style={styles.bannerDesc}>
                Join live voice parties, challenge creators in PK battles, and support your favorite hosts!
              </Text>
            </View>
            <Pressable
              onPress={() => onOpenRoom('room')}
              style={({ pressed }) => [styles.bannerBtn, pressed && styles.pressed]}
            >
              <LinearGradient
                colors={['#ec4899', '#8b5cf6']}
                style={styles.bannerBtnInner}
              >
                <Icon name="videocam" size={15} color="#fff" />
                <Text style={styles.bannerBtnText}>Go Live</Text>
              </LinearGradient>
            </Pressable>
          </LinearGradient>
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
          {chips.map((chip) => (
            <Pressable key={chip} onPress={() => setFilter(chip)} style={[styles.chip, { backgroundColor: filter === chip ? palette.primary : palette.secondary }]}>
              <Text style={[styles.chipText, { color: filter === chip ? palette.primaryForeground : palette.mutedText }]}>{chip}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {query.length > 0 && searchResults.length > 0 && (
          <View style={{ paddingHorizontal: 16, marginBottom: 16 }}>
            <SectionTitle title="People" action="View all" onAction={() => {}} palette={palette} />
            {searchResults.filter((u) => u._id !== user?._id).map((u) => (
              <Pressable key={u._id} onPress={() => router.push(`/user-profile/${u._id}`)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: palette.border }}>
                <Avatar uri={u.avatarUrl} size={48} ring />
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Text style={{ color: palette.foreground, fontSize: 16, fontWeight: 'bold' }}>{u.displayName}</Text>
                  <Text style={{ color: palette.mutedText, fontSize: 14 }}>@{u.username}</Text>
                </View>
                <Icon name="chevron-forward" size={20} color={palette.mutedForeground} />
              </Pressable>
            ))}
          </View>
        )}

        {filter === 'Party' ? (
          <View style={{ paddingHorizontal: 16 }}>
            {/* Create Voice Room Banner Button */}
            <Pressable
              onPress={() => router.push('/create-voice-room')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#2A174E',
                borderRadius: 16,
                padding: 14,
                marginBottom: 16,
                borderWidth: 1,
                borderColor: '#EC4899',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#EC4899', justifyContent: 'center', alignItems: 'center' }}>
                  <Icon name="mic" size={22} color="#fff" />
                </View>
                <View>
                  <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Start Voice Room Now</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>Multi-seat, live gifts & audio chat</Text>
                </View>
              </View>
              <Icon name="chevron-forward" size={20} color="#EC4899" />
            </Pressable>

            <SectionTitle title="Party Rooms" action="Create" onAction={() => router.push('/create-voice-room')} palette={palette} />

            {/* Active Live Voice Rooms from Backend */}
            {activeVoiceRooms.length > 0 ? (
              activeVoiceRooms.map((vRoom, index) => {
                const colorsForCard = ['#3278ee', '#d92e9f', '#e97a1a', '#a81cdc'];
                const occupiedCount = vRoom.seats ? vRoom.seats.filter((s: any) => !!s.userId).length : 1;
                const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(vRoom.title || 'Party')}&background=EC4899&color=fff&size=200`;
                const hostAvatar = vRoom.host?.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(vRoom.host?.displayName || 'Host')}&background=8B5CF6&color=fff&size=100`;
                return (
                  <Pressable
                    key={vRoom._id}
                    onPress={() => router.push({ pathname: '/voice-room/[id]', params: { id: vRoom._id } })}
                    style={({ pressed }) => [
                      styles.partyCard,
                      { backgroundColor: colorsForCard[index % colorsForCard.length] },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Image
                      source={{ uri: vRoom.coverUrl || hostAvatar || fallbackAvatar }}
                      style={styles.partyImage}
                    />
                    <View style={styles.partyCopy}>
                      <Text style={styles.partyName}>{vRoom.title}</Text>
                      <Text style={styles.partyDescription}>
                        {vRoom.host?.displayName || 'Host'} • {occupiedCount}/{vRoom.maxSeats || 8} seats occupied
                      </Text>
                      <View style={styles.partyPeople}>
                        <Avatar uri={hostAvatar} size={19} />
                        <Text style={styles.partyViewers}>
                          <Icon name="volume-high" size={12} color="#ffffff" /> {vRoom.viewerCount || 0}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.roomType}>
                      <Icon name="mic" size={11} color="#ffffff" />
                      <Text style={styles.roomTypeText}>{vRoom.category || 'ChitChat'}</Text>
                    </View>
                  </Pressable>
                );
              })
            ) : (
              <View
                style={{
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingVertical: 44,
                  paddingHorizontal: 24,
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.06)',
                  marginTop: 10,
                }}
              >
                <View
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 32,
                    backgroundColor: 'rgba(236,72,153,0.15)',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginBottom: 14,
                  }}
                >
                  <Icon name="mic" size={32} color="#EC4899" />
                </View>
                <Text
                  style={{
                    color: palette.foreground,
                    fontSize: 17,
                    fontWeight: '700',
                    marginBottom: 6,
                  }}
                >
                  No Active Party Rooms
                </Text>
                <Text
                  style={{
                    color: palette.mutedText,
                    fontSize: 13,
                    textAlign: 'center',
                    lineHeight: 18,
                    marginBottom: 18,
                  }}
                >
                  Be the first to start a multi-seat audio lounge and hang out with friends!
                </Text>
                <Pressable
                  onPress={() => router.push('/create-voice-room')}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    backgroundColor: '#EC4899',
                    paddingHorizontal: 20,
                    paddingVertical: 12,
                    borderRadius: 22,
                  }}
                >
                  <Icon name="add-circle" size={18} color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>
                    Create Voice Room
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : filter === 'PK battle' ? (
          <View style={{ paddingHorizontal: 16 }}>
            <SectionTitle title="Live battles" action="History" onAction={() => router.push('/pk-history')} palette={palette} />
            {activePkBroadcasts.length > 0 ? (
              activePkBroadcasts.map((battle) => {
                const hostA = battle.broadcaster || {};
                const hostB = battle.pk?.opponentUserId || {};
                const scoreA = battle.pk?.scores?.hostA || 0;
                const scoreB = battle.pk?.scores?.hostB || 0;

                return (
                  <View
                    key={battle._id}
                    style={[styles.battlePreview, { backgroundColor: palette.panelAlt, marginBottom: 12 }]}
                  >
                    <View style={styles.battleAvatars}>
                      <Pressable accessibilityRole="button" accessibilityLabel="Open first broadcast" onPress={() => onOpenRoom('room', battle._id, battle.channelName)}>
                        <Avatar uri={hostA.avatarUrl} size={64} ring />
                      </Pressable>
                      <View style={{ alignItems: 'center', marginHorizontal: 8 }}>
                        <Text style={[styles.vsText, { color: '#f43f5e', fontSize: 16, fontWeight: '900' }]}>VS</Text>
                        <Text style={{ color: '#fbbf24', fontSize: 10, fontWeight: '800' }}>
                          {scoreA} : {scoreB}
                        </Text>
                      </View>
                      <Pressable accessibilityRole="button" accessibilityLabel="Open second broadcast" disabled={!battle.pk?.opponentBroadcastId?._id}
                        onPress={() => onOpenRoom('room', battle.pk.opponentBroadcastId._id, battle.pk.opponentBroadcastId.channelName)}>
                        <Avatar uri={hostB.avatarUrl} size={64} ring />
                      </Pressable>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.cardTitle, { color: palette.foreground }]} numberOfLines={1}>
                        {hostA.displayName || 'Host A'} vs {hostB.displayName || 'Host B'}
                      </Text>
                      <Text style={[styles.cardMeta, { color: palette.mutedText }]} numberOfLines={1}>
                        PK • {battle.viewerCount || 0} watching
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                        <Pressable onPress={() => onOpenRoom('room', battle._id, battle.channelName)}><Text style={{ color: palette.primary, fontWeight: '700' }}>Open A</Text></Pressable>
                        {!!battle.pk?.opponentBroadcastId?._id && <Pressable onPress={() => onOpenRoom('room', battle.pk.opponentBroadcastId._id, battle.pk.opponentBroadcastId.channelName)}><Text style={{ color: palette.primary, fontWeight: '700' }}>Open B</Text></Pressable>}
                      </View>
                    </View>
                    <Icon name="chevron-forward" size={20} color={palette.primary} />
                  </View>
                );
              })
            ) : (
              <View
                style={{
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingVertical: 44,
                  paddingHorizontal: 24,
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.06)',
                  marginTop: 10,
                }}
              >
                <View
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 32,
                    backgroundColor: 'rgba(244,63,94,0.15)',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginBottom: 14,
                  }}
                >
                  <Icon name="flame" size={32} color="#f43f5e" />
                </View>
                <Text
                  style={{
                    color: palette.foreground,
                    fontSize: 17,
                    fontWeight: '700',
                    marginBottom: 6,
                  }}
                >
                  No Active PK Battles
                </Text>
                <Text
                  style={{
                    color: palette.mutedText,
                    fontSize: 13,
                    textAlign: 'center',
                    lineHeight: 18,
                  }}
                >
                  When broadcasters start PK challenges, they will appear here live.
                </Text>
              </View>
            )}
          </View>
        ) : (
          <View style={{ paddingHorizontal: 16 }}>
            <SectionTitle title={filter === 'Live rooms' ? 'Live now' : 'Trending creators'} palette={palette} />
            <View style={styles.grid}>
              {filteredRooms.slice(0, 6).map((room, index) => <LiveCard key={room._id} room={room} index={index} palette={palette} onPress={() => onOpenRoom('room', room._id, room.channelName)} />)}
              {filteredRooms.length === 0 && <Text style={{ color: palette.mutedText, textAlign: 'center', marginTop: 40, width: '100%' }}>No live broadcasts right now.</Text>}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function LiveCard({ room, index, palette, onPress }: { room: any; index: number; palette: ThemeColors; onPress: () => void }) {
  const gradientPresets = [
    ['#2e1065', '#831843'],
    ['#1e1b4b', '#4c0519'],
    ['#3b0764', '#701a75'],
    ['#172554', '#581c87'],
  ];
  const cardGradient = gradientPresets[index % gradientPresets.length];
  const hostName = room.broadcaster?.displayName || room.broadcaster?.username || 'Creator';

  return (
    <Pressable onPress={onPress} style={styles.liveCard}>
      {room.image ? (
        <ImageBackground source={{ uri: room.image }} style={styles.liveCardImage} imageStyle={{ borderRadius: 18 }}>
          <LinearGradient colors={['transparent', 'rgba(16,3,24,0.85)']} style={StyleSheet.absoluteFill} />
          <View style={styles.liveBadge}><Text style={styles.liveBadgeText}>LIVE</Text></View>
          <View style={styles.viewerBadge}><Icon name="person" size={11} color="#fff" /><Text style={styles.viewerText}>{room.viewerCount ?? 0}</Text></View>
          <View style={styles.liveCardBottom}>
            <Text style={styles.liveName} numberOfLines={1}>{room.title || 'Live Stream'}</Text>
            <View style={styles.liveMeta}>
              <Avatar uri={room.broadcaster?.avatarUrl} size={16} />
              <Text style={styles.liveHandle} numberOfLines={1}>{hostName}</Text>
            </View>
          </View>
        </ImageBackground>
      ) : (
        <LinearGradient colors={cardGradient as any} style={[styles.liveCardImage, { borderRadius: 18, padding: 12, justifyContent: 'space-between' }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={styles.liveBadge}><Text style={styles.liveBadgeText}>LIVE</Text></View>
            <View style={styles.viewerBadge}><Icon name="person" size={11} color="#fff" /><Text style={styles.viewerText}>{room.viewerCount ?? 0}</Text></View>
          </View>
          <View style={{ alignItems: 'center', justifyContent: 'center', marginVertical: 8 }}>
            <Avatar uri={room.broadcaster?.avatarUrl} size={54} ring />
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700', marginTop: 8 }} numberOfLines={1}>
              {hostName}
            </Text>
          </View>
          <View style={styles.liveCardBottomStatic}>
            <Text style={styles.liveName} numberOfLines={1}>{room.title || 'Live Stream'}</Text>
            <Text style={[styles.liveHandle, { marginTop: 2 }]} numberOfLines={1}>
              Tap to join room
            </Text>
          </View>
        </LinearGradient>
      )}
    </Pressable>
  );
}





export function ProfileScreen({ palette, onNavigate, onTheme }: { palette: ThemeColors; onNavigate: (screen: Screen) => void; onTheme: () => void }) {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const router = useRouter();
  
  const age = user?.birthdate ? Math.floor((Date.now() - new Date(user.birthdate).getTime()) / (1000 * 60 * 60 * 24 * 365.25)) : 18;
  const genderSymbol = user?.gender === 'Man' ? '♂' : '♀';
  const streamCoins = useStreamStore((state: any) => state.coins);
  const streamDiamonds = useStreamStore((state: any) => state.diamonds);
  const coinsDisplay = (user?.coins !== undefined ? user.coins : streamCoins).toLocaleString();
  const diamondsDisplay = (user?.diamonds !== undefined ? user.diamonds : streamDiamonds).toLocaleString();

  // Real level data from user object
  const realLevel = (user as any)?.currentLevel || 1;
  const levelBadgeUrl = (user as any)?.levelBadgeUrl;
  const activeFrame = (user as any)?.activeFrame;
  
  const handleSignOut = async () => {
    await logout();
    onNavigate('auth');
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      {/* Fixed Header: Outside ScrollView so content never scrolls into system status bar */}
      <View style={[styles.profileTop, { paddingTop: Math.max(insets.top, 14), backgroundColor: palette.background }]}>
        <View style={{ width: 36 }}>
          <Pressable onPress={() => onNavigate('home')} style={styles.iconButton}>
            <Icon name="chevron-back" size={24} color={palette.foreground} />
          </Pressable>
        </View>
        <Text style={[styles.headerTitle, { color: palette.foreground, fontSize: 18, fontWeight: '800' }]}>My Profile</Text>
        <Pressable onPress={() => onNavigate('setup')} style={[styles.iconButton, { alignItems: 'flex-end' }]}>
          <Icon name="settings-outline" size={22} color={palette.foreground} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}>
        {/* Cover Photo Banner */}
        <View style={styles.profileCoverWrap}>
          {user?.coverUrl ? (
            <Image
              source={{ uri: user.coverUrl }}
              style={styles.profileCoverImage}
              resizeMode="cover"
            />
          ) : (
            <LinearGradient
              colors={['#4a154b', '#1e1035', '#0f0c1d']}
              style={styles.profileCoverImage}
            />
          )}
          {/* Subtle top shade */}
          <LinearGradient
            colors={['rgba(15, 12, 29, 0.45)', 'transparent']}
            style={styles.profileCoverTopGradient}
          />
          {/* Smooth bottom gradient fading into profile background */}
          <LinearGradient
            colors={['transparent', 'rgba(15, 12, 29, 0.7)', palette.background]}
            style={styles.profileCoverBottomGradient}
          />
        </View>

        <View style={styles.profileIdentity}>
          {/* Avatar with active frame ring & ambient glow overlapping cover banner */}
          <View style={{ position: 'relative' }}>
            <View style={styles.avatarGlow} />
            <View style={[styles.avatarFrameWrap, { borderColor: palette.background }]}>
              <Avatar uri={user?.avatarUrl} size={86} ring={!!activeFrame} />
            </View>
            {activeFrame ? (
              <View style={{ position: 'absolute', bottom: -4, right: -4, backgroundColor: palette.gold, borderRadius: 12, paddingHorizontal: 4, paddingVertical: 2 }}>
                <Icon name="layers" size={12} color="#000" />
              </View>
            ) : null}
          </View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Text style={[styles.profileName, { color: palette.foreground }]} numberOfLines={1}>{user?.displayName || user?.username || 'User'}</Text>
            <Text style={[styles.profileId, { color: palette.mutedText }]}>@{user?.username || 'user'}  <Icon name="copy-outline" size={13} color={palette.mutedText} /></Text>
            <View style={styles.levelRow}>
              <Text style={[styles.levelPill, { backgroundColor: palette.primary }]}>{genderSymbol} {age}</Text>
              {/* Real level badge - tappable to open levels screen */}
              <Pressable onPress={() => router.push('/levels' as any)} style={[styles.levelPill, { backgroundColor: palette.purple, flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                {levelBadgeUrl ? (
                  <Image source={{ uri: levelBadgeUrl }} style={{ width: 16, height: 16, borderRadius: 8 }} />
                ) : (
                  <Icon name="shield" size={12} color="#fff" />
                )}
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>Lv.{realLevel}</Text>
                <Icon name="chevron-forward" size={10} color="rgba(255,255,255,0.7)" />
              </Pressable>
            </View>
            {/* Bio / Status Row */}
            <Text style={styles.profileBio} numberOfLines={1}>
              {(user as any)?.bio || '✨ Living my best moments on StreamZone!'}
            </Text>
          </View>
          <Pressable
            onPress={() => onNavigate('setup')}
            style={({ pressed }) => [styles.editProfileBtn, pressed && styles.pressed]}
          >
            <Icon name="pencil" size={12} color="#fff" />
            <Text style={styles.editProfileBtnText}>Edit</Text>
          </Pressable>
        </View>

        {/* Stats row with bold numbers and interactive touch */}
        <View style={[styles.stats, { backgroundColor: palette.card, borderColor: palette.border }]}>
          {[
            ['0', 'Following'],
            ['0', 'Fans'],
            ['0', 'Blocked Users'],
          ].map(([value, label], idx) => (
            <Pressable
              key={label}
              onPress={() => onNavigate('setup')}
              style={({ pressed }) => [
                styles.stat,
                idx === 2 && { borderRightWidth: 0 },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.statValue, { color: palette.foreground }]}>{value}</Text>
              <Text style={[styles.statLabel, { color: palette.mutedText }]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {/* VIP Dark Glassmorphism Wallet Card */}
        <View style={styles.vipWalletCard}>
          <LinearGradient
            colors={['#251b44', '#15102c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {/* Continuous Golden Horizon Glow Line across top */}
          <LinearGradient
            colors={['transparent', 'rgba(251, 191, 36, 0.45)', 'rgba(251, 191, 36, 0.85)', 'rgba(251, 191, 36, 0.45)', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ height: 1.5, width: '100%' }}
          />

          {/* Card Header Row */}
          <View style={styles.vipCardHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <View style={styles.vipCardHeaderIcon}>
                <Icon name="wallet" size={14} color="#ffd54f" />
              </View>
              <Text style={[styles.vipCardTitle, { color: palette.foreground }]}>My Assets & Wallet</Text>
            </View>
            <Pressable
              onPress={() => onNavigate('wallet')}
              style={({ pressed }) => [styles.vipDetailsBtn, pressed && styles.pressed]}
            >
              <Text style={styles.vipDetailsBtnText}>Details</Text>
              <Icon name="chevron-forward" size={12} color="rgba(255,255,255,0.7)" />
            </Pressable>
          </View>

          <View style={styles.vipCardDivider} />

          {/* Card Assets Columns */}
          <View style={styles.vipCardBody}>
            {/* Coins Section */}
            <Pressable
              onPress={() => onNavigate('wallet')}
              style={({ pressed }) => [styles.vipAssetCol, pressed && styles.pressed]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.vipCoinBadge}>
                  <LinearGradient
                    colors={['#ffd54f', '#f59e0b']}
                    style={styles.vipBadgeGradient}
                  >
                    <Icon name="cash" size={18} color="#451a03" />
                  </LinearGradient>
                </View>
                <View>
                  <Text style={styles.vipAssetLabel}>Coins</Text>
                  <Text style={styles.vipCoinValue}>{coinsDisplay}</Text>
                </View>
              </View>

              <Pressable
                onPress={() => onNavigate('wallet')}
                style={({ pressed }) => [styles.vipTopUpBtn, pressed && styles.pressed]}
              >
                <LinearGradient
                  colors={['#f59e0b', '#d97706']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.vipTopUpGradient}
                >
                  <Icon name="add" size={13} color="#fff" />
                  <Text style={styles.vipTopUpText}>Top-up</Text>
                </LinearGradient>
              </Pressable>
            </Pressable>

            {/* Vertical Separator */}
            <View style={styles.vipVerticalDivider} />

            {/* Diamonds Section */}
            <Pressable
              onPress={() => onNavigate('income')}
              style={({ pressed }) => [styles.vipAssetCol, pressed && styles.pressed]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.vipDiamondBadge}>
                  <LinearGradient
                    colors={['#38bdf8', '#0284c7']}
                    style={styles.vipBadgeGradient}
                  >
                    <Icon name="diamond" size={18} color="#fff" />
                  </LinearGradient>
                </View>
                <View>
                  <Text style={styles.vipAssetLabel}>Diamonds</Text>
                  <Text style={styles.vipDiamondValue}>{diamondsDisplay}</Text>
                </View>
              </View>

              <Pressable
                onPress={() => onNavigate('income')}
                style={({ pressed }) => [styles.vipExchangeBtn, pressed && styles.pressed]}
              >
                <Text style={styles.vipExchangeText}>Exchange</Text>
                <Icon name="swap-horizontal" size={12} color="#38bdf8" />
              </Pressable>
            </Pressable>
          </View>
        </View>

        {/* Host & VIP Privilege with radiant jewel-glow icons */}
        <FeatureSection
          title="Host & VIP Privilege"
          palette={palette}
          items={[
            { label: 'My Agency', icon: 'people', screen: 'multi', color: '#c084fc', bgColor: 'rgba(168, 85, 247, 0.22)' },
            { label: 'Host Center', icon: 'videocam', screen: 'setup', color: '#38bdf8', bgColor: 'rgba(56, 189, 248, 0.22)' },
            { label: 'CP List', icon: 'heart', screen: 'room', color: '#fb7185', bgColor: 'rgba(244, 63, 94, 0.22)' },
            { label: 'Become VIP', icon: 'sparkles', screen: 'store', color: '#fde047', bgColor: 'rgba(251, 191, 36, 0.22)' },
          ]}
          onNavigate={onNavigate}
        />

        {/* My Features with radiant jewel-glow icons */}
        <FeatureSection
          title="My Features"
          palette={palette}
          items={[
            { label: 'My Wallet', icon: 'wallet', screen: 'wallet', color: '#34d399', bgColor: 'rgba(52, 211, 153, 0.22)' },
            { label: 'Chat Price', icon: 'chatbubbles', screen: 'messages', color: '#d8b4fe', bgColor: 'rgba(216, 180, 254, 0.22)' },
            { label: 'Daily Tasks', icon: 'calendar', screen: 'free', color: '#fb923c', bgColor: 'rgba(251, 146, 60, 0.22)' },
            { label: 'Store', icon: 'bag-handle', screen: 'store', color: '#22d3ee', bgColor: 'rgba(34, 211, 238, 0.22)' },
            { label: 'Top Givers', icon: 'trophy', screen: 'ranking', color: '#facc15', bgColor: 'rgba(250, 204, 21, 0.22)' },
            { label: 'Settings', icon: 'settings-sharp', screen: 'setup', color: '#cbd5e1', bgColor: 'rgba(203, 213, 225, 0.20)' },
          ]}
          onNavigate={onNavigate}
        />

        <Pressable onPress={handleSignOut} style={[styles.signOut, { borderColor: palette.border }]}><Icon name="log-out-outline" size={18} color={palette.primary} /><Text style={[styles.signOutText, { color: palette.primary }]}>Sign Out</Text></Pressable>
      </ScrollView>
    </View>
  );
}

interface FeatureItemConfig {
  label: string;
  icon: IconName;
  screen: Screen;
  color: string;
  bgColor: string;
}

function FeatureSection({
  title,
  items,
  palette,
  onNavigate,
}: {
  title: string;
  items: FeatureItemConfig[];
  palette: ThemeColors;
  onNavigate: (screen: Screen) => void;
}) {
  return (
    <View style={[styles.featureSection, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <Text style={[styles.featureTitle, { color: palette.foreground }]}>{title}</Text>
      <View style={styles.featureGrid}>
        {items.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => onNavigate(item.screen)}
            style={({ pressed }) => [styles.featureItem, pressed && styles.pressed]}
          >
            <View
              style={[
                styles.featureIconContainer,
                {
                  backgroundColor: item.bgColor,
                  borderColor: `${item.color}55`,
                  shadowColor: item.color,
                },
              ]}
            >
              <Icon name={item.icon} size={24} color={item.color} />
            </View>
            <Text style={[styles.featureLabel, { color: 'rgba(255, 255, 255, 0.9)' }]} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}



export function WalletScreen({ palette, onBack, onNavigate }: { palette: ThemeColors; onBack: () => void; onNavigate: (screen: Screen) => void }) {
  const coins = useStreamStore((state: any) => state.coins);
  const diamonds = useStreamStore((state: any) => state.diamonds);
  const setBalances = useStreamStore((state: any) => state.setBalances);
  const [loading, setLoading] = useState(false);
  const [recentTransactions, setRecentTransactions] = useState<TransactionRecord[]>([]);
  const [packages, setPackages] = useState<CoinPackageItem[]>([]);
  const [txLoading, setTxLoading] = useState(false);

  const loadData = async () => {
    try {
      setTxLoading(true);
      const [txs, eco] = await Promise.allSettled([
        getMyTransactions(),
        getEconomySettings(),
      ]);
      if (txs.status === 'fulfilled' && txs.value) {
        setRecentTransactions(txs.value.slice(0, 5));
      }
      if (eco.status === 'fulfilled' && eco.value?.coinPackages?.length) {
        setPackages(eco.value.coinPackages);
      }
    } catch (err) {
      console.warn('Wallet initial fetch error', err);
    } finally {
      setTxLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRecharge = (amount: number, priceStr: string) => {
    Alert.alert(
      'Recharge Coins',
      `Would you like to purchase ${amount.toLocaleString()} coins for ${priceStr}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm Recharge',
          onPress: async () => {
            try {
              setLoading(true);
              const res = await rechargeCoins(amount, priceStr);
              if (res && res.success) {
                setBalances({ coins: res.coins, diamonds: res.diamonds });
                Alert.alert('Recharge Successful', `Added ${amount.toLocaleString()} coins to your balance!`);
                loadData();
              }
            } catch (err: any) {
              console.error('Recharge failed', err);
              Alert.alert('Recharge Failed', err.response?.data?.message || 'Could not complete recharge. Please try again.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Header
        title="My Wallet"
        palette={palette}
        onBack={onBack}
        right={
          <Pressable style={styles.walletHeaderHistoryBtn} onPress={() => onNavigate('history')}>
            <Icon name="receipt-outline" size={14} color="rgba(255,255,255,0.9)" />
            <Text style={styles.walletHeaderHistoryText}>History</Text>
          </Pressable>
        }
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 112 }}>
        <View style={styles.vipWalletBannerCard}>
          <LinearGradient
            colors={['#251b44', '#15102c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['transparent', 'rgba(251, 191, 36, 0.45)', 'rgba(251, 191, 36, 0.85)', 'rgba(251, 191, 36, 0.45)', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ height: 1.5, width: '100%' }}
          />

          <View style={styles.walletBalanceRow}>
            <View style={styles.walletBalanceCol}>
              <View style={styles.vipCoinBadge}>
                <LinearGradient colors={['#ffd54f', '#f59e0b']} style={styles.vipBadgeGradient}>
                  <Icon name="cash" size={20} color="#451a03" />
                </LinearGradient>
              </View>
              <View style={{ marginLeft: 10 }}>
                <Text style={styles.walletColLabel}>Gold Coins</Text>
                <Text style={styles.walletCoinValue}>{coins.toLocaleString()}</Text>
              </View>
            </View>

            <View style={styles.walletVerticalDivider} />

            <View style={styles.walletBalanceCol}>
              <View style={styles.vipDiamondBadge}>
                <LinearGradient colors={['#38bdf8', '#0284c7']} style={styles.vipBadgeGradient}>
                  <Icon name="diamond" size={20} color="#fff" />
                </LinearGradient>
              </View>
              <View style={{ marginLeft: 10 }}>
                <Text style={styles.walletColLabel}>Diamonds</Text>
                <Text style={styles.walletDiamondValue}>{diamonds.toLocaleString()}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.walletQuickActionsRow}>
          <Pressable
            onPress={() => handleRecharge(500, '$5.00')}
            disabled={loading}
            style={({ pressed }) => [styles.walletTopUpQuickBtn, pressed && styles.pressed]}
          >
            <LinearGradient
              colors={['#ffd54f', '#f59e0b']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.walletTopUpQuickGrad}
            >
              <Icon name="flash" size={16} color="#451a03" />
              <Text style={styles.walletTopUpQuickText}>{loading ? 'Processing...' : 'Quick Recharge'}</Text>
            </LinearGradient>
          </Pressable>

          <Pressable
            onPress={() => onNavigate('income')}
            style={({ pressed }) => [styles.walletIncomeQuickBtn, pressed && styles.pressed]}
          >
            <Icon name="trending-up" size={16} color="#38bdf8" />
            <Text style={styles.walletIncomeQuickText}>My Income</Text>
            <Icon name="chevron-forward" size={13} color="rgba(56, 189, 248, 0.7)" />
          </Pressable>
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeaderTitle, { color: palette.foreground }]}>Recharge Packages</Text>
        </View>

        <View style={styles.coinPackagesGrid}>
          {packages.map((item) => {
            const coinNum = Number(String(item.coins).replace(/,/g, ''));
            const isPopular = !!item.popular || !!item.badge;
            const badgeLabel = item.badge || (item.popular ? 'POPULAR' : null);
            return (
              <Pressable
                key={item.id || item.coins}
                onPress={() => handleRecharge(coinNum, item.price)}
                style={({ pressed }) => [
                  styles.coinPackageCard,
                  isPopular && styles.coinPackageCardPopular,
                  pressed && styles.pressed,
                ]}
              >
                {badgeLabel ? (
                  <View style={styles.popularBadge}>
                    <Text style={styles.popularBadgeText}>{badgeLabel.toUpperCase()}</Text>
                  </View>
                ) : null}

                <View style={styles.packageGemWrap}>
                  <LinearGradient
                    colors={isPopular ? ['#fbbf24', '#f59e0b'] : ['#a855f7', '#7c3aed']}
                    style={styles.packageGemGrad}
                  >
                    <Icon name="diamond" size={24} color={isPopular ? '#451a03' : '#fff'} />
                  </LinearGradient>
                </View>

                <Text style={styles.packageCoinAmount}>{item.coins}</Text>
                <Text style={styles.packageCoinSub}>Coins</Text>

                <View style={[styles.packagePriceBtn, isPopular && styles.packagePriceBtnPopular]}>
                  <Text style={[styles.packagePriceText, isPopular && styles.packagePriceTextPopular]}>
                    {item.price}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeaderTitle, { color: palette.foreground }]}>Recent Activity</Text>
          <Pressable onPress={() => onNavigate('history')} style={({ pressed }) => [styles.seeAllBtn, pressed && styles.pressed]}>
            <Text style={styles.seeAllText}>See All</Text>
            <Icon name="chevron-forward" size={13} color="#f42a98" />
          </Pressable>
        </View>
        <View style={styles.recentActivityCard}>
          {txLoading ? (
            <View style={{ padding: 24, alignItems: 'center' }}>
              <ActivityIndicator size="small" color={palette.primary} />
            </View>
          ) : recentTransactions.length === 0 ? (
            <Pressable
              onPress={() => onNavigate('history')}
              style={{ padding: 24, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="receipt-outline" size={28} color="rgba(255,255,255,0.3)" />
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 8, fontWeight: '600' }}>
                No recent activity recorded
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 4 }}>
                Purchases, gifts and rewards will appear here
              </Text>
            </Pressable>
          ) : (
            recentTransactions.map((item, idx) => {
              const isPositive = item.amount > 0;
              return (
                <View
                  key={item._id || idx}
                  style={[
                    styles.recentActivityItem,
                    idx === recentTransactions.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View
                    style={[
                      styles.recentActivityIcon,
                      {
                        backgroundColor: isPositive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(244, 42, 152, 0.15)',
                        borderColor: isPositive ? 'rgba(16, 185, 129, 0.3)' : 'rgba(244, 42, 152, 0.3)',
                      },
                    ]}
                  >
                    <Icon
                      name={isPositive ? 'arrow-down' : 'arrow-up'}
                      size={16}
                      color={isPositive ? '#10b981' : '#f42a98'}
                    />
                  </View>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[styles.recentActivityLabel, { color: palette.foreground }]} numberOfLines={1}>
                      {item.description || (isPositive ? 'Recharge' : 'Spend')}
                    </Text>
                    <Text style={styles.recentActivityDetail}>
                      {new Date(item.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.recentActivityAmount,
                      { color: isPositive ? '#10b981' : '#f42a98' },
                    ]}
                  >
                    {isPositive ? `+ ${item.amount.toLocaleString()}` : `- ${Math.abs(item.amount).toLocaleString()}`}
                  </Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

type IncomeScreenProps = { palette: ThemeColors; onBack: () => void; onNavigate?: (screen: Screen) => void; onCashOut: () => void };

export function IncomeScreen(props: IncomeScreenProps) {
  const { user } = useAuth();
  const account = user?._id ?? '';
  // Remount per account so a quote or receipt never carries over to another user.
  return <IncomeContent key={account} account={account} {...props} />;
}

function IncomeContent({ account, palette, onBack, onNavigate, onCashOut }: IncomeScreenProps & { account: string }) {
  const diamonds = useStreamStore((state) => state.diamonds);
  const setBalances = useStreamStore((state) => state.setBalances);
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState<{ text: string; success?: boolean } | null>(null);
  const [settings, setSettings] = useState<ConversionSettings | null>(null);
  const [quote, setQuote] = useState<PendingConversion | null>(null);
  const [pending, setPending] = useState<PendingConversion | null>(null);
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(true);

  const showReceipt = (receipt: ConversionReceipt) => {
    setAmount('');
    setStatus({
      success: true,
      text: `Converted ${receipt.diamonds.toLocaleString()} diamonds to ${receipt.coins.toLocaleString()} coins.`,
    });
  };

  // Settle any unconfirmed request first, so the balances loaded after it are current.
  const sync = async () => {
    const recovered = await recoverConversion(account);
    if (!mounted.current) return;
    setPending(recovered.pending);
    if (recovered.receipt) showReceipt(recovered.receipt);
    const next = await conversionSettings(account);
    if (!mounted.current) return;
    setSettings(next);
    setBalances({ coins: next.coins, diamonds: next.diamonds });
  };

  const run = async (task: () => Promise<void>) => {
    if (!account || busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      await task();
    } catch (e: any) {
      if (mounted.current) setStatus({ text: String(e.response?.data?.message || e.message || 'Conversion unavailable.') });
    } finally {
      busy.current = false;
      if (mounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    mounted.current = true;
    void run(sync);
    return () => {
      mounted.current = false;
    };
  }, []);

  const policy = settings?.enabled === true ? settings : null;
  const reviewed = pending ?? quote;
  const parsedAmount = Number(amount);
  const validAmount =
    !!policy &&
    Number.isSafeInteger(parsedAmount) &&
    parsedAmount >= policy.minimum &&
    parsedAmount <= policy.available &&
    parsedAmount % policy.rateDiamonds === 0;
  const convertedCoins = reviewed?.coins ?? (validAmount ? (parsedAmount / policy.rateDiamonds) * policy.rateCoins : 0);
  const smallest = policy ? Math.ceil(policy.minimum / policy.rateDiamonds) * policy.rateDiamonds : 0;
  const presets = policy ? [1, 5, 10, 25].map((n) => n * smallest).filter((n) => n <= policy.available) : [];

  const refresh = () => {
    setStatus(null);
    void run(sync);
  };

  const handleReview = () => {
    Keyboard.dismiss();
    if (!validAmount) {
      setStatus({ text: 'Enter an amount within the limits shown above.' });
      return;
    }
    setStatus(null);
    void run(async () => {
      const fresh = await conversionQuote(account, parsedAmount);
      if (mounted.current) setQuote(newConversion(fresh));
    });
  };

  const handleConfirm = () => {
    if (!reviewed) return;
    setStatus(null);
    void run(async () => {
      try {
        const receipt = await confirmConversion(reviewed);
        if (!mounted.current) return;
        setPending(null);
        setBalances({ coins: receipt.coinsAfter, diamonds: receipt.diamondsAfter });
        showReceipt(receipt);
      } catch (e: any) {
        if (!mounted.current) return;
        // Keep the request on screen until the resync shows whether it is still unresolved.
        setPending(reviewed);
        setStatus({ text: e.message || 'Conversion failed' });
      }
      setQuote(null);
      // The outcome above is already shown; a failed resync must not replace it.
      await sync().catch(() => {});
    });
  };

  const setPresetAmount = (preset: number) => {
    setAmount(preset.toString());
    setStatus(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Header
        title="My Income"
        palette={palette}
        onBack={onBack}
        right={
          <Pressable style={styles.walletHeaderHistoryBtn} onPress={() => onNavigate?.('history')}>
            <Icon name="receipt-outline" size={14} color="rgba(255,255,255,0.9)" />
            <Text style={styles.walletHeaderHistoryText}>History</Text>
          </Pressable>
        }
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 112 }}>
        <View style={styles.incomeVipCard}>
          <LinearGradient
            colors={['#1d163a', '#100c24']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['transparent', 'rgba(56, 189, 248, 0.45)', 'rgba(56, 189, 248, 0.9)', 'rgba(56, 189, 248, 0.45)', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ height: 1.5, width: '100%' }}
          />

          <View style={styles.incomeVipBody}>
            <View style={{ flex: 1 }}>
              <Text style={styles.incomeVipLabel}>Available Diamonds (Earnings)</Text>
              <Text style={styles.incomeVipValue}>{diamonds.toLocaleString()}</Text>
              <View style={styles.incomeExchangeRatePill}>
                <Icon name="repeat" size={12} color="#38bdf8" />
                <Text style={styles.incomeExchangeRateText}>
                  {policy ? (
                    <>
                      {policy.rateDiamonds.toLocaleString()} <Text style={{ color: '#38bdf8' }}>Diamonds</Text> = {policy.rateCoins.toLocaleString()} <Text style={{ color: '#fbbf24' }}>Coins</Text>
                    </>
                  ) : settings ? 'Conversions are paused' : loading ? 'Loading rate...' : 'Rate unavailable'}
                </Text>
              </View>
            </View>

            <View style={styles.incomeGemEmblemWrap}>
              <LinearGradient colors={['#38bdf8', '#0284c7']} style={styles.incomeGemEmblemGrad}>
                <Icon name="diamond" size={32} color="#fff" />
              </LinearGradient>
            </View>
          </View>
        </View>

        <View style={styles.convertStudioCard}>
          <Text style={styles.studioTitle}>Convert Diamonds to Coins</Text>

          {reviewed ? (
            <View style={{ gap: 10, marginBottom: 14 }}>
              {[
                ['Diamonds to convert', reviewed.diamonds.toLocaleString()],
                ['Exchange rate', `${reviewed.rateDiamonds.toLocaleString()} diamonds = ${reviewed.rateCoins.toLocaleString()} coins`],
                ...(pending
                  ? []
                  : [
                      ['Diamonds after', reviewed.diamondsAfter.toLocaleString()],
                      ['Coins after', reviewed.coinsAfter.toLocaleString()],
                    ]),
              ].map(([label, value]) => (
                <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={styles.convertPreviewLabel}>{label}</Text>
                  <Text style={[styles.convertPreviewLabel, { color: '#fff' }]}>{value}</Text>
                </View>
              ))}
              {pending ? (
                <Text style={styles.convertPreviewLabel}>
                  This conversion is awaiting confirmation. Retrying uses the same request, so you are not charged twice.
                </Text>
              ) : null}
            </View>
          ) : (
            <>
              <View style={styles.convertInputRow}>
                <View style={styles.convertInputIconBadge}>
                  <Icon name="diamond" size={18} color="#38bdf8" />
                </View>
                <TextInput
                  value={amount}
                  onChangeText={(text) => {
                    setAmount(text.replace(/[^0-9]/g, ''));
                    setStatus(null);
                  }}
                  editable={!!policy && !loading}
                  maxLength={16}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  style={styles.convertInputField}
                />
                <Pressable
                  onPress={() => setPresetAmount(policy?.available ?? 0)}
                  disabled={loading || !policy?.available}
                  style={styles.convertMaxBtn}
                >
                  <Text style={styles.convertMaxBtnText}>MAX</Text>
                </Pressable>
              </View>

              {policy ? (
                <Text style={[styles.convertPreviewLabel, { marginBottom: 12 }]}>
                  Min {policy.minimum.toLocaleString()} · Max {policy.maximum.toLocaleString()} · Multiples of {policy.rateDiamonds.toLocaleString()}
                  {'\n'}Available to convert {policy.available.toLocaleString()} · Daily remaining {policy.remaining.toLocaleString()}
                </Text>
              ) : null}

              {presets.length > 0 ? (
                <View style={styles.convertChipsRow}>
                  {presets.map((preset) => (
                    <Pressable
                      key={preset}
                      disabled={loading}
                      onPress={() => setPresetAmount(preset)}
                      style={[styles.convertChip, amount === preset.toString() && styles.convertChipActive]}
                    >
                      <Text style={[styles.convertChipText, amount === preset.toString() && styles.convertChipTextActive]}>
                        {preset.toLocaleString()}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </>
          )}

          <View style={styles.convertPreviewBar}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="arrow-forward-circle" size={15} color="#fbbf24" />
              <Text style={styles.convertPreviewLabel}>You will receive:</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text style={styles.convertPreviewValue}>{convertedCoins.toLocaleString()}</Text>
              <Text style={styles.convertPreviewCoinsUnit}>Coins</Text>
            </View>
          </View>

          <Pressable
            onPress={reviewed ? handleConfirm : policy ? handleReview : refresh}
            disabled={loading}
            style={({ pressed }) => [styles.convertActionBtn, pressed && styles.pressed]}
          >
            <LinearGradient
              colors={['#a855f7', '#7c3aed']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.convertActionGrad}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Icon name="swap-horizontal" size={18} color="#fff" />
                  <Text style={styles.convertActionText}>
                    {pending ? 'Retry Same Conversion' : quote ? 'Confirm Conversion' : policy ? 'Review Conversion' : 'Refresh'}
                  </Text>
                </>
              )}
            </LinearGradient>
          </Pressable>

          {reviewed ? (
            <Pressable
              onPress={pending ? refresh : () => setQuote(null)}
              disabled={loading}
              style={({ pressed }) => [styles.cashOutActionBtn, { marginBottom: 10 }, pressed && styles.pressed]}
            >
              <Text style={styles.cashOutActionText}>{pending ? 'Check Status' : 'Edit Amount'}</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={onCashOut}
            style={({ pressed }) => [styles.cashOutActionBtn, pressed && styles.pressed]}
          >
            <Icon name="cash-outline" size={18} color="#38bdf8" />
            <Text style={styles.cashOutActionText}>Cash Out to Bank / PayPal</Text>
          </Pressable>

          {status ? (
            <View style={styles.incomeStatusWrap}>
              <Icon
                name={status.success ? 'checkmark-circle' : 'information-circle'}
                size={16}
                color={status.success ? '#10b981' : '#f59e0b'}
              />
              <Text
                style={[
                  styles.incomeStatusText,
                  { color: status.success ? '#10b981' : '#f59e0b' },
                ]}
              >
                {status.text}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.faqCard}>
          <Text style={styles.faqTitle}>How do Diamonds & Income work?</Text>

          <View style={styles.faqItem}>
            <View style={[styles.faqIconBadge, { backgroundColor: 'rgba(244, 42, 152, 0.15)', borderColor: 'rgba(244, 42, 152, 0.3)' }]}>
              <Icon name="gift" size={17} color="#f42a98" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.faqItemHeading}>Earn from Live Streams</Text>
              <Text style={styles.faqItemDesc}>
                When viewers send you gifts during your broadcast, their value is converted directly into diamonds in your income balance.
              </Text>
            </View>
          </View>

          <View style={styles.faqItem}>
            <View style={[styles.faqIconBadge, { backgroundColor: 'rgba(251, 191, 36, 0.15)', borderColor: 'rgba(251, 191, 36, 0.3)' }]}>
              <Icon name="swap-horizontal" size={17} color="#fbbf24" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.faqItemHeading}>Convert to Coins</Text>
              <Text style={styles.faqItemDesc}>
                Need coins to support your favorite creators? Convert your diamonds to coins instantly without fees.
              </Text>
            </View>
          </View>

          <View style={[styles.faqItem, { borderBottomWidth: 0, paddingBottom: 0 }]}>
            <View style={[styles.faqIconBadge, { backgroundColor: 'rgba(56, 189, 248, 0.15)', borderColor: 'rgba(56, 189, 248, 0.3)' }]}>
              <Icon name="card" size={17} color="#38bdf8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.faqItemHeading}>Direct Cash Withdrawal</Text>
              <Text style={styles.faqItemDesc}>
                Verified hosts and creators can cash out their accumulated diamonds into real currency through PayPal or bank wire.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export function HistoryScreen({ palette, onBack }: { palette: ThemeColors; onBack: () => void }) {
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'in' | 'out'>('all');

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const data = await getMyTransactions();
      setTransactions(data);
    } catch (e) {
      console.warn('Failed to load transaction history', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const filteredItems = useMemo(() => {
    if (filter === 'in') {
      return transactions.filter((t) => t.amount > 0);
    }
    if (filter === 'out') {
      return transactions.filter((t) => t.amount < 0);
    }
    return transactions;
  }, [transactions, filter]);

  const totalIn = useMemo(() => {
    return transactions.filter((t) => t.amount > 0).reduce((acc, curr) => acc + curr.amount, 0);
  }, [transactions]);

  const totalOut = useMemo(() => {
    return transactions.filter((t) => t.amount < 0).reduce((acc, curr) => acc + Math.abs(curr.amount), 0);
  }, [transactions]);

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const getTypeMeta = (tx: TransactionRecord) => {
    const isPositive = tx.amount > 0;
    switch (tx.type) {
      case 'deposit':
        return { label: 'Recharge / Deposit', icon: 'card-outline' as IconName, color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', borderColor: 'rgba(16, 185, 129, 0.3)' };
      case 'gift_sent':
        return { label: 'Gift Sent', icon: 'gift-outline' as IconName, color: '#f42a98', bg: 'rgba(244, 42, 152, 0.15)', borderColor: 'rgba(244, 42, 152, 0.3)' };
      case 'gift_received':
        return { label: 'Gift Received', icon: 'sparkles-outline' as IconName, color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', borderColor: 'rgba(16, 185, 129, 0.3)' };
      case 'store_purchase':
        return { label: 'Store Purchase', icon: 'bag-handle-outline' as IconName, color: '#a855f7', bg: 'rgba(168, 85, 247, 0.15)', borderColor: 'rgba(168, 85, 247, 0.3)' };
      case 'withdrawal':
        return { label: 'Cashout / Withdrawal', icon: 'cash-outline' as IconName, color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)', borderColor: 'rgba(56, 189, 248, 0.3)' };
      case 'admin_adjustment':
        return { label: 'System Reward / Adjustment', icon: 'shield-checkmark-outline' as IconName, color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.15)', borderColor: 'rgba(251, 191, 36, 0.3)' };
      default:
        return isPositive
          ? { label: 'Inflow / Reward', icon: 'arrow-down-outline' as IconName, color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', borderColor: 'rgba(16, 185, 129, 0.3)' }
          : { label: 'Expense / Outflow', icon: 'arrow-up-outline' as IconName, color: '#f42a98', bg: 'rgba(244, 42, 152, 0.15)', borderColor: 'rgba(244, 42, 152, 0.3)' };
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Header
        title="Transaction History"
        palette={palette}
        onBack={onBack}
        right={
          <Pressable style={styles.historyRefreshBtn} onPress={fetchTransactions}>
            <Icon name="reload" size={16} color="rgba(255,255,255,0.9)" />
          </Pressable>
        }
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 112 }}>
        <View style={styles.historySummaryRow}>
          <View style={styles.historyStatCard}>
            <LinearGradient
              colors={['#1e1438', '#140c26']}
              style={StyleSheet.absoluteFill}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.historyStatIconWrap, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                <Icon name="arrow-down-circle" size={14} color="#10b981" />
              </View>
              <Text style={styles.historyStatLabel}>Total Inflow</Text>
            </View>
            <Text style={[styles.historyStatValue, { color: '#10b981' }]}>+{totalIn.toLocaleString()}</Text>
            <Text style={styles.historyStatSub}>Coins acquired</Text>
          </View>

          <View style={styles.historyStatCard}>
            <LinearGradient
              colors={['#1e1438', '#140c26']}
              style={StyleSheet.absoluteFill}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.historyStatIconWrap, { backgroundColor: 'rgba(244, 42, 152, 0.15)' }]}>
                <Icon name="arrow-up-circle" size={14} color="#f42a98" />
              </View>
              <Text style={styles.historyStatLabel}>Total Spent</Text>
            </View>
            <Text style={[styles.historyStatValue, { color: '#f42a98' }]}>-{totalOut.toLocaleString()}</Text>
            <Text style={styles.historyStatSub}>Coins used</Text>
          </View>
        </View>

        <View style={styles.historyFiltersRow}>
          {(
            [
              { key: 'all', label: `All (${transactions.length})` },
              { key: 'in', label: 'Inflow (+)' },
              { key: 'out', label: 'Outflow (-)' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setFilter(tab.key)}
                style={[styles.historyFilterChip, active && styles.historyFilterChipActive]}
              >
                <Text style={[styles.historyFilterText, active && styles.historyFilterTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <View style={{ paddingVertical: 50, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={palette.primary} />
            <Text style={{ color: 'rgba(255,255,255,0.6)', marginTop: 12, fontSize: 13 }}>Loading transactions...</Text>
          </View>
        ) : filteredItems.length === 0 ? (
          <View style={styles.historyEmptyWrap}>
            <View style={styles.historyEmptyIconCircle}>
              <Icon name="receipt-outline" size={38} color="rgba(255,255,255,0.35)" />
            </View>
            <Text style={styles.historyEmptyTitle}>No Transactions Found</Text>
            <Text style={styles.historyEmptyDesc}>
              {filter === 'all'
                ? 'Your wallet activity will show up here once you recharge or send gifts.'
                : filter === 'in'
                ? 'No inflow or recharge transactions recorded yet.'
                : 'No spent or outgoing transactions recorded yet.'}
            </Text>
          </View>
        ) : (
          <View style={styles.historyListWrap}>
            {filteredItems.map((tx, idx) => {
              const meta = getTypeMeta(tx);
              const isPositive = tx.amount > 0;
              return (
                <View key={tx._id || idx} style={styles.historyItemCard}>
                  <View style={[styles.historyItemIcon, { backgroundColor: meta.bg, borderColor: meta.borderColor }]}>
                    <Icon name={meta.icon} size={20} color={meta.color} />
                  </View>

                  <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.historyItemTitle, { color: palette.foreground }]} numberOfLines={1}>
                        {tx.description || meta.label}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                      <Text style={styles.historyItemDate}>{formatDate(tx.createdAt)}</Text>
                      {tx.status && tx.status !== 'completed' ? (
                        <View style={[styles.historyStatusPill, { backgroundColor: tx.status === 'pending' ? 'rgba(251, 191, 36, 0.2)' : 'rgba(239, 68, 68, 0.2)' }]}>
                          <Text style={[styles.historyStatusText, { color: tx.status === 'pending' ? '#fbbf24' : '#ef4444' }]}>
                            {tx.status.toUpperCase()}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={[
                        styles.historyItemAmount,
                        { color: isPositive ? '#10b981' : '#f42a98' },
                      ]}
                    >
                      {isPositive ? `+ ${tx.amount.toLocaleString()}` : `- ${Math.abs(tx.amount).toLocaleString()}`}
                    </Text>
                    <Text style={styles.historyItemUnit}>Coins</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

export function StoreScreen({ palette, onBack }: { palette: ThemeColors; onBack: () => void }) {
  type StoreTab = 'Frames' | 'Entry Effects' | 'Chat Bubbles';
  const TABS: StoreTab[] = ['Entry Effects', 'Frames', 'Chat Bubbles'];
  const TAB_TYPE_MAP: Record<StoreTab, string> = {
    'Entry Effects': 'entry_effect',
    'Frames': 'frame',
    'Chat Bubbles': 'chat_bubble',
  };

  const [items, setItems] = useState<any[]>([]);
  const [tab, setTab] = useState<StoreTab>('Entry Effects');
  const [inventory, setInventory] = useState<any[]>([]);
  const [activeFrame, setActiveFrame] = useState<string | null>(null);
  const [activeEntryEffect, setActiveEntryEffect] = useState<string | null>(null);
  const [activeChatBubble, setActiveChatBubble] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const { user } = useAuth();
  const coins = useStreamStore((state: any) => state.coins);
  const setBalances = useStreamStore((state: any) => state.setBalances);

  useEffect(() => {
    // Fetch store items
    getStoreItems()
      .then((serverItems: any) => {
        if (serverItems && serverItems.length > 0) setItems(serverItems);
      })
      .catch(console.error);

    // Fetch user progress (inventory + equipped items)
    getMyProgress()
      .then((progress) => {
        setInventory(progress.inventory || []);
      })
      .catch(console.error);

    // Load equipped items from user object
    if (user) {
      setActiveFrame((user as any).activeFrame || null);
      setActiveEntryEffect((user as any).activeEntryEffect || null);
      setActiveChatBubble((user as any).activeChatBubble || null);
    }
  }, []);

  const filteredItems = items.filter((item: any) => item.type === TAB_TYPE_MAP[tab]);

  const isOwned = (itemId: string) => inventory.some((inv) => inv.itemId === itemId);

  const getEquippedId = () => {
    if (tab === 'Frames') return activeFrame;
    if (tab === 'Entry Effects') return activeEntryEffect;
    return activeChatBubble;
  };

  const handleBuy = async (item: any) => {
    if (coins < item.price) {
      Alert.alert('Insufficient Balance', `You need ${item.price.toLocaleString()} coins.\nYour balance: ${coins.toLocaleString()} coins.`);
      return;
    }
    Alert.alert(
      'Confirm Purchase',
      `Purchase "${item.name}" for ${item.price.toLocaleString()} coins (${item.durationDays || 30} days)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Purchase',
          onPress: async () => {
            setLoadingId(item._id);
            try {
              const res = await buyStoreItem(item._id);
              setBalances({ coins: res.coins });
              setInventory(res.inventory || []);
              Alert.alert('🎉 Item Purchased!', `"${item.name}" has been added to your inventory. Equip it now!`);
            } catch (err: any) {
              Alert.alert('Purchase Failed', err.response?.data?.message || 'Could not complete purchase.');
            } finally {
              setLoadingId(null);
            }
          },
        },
      ]
    );
  };

  const handleEquip = async (item: any) => {
    setLoadingId(item._id);
    try {
      await equipStoreItem(item._id);
      if (item.type === 'frame') setActiveFrame(item._id);
      else if (item.type === 'entry_effect') setActiveEntryEffect(item._id);
      else setActiveChatBubble(item._id);
      Alert.alert('✅ Equipped!', `"${item.name}" is now equipped.`);
    } catch (err: any) {
      Alert.alert('Failed', err.response?.data?.message || 'Could not equip item.');
    } finally {
      setLoadingId(null);
    }
  };

  const handleUnequip = async (item: any) => {
    setLoadingId(item._id);
    try {
      const typeMap: any = { frame: 'frame', entry_effect: 'entry_effect', chat_bubble: 'chat_bubble' };
      await unequipStoreItem(typeMap[item.type]);
      if (item.type === 'frame') setActiveFrame(null);
      else if (item.type === 'entry_effect') setActiveEntryEffect(null);
      else setActiveChatBubble(null);
    } catch (err: any) {
      Alert.alert('Failed', err.response?.data?.message || 'Could not unequip item.');
    } finally {
      setLoadingId(null);
    }
  };

  const equippedId = getEquippedId();

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Header
        title="My Store"
        palette={palette}
        onBack={onBack}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="wallet" size={16} color={palette.gold} />
            <Text style={{ color: palette.gold, fontWeight: '700', fontSize: 13 }}>{coins.toLocaleString()}</Text>
          </View>
        }
      />
      {/* Tab bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 50 }} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}>
        {TABS.map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[styles.segment, { paddingHorizontal: 14, paddingVertical: 7 }, tab === t && { backgroundColor: palette.primary }]}
          >
            <Text style={[styles.segmentText, { color: tab === t ? '#fff' : palette.mutedText }]}>{t}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 112 }}>
        {items.length === 0 && (
          <View style={{ alignItems: 'center', marginTop: 60 }}>
            <ActivityIndicator color={palette.primary} size="large" />
            <Text style={{ color: palette.mutedText, marginTop: 12 }}>Loading store items...</Text>
          </View>
        )}
        <View style={styles.storeGrid}>
          {filteredItems.map((item: any) => {
            const owned = isOwned(item._id);
            const equipped = equippedId === item._id;
            const isLoading = loadingId === item._id;

            return (
              <View key={item._id} style={[styles.storeItem, { backgroundColor: palette.card, borderWidth: equipped ? 2 : 0, borderColor: palette.primary }]}>
                {equipped && (
                  <View style={{ position: 'absolute', top: 6, left: 6, zIndex: 1, backgroundColor: palette.primary, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }}>
                    <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>EQUIPPED</Text>
                  </View>
                )}
                <Image source={{ uri: item.imageUrl }} style={styles.carImage} resizeMode="contain" />
                <Text style={[styles.storeName, { color: palette.foreground }]} numberOfLines={1}>{item.name}</Text>
                <Text style={[styles.storePrice, { color: palette.gold }]}>
                  <Icon name="diamond" size={12} color={palette.gold} /> {item.price.toLocaleString()}/{item.durationDays || 30}d
                </Text>

                {isLoading ? (
                  <View style={[styles.purchaseButton, { backgroundColor: palette.secondary }]}>
                    <ActivityIndicator size="small" color={palette.primary} />
                  </View>
                ) : !owned ? (
                  <Pressable onPress={() => handleBuy(item)} style={[styles.purchaseButton, { backgroundColor: palette.primary }]}>
                    <Text style={styles.purchaseText}>Buy</Text>
                  </Pressable>
                ) : equipped ? (
                  <Pressable onPress={() => handleUnequip(item)} style={[styles.purchaseButton, { backgroundColor: palette.secondary }]}>
                    <Text style={[styles.purchaseText, { color: palette.foreground }]}>Unequip</Text>
                  </Pressable>
                ) : (
                  <Pressable onPress={() => handleEquip(item)} style={[styles.purchaseButton, { backgroundColor: palette.success }]}>
                    <Text style={styles.purchaseText}>Equip</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
          {filteredItems.length === 0 && items.length > 0 && (
            <Text style={{ color: palette.mutedText, textAlign: 'center', width: '100%', marginTop: 40 }}>
              No {tab} available yet.
            </Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

export function LevelsScreen({ palette, onBack }: { palette: ThemeColors; onBack: () => void }) {
  const { user } = useAuth();
  const [levels, setLevels] = useState<any[]>([]);
  const [progress, setProgress] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    Promise.all([
      getLevels().catch(() => []),
      getMyProgress().catch(() => null),
    ]).then(([lvls, prog]) => {
      setLevels(lvls || []);
      setProgress(prog);
      setLoading(false);
    });
  }, []);

  const currentLevel = progress?.currentLevel;
  const nextLevel = progress?.nextLevel;
  const progressPercent = progress?.progressPercent ?? 0;
  const xpToNext = progress?.xpToNextLevel ?? 0;
  const currentXP = progress?.xp ?? 0;

  const TIER_COLORS: Record<number, string> = {
    1: '#9E9E9E', 2: '#9E9E9E', 3: '#9E9E9E', 4: '#9E9E9E', 5: '#9E9E9E',
    6: '#4CAF50', 7: '#4CAF50', 8: '#4CAF50', 9: '#4CAF50', 10: '#4CAF50',
    11: '#2196F3', 12: '#2196F3', 13: '#2196F3', 14: '#2196F3', 15: '#2196F3',
    16: '#9C27B0', 17: '#9C27B0', 18: '#9C27B0', 19: '#9C27B0', 20: '#9C27B0',
    21: '#FF9800', 22: '#FF9800', 23: '#FF9800', 24: '#FF9800', 25: '#FF9800',
    26: '#F44336', 27: '#F44336', 28: '#F44336', 29: '#F44336', 30: '#FFD700',
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Header title="My Levels" palette={palette} onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        {loading ? (
          <View style={{ alignItems: 'center', marginTop: 80 }}>
            <ActivityIndicator size="large" color={palette.primary} />
            <Text style={{ color: palette.mutedText, marginTop: 12 }}>Loading your progress...</Text>
          </View>
        ) : (
          <>
            {/* Current Level Card */}
            <LinearGradient
              colors={[currentLevel?.color || palette.purple, palette.pink]}
              style={{ margin: 16, borderRadius: 20, padding: 24, alignItems: 'center' }}
            >
              {/* Badge */}
              {currentLevel?.badgeUrl ? (
                <Image source={{ uri: currentLevel.badgeUrl }} style={{ width: 80, height: 80, borderRadius: 40, marginBottom: 12 }} />
              ) : (
                <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                  <Text style={{ fontSize: 32 }}>{currentLevel?.emoji || '⭐'}</Text>
                </View>
              )}
              <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800' }}>Level {currentLevel?.level || 1}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 16, marginBottom: 16 }}>{currentLevel?.name || 'Seedling 🌱'}</Text>

              {/* XP Progress Bar */}
              <View style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8, height: 10, marginBottom: 8, overflow: 'hidden' }}>
                <View style={{ width: `${progressPercent}%`, height: '100%', backgroundColor: '#fff', borderRadius: 8 }} />
              </View>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>
                {currentXP.toLocaleString()} XP  •  {xpToNext.toLocaleString()} XP to next level
              </Text>
              {nextLevel && (
                <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 4 }}>
                  Next: {nextLevel.name} (Level {nextLevel.level})
                </Text>
              )}
            </LinearGradient>

            {/* Level Journey */}
            <View style={{ paddingHorizontal: 16 }}>
              <Text style={{ color: palette.foreground, fontSize: 17, fontWeight: '700', marginBottom: 12 }}>Level Roadmap</Text>
              {levels.map((lvl: any) => {
                const isCurrentLevel = currentLevel?.level === lvl.level;
                const isPassed = (currentLevel?.level || 0) > lvl.level;
                const tierColor = lvl.color || TIER_COLORS[lvl.level] || palette.primary;

                return (
                  <View
                    key={lvl._id || lvl.level}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      marginBottom: 10,
                      padding: 12,
                      borderRadius: 14,
                      backgroundColor: isCurrentLevel ? `${tierColor}22` : palette.card,
                      borderWidth: isCurrentLevel ? 2 : 0,
                      borderColor: tierColor,
                      opacity: !isPassed && !isCurrentLevel && (currentLevel?.level || 0) < lvl.level ? 0.65 : 1,
                    }}
                  >
                    {/* Badge/Number */}
                    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: isPassed || isCurrentLevel ? tierColor : palette.secondary, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      {lvl.badgeUrl ? (
                        <Image source={{ uri: lvl.badgeUrl }} style={{ width: 36, height: 36, borderRadius: 18 }} />
                      ) : (
                        <Text style={{ fontSize: isPassed ? 14 : 16 }}>{isPassed ? '✓' : lvl.emoji || '⭐'}</Text>
                      )}
                    </View>

                    {/* Level Info */}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: palette.foreground, fontWeight: '700', fontSize: 14 }}>
                        Level {lvl.level}  <Text style={{ color: tierColor }}>{lvl.name}</Text>
                      </Text>
                      <Text style={{ color: palette.mutedText, fontSize: 12 }}>{lvl.minXP.toLocaleString()} XP required</Text>

                      {/* Rewards */}
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                        {lvl.rewardCoins > 0 && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                            <Icon name="wallet" size={11} color={palette.gold} />
                            <Text style={{ color: palette.gold, fontSize: 11, fontWeight: '600' }}>{lvl.rewardCoins}</Text>
                          </View>
                        )}
                        {lvl.rewardDiamonds > 0 && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                            <Icon name="diamond" size={11} color="#58d5f7" />
                            <Text style={{ color: '#58d5f7', fontSize: 11, fontWeight: '600' }}>{lvl.rewardDiamonds}</Text>
                          </View>
                        )}
                        {lvl.rewardStoreItem && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                            <Icon name="gift" size={11} color={palette.primary} />
                            <Text style={{ color: palette.primary, fontSize: 11 }}>Free gift</Text>
                          </View>
                        )}
                      </View>
                    </View>

                    {/* Status */}
                    {isCurrentLevel && (
                      <View style={{ backgroundColor: tierColor, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
                        <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>CURRENT</Text>
                      </View>
                    )}
                    {isPassed && (
                      <Icon name="checkmark-circle" size={20} color={palette.success} />
                    )}
                  </View>
                );
              })}
              {levels.length === 0 && (
                <Text style={{ color: palette.mutedText, textAlign: 'center', marginTop: 24 }}>
                  No levels configured yet. Please seed the levels data.
                </Text>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

export function FreeDiamondsScreen({ palette, onBack }: { palette: ThemeColors; onBack: () => void }) {
  const [message, setMessage] = useState('');
  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Header title="Free Diamonds" palette={palette} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 112 }}>
        <Text style={[styles.methodTitle, { color: palette.primary }]}>Method 1:</Text><Text style={[styles.methodCopy, { color: palette.mutedText }]}>Watch a short advertisement video and earn free diamonds instantly. Tap the button below to start watching and receive your reward.</Text>
        <View style={[styles.rewardCard, { backgroundColor: palette.card }]}><View style={styles.rewardArt}><Icon name="videocam" size={40} color={palette.primary} /><Icon name="diamond" size={44} color={palette.gold} /></View><Text style={[styles.rewardTitle, { color: palette.gold }]}>Watch Video</Text><Text style={[styles.rewardCopy, { color: palette.mutedText }]}>Get free diamonds</Text><Pressable onPress={() => setMessage('Reward added to your balance')} style={[styles.fullButton, { backgroundColor: '#fff', marginTop: 14 }]}><Icon name="play" size={16} color={palette.primary} /><Text style={[styles.fullButtonText, { color: palette.primary }]}>Watch Video Now</Text></Pressable></View>
        <Text style={[styles.methodTitle, { color: palette.primary, marginTop: 24 }]}>Method 2:</Text><Text style={[styles.methodCopy, { color: palette.mutedText }]}>Invite your friends to join using your referral code. Earn rewards every time your code is used!</Text><View style={[styles.referralCard, { backgroundColor: palette.card }]}><Text style={[styles.referralTitle, { color: palette.gold }]}>REFER A FRIEND</Text><View style={styles.referralPeople}><Icon name="people" size={68} color={palette.primary} /><Icon name="sparkles" size={24} color={palette.gold} /></View><Text style={[styles.referralLabel, { color: palette.mutedText }]}>My Refer Code :</Text><View style={[styles.referralCode, { backgroundColor: palette.panel }]}><Text style={[styles.codeText, { color: palette.primary }]}>WPZCPA120DBM</Text><Icon name="share-social" size={21} color={palette.primary} /><Icon name="copy" size={19} color={palette.primary} /></View></View>{message ? <Text style={[styles.statusText, { color: palette.success }]}>{message}</Text> : null}
      </ScrollView>
    </View>
  );
}

export function RankingScreen({ palette, onBack }: { palette: ThemeColors; onBack: () => void }) {
  return <LeaderboardScreen palette={palette} onBack={onBack} />;
}

export function AuthScreen({ palette, onBack, onComplete }: { palette: ThemeColors; onBack: () => void; onComplete: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const { googleLogin } = useAuth();

  const handleGoogleLogin = async () => {
    try {
      await googleLogin();
      onComplete();
    } catch (e: any) {
      console.error(e);
      alert(e.message || 'Login failed');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScrollView contentContainerStyle={styles.authContainer}>
        {onBack && <Pressable onPress={onBack} style={styles.authBack}><Icon name="chevron-back" size={25} color={palette.foreground} /></Pressable>}
        <Logo palette={palette} />
        <Text style={[styles.authTitle, { color: palette.foreground }]}>{mode === 'login' ? 'Welcome back' : 'Join the live side'}</Text>
        <Text style={[styles.authCopy, { color: palette.mutedText }]}>{mode === 'login' ? 'Sign in to pick up where you left off.' : 'Create your profile and find your people.'}</Text>
        <View style={[styles.authInput, { backgroundColor: palette.card, borderColor: palette.border }]}><Icon name="mail-outline" size={18} color={palette.mutedForeground} /><TextInput placeholder="Phone number or email" placeholderTextColor={palette.mutedForeground} style={[styles.authInputText, { color: palette.foreground }]} /></View>
        <Pressable onPress={() => alert('Please use Google Sign-in for now.')} style={[styles.authPrimary, { backgroundColor: palette.primary }]}><Text style={styles.authPrimaryText}>{mode === 'login' ? 'Continue' : 'Create account'}</Text><Icon name="arrow-forward" size={18} color="#fff" /></Pressable>
        <View style={styles.orRow}><View style={[styles.orLine, { backgroundColor: palette.border }]} /><Text style={[styles.orText, { color: palette.mutedForeground }]}>or continue with</Text><View style={[styles.orLine, { backgroundColor: palette.border }]} /></View>
        <View style={styles.socialRow}>
          <Pressable onPress={handleGoogleLogin} style={[styles.socialButton, { backgroundColor: palette.card, borderColor: palette.border }]}><Icon name="logo-google" size={20} color="#e94f5f" /><Text style={[styles.socialText, { color: palette.foreground }]}>Google</Text></Pressable>
          <Pressable onPress={() => alert('Apple sign-in is not implemented yet.')} style={[styles.socialButton, { backgroundColor: palette.card, borderColor: palette.border }]}><Icon name="logo-apple" size={20} color={palette.foreground} /><Text style={[styles.socialText, { color: palette.foreground }]}>Apple</Text></Pressable>
        </View>
        <Pressable onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}><Text style={[styles.switchAuth, { color: palette.primary }]}>{mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}</Text></Pressable>
      </ScrollView>
    </View>
  );
}

export function SetupScreen({ palette, onBack, onDone }: { palette: ThemeColors; onBack: () => void; onDone: () => void }) {
  const { user, completeProfile, uploadAvatar, uploadCover } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [gender, setGender] = useState(user?.gender || 'Woman');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(user?.coverUrl || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const pickAvatarImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setAvatarUri(result.assets[0].uri);
      }
    } catch (e) {}
  };

  const pickCoverImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 8],
        quality: 0.7,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setCoverUri(result.assets[0].uri);
      }
    } catch (e) {}
  };

  const handleSave = async () => {
    if (displayName.trim().length < 3) {
      setError('Display name must be at least 3 characters');
      return;
    }
    if (username.trim().length < 3 || username.trim().length > 20 || !/^[a-z0-9_]+$/.test(username.trim())) {
      setError('Username must be 3-20 chars: lowercase, numbers, and underscores only');
      return;
    }
    try {
      setLoading(true);
      setError('');
      if (coverUri && coverUri !== user?.coverUrl) {
        await uploadCover(coverUri);
      }
      if (avatarUri) {
        await uploadAvatar(avatarUri);
      }
      await completeProfile({
        username: username.trim(),
        displayName: displayName.trim(),
        gender,
        bio: bio.trim(),
      });
      onDone();
    } catch (err: any) {
      setError(err?.message || 'Failed to save profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Header title="Profile Setup" palette={palette} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 112 }}>
        <Text style={[styles.setupEyebrow, { color: palette.primary }]}>MAKE IT YOURS</Text>
        <Text style={[styles.setupTitle, { color: palette.foreground }]}>Customize your profile.</Text>
        <Text style={[styles.authCopy, { color: palette.mutedText }]}>Update your cover banner, avatar, and personal details.</Text>

        {/* Cover Photo & Avatar Preview */}
        <View style={styles.coverPreviewContainer}>
          <Pressable onPress={pickCoverImage} style={styles.coverImagePressable}>
            {coverUri || user?.coverUrl ? (
              <Image source={{ uri: coverUri || user?.coverUrl }} style={styles.coverImage} />
            ) : (
              <LinearGradient colors={['#251b44', '#15102c']} style={styles.coverPlaceholder}>
                <Icon name="image-outline" size={28} color="rgba(255,255,255,0.6)" />
                <Text style={styles.coverPlaceholderText}>Tap to add Cover Photo</Text>
              </LinearGradient>
            )}
            <View style={styles.coverBadge}>
              <Icon name="camera" size={13} color="#fff" />
              <Text style={styles.coverBadgeText}>Change Cover</Text>
            </View>
          </Pressable>

          <View style={styles.setupAvatar}>
            <Avatar uri={avatarUri || user?.avatarUrl} size={88} ring />
            <Pressable onPress={pickAvatarImage} style={[styles.cameraButton, { backgroundColor: palette.primary }]}>
              <Icon name="camera" size={15} color="#fff" />
            </Pressable>
          </View>
        </View>

        {error ? <Text style={{ color: palette.destructive, marginBottom: 14 }}>{error}</Text> : null}

        <Text style={[styles.inputLabel, { color: palette.foreground }]}>Username</Text>
        <View style={[styles.authInput, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Icon name="at" size={18} color={palette.mutedForeground} />
          <TextInput
            value={username}
            onChangeText={setUsername}
            placeholder="Your username"
            placeholderTextColor={palette.mutedForeground}
            style={[styles.authInputText, { color: palette.foreground }]}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <Text style={[styles.inputLabel, { color: palette.foreground }]}>Display Name</Text>
        <View style={[styles.authInput, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Icon name="person-outline" size={18} color={palette.mutedForeground} />
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Your display name"
            placeholderTextColor={palette.mutedForeground}
            style={[styles.authInputText, { color: palette.foreground }]}
          />
        </View>

        <Text style={[styles.inputLabel, { color: palette.foreground }]}>Bio / Status</Text>
        <View style={[styles.authInput, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Icon name="create-outline" size={18} color={palette.mutedForeground} />
          <TextInput
            value={bio}
            onChangeText={setBio}
            placeholder="Write a brief bio..."
            placeholderTextColor={palette.mutedForeground}
            style={[styles.authInputText, { color: palette.foreground }]}
          />
        </View>

        <Text style={[styles.inputLabel, { color: palette.foreground }]}>Gender</Text>
        <View style={styles.genderRow}>
          {['Woman', 'Man', 'Prefer not to say'].map((item) => (
            <Pressable
              key={item}
              onPress={() => setGender(item)}
              style={[styles.genderChip, { backgroundColor: gender === item ? palette.primary : palette.secondary }]}
            >
              <Text style={[styles.genderText, { color: gender === item ? '#fff' : palette.mutedText }]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={handleSave}
          disabled={loading}
          style={[styles.authPrimary, { backgroundColor: palette.primary, opacity: loading ? 0.7 : 1 }]}
        >
          <Text style={styles.authPrimaryText}>Save profile</Text>
          <Icon name="checkmark" size={18} color="#fff" />
        </Pressable>
      </ScrollView>
    </View>
  );
}



const comparePkGifters = (a: any, b: any) => {
  const aId = String(a.userId);
  const bId = String(b.userId);
  return b.totalCoins - a.totalCoins || (aId < bId ? -1 : aId > bId ? 1 : 0);
};

type GiftDestination = {
  broadcastId: string; recipientName: string; expectedRecipientId: string;
  expectedBattleId: string | null; expectedLegacyPkStartedAt: string | null;
};

export function LiveRoom({ palette, mode, onClose, broadcastId, channelName, isBroadcaster = false }: { palette: ThemeColors; mode: RoomMode; onClose: () => void; broadcastId?: string; channelName?: string; isBroadcaster?: boolean }) {
  const insets = useSafeAreaInsets();
  const coins = useStreamStore((state) => state.coins);
  const pkSession = useStreamStore((state) => state.pkSession);
  const setPkSession = useStreamStore((state) => state.setPkSession);
  const incomingPkInvite = useStreamStore((state) => state.incomingPkInvite);
  const setIncomingPkInvite = useStreamStore((state) => state.setIncomingPkInvite);
  const updatePkBattleScores = useStreamStore((state) => state.updatePkBattleScores);
  const clearPkBattle = useStreamStore((state) => state.clearPkBattle);
  const pkTopGifters = useStreamStore((state) => state.pkTopGifters);
  const setPkTopGifters = useStreamStore((state) => state.setPkTopGifters);
  const following = useStreamStore((state) => state.following);
  const toggleFollowing = useStreamStore((state) => state.toggleFollowing);
  const [giftOpen, setGiftOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [pkInviteSheetOpen, setPkInviteSheetOpen] = useState(false);
  const [endingPk, setEndingPk] = useState(false);
  const endingPkRef = useRef(false);
  const [outgoingPkInvite, setOutgoingPkInvite] = useState<any>(null);
  const [activeGiftsList, setActiveGiftsList] = useState<any[]>([]);
  const [selectedGift, setSelectedGift] = useState<any>(null);
  const [receivedGift, setReceivedGift] = useState<any>(null);
  const [giftSending, setGiftSending] = useState(false);
  const [giftPending, setGiftPending] = useState(false);
  const [giftDestination, setGiftDestination] = useState<GiftDestination | null>(null);
  const giftInFlight = useRef(false);
  const giftRequest = useRef<(GiftDestination & { gift: any; requestId: string }) | null>(null);
  const recoverPkStateRef = useRef<(() => Promise<void>) | null>(null);
  const [showGift, setShowGift] = useState(false);
  const [muted, setMuted] = useState(false);
  
  const [entryEffects, setEntryEffects] = useState<any[]>([]);
  const [levelUpEvents, setLevelUpEvents] = useState<any[]>([]);
  const [storeItems, setStoreItems] = useState<any[]>([]);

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
          setActiveGiftsList(mapped);
          setSelectedGift(mapped[0]);
        }
      })
      .catch(console.error);

    getStoreItems().then((items) => {
      if (items) setStoreItems(items);
    }).catch(console.error);
  }, []);
  const [chatFeed, setChatFeed] = useState<any[]>([]);
  const [viewerCount, setViewerCount] = useState(0);
  const [chatMessage, setChatMessage] = useState('');
  const [broadcastDetails, setBroadcastDetails] = useState<any>(null);
  const [duration, setDuration] = useState(0);
  const cameraRef = useRef<AgoraVideoViewRef>(null);
  const { user } = useAuth();
  
  const pulse = useMemo(() => new Animated.Value(1), []);
  React.useEffect(() => { Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1.08, duration: 900, useNativeDriver: true }), Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true })])).start(); }, [pulse]);
  
  React.useEffect(() => {
    if (!broadcastId) return;
    let isMounted = true;

    const idOf = (value: any) => (value?._id || value || '').toString();
    const restorePkSnapshot = (snapshot: any) => {
      if (!isMounted || !snapshot?.pk) return;
      const pk = snapshot.pk;
      const battle = snapshot.battle;
      const battleId = idOf(pk.battleId || battle?._id) || undefined;
      const revision = Number(pk.revision ?? battle?.revision ?? 0);
      const current = useStreamStore.getState().pkSession;
      if (current?.battleId === battleId && revision < (current.revision ?? 0)) return;

      const broadcast = snapshot.broadcast || null;
      const localBroadcastId = idOf(snapshot.broadcastId || broadcast?._id || broadcastId);
      const opponentBroadcastId = idOf(pk.opponentBroadcastId ||
        (idOf(battle?.broadcastA) === localBroadcastId ? battle?.broadcastB : battle?.broadcastA));
      const hostAUser = battle?.hostA || (pk.pkRole === 'hostA' ? broadcast?.broadcaster : pk.opponentUserId) || null;
      const hostBUser = battle?.hostB || (pk.pkRole === 'hostB' ? broadcast?.broadcaster : pk.opponentUserId) || null;
      const broadcastIdA = idOf(battle?.broadcastA) || (pk.pkRole === 'hostA' ? localBroadcastId : opponentBroadcastId);
      const broadcastIdB = idOf(battle?.broadcastB) || (pk.pkRole === 'hostB' ? localBroadcastId : opponentBroadcastId);

      if (pk.status === 'invited') {
        if (isBroadcaster && pk.pkRole === 'hostB') {
          setPkSession(null);
          setIncomingPkInvite({
            battleId,
            revision,
            serverTime: snapshot.serverTime,
            fromBroadcast: pk.opponentBroadcastId,
            toBroadcast: broadcast,
            fromUser: battle?.hostA || pk.opponentUserId,
            toUser: broadcast?.broadcaster,
            durationSeconds: 600,
            expiresAt: pk.inviteExpiresAt,
          });
        } else if (isBroadcaster && pk.pkRole === 'hostA') {
          setIncomingPkInvite(null);
          setPkSession(null);
          setOutgoingPkInvite({
            battleId, revision, expiresAt: pk.inviteExpiresAt, serverTime: snapshot.serverTime,
            opponentBroadcastId, opponentName: battle?.hostB?.displayName || battle?.hostB?.username,
          });
        }
        return;
      }

      if (pk.status === 'active' || pk.status === 'ended') {
        setOutgoingPkInvite(null);
        setIncomingPkInvite(null);
        setPkSession({
          status: pk.status,
          battleId,
          revision,
          broadcastIdA,
          broadcastIdB,
          hostAUser,
          hostBUser,
          startedAt: pk.startedAt || battle?.startedAt || null,
          endsAt: pk.endsAt || battle?.endsAt || null,
          durationSeconds: pk.durationSeconds || battle?.durationSeconds || 600,
          scores: pk.scores || battle?.scores || { hostA: 0, hostB: 0 },
          winnerId: pk.winnerId || battle?.winnerId || null,
          result: pk.result || battle?.result || null,
          reason: pk.endReason || battle?.endReason || undefined,
          rewardStatus: battle?.rewardStatus ?? null,
          hostConnections: snapshot.hostConnections || [],
          topGifters: pk.topGifters || battle?.topGifters || [],
        });
        const gifters = pk.topGifters || battle?.topGifters;
        if (Array.isArray(gifters)) {
          setPkTopGifters({
            hostA: gifters.filter((g: any) => g.side === 'hostA').sort(comparePkGifters).slice(0, 3),
            hostB: gifters.filter((g: any) => g.side === 'hostB').sort(comparePkGifters).slice(0, 3),
          });
        }
        return;
      }

      if (current && (current.battleId === battleId || current.broadcastIdA === localBroadcastId || current.broadcastIdB === localBroadcastId)) {
        setPkSession(null);
        setPkTopGifters(null);
      }
      setOutgoingPkInvite(null);
      const incoming = useStreamStore.getState().incomingPkInvite;
      if (incoming && idOf(incoming.toBroadcast) === localBroadcastId) setIncomingPkInvite(null);
    };

    const recoverPkState = async () => {
      const snapshot = await getPkStatus(broadcastId);
      restorePkSnapshot(snapshot);
    };
    recoverPkStateRef.current = recoverPkState;

    getBroadcastById(broadcastId).then(data => {
      if (isMounted && data) setBroadcastDetails(data);
    }).catch(console.error);
    recoverPkState().catch(console.error);
    
    let durationTimer = setInterval(() => {
      setDuration(d => d + 1);
    }, 1000);
    
    const handleViewerCount = (count: number) => setViewerCount(count);
    const handleNewMessage = (msg: any) => {
      setChatFeed(prev => [...prev, { sender: msg.sender || { displayName: 'User', currentLevel: 1 }, text: msg.text }].slice(-12));
    };
    const handleBroadcastEnded = (data?: any) => {
      Keyboard.dismiss();
      AsyncStorage.removeItem('active-broadcast').catch(() => {});
      const msg =
        data?.reason === 'admin_forced'
          ? 'This broadcast was ended by administration'
          : 'The live broadcast has ended';
      Alert.alert('Notice', msg, [{ text: 'OK' }]);
      onClose();
    };
    const handlePkHostConnection = (event: any) => {
      const current = useStreamStore.getState().pkSession;
      if (!current || current.status !== 'active' || current.battleId !== event.battleId ||
          ![current.broadcastIdA, current.broadcastIdB].includes(event.broadcastId)) return;
      setPkSession(previous => previous ? { ...previous, hostConnections: [
        ...(previous.hostConnections || []).filter(host => host.broadcastId !== event.broadcastId),
        { broadcastId: event.broadcastId, status: event.status, reconnectDeadline: event.reconnectDeadline || null },
      ] } : previous);
    };
    const handlePkRewardStatus = (event: any) => {
      const current = useStreamStore.getState().pkSession;
      if (current?.battleId === event.battleId && current.status === 'ended') {
        setPkSession(previous => previous ? { ...previous, rewardStatus: event.rewardStatus } : previous);
      }
    };
    const handleBroadcasterDisconnected = () => {
      setChatFeed(prev => [...prev, { sender: { displayName: 'System' }, text: 'Broadcaster disconnected...' }].slice(-12));
    };
    const handleBroadcasterReconnected = () => {
      setChatFeed(prev => [...prev, { sender: { displayName: 'System' }, text: 'Broadcaster reconnected!' }].slice(-12));
    };
    const handleGiftReceived = (data: any) => {
      if (data?.broadcastId !== broadcastId) return;
      setReceivedGift(data.gift);
      setShowGift(true);
      setTimeout(() => setShowGift(false), 1600);
    };
    const handleEntryEffect = (data: any) => {
      setEntryEffects(prev => [...prev, data]);
      setTimeout(() => setEntryEffects(prev => prev.filter(e => e !== data)), 4000);
    };
    const handleLevelUp = (data: any) => {
      setLevelUpEvents(prev => [...prev, data]);
      setTimeout(() => setLevelUpEvents(prev => prev.filter(e => e !== data)), 4000);
    };

    const handlePkInviteReceived = (data: any) => {
      if (isBroadcaster && idOf(data?.toBroadcast) === broadcastId) {
        setIncomingPkInvite(data);
      }
    };
    const handlePkDeclined = () => {
      if (isBroadcaster) {
        Alert.alert('PK Battle', 'The invited broadcaster declined your challenge.');
      }
    };
    const handlePkStarted = (data: any) => {
      const eventBroadcastA = idOf(data.broadcastA?._id || data.broadcastIdA);
      const eventBroadcastB = idOf(data.broadcastB?._id || data.broadcastIdB);
      if (eventBroadcastA !== broadcastId && eventBroadcastB !== broadcastId) return;
      const currentSession = useStreamStore.getState().pkSession;
      if (currentSession?.battleId === data?.battleId && data?.revision !== undefined &&
          data.revision <= (currentSession.revision ?? 0)) return;
      if (currentSession?.battleId === data?.battleId && data?.revision !== undefined &&
          data.revision > (currentSession.revision ?? 0) + 1) {
        recoverPkState().catch(console.error);
        return;
      }
      if (currentSession?.battleId && data?.battleId && currentSession.battleId !== data.battleId) {
        const currentStartedAt = currentSession.startedAt ? new Date(currentSession.startedAt).getTime() : 0;
        const incomingStartedAt = data.startedAt ? new Date(data.startedAt).getTime() : 0;
        if (currentStartedAt && incomingStartedAt && incomingStartedAt <= currentStartedAt) return;
      }
      const bIdA = (data.broadcastA?._id || data.broadcastIdA || '').toString();
      const bIdB = (data.broadcastB?._id || data.broadcastIdB || '').toString();
      const hostA = data.hostA || data.broadcastA?.broadcaster || null;
      const hostB = data.hostB || data.broadcastB?.broadcaster || null;

      setPkSession({
        status: 'active',
        battleId: data.battleId,
        revision: data.revision,
        broadcastIdA: bIdA,
        broadcastIdB: bIdB,
        hostAUser: hostA,
        hostBUser: hostB,
        scores: data.scores || { hostA: 0, hostB: 0 },
        startedAt: data.startedAt || new Date().toISOString(),
        endsAt: data.endsAt || null,
        durationSeconds: data.durationSeconds || 600,
        winnerId: null,
        result: null,
      });
      setOutgoingPkInvite(null);
      setIncomingPkInvite(null);
      if (data.scores) {
        updatePkBattleScores(data.scores);
      }
    };
    const handlePkScoreUpdated = (data: any) => {
      const currentSession = useStreamStore.getState().pkSession;
      if (!data?.scores || data.battleId !== currentSession?.battleId) {
        if (data?.battleId) recoverPkState().catch(console.error);
        return;
      }
      if (data.revision !== undefined && data.revision < (currentSession?.revision ?? 0)) return;
      if (data.revision !== undefined && data.revision > (currentSession?.revision ?? 0) + 1) {
        recoverPkState().catch(console.error);
        return;
      }
      updatePkBattleScores(data.scores, data.revision);
    };
    const handlePkTopGiftersUpdated = (data: any) => {
      const currentSession = useStreamStore.getState().pkSession;
      if (data?.battleId !== currentSession?.battleId) {
        if (data?.battleId) recoverPkState().catch(console.error);
        return;
      }
      if (data?.revision !== undefined && data.revision < (currentSession?.revision ?? 0)) return;
      if (data?.revision !== undefined && data.revision > (currentSession?.revision ?? 0) + 1) {
        recoverPkState().catch(console.error);
        return;
      }
      setPkTopGifters(data);
    };
    const handlePkEnded = (data: any) => {
      const currentSession = useStreamStore.getState().pkSession;
      if (currentSession?.battleId && data?.battleId && data.battleId !== currentSession.battleId) return;
      if (data?.revision !== undefined && data.revision < (currentSession?.revision ?? 0)) return;
      if (!currentSession || (data?.revision !== undefined && data.revision > (currentSession.revision ?? 0) + 1)) {
        recoverPkState().catch(console.error);
        return;
      }
      setPkSession((prev: any) =>
        prev
          ? {
              ...prev,
              status: 'ended',
              revision: data.revision ?? prev.revision,
              winnerId: data.winnerId,
              result: data.result,
              scores: data.scores || prev.scores,
              reason: data.reason,
              rewardStatus: data.rewardStatus,
              bonusDiamonds: data.bonusDiamonds,
              streakMilestone: data.streakMilestone,
              winnerNewStreak: data.winnerNewStreak,
              topGifters: data.topGifters,
            }
          : {
              status: 'ended',
              battleId: data.battleId,
              revision: data.revision,
              broadcastIdA: (data.broadcastIdA || '').toString(),
              broadcastIdB: (data.broadcastIdB || '').toString(),
              hostAUser: data.hostAUser || null,
              hostBUser: data.hostBUser || null,
              winnerId: data.winnerId,
              result: data.result,
              scores: data.scores || { hostA: 0, hostB: 0 },
              reason: data.reason,
              rewardStatus: data.rewardStatus,
              bonusDiamonds: data.bonusDiamonds,
              streakMilestone: data.streakMilestone,
              winnerNewStreak: data.winnerNewStreak,
              topGifters: data.topGifters,
              durationSeconds: 600,
              startedAt: null,
              endsAt: null,
            }
      );
    };

    const handlePkInvitationClosed = (data: any) => {
      const pendingInvite = useStreamStore.getState().incomingPkInvite;
      if (data?.battleId && pendingInvite?.battleId && data.battleId !== pendingInvite.battleId &&
          data.battleId !== useStreamStore.getState().pkSession?.battleId) return;
      if (idOf(data?.broadcastA) !== broadcastId && idOf(data?.broadcastB) !== broadcastId) return;
      if (pendingInvite && idOf(pendingInvite.toBroadcast) === broadcastId) setIncomingPkInvite(null);
      if (data?.status === 'declined' && isBroadcaster && String(data?.hostA) === String(user?._id)) {
        Alert.alert('PK Battle', 'The invited broadcaster declined your challenge.');
      }
      recoverPkState().catch(console.error);
    };

    let lastJoinedSocketId: string | null = null;
    let recoveryInFlight: Promise<void> | null = null;
    const joinAndRecover = async (socketId?: string | null) => {
      if (!isMounted || !socketService.isConnected()) return;
      const activeSocketId = socketId || socketService.getSocketId();
      if (activeSocketId && lastJoinedSocketId !== activeSocketId) {
        lastJoinedSocketId = activeSocketId;
        await socketService.joinRoom(broadcastId);
      }
      if (recoveryInFlight) return recoveryInFlight;
      recoveryInFlight = recoverPkState().catch((error) => {
        console.error(error);
      }).finally(() => {
        recoveryInFlight = null;
      });
      return recoveryInFlight;
    };
    const handleSocketConnect = (connection: any) => {
      void joinAndRecover(connection?.id).catch(console.error);
    };
    const handleAppState = (state: string) => {
      if (state !== 'active') return;
      if (socketService.isConnected()) void joinAndRecover(socketService.getSocketId());
      else socketService.connect().then(() => joinAndRecover(socketService.getSocketId())).catch(console.error);
    };

    socketService.on('connect', handleSocketConnect);
    socketService.on('viewerCount', handleViewerCount);
    socketService.on('newMessage', handleNewMessage);
    socketService.on('broadcastEnded', handleBroadcastEnded);
    socketService.on('pkHostConnection', handlePkHostConnection);
    socketService.on('pkRewardStatus', handlePkRewardStatus);
    socketService.on('broadcasterDisconnected', handleBroadcasterDisconnected);
    socketService.on('broadcasterReconnected', handleBroadcasterReconnected);
    socketService.on('giftReceived', handleGiftReceived);
    socketService.on('userEntryEffect', handleEntryEffect);
    socketService.on('levelUp', handleLevelUp);
    socketService.on('pkInviteReceived', handlePkInviteReceived);
    socketService.on('pkDeclined', handlePkDeclined);
    socketService.on('pkInvitationClosed', handlePkInvitationClosed);
    socketService.on('pkStarted', handlePkStarted);
    socketService.on('pkScoreUpdated', handlePkScoreUpdated);
    socketService.on('pkTopGiftersUpdated', handlePkTopGiftersUpdated);
    socketService.on('pkEnded', handlePkEnded);
    const appStateSubscription = AppState.addEventListener('change', handleAppState);

    socketService.connect().then(() => joinAndRecover(socketService.getSocketId())).catch(console.error);

    let heartbeatTimer: any;
    if (isBroadcaster) {
      heartbeatTimer = setInterval(() => {
        sendHeartbeat(broadcastId).catch(console.error);
      }, 30000);
    }

    return () => {
      isMounted = false;
      if (recoverPkStateRef.current === recoverPkState) recoverPkStateRef.current = null;
      appStateSubscription.remove();
      if (broadcastId) socketService.leaveRoom(broadcastId);
      
      socketService.off('connect', handleSocketConnect);
      socketService.off('viewerCount', handleViewerCount);
      socketService.off('newMessage', handleNewMessage);
      socketService.off('broadcastEnded', handleBroadcastEnded);
      socketService.off('pkHostConnection', handlePkHostConnection);
      socketService.off('pkRewardStatus', handlePkRewardStatus);
      socketService.off('broadcasterDisconnected', handleBroadcasterDisconnected);
      socketService.off('broadcasterReconnected', handleBroadcasterReconnected);
      socketService.off('giftReceived', handleGiftReceived);
      socketService.off('userEntryEffect', handleEntryEffect);
      socketService.off('levelUp', handleLevelUp);
      socketService.off('pkInviteReceived', handlePkInviteReceived);
      socketService.off('pkDeclined', handlePkDeclined);
      socketService.off('pkInvitationClosed', handlePkInvitationClosed);
      socketService.off('pkStarted', handlePkStarted);
      socketService.off('pkScoreUpdated', handlePkScoreUpdated);
      socketService.off('pkTopGiftersUpdated', handlePkTopGiftersUpdated);
      socketService.off('pkEnded', handlePkEnded);
      clearPkBattle();

      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (durationTimer) clearInterval(durationTimer);
    };
  }, [broadcastId, isBroadcaster, onClose]);

  const handleClose = () => {
    Keyboard.dismiss();
    if (isBroadcaster) {
      Alert.alert(
        'End Broadcast',
        'Are you sure you want to end your live broadcast?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'End', 
            style: 'destructive',
            onPress: () => {
              if (broadcastId) {
                endBroadcast(broadcastId)
                  .then(() => AsyncStorage.removeItem('active-broadcast'))
                  .catch(console.error);
              }
              onClose();
            }
          }
        ]
      );
    } else {
      onClose();
    }
  };

  const handleMute = () => {
    const newMuted = !muted;
    setMuted(newMuted);
    cameraRef.current?.muteAudio(newMuted);
  };
  
  const formatDuration = `${String(Math.floor(duration / 60)).padStart(2, '0')}:${String(duration % 60).padStart(2, '0')}`;
  const activePkSession = pkSession?.status === 'active' ? pkSession : null;
  const broadcastRecipient = String(broadcastDetails?._id ?? '') === broadcastId
    ? broadcastDetails?.broadcaster : null;
  const giftPkSession = activePkSession &&
    (activePkSession.broadcastIdA === broadcastId || activePkSession.broadcastIdB === broadcastId)
    ? activePkSession : null;
  const resolveGiftDestination = (targetId = broadcastId): GiftDestination | null => {
    if (!targetId) return null;
    const targetSide = giftPkSession?.broadcastIdA === targetId ? 'hostA'
      : giftPkSession?.broadcastIdB === targetId ? 'hostB' : null;
    const recipient = targetSide ? (targetSide === 'hostA' ? giftPkSession?.hostAUser : giftPkSession?.hostBUser)
      : targetId === broadcastId ? broadcastRecipient : null;
    const recipientId = recipient?._id?.toString();
    const recipientName = recipient?.displayName || recipient?.username;
    if (!recipientId || !recipientName || recipientId === user?._id) return null;
    return { broadcastId: targetId, recipientName, expectedRecipientId: recipientId,
      expectedBattleId: targetSide ? giftPkSession?.battleId ?? null : null,
      expectedLegacyPkStartedAt: targetSide && !giftPkSession?.battleId ? giftPkSession?.startedAt ?? null : null };
  };
  const openGiftTray = (targetId?: string) => {
    if (giftRequest.current) {
      setGiftOpen(true);
      return;
    }
    const destination = resolveGiftDestination(targetId);
    if (!destination) {
      Alert.alert('Gift unavailable', 'The recipient is still loading.');
      return;
    }
    setGiftDestination(destination);
    setGiftOpen(true);
  };
  const sendSelectedGift = async () => {
    if (giftInFlight.current) return;
    let request = giftRequest.current;
    if (!request) {
      if (!giftDestination || !selectedGift?.id) return;
      const currentGiftDestination = resolveGiftDestination(giftDestination.broadcastId);
      if (!currentGiftDestination ||
          giftDestination.broadcastId !== currentGiftDestination.broadcastId ||
          giftDestination.expectedRecipientId !== currentGiftDestination.expectedRecipientId ||
          giftDestination.expectedBattleId !== currentGiftDestination.expectedBattleId ||
          giftDestination.expectedLegacyPkStartedAt !== currentGiftDestination.expectedLegacyPkStartedAt) {
        setGiftOpen(false);
        setGiftDestination(null);
        void recoverPkStateRef.current?.().catch(console.error);
        Alert.alert('Gift not sent', 'The recipient or PK round changed. Review the gift tray again.');
        return;
      }
      if (coins < selectedGift.price) {
        Alert.alert('Gift not sent', 'Insufficient coins.');
        return;
      }
      request = {
        ...giftDestination,
        gift: { id: selectedGift.id, price: selectedGift.price, count: 1 },
        requestId: socketService.createRequestId(),
      };
      giftRequest.current = request;
    }
    giftInFlight.current = true;
    setGiftSending(true);
    try {
      const result = await socketService.sendGift(request.broadcastId, request.gift, {
        requestId: request.requestId,
        expectedRecipientId: request.expectedRecipientId,
        expectedBattleId: request.expectedBattleId,
        expectedLegacyPkStartedAt: request.expectedLegacyPkStartedAt,
      });
      if (result.status === 'sent') {
        giftRequest.current = null;
        setGiftPending(false);
        setGiftDestination(null);
        setGiftOpen(false);
      } else if (result.status === 'error') {
        giftRequest.current = null;
        setGiftPending(false);
        setGiftDestination(null);
        setGiftOpen(false);
        void recoverPkStateRef.current?.().catch(console.error);
        Alert.alert('Gift not sent', result.message || 'Review the recipient and PK state before sending again.');
      } else {
        setGiftPending(true);
        Alert.alert('Gift status pending', 'Retry the same gift to check its status.');
      }
    } catch {
      setGiftPending(true);
      Alert.alert('Gift status pending', 'Retry the same gift to check its status.');
    } finally {
      giftInFlight.current = false;
      setGiftSending(false);
    }
  };
  const sendMessage = () => {
    if (broadcastId && chatMessage.trim()) {
      socketService.sendMessage(broadcastId, chatMessage);
      setChatMessage('');
    }
  };
  const shareRoom = () => { Share.share({ message: `Join me in StreamZone live: ${channelName || 'StreamZone'}` }); };
  if (mode === 'voice' && broadcastId) return <VoiceRoomScreen roomId={broadcastId} palette={palette} onClose={onClose} />;
  if (mode === 'pk' && !broadcastId) return <SafeAreaView style={{ flex: 1, backgroundColor: palette.background, padding: 20 }}>
    <Text style={{ color: '#fff', marginBottom: 12 }}>Choose a live battle from Explore.</Text>
    <PillButton label="Back" onPress={onClose} palette={palette} />
  </SafeAreaView>;
  return (
    <View style={{ flex: 1, backgroundColor: '#17071d' }}>
      <StatusBar style="light" />
      {/* Video / Background Layer: single stream or dual-stream PK */}
        <View style={StyleSheet.absoluteFill}>
          {broadcastId && (channelName || broadcastDetails?.channelName) ? (
            <AgoraVideoView
              ref={cameraRef}
              broadcastId={broadcastId}
              channelName={channelName || broadcastDetails?.channelName}
              isBroadcaster={isBroadcaster}
              pkMode={!!activePkSession}
              pkBattleId={activePkSession?.battleId}
              secondaryBroadcastId={
                activePkSession
                  ? broadcastId === activePkSession.broadcastIdA
                    ? activePkSession.broadcastIdB
                    : activePkSession.broadcastIdA
                  : undefined
              }
              isHostA={activePkSession ? broadcastId === activePkSession.broadcastIdA : true}
              hostAName={activePkSession?.hostAUser?.displayName || activePkSession?.hostAUser?.username || 'Host A'}
              hostBName={activePkSession?.hostBUser?.displayName || activePkSession?.hostBUser?.username || 'Host B'}
              hostAAvatar={activePkSession?.hostAUser?.avatarUrl}
              hostBAvatar={activePkSession?.hostBUser?.avatarUrl}
            />
          ) : (
            <LinearGradient colors={['#190826', '#0d0314']} style={[styles.roomImage, { justifyContent: 'center', alignItems: 'center' }]}>
              <Avatar uri={broadcastDetails?.broadcaster?.avatarUrl || user?.avatarUrl} size={70} ring />
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', marginTop: 12 }}>
                {broadcastDetails?.title || 'Live Broadcast'}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 4 }}>
                Connecting to video stream...
              </Text>
            </LinearGradient>
          )}
          {/* Overlay gradient so UI is legible (only when not in PK battle) */}
          {!pkSession && (
            <LinearGradient colors={['rgba(16,3,24,0.3)', 'transparent', 'rgba(17,5,27,0.8)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
          )}
        </View>

      {/* PK Battle Overlay (timer, scores, tug-of-war, contributors, victory/punishment effects) */}
      {pkSession && (pkSession.status === 'active' || pkSession.status === 'ended') && (
        <PKBattleOverlay
          pkSession={pkSession}
          topOffset={insets.top + 56}
          ending={endingPk}
          isBroadcaster={isBroadcaster}
          currentBroadcastId={broadcastId}
          palette={palette}
          topGifters={pkTopGifters}
          onGift={side => openGiftTray(side === 'hostA' ? pkSession.broadcastIdA : pkSession.broadcastIdB)}
          onNewBattle={isBroadcaster ? () => { clearPkBattle(); setPkInviteSheetOpen(true); } : undefined}
          onEndEarly={async () => {
            if (!broadcastId || endingPkRef.current) return;
            endingPkRef.current = true; setEndingPk(true);
            try { await socketService.endPkEarly(broadcastId, pkSession.battleId); }
            catch (error: any) { Alert.alert('PK Battle', error?.message || 'Could not end the battle.'); }
            finally { endingPkRef.current = false; setEndingPk(false); }
          }}
          onDismissWinner={() => clearPkBattle()}
        />
      )}
      <View style={[styles.roomTop, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={handleClose} style={styles.roomClose}>
          <Icon name="chevron-back" size={25} color="#fff" />
        </Pressable>
        <Avatar uri={broadcastDetails?.broadcaster?.avatarUrl} size={40} ring />
        <View style={{ flex: 1, paddingLeft: 4 }}>
          <Text style={styles.roomHost} numberOfLines={1}>{broadcastDetails?.broadcaster?.displayName || broadcastDetails?.broadcaster?.username || channelName || 'Broadcaster'}</Text>
          <Text style={styles.roomHostMeta} numberOfLines={1}>{broadcastDetails?.title || 'Live'} • {formatDuration}</Text>
        </View>
        <View style={[styles.viewerStack, { backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, marginRight: 8, flexDirection: 'row', alignItems: 'center' }]}>
          <Icon name="people" size={14} color="#fff" style={{ marginRight: 4 }} />
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{viewerCount}</Text>
        </View>
        {isBroadcaster && (!pkSession || pkSession.status === 'invited') && (
          <Pressable
            onPress={() => setPkInviteSheetOpen(true)}
            style={[styles.roomClose, { backgroundColor: '#f43f5e', width: 'auto', paddingHorizontal: 10, borderRadius: 16, marginRight: 6 }]}
          >
            <Ionicons name="flame" size={15} color="#fff" style={{ marginRight: 2 }} />
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>PK</Text>
          </Pressable>
        )}
        {isBroadcaster && (
          <Pressable onPress={() => cameraRef.current?.switchCamera()} style={styles.roomClose}>
            <Icon name="camera-reverse-outline" size={21} color="#fff" />
          </Pressable>
        )}
        <Pressable onPress={handleClose} style={styles.roomClose}>
          <Icon name="close" size={23} color="#fff" />
        </Pressable>
      </View>
      <View style={styles.roomChat}>
        {/* Entry Effects */}
        {entryEffects.map((eff, index) => {
          const item = storeItems.find((i) => i._id === eff.entryEffectId);
          return (
            <Animated.View key={`entry-${index}`} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(233,184,36,0.2)', padding: 8, borderRadius: 20, marginBottom: 8, alignSelf: 'flex-start' }}>
              {item && item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={{ width: 40, height: 40, marginRight: 8, resizeMode: 'contain' }} />
              ) : (
                <Icon name="car" size={24} color={palette.gold} style={{ marginRight: 8 }} />
              )}
              <Text style={{ color: palette.gold, fontWeight: 'bold', fontSize: 13 }}>{eff.user?.displayName || 'User'} entered the room!</Text>
            </Animated.View>
          );
        })}

        {/* Level Up Events */}
        {levelUpEvents.map((evt, index) => (
          <Animated.View key={`lvl-${index}`} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(244,35,160,0.2)', padding: 8, borderRadius: 20, marginBottom: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: palette.primary }}>
            <Icon name="arrow-up-circle" size={24} color={palette.primary} style={{ marginRight: 8 }} />
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>{evt.userId === user?._id ? 'You' : 'User'} leveled up to {evt.currentLevel?.level || evt.currentLevel}!</Text>
          </Animated.View>
        ))}

        {chatFeed.map((item, index) => {
          const isSystem = item.sender?.displayName === 'System';
          const hasBubble = !!item.sender?.activeChatBubble;
          const levelBadgeUrl = item.sender?.levelBadgeUrl;
          const currentLevel = item.sender?.currentLevel;

          return (
            <View
              key={`${index}`}
              style={[
                styles.roomChatBubble,
                isSystem && { backgroundColor: 'rgba(53,22,73,0.82)' },
                hasBubble && { borderColor: palette.primary, borderWidth: 1, backgroundColor: 'rgba(16,3,24,0.7)' },
                { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }
              ]}
            >
              {!isSystem && levelBadgeUrl ? (
                <Image source={{ uri: levelBadgeUrl }} style={{ width: 16, height: 16, borderRadius: 8, marginRight: 6 }} />
              ) : !isSystem && currentLevel ? (
                <View style={{ backgroundColor: palette.purple, borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1, marginRight: 6 }}>
                  <Text style={{ fontSize: 10, color: '#fff', fontWeight: '800' }}>Lv.{currentLevel}</Text>
                </View>
              ) : null}
              <Text style={[styles.roomChatText, { color: isSystem ? palette.primary : palette.gold, fontWeight: '700', marginRight: 4 }]}>
                {item.sender?.displayName}:
              </Text>
              <Text style={[styles.roomChatText, hasBubble && { color: '#fff' }]}>{item.text}</Text>
            </View>
          );
        })}
      </View>
      {showGift && receivedGift ? (
        <Animated.View style={[styles.giftSent, { transform: [{ scale: pulse }] }]}>
          {receivedGift.imageUrl ? (
            <Image source={{ uri: receivedGift.imageUrl }} style={{ width: 44, height: 44, resizeMode: 'contain' }} />
          ) : (
            <Icon name={(receivedGift.icon || 'gift') as IconName} size={42} color={receivedGift.color || '#f423a0'} />
          )}
          <Text style={styles.giftSentText}>{receivedGift.label || receivedGift.name || 'Gift'} sent</Text>
        </Animated.View>
      ) : null}
      {moreOpen ? <View style={[styles.moreSheet, { backgroundColor: palette.panel }]}><View style={styles.sheetHandle} /><Text style={[styles.sheetTitle, { color: palette.foreground }]}>Room options</Text>{([['flag', 'Report'], ['ban', 'Block'], ['share-social-outline', 'Share']] as const).map(([icon, label]) => <Pressable key={label} onPress={() => { setMoreOpen(false); if (label === 'Share') shareRoom(); }} style={styles.moreItem}><Icon name={icon as IconName} size={20} color={palette.primary} /><Text style={[styles.moreText, { color: palette.foreground }]}>{label}</Text><Icon name="chevron-forward" size={17} color={palette.mutedForeground} /></Pressable>)}</View> : null}
      {giftOpen ? (
        <View style={[styles.giftSheet, { backgroundColor: palette.panel }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.giftSheetHeader}>
            <Text style={[styles.sheetTitle, { color: palette.foreground }]}>Send a gift</Text>
            <Text style={[styles.coinBalance, { color: palette.gold }]}>
              <Icon name="diamond" size={13} color={palette.gold} /> {coins.toLocaleString()}
            </Text>
            <Pressable disabled={giftSending} onPress={() => {
              setGiftOpen(false);
              if (!giftRequest.current) setGiftDestination(null);
            }}>
              <Icon name="close" size={21} color={palette.mutedForeground} />
            </Pressable>
          </View>
          <Text style={[styles.giftLabel, { color: palette.mutedForeground, marginTop: 0, marginBottom: 12 }]}>
            To: {giftPending ? giftRequest.current?.recipientName : giftDestination?.recipientName || 'Loading recipient…'}
          </Text>
          <View style={styles.giftGrid}>
            {activeGiftsList.map((gift) => (
              <Pressable
                key={gift.id}
                disabled={giftSending || giftPending}
                onPress={() => setSelectedGift(gift)}
                style={[
                  styles.giftItem,
                  selectedGift?.id === gift.id && {
                    borderColor: palette.primary,
                    backgroundColor: palette.secondary,
                  },
                ]}
              >
                {gift.imageUrl ? (
                  <Image source={{ uri: gift.imageUrl }} style={{ width: 28, height: 28, resizeMode: 'contain' }} />
                ) : (
                  <Icon name={(gift.icon || 'gift') as IconName} size={27} color={gift.color || '#f423a0'} />
                )}
                <Text style={[styles.giftLabel, { color: palette.mutedText }]} numberOfLines={1}>
                  {gift.label || gift.name}
                </Text>
                <Text style={[styles.giftPrice, { color: palette.gold }]}>{gift.price}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            disabled={giftSending || (!giftPending && (!giftDestination || !selectedGift?.id))}
            onPress={sendSelectedGift}
            style={[styles.fullButton, { backgroundColor: palette.primary, opacity: giftSending || (!giftPending && (!giftDestination || !selectedGift?.id)) ? 0.6 : 1 }]}
          >
            <Text style={styles.fullButtonText}>
              {giftSending ? 'Sending…' : giftPending ? 'Retry previous gift' : `Send ${selectedGift?.label || selectedGift?.name || 'Gift'}`}
            </Text>
            <Icon name="paper-plane" size={16} color="#fff" />
          </Pressable>
        </View>
      ) : (
        <View style={[styles.roomBottom, { paddingBottom: insets.bottom + 9 }]}>
          <View style={[styles.roomInput, { backgroundColor: 'rgba(61,31,74,0.86)' }]}>
            <TextInput value={chatMessage} onChangeText={setChatMessage} onSubmitEditing={sendMessage} placeholder="Type something..." placeholderTextColor="rgba(255,255,255,0.6)" style={styles.roomInputText} />
          </View>
          {!isBroadcaster && (
            <Pressable onPress={() => openGiftTray()} style={styles.roomAction}>
              <Icon name="gift" size={24} color={palette.gold} />
            </Pressable>
          )}
          {isBroadcaster && (
            <Pressable onPress={handleMute} style={styles.roomAction}>
              <Icon name={muted ? 'mic-off' : 'mic'} size={22} color="#fff" />
            </Pressable>
          )}
        </View>
      )}

      {/* PK Invite Sheet for Broadcaster */}
      {broadcastId && (
        <PKInviteSheet
          visible={pkInviteSheetOpen}
          onClose={() => setPkInviteSheetOpen(false)}
          currentBroadcastId={broadcastId}
          palette={palette}
          pendingInvite={outgoingPkInvite || (pkSession?.status === 'active' || pkSession?.status === 'ended'
            ? { battleId: pkSession.battleId, status: pkSession.status }
            : undefined)}
        />
      )}

      {/* PK Incoming Challenge Dialog */}
      {incomingPkInvite && (
        <PKInviteDialog
          invite={incomingPkInvite}
          onExpire={() => {
            if (useStreamStore.getState().incomingPkInvite?.battleId === incomingPkInvite.battleId) setIncomingPkInvite(null);
          }}
          onAccept={async () => {
            if (broadcastId) {
              try {
                const response = await socketService.acceptPk(broadcastId, incomingPkInvite.battleId);
                if (response?.status === 'started') setIncomingPkInvite(null);
              } catch (error: any) {
                Alert.alert('PK Battle', error?.message || 'Could not accept the invitation.');
              }
            }
          }}
          onDecline={async () => {
            if (broadcastId) {
              try {
                await socketService.declinePk(broadcastId, incomingPkInvite.battleId);
                setIncomingPkInvite(null);
              } catch (error: any) {
                const message = error?.message || 'Could not decline the invitation.';
                if (/expired|no pending invitation/i.test(message)) setIncomingPkInvite(null);
                else Alert.alert('PK Battle', message);
              }
            }
          }}
        />
      )}
    </View>
  );
}



function ConfettiPiece({ index }: { index: number }) {
  return <View style={{ width: 8, height: 8, backgroundColor: ['#ff0', '#f0f', '#0ff'][index % 3], position: 'absolute', top: Math.random() * 100, left: Math.random() * 100 }} />;
}

export default function StreamZoneApp() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { user, isInitializing } = useAuth();
  const [screen, setScreen] = useState<Screen>('home');
  const [roomMode, setRoomMode] = useState<RoomMode>('room');
  const [previousScreen, setPreviousScreen] = useState<Screen>('home');
  const theme = useStreamStore((state) => state.theme);
  const activeTab = useStreamStore((state) => state.activeTab);
  const setActiveTab = useStreamStore((state) => state.setActiveTab);
  const toggleTheme = useStreamStore((state) => state.toggleTheme);
  const palette = theme === 'dark' ? colors.dark : colors.light;
  const compact = width < 390;
  
  const [activeBroadcastId, setActiveBroadcastId] = useState<string | undefined>();
  const [activeChannelName, setActiveChannelName] = useState<string | undefined>();
  const [activeConversationId, setActiveConversationId] = useState<string>('');
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [toastNotification, setToastNotification] = useState<{ title: string; message: string; type?: string; data?: any } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (user) {
      getUnreadNotificationsCount().then(setUnreadNotifications).catch(() => {});
    }

    const showToast = (notif: any, duration = 5000) => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToastNotification(notif);
      toastTimerRef.current = setTimeout(() => {
        setToastNotification(null);
        toastTimerRef.current = null;
      }, duration);
    };

    const handleNewNotif = (notif: any) => {
      setUnreadNotifications((c) => c + 1);
      showToast(notif, 5000);
    };

    const handleAdminBroadcast = (broadcast: any) => {
      // Do not increment personal unread notifications counter for global transient broadcasts
      showToast({ ...broadcast, type: 'admin_broadcast' }, 6000);
    };

    socketService.on('newNotification', handleNewNotif);
    socketService.on('adminBroadcast', handleAdminBroadcast);

    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      socketService.off('newNotification', handleNewNotif);
      socketService.off('adminBroadcast', handleAdminBroadcast);
    };
  }, [user]);

  const go = (next: Screen) => { setPreviousScreen(screen); setScreen(next); };
  const openRoom = (mode: RoomMode, broadcastId?: string, channelName?: string) => { 
    setRoomMode(mode); 
    setActiveBroadcastId(broadcastId);
    setActiveChannelName(channelName);
    setPreviousScreen(screen); 
    setScreen(mode); 
  };
  const goBack = () => setScreen(previousScreen === 'room' || previousScreen === 'pk' || previousScreen === 'multi' || previousScreen === 'voice' ? 'home' : previousScreen);
  const selectTab = (tab: 'home' | 'rooms' | 'messages' | 'profile') => { setActiveTab(tab); setScreen(tab === 'home' ? 'home' : tab); };
  const screenContent =
    screen === 'home' ? (
      <HomeScreen palette={palette} onNavigate={go} onOpenRoom={openRoom} unreadNotifications={unreadNotifications} />
    ) : screen === 'notifications' ? (
      <NotificationsScreen
        palette={palette}
        onBack={goBack}
        onNavigate={(target, data) => {
          if (target === 'room' && data?.broadcastId) {
            openRoom('room', data.broadcastId);
          } else {
            go(target);
          }
        }}
      />
    ) : screen === 'rooms' ? (
      <HomeScreen palette={palette} onNavigate={go} onOpenRoom={openRoom} unreadNotifications={unreadNotifications} />
    ) : screen === 'messages' ? (
      <MessagesScreen palette={palette} onOpenChat={(id) => { setActiveConversationId(id); go('chat'); }} />
    ) : screen === 'profile' ? (
      <ProfileScreen palette={palette} onNavigate={go} onTheme={toggleTheme} />
    ) : screen === 'wallet' ? (
      <WalletScreen palette={palette} onBack={goBack} onNavigate={go} />
    ) : screen === 'income' ? (
      <IncomeScreen palette={palette} onBack={goBack} onNavigate={go} onCashOut={() => router.push('/withdrawals/new')} />
    ) : screen === 'history' ? (
      <HistoryScreen palette={palette} onBack={goBack} />
    ) : screen === 'store' ? (
      <StoreScreen palette={palette} onBack={goBack} />
    ) : screen === 'free' ? (
      <FreeDiamondsScreen palette={palette} onBack={goBack} />
    ) : screen === 'ranking' ? (
      <RankingScreen palette={palette} onBack={goBack} />
    ) : screen === 'auth' ? (
      <AuthScreen palette={palette} onBack={goBack} onComplete={() => go('setup')} />
    ) : screen === 'setup' ? (
      <SetupScreen palette={palette} onBack={goBack} onDone={() => setScreen('home')} />
    ) : screen === 'chat' ? (
      <ChatScreen palette={palette} conversationId={activeConversationId} onBack={goBack} />
    ) : (
      <LiveRoom palette={palette} mode={roomMode} broadcastId={activeBroadcastId} channelName={activeChannelName} onClose={() => setScreen('home')} />
    );
  const showNav = ['home', 'rooms', 'messages', 'profile'].includes(screen);
  
  if (isInitializing) {
    return <View style={{ flex: 1, backgroundColor: palette.background }} />;
  }

  if (!user) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }, compact && { paddingHorizontal: 0 }]}>
        <AuthScreen palette={palette} onBack={undefined as any} onComplete={() => setScreen('setup')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }, compact && { paddingHorizontal: 0 }]}>
      {screenContent}
      {showNav ? <BottomNav activeTab={activeTab} palette={palette} onTab={selectTab} onGoLive={() => openRoom('room')} /> : null}

      {/* Realtime In-App Notification Toast */}
      {toastNotification && (
        <Pressable
          onPress={() => {
            if (toastTimerRef.current) {
              clearTimeout(toastTimerRef.current);
              toastTimerRef.current = null;
            }
            const isBroadcast = toastNotification.type === 'admin_broadcast';
            setToastNotification(null);
            if (!isBroadcast) {
              go('notifications');
            }
          }}
          style={{
            position: 'absolute',
            top: 50,
            left: 16,
            right: 16,
            backgroundColor: '#1E1235',
            borderRadius: 16,
            borderWidth: 1.5,
            borderColor: toastNotification.type === 'admin_broadcast' ? '#3B82F6' : '#f423a0',
            padding: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            zIndex: 9999,
            elevation: 10,
            shadowColor: toastNotification.type === 'admin_broadcast' ? '#3B82F6' : '#f423a0',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.35,
            shadowRadius: 8,
          }}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: toastNotification.type === 'admin_broadcast' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(244, 35, 160, 0.2)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name={toastNotification.type === 'admin_broadcast' ? 'megaphone' : 'notifications'}
              size={20}
              color={toastNotification.type === 'admin_broadcast' ? '#3B82F6' : '#f423a0'}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }} numberOfLines={1}>
              {toastNotification.title}
            </Text>
            <Text style={{ color: '#A09CB0', fontSize: 11, marginTop: 2 }} numberOfLines={2}>
              {toastNotification.message}
            </Text>
          </View>
          <Pressable
            hitSlop={8}
            onPress={(e) => {
              e.stopPropagation();
              if (toastTimerRef.current) {
                clearTimeout(toastTimerRef.current);
                toastTimerRef.current = null;
              }
              setToastNotification(null);
            }}
          >
            <Ionicons name="close-circle" size={20} color="#A09CB0" />
          </Pressable>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  logoWrap: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  logo: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-10deg' }] },
  logoText: { color: '#fff', fontSize: 24, fontWeight: '800', fontStyle: 'italic' },
  wordmark: { fontSize: 12, letterSpacing: 1.6, fontWeight: '800' },
  homeTop: { paddingHorizontal: 16, paddingTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  roundAction: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  searchBar: { height: 44, marginHorizontal: 16, marginTop: 15, borderRadius: 23, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 9 },
  searchInput: { flex: 1, fontSize: 13, paddingVertical: 0 },
  bannerCard: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    elevation: 4,
    shadowColor: '#ec4899',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  bannerBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 6,
  },
  bannerBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bannerTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 4,
  },
  bannerDesc: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 11,
    lineHeight: 15,
    maxWidth: 210,
  },
  bannerBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    marginLeft: 10,
  },
  bannerBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bannerBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  liveCardBottomStatic: {
    marginTop: 'auto',
  },
  chipScroll: { gap: 8, paddingHorizontal: 16, paddingVertical: 16 },
  chip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 },
  chipText: { fontSize: 12, fontWeight: '600' },
  sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 3, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '800' },
  rowAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  rowActionText: { fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  liveCard: { width: '48.2%', height: 230, borderRadius: 18, overflow: 'hidden', position: 'relative' },
  liveCardImage: { width: '100%', height: '100%' },
  liveBadge: { position: 'absolute', top: 10, left: 10, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff' },
  liveBadgeText: { fontSize: 9, color: '#fff', fontWeight: '800' },
  viewerBadge: { position: 'absolute', top: 10, right: 10, paddingHorizontal: 7, paddingVertical: 4, backgroundColor: 'rgba(17,5,26,0.55)', borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewerText: { fontSize: 10, color: '#fff', fontWeight: '700' },
  liveCardBottom: { position: 'absolute', bottom: 12, left: 12, right: 12 },
  liveName: { color: '#fff', fontSize: 14, fontWeight: '800' },
  liveMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  liveHandle: { color: 'rgba(255,255,255,0.78)', fontSize: 10 },
  bottomNav: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 78, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 9, zIndex: 20 },
  navItem: { alignItems: 'center', justifyContent: 'center', width: 62, gap: 4 },
  navLabel: { fontSize: 10, fontWeight: '600' },
  liveButton: { width: 60, height: 60, borderRadius: 30, borderWidth: 2.5, padding: 4, marginTop: -26, elevation: 6, shadowColor: '#f423a0', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8 },
  liveButtonInner: { width: '100%', height: '100%', borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 22, gap: 6 },
  pillText: { fontWeight: '700' },
  header: { minHeight: 86, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerSide: { width: 76, minHeight: 36, justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  iconButton: { width: 36, height: 36, justifyContent: 'center' },
  battlePreview: { borderRadius: 19, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 13 },
  battleAvatars: { flexDirection: 'row', alignItems: 'center' },
  vsText: { fontSize: 14, fontWeight: '900', marginHorizontal: 7 },
  cardTitle: { fontSize: 14, fontWeight: '800' },
  cardMeta: { fontSize: 11, marginTop: 5 },
  partyCard: { borderRadius: 17, minHeight: 88, marginBottom: 12, padding: 8, flexDirection: 'row', alignItems: 'center', gap: 10, overflow: 'hidden' },
  partyImage: { width: 70, height: 72, borderRadius: 12 },
  partyCopy: { flex: 1 },
  partyName: { color: '#fff', fontSize: 14, fontWeight: '800' },
  partyDescription: { color: 'rgba(255,255,255,0.84)', fontSize: 9, lineHeight: 13, marginTop: 4 },
  partyPeople: { flexDirection: 'row', alignItems: 'center', marginTop: 5 },
  partyViewers: { color: '#fff', fontSize: 10, marginLeft: 7 },
  roomType: { position: 'absolute', top: 12, right: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 9, paddingHorizontal: 7, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 3 },
  roomTypeText: { color: '#fff', fontSize: 9 },
  feedHeader: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feedTabs: { flexDirection: 'row', gap: 22 },
  feedTab: { fontSize: 19, fontWeight: '800' },
  feedUnderline: { height: 2, width: 34, marginTop: 5, borderRadius: 2 },
  post: { marginBottom: 17 },
  postAuthor: { paddingHorizontal: 16, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10 },
  postName: { fontSize: 13, fontWeight: '800' },
  postCountry: { fontSize: 11, marginTop: 3 },
  postImage: { width: '100%', height: 385 },
  postActions: { paddingHorizontal: 16, paddingTop: 10, flexDirection: 'row', alignItems: 'center', gap: 14 },
  actionItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionCount: { fontSize: 11 },
  caption: { fontSize: 11, lineHeight: 17, paddingHorizontal: 16, paddingTop: 8 },
  videoPreview: { marginHorizontal: 12, height: 650, borderRadius: 20, overflow: 'hidden' },
  videoImage: { flex: 1, justifyContent: 'flex-end' },
  videoImageRadius: { borderRadius: 20 },
  videoSideActions: { position: 'absolute', right: 17, bottom: 140, alignItems: 'center', gap: 8 },
  videoSideText: { color: '#fff', fontSize: 12, fontWeight: '700', marginBottom: 12 },
  videoCaption: { padding: 20 },
  videoName: { color: '#fff', fontSize: 17, fontWeight: '800' },
  videoHandle: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 3 },
  videoQuestion: { color: '#fff', fontSize: 12, marginTop: 18 },
  profileTop: { paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  profileCoverWrap: {
    height: 165,
    width: '100%',
    position: 'relative',
    backgroundColor: '#18122B',
  },
  profileCoverImage: {
    width: '100%',
    height: '100%',
  },
  profileCoverTopGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 45,
  },
  profileCoverBottomGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 75,
  },
  profileCoverEditBtn: {
    position: 'absolute',
    bottom: 12,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 3,
  },
  profileCoverEditBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  avatarFrameWrap: {
    borderRadius: 50,
    borderWidth: 3.5,
    overflow: 'hidden',
  },
  profileIdentity: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    marginTop: -44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 10,
  },
  profileName: { fontSize: 18, fontWeight: '800' },
  profileId: { fontSize: 11, marginTop: 4 },
  profileBio: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.55)',
    marginTop: 5,
    fontWeight: '500',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(244, 42, 152, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(244, 42, 152, 0.45)',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 16,
  },
  editProfileBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  levelRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
  levelPill: { color: '#fff', fontSize: 10, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, fontWeight: '800' },
  avatarGlow: {
    position: 'absolute',
    top: -6,
    left: -6,
    right: -6,
    bottom: -6,
    borderRadius: 50,
    backgroundColor: 'rgba(244, 42, 152, 0.28)',
  },
  coverPreviewContainer: { position: 'relative', marginBottom: 16 },
  coverImagePressable: { height: 135, borderRadius: 18, overflow: 'hidden', backgroundColor: '#1b1534', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  coverImage: { width: '100%', height: '100%' },
  coverPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  coverPlaceholderText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600' },
  coverBadge: { position: 'absolute', top: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  coverBadgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  stats: {
    marginHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    paddingVertical: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  stat: { flex: 1, alignItems: 'center', borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.07)' },
  statValue: { fontSize: 20, fontWeight: '900', letterSpacing: 0.5 },
  statLabel: { fontSize: 11, marginTop: 4, fontWeight: '600' },
  vipWalletCard: {
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(157, 78, 221, 0.35)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  vipCardAccentLine: {
    height: 2,
    backgroundColor: 'rgba(251, 191, 36, 0.4)',
    marginHorizontal: 24,
    borderRadius: 1,
  },
  vipCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  vipCardHeaderIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vipCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  vipDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  vipDetailsBtnText: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: '700',
  },
  vipCardDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    marginHorizontal: 16,
  },
  vipCardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 10,
  },
  vipAssetCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 12,
  },
  vipCoinBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(251, 191, 36, 0.4)',
  },
  vipDiamondBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.4)',
  },
  vipBadgeGradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vipAssetLabel: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.65)',
    fontWeight: '600',
  },
  vipCoinValue: {
    fontSize: 17,
    fontWeight: '900',
    color: '#fbbf24',
    marginTop: 1,
  },
  vipDiamondValue: {
    fontSize: 17,
    fontWeight: '900',
    color: '#38bdf8',
    marginTop: 1,
  },
  vipTopUpBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  vipTopUpGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  vipTopUpText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#fff',
  },
  vipExchangeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  vipExchangeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#38bdf8',
  },
  vipVerticalDivider: {
    width: 1,
    height: 52,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  diamondCard: { margin: 16, minHeight: 88, borderRadius: 17, overflow: 'hidden', paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  diamondBadge: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,215,0,0.2)', alignItems: 'center', justifyContent: 'center' },
  diamondIcon: { width: 58, alignItems: 'center' },
  diamondLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '600' },
  diamondAmount: { color: '#fff', fontSize: 20, fontWeight: '900', marginTop: 2 },
  walletButton: { marginLeft: 'auto', backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 13, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 3 },
  walletButtonText: { color: '#851dd3', fontSize: 12, fontWeight: '800' },
  featureSection: {
    marginHorizontal: 16,
    marginBottom: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  featureTitle: { fontSize: 15, fontWeight: '800', marginBottom: 15 },
  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 17 },
  featureItem: { width: '25%', alignItems: 'center', gap: 6 },
  featureIcon: { width: 43, height: 43, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  featureIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    marginBottom: 7,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  featureLabel: { fontSize: 10, textAlign: 'center', lineHeight: 14, fontWeight: '600' },
  signOut: { marginHorizontal: 16, minHeight: 48, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  signOutText: { fontWeight: '700', fontSize: 13 },
  messageHeader: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pageTitle: { fontSize: 22, fontWeight: '900' },
  conversation: { marginHorizontal: 12, marginVertical: 5, padding: 11, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 11 },
  conversationName: { fontSize: 14, fontWeight: '800' },
  conversationMessage: { fontSize: 11, marginTop: 5 },
  conversationRight: { alignItems: 'flex-end', gap: 7 },
  unread: { minWidth: 21, height: 21, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  unreadText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  conversationTime: { fontSize: 9 },
  walletHeaderHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 14,
  },
  walletHeaderHistoryText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  vipWalletBannerCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(157, 78, 221, 0.35)',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  walletBalanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 16,
  },
  walletBalanceCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  walletColLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.65)',
    fontWeight: '600',
  },
  walletCoinValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#fbbf24',
    marginTop: 2,
  },
  walletDiamondValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#38bdf8',
    marginTop: 2,
  },
  walletVerticalDivider: {
    width: 1,
    height: 44,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 12,
  },
  walletQuickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  walletTopUpQuickBtn: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
  },
  walletTopUpQuickGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  walletTopUpQuickText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#451a03',
  },
  walletIncomeQuickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  walletIncomeQuickText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#38bdf8',
  },
  megaPlanCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.4)',
    marginBottom: 18,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  megaPlanBadge: {
    position: 'absolute',
    top: 0,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fbbf24',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    zIndex: 2,
  },
  megaPlanBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#451a03',
    letterSpacing: 0.5,
  },
  megaPlanContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    paddingTop: 24,
  },
  megaPlanIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
  },
  megaPlanIconGrad: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  megaPlanEyebrow: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    fontWeight: '600',
  },
  megaPlanValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fbbf24',
    marginTop: 2,
  },
  megaPlanPricePill: {
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.4)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  megaPlanPriceText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#fbbf24',
  },
  megaPlanFooter: {
    width: '100%',
  },
  megaPlanFooterGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(251, 191, 36, 0.2)',
  },
  megaPlanFooterText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#fbbf24',
  },
  sectionHeaderRow: {
    marginBottom: 12,
    marginTop: 4,
  },
  sectionHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  coinPackagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  coinPackageCard: {
    width: '48.4%',
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
    backgroundColor: '#18132d',
    borderWidth: 1,
    borderColor: 'rgba(157, 78, 221, 0.22)',
    position: 'relative',
    overflow: 'hidden',
  },
  coinPackageCardPopular: {
    borderColor: 'rgba(251, 191, 36, 0.5)',
    backgroundColor: '#1e1638',
  },
  popularBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#fbbf24',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderBottomLeftRadius: 10,
  },
  popularBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#451a03',
  },
  packageGemWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 8,
    marginTop: 4,
  },
  packageGemGrad: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  packageCoinAmount: {
    fontSize: 18,
    fontWeight: '900',
    color: '#ffffff',
  },
  packageCoinSub: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.55)',
    marginBottom: 10,
  },
  packagePriceBtn: {
    width: '100%',
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(168, 85, 247, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    alignItems: 'center',
  },
  packagePriceBtnPopular: {
    backgroundColor: 'rgba(251, 191, 36, 0.18)',
    borderColor: 'rgba(251, 191, 36, 0.45)',
  },
  packagePriceText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#a855f7',
  },
  packagePriceTextPopular: {
    color: '#fbbf24',
  },
  recentActivityCard: {
    borderRadius: 20,
    backgroundColor: '#18132d',
    borderWidth: 1,
    borderColor: 'rgba(157, 78, 221, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 16,
  },
  recentActivityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  recentActivityIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  recentActivityLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  recentActivityDetail: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 3,
  },
  recentActivityAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
  incomeVipCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  incomeVipBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
  },
  incomeVipLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.65)',
    fontWeight: '600',
  },
  incomeVipValue: {
    fontSize: 34,
    fontWeight: '900',
    color: '#38bdf8',
    marginVertical: 4,
  },
  incomeExchangeRatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  incomeExchangeRateText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.8)',
  },
  incomeGemEmblemWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    overflow: 'hidden',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.5)',
  },
  incomeGemEmblemGrad: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  convertStudioCard: {
    borderRadius: 20,
    backgroundColor: '#18132d',
    borderWidth: 1,
    borderColor: 'rgba(157, 78, 221, 0.25)',
    padding: 18,
    marginBottom: 18,
  },
  studioTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 14,
  },
  convertInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 14,
    height: 54,
    marginBottom: 12,
  },
  convertInputIconBadge: {
    marginRight: 10,
  },
  convertInputField: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  convertMaxBtn: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  convertMaxBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#38bdf8',
  },
  convertChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  convertChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
  },
  convertChipActive: {
    backgroundColor: 'rgba(168, 85, 247, 0.2)',
    borderColor: 'rgba(168, 85, 247, 0.5)',
  },
  convertChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.65)',
  },
  convertChipTextActive: {
    color: '#a855f7',
    fontWeight: '800',
  },
  convertPreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(251, 191, 36, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.25)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  convertPreviewLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
  },
  convertPreviewValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#fbbf24',
  },
  convertPreviewCoinsUnit: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fbbf24',
  },
  convertActionBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 10,
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  convertActionGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
  },
  convertActionText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
  cashOutActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  cashOutActionText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#38bdf8',
  },
  incomeStatusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    alignSelf: 'center',
  },
  incomeStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  faqCard: {
    borderRadius: 20,
    backgroundColor: '#18132d',
    borderWidth: 1,
    borderColor: 'rgba(157, 78, 221, 0.2)',
    padding: 18,
    marginBottom: 16,
  },
  faqTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 16,
  },
  faqItem: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  faqIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  faqItemHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 3,
  },
  faqItemDesc: {
    fontSize: 11,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  fullButton: { height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7, marginTop: 13 },
  fullButtonText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  statusText: { textAlign: 'center', fontSize: 12, fontWeight: '700', marginTop: 14 },
  segmented: { borderRadius: 23, padding: 4, flexDirection: 'row', marginBottom: 18 },
  segment: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 19 },
  segmentText: { fontSize: 12, fontWeight: '800' },
  storeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  storeItem: { width: '48.3%', borderRadius: 17, padding: 9, alignItems: 'center', minHeight: 207 },
  carImage: { width: '100%', height: 95 },
  storeName: { fontSize: 13, fontWeight: '800', marginTop: 6 },
  storePrice: { fontSize: 10, fontWeight: '800', marginTop: 7 },
  purchaseButton: { width: '100%', borderRadius: 17, paddingVertical: 9, alignItems: 'center', marginTop: 9 },
  purchaseText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  methodTitle: { fontSize: 16, fontWeight: '900' },
  methodCopy: { fontSize: 11, lineHeight: 17, marginTop: 5, marginBottom: 10 },
  rewardCard: { borderRadius: 19, padding: 15, alignItems: 'center' },
  rewardArt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', width: '100%', height: 95 },
  rewardTitle: { fontSize: 18, fontWeight: '900', marginTop: 8 },
  rewardCopy: { fontSize: 12, marginTop: 2 },
  referralCard: { borderRadius: 19, padding: 16, alignItems: 'center' },
  referralTitle: { fontSize: 23, fontWeight: '900' },
  referralPeople: { height: 100, flexDirection: 'row', alignItems: 'center', gap: 15 },
  referralLabel: { alignSelf: 'flex-start', fontSize: 11, marginBottom: 7 },
  referralCode: { width: '100%', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 15 },
  codeText: { flex: 1, fontSize: 13, fontWeight: '900' },
  rankingTop: { height: 315, padding: 15 },
  rankTabs: { flexDirection: 'row', justifyContent: 'space-around' },
  rankTab: { color: 'rgba(255,255,255,0.65)', fontSize: 12 },
  rankTabActive: { color: '#fff', fontWeight: '900', fontSize: 12 },
  podium: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', paddingBottom: 18 },
  podiumPerson: { alignItems: 'center', width: '30%' },
  podiumName: { color: '#fff', fontSize: 10, fontWeight: '800', marginTop: 6 },
  podiumValue: { color: '#ffd35c', fontSize: 10, marginTop: 3 },
  rankingRow: { minHeight: 60, borderRadius: 16, marginBottom: 8, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankNumber: { width: 20, fontWeight: '900', fontSize: 16 },
  rankingName: { flex: 1, fontSize: 12, fontWeight: '700' },
  rankingValue: { fontSize: 11, fontWeight: '800' },
  authContainer: { flexGrow: 1, padding: 24, paddingTop: 80, alignItems: 'center' },
  authBack: { alignSelf: 'flex-start', marginBottom: 35 },
  authTitle: { fontSize: 29, fontWeight: '900', marginTop: 32 },
  authCopy: { fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 8, maxWidth: 290 },
  authInput: { width: '100%', minHeight: 54, borderRadius: 15, borderWidth: 1, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 28 },
  authInputText: { flex: 1, fontSize: 14 },
  authPrimary: { width: '100%', minHeight: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginTop: 14 },
  authPrimaryText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  orRow: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 9, marginVertical: 25 },
  orLine: { height: 1, flex: 1 },
  orText: { fontSize: 10 },
  socialRow: { width: '100%', flexDirection: 'row', gap: 10 },
  socialButton: { flex: 1, borderRadius: 15, borderWidth: 1, minHeight: 49, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  socialText: { fontSize: 13, fontWeight: '700' },
  switchAuth: { fontSize: 13, fontWeight: '800', marginTop: 27 },
  setupEyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 1.8 },
  setupTitle: { fontSize: 28, lineHeight: 34, fontWeight: '900', marginTop: 8 },
  setupAvatar: { alignSelf: 'center', marginVertical: 25, position: 'relative' },
  cameraButton: { position: 'absolute', bottom: 0, right: 0, width: 29, height: 29, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#17091f' },
  inputLabel: { fontSize: 13, fontWeight: '800', marginTop: 14, marginBottom: 8 },
  genderRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genderChip: { borderRadius: 18, paddingHorizontal: 13, paddingVertical: 9 },
  genderText: { fontSize: 11, fontWeight: '700' },
  chatHeaderActions: { flexDirection: 'row', gap: 16, alignItems: 'center', justifyContent: 'flex-end' },
  chatContent: { padding: 16, paddingBottom: 20 },
  todayPill: { alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, marginBottom: 22 },
  todayText: { fontSize: 10 },
  chatBubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 7, marginBottom: 11 },
  chatBubble: { maxWidth: '74%', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  chatBubbleText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  chatPhoto: { width: 140, height: 166, borderRadius: 17, alignSelf: 'flex-end', marginTop: 6 },
  callIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: 'rgba(240,32,150,0.2)', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  callTitle: { textAlign: 'center', fontWeight: '800', fontSize: 14, marginTop: 7 },
  callMeta: { textAlign: 'center', fontSize: 10, marginTop: 4 },
  quickReplies: { borderTopWidth: 1, paddingVertical: 9, paddingHorizontal: 12, flexDirection: 'row', gap: 7 },
  quickReply: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 15 },
  quickReplyText: { fontSize: 11 },
  chatInputRow: { minHeight: 60, borderWidth: 1, borderRadius: 18, marginHorizontal: 12, marginBottom: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  chatInput: { flex: 1, fontSize: 13, paddingHorizontal: 6 },
  sendButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  roomImage: { ...StyleSheet.absoluteFill },
  roomTop: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 4 },
  roomClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(25,8,31,0.45)', alignItems: 'center', justifyContent: 'center' },
  roomHost: { color: '#fff', fontSize: 13, fontWeight: '800' },
  roomHostMeta: { color: 'rgba(255,255,255,0.7)', fontSize: 10, marginTop: 3 },
  roomViewer: { backgroundColor: 'rgba(38,11,47,0.72)', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 5 },
  roomViewerText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  hostOverlay: { position: 'absolute', top: 105, left: 13, right: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hostPill: { backgroundColor: 'rgba(29,8,38,0.66)', borderRadius: 24, padding: 5, paddingRight: 13, flexDirection: 'row', alignItems: 'center', gap: 7 },
  pkDualContainer: { position: 'absolute', top: 0, left: 0, right: 0, height: '52%', flexDirection: 'row', backgroundColor: '#000' },
  pkDualHalf: { flex: 1, height: '100%', overflow: 'hidden', position: 'relative', backgroundColor: '#0f172a' },
  hostNamePill: { position: 'absolute', bottom: 8, left: 8, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, zIndex: 10 },
  hostNamePillText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
  pkVideoRow: { position: 'absolute', top: 0, left: 0, right: 0, height: '54%', flexDirection: 'row' },
  pkImage: { width: '50%', height: '100%' },
  pkLabel: { position: 'absolute', top: 100, left: '43%', backgroundColor: 'rgba(18,5,25,0.85)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  pkLabelText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  pkScore: { position: 'absolute', top: '49%', left: 0, right: 0 },
  scoreLabels: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 9 },
  scoreText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  scoreTrack: { height: 10, flexDirection: 'row', marginTop: 4 },
  scoreFill: { height: '100%' },
  roomChat: { position: 'absolute', left: 13, bottom: 98, width: '75%', gap: 8 },
  roomChatBubble: { alignSelf: 'flex-start', backgroundColor: 'rgba(39,17,52,0.65)', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7 },
  roomChatText: { color: 'rgba(255,255,255,0.9)', fontSize: 11, lineHeight: 16 },
  giftSent: { position: 'absolute', top: '44%', alignSelf: 'center', alignItems: 'center' },
  giftSentText: { color: '#fff', fontSize: 16, fontWeight: '900', marginTop: 6 },
  winnerOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(85,16,128,0.93)', alignItems: 'center', justifyContent: 'center', zIndex: 8 },
  winnerTitle: { color: '#ffd35c', fontSize: 42, fontWeight: '900', marginTop: 12 },
  winnerCopy: { color: '#fff', fontSize: 14, marginBottom: 22, marginTop: 4 },
  roomBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(22,7,31,0.86)', paddingHorizontal: 12, paddingTop: 10, flexDirection: 'row', alignItems: 'center', gap: 9 },
  roomInput: { flex: 1, height: 43, borderRadius: 22, paddingHorizontal: 15, justifyContent: 'center' },
  roomInputText: { color: 'rgba(255,255,255,0.65)', fontSize: 12 },
  roomAction: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(71,33,83,0.9)', alignItems: 'center', justifyContent: 'center' },
  giftSheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 25, borderTopRightRadius: 25, padding: 16, paddingBottom: 25, zIndex: 10 },
  sheetHandle: { width: 42, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', alignSelf: 'center', marginBottom: 14 },
  giftSheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  sheetTitle: { fontSize: 16, fontWeight: '700', marginBottom: 16 },
  coinBalance: { fontSize: 12, fontWeight: '800' },
  giftGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  giftItem: { width: '30%', paddingVertical: 12, alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  giftLabel: { fontSize: 12, marginTop: 8 },
  giftPrice: { fontSize: 12, fontWeight: '700' },
  viewerStack: { flexDirection: 'row', alignItems: 'center' },
  viewerMore: { color: '#fff', fontSize: 12, marginLeft: 4 },
  confettiLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  moreSheet: { position: 'absolute', bottom: 0, left: 0, right: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 40 },
  moreItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  moreText: { flex: 1, fontSize: 16, marginLeft: 12 },
  multiTop: { paddingTop: 45, paddingHorizontal: 13, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  multiRoomBody: { flex: 1, paddingHorizontal: 13 },
  multiCoin: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 5 },
  multiCoinText: { color: '#ffd35c', fontSize: 12, fontWeight: '900' },
  multiRoomName: { color: '#fff', fontSize: 16, fontWeight: '900', marginTop: 14, marginBottom: 13 },
  seatGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', rowGap: 15 },
  seat: { width: '22%', alignItems: 'center' },
  seatCircle: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  seatName: { color: '#fff', fontSize: 10, marginTop: 6 },
  announcement: { marginTop: 15, backgroundColor: 'rgba(153,78,186,0.28)', padding: 10, borderRadius: 9 },
  announcementText: { color: '#9ff1c9', fontSize: 10, lineHeight: 15 },
  multiChat: { marginTop: 12, gap: 6 },
  multiChatName: { color: '#2ed3ff', fontSize: 10 },
  multiChatBubble: { color: '#fff', fontSize: 10, backgroundColor: 'rgba(255,255,255,0.09)', alignSelf: 'flex-start', padding: 8, borderRadius: 8 },
  multiBottom: { backgroundColor: 'rgba(29,17,38,0.96)', minHeight: 65, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 15 },
  voiceTop: { paddingTop: 45, paddingHorizontal: 14, paddingBottom: 11, flexDirection: 'row', alignItems: 'center', gap: 12 },
  voiceBody: { flex: 1, paddingHorizontal: 16, alignItems: 'center' },
  voiceTopic: { width: '100%', backgroundColor: 'rgba(147,71,186,0.22)', borderRadius: 13, padding: 12, marginTop: 8 },
  voiceTopicLabel: { color: '#bb96d0', fontSize: 9, fontWeight: '800', letterSpacing: 1.3 },
  voiceTopicText: { color: '#fff', fontSize: 14, fontWeight: '800', marginTop: 5 },
  hostSeat: { marginTop: 25, width: 104, height: 104, borderRadius: 52, borderWidth: 3, padding: 5 },
  speakingDot: { position: 'absolute', bottom: -3, right: 3, width: 25, height: 25, borderRadius: 13, backgroundColor: '#38c96b', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#190a2e' },
  voiceHostLabel: { color: '#fff', fontSize: 13, fontWeight: '800', marginTop: 9 },
  voiceSeats: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', rowGap: 14, marginTop: 23 },
  voiceSeat: { width: '28%', alignItems: 'center' },
  voiceAvatarRing: { borderWidth: 2, borderRadius: 32, padding: 2 },
  voiceSeatName: { color: '#cbb0d7', fontSize: 10, marginTop: 5 },
  voiceChat: { width: '100%', marginTop: 20, gap: 5 },
  voiceBottom: { minHeight: 77, paddingHorizontal: 20, paddingBottom: 8, backgroundColor: 'rgba(28,12,39,0.96)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  voiceControl: { alignItems: 'center', gap: 4 },
  voiceControlText: { color: '#d9c7e3', fontSize: 9 },
  voiceMic: { width: 49, height: 49, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  seeAllText: { color: '#f42a98', fontSize: 12, fontWeight: '700' },
  historyRefreshBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  historySummaryRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  historyStatCard: { flex: 1, borderRadius: 16, padding: 14, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  historyStatIconWrap: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  historyStatLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600' },
  historyStatValue: { fontSize: 18, fontWeight: '900', marginTop: 8 },
  historyStatSub: { color: 'rgba(255,255,255,0.4)', fontSize: 10, marginTop: 2 },
  historyFiltersRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  historyFilterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  historyFilterChipActive: { backgroundColor: 'rgba(244, 42, 152, 0.2)', borderColor: '#f42a98' },
  historyFilterText: { color: 'rgba(255,255,255,0.65)', fontSize: 12, fontWeight: '600' },
  historyFilterTextActive: { color: '#fff', fontWeight: '800' },
  historyEmptyWrap: { paddingVertical: 60, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  historyEmptyIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center', marginBottom: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  historyEmptyTitle: { color: '#fff', fontSize: 17, fontWeight: '800', marginBottom: 6 },
  historyEmptyDesc: { color: 'rgba(255,255,255,0.5)', fontSize: 13, textAlign: 'center', lineHeight: 18 },
  historyListWrap: { gap: 10 },
  historyItemCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1b132e', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  historyItemIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  historyItemTitle: { fontSize: 14, fontWeight: '700' },
  historyItemDate: { color: 'rgba(255,255,255,0.45)', fontSize: 11 },
  historyStatusPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  historyStatusText: { fontSize: 9, fontWeight: '800' },
  historyItemAmount: { fontSize: 15, fontWeight: '900' },
  historyItemUnit: { color: 'rgba(255,255,255,0.45)', fontSize: 10, marginTop: 1 },
});
