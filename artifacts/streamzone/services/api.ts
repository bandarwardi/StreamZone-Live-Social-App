import axios from 'axios';
import { API_URL } from './serverUrl';
import AsyncStorage from '@react-native-async-storage/async-storage';

declare var process: any;

export const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export type VideoPkClientEvent = 'secondary_join_failed' | 'secondary_connected' |
  'secondary_token_renew_failed' | 'secondary_token_renewed' |
  'primary_token_renew_failed' | 'primary_token_renewed';

const recentVideoPkEvents = new Map<string, number>();
export function reportVideoPkEvent(battleId: string, event: VideoPkClientEvent) {
  const key = battleId + ':' + event;
  const now = Date.now();
  if (now - (recentVideoPkEvents.get(key) || 0) < 60000) return;
  if (recentVideoPkEvents.size > 200) recentVideoPkEvents.clear();
  recentVideoPkEvents.set(key, now);
  void api.post('/broadcasts/pk/client-event', { battleId, event }).catch(() => {});
}

let isRefreshing = false;
let failedQueue: Array<{ resolve: (value?: unknown) => void; reject: (reason?: any) => void }> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.request.use(
  async (config: any) => {
    const token = await AsyncStorage.getItem('livewave-access-token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: any) => Promise.reject(error),
);

api.interceptors.response.use(
  (response: any) => response,
  async (error: any) => {
    const originalRequest = error.config;

    // Avoid infinite loops if refresh fails
    if (error.response?.status === 401 && !originalRequest._retry && originalRequest.url !== '/auth/refresh') {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = await AsyncStorage.getItem('livewave-refresh-token');
      if (!refreshToken) {
        isRefreshing = false;
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post(`${api.defaults.baseURL}/auth/refresh`, {
          refreshToken,
        });

        await AsyncStorage.setItem('livewave-access-token', data.accessToken);
        await AsyncStorage.setItem('livewave-refresh-token', data.refreshToken);

        api.defaults.headers.common['Authorization'] = `Bearer ${data.accessToken}`;
        originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;

        processQueue(null, data.accessToken);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        await AsyncStorage.removeItem('livewave-access-token');
        await AsyncStorage.removeItem('livewave-refresh-token');
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export const createBroadcast = async (title: string, category: string, description?: string) => {
  const res = await api.post('/broadcasts', { title, category, description });
  return res.data;
};

export const getAgoraToken = async (broadcastId: string) => {
  const res = await api.get(`/broadcasts/${broadcastId}/token`);
  return res.data;
};

export const sendHeartbeat = async (broadcastId: string) => {
  const res = await api.post(`/broadcasts/${broadcastId}/heartbeat`);
  return res.data;
};

export const endBroadcast = async (broadcastId: string) => {
  const res = await api.patch(`/broadcasts/${broadcastId}/end`);
  return res.data;
};

export const getMyActiveBroadcast = async () => {
  const res = await api.get('/broadcasts/my-active');
  return res.data;
};

export const getBroadcastById = async (id: string) => {
  const res = await api.get(`/broadcasts/${id}`);
  return res.data;
};

export const getLiveBroadcasts = async () => {
  const res = await api.get('/broadcasts?status=live');
  return res.data.data;
};

export const getActivePkLiveBroadcasts = async () => {
  const res = await api.get('/broadcasts/pk-live');
  return res.data;
};

export const getPkCandidates = async (
  broadcastId: string,
  q = '',
  cursor?: string | null,
  limit = 20,
) => {
  const res = await api.get('/broadcasts/pk/candidates', {
    params: { broadcastId, q: q.trim() || undefined, cursor: cursor || undefined, limit },
  });
  return res.data;
};

export const getPkStatus = async (broadcastId: string) => {
  const res = await api.get(`/broadcasts/${broadcastId}/pk-status`);
  return res.data;
};

export const getVideoPkHistory = async (page = 1, limit = 20) => {
  const res = await api.get('/broadcasts/pk/history', { params: { page, limit } });
  return res.data;
};

export const getVideoPkBattle = async (battleId: string) => {
  const res = await api.get(`/broadcasts/pk/history/${encodeURIComponent(battleId)}`);
  return res.data;
};

// --- Users & Follows ---
export const searchUsers = async (query: string) => {
  const res = await api.get(`/users/search?q=${encodeURIComponent(query)}`);
  return res.data;
};

export const getUserProfile = async (id: string) => {
  const res = await api.get(`/users/${id}`);
  return res.data;
};

export const followUser = async (id: string) => {
  const res = await api.post(`/users/follow/${id}`);
  return res.data;
};

export const unfollowUser = async (id: string) => {
  const res = await api.delete(`/users/follow/${id}`);
  return res.data;
};

export const getFollowStatus = async (id: string) => {
  const res = await api.get(`/users/follow/${id}/status`);
  return res.data;
};

export const startConversation = async (userId: string) => {
  const res = await api.post(`/chat/conversations/${userId}`);
  return res.data;
};
export const initiateCall = async (calleeId: string, type: 'voice' | 'video') => {
  const res = await api.post('/calls', { calleeId, type });
  return res.data;
};

export const answerCall = async (callId: string) => {
  const res = await api.patch(`/calls/${callId}/answer`);
  return res.data;
};

export const rejectCall = async (callId: string) => {
  const res = await api.patch(`/calls/${callId}/reject`);
  return res.data;
};

export const endCall = async (callId: string) => {
  const res = await api.patch(`/calls/${callId}/end`);
  return res.data;
};

export const getCallToken = async (callId: string) => {
  const res = await api.get(`/calls/${callId}/token`);
  return res.data;
};

// --- Gifts, Store & Wallet ---
export const getActiveGifts = async () => {
  const res = await api.get('/gifts');
  return res.data;
};

export const getStoreItems = async () => {
  const res = await api.get('/store');
  return res.data;
};

export const getMyProfile = async () => {
  const res = await api.get('/users/me');
  return res.data;
};

export type ConversationBlockStatus = {
  blockedByMe: boolean;
  blockedByThem: boolean;
};

export const getConversationBlockStatus = async (targetUserId: string): Promise<ConversationBlockStatus> => {
  const res = await api.get(`/users/me/blocks/${encodeURIComponent(targetUserId)}`);
  return res.data;
};

export const setConversationUserBlocked = async (targetUserId: string, blocked: boolean): Promise<ConversationBlockStatus> => {
  const res = await api.patch(`/users/me/blocks/${encodeURIComponent(targetUserId)}`, { blocked });
  return res.data;
};

export const reportConversationUser = async (targetUserId: string, reason: string) => {
  const res = await api.post('/reports', { reportedUser: targetUserId, reason });
  return res.data;
};

export const rechargeCoins = async (coins: number, price?: string) => {
  const res = await api.post('/transactions/recharge', { coins, price });
  return res.data;
};

export const convertDiamonds = async (diamonds: number) => {
  const res = await api.post('/transactions/convert-diamonds', { diamonds });
  return res.data;
};

// --- Store: Buy, Equip, Unequip ---
export const buyStoreItem = async (itemId: string) => {
  const res = await api.post(`/store/buy/${itemId}`);
  return res.data;
};

export const equipStoreItem = async (itemId: string) => {
  const res = await api.post(`/store/equip/${itemId}`);
  return res.data;
};

export const unequipStoreItem = async (type: 'frame' | 'entry_effect' | 'chat_bubble') => {
  const res = await api.post(`/store/unequip/${type}`);
  return res.data;
};

// --- Levels ---
export const getLevels = async () => {
  const res = await api.get('/levels');
  return res.data as Array<{
    _id: string;
    level: number;
    name: string;
    emoji: string;
    minXP: number;
    maxXP: number;
    color: string;
    badgeUrl?: string;
    rewardCoins: number;
    rewardDiamonds: number;
    rewardStoreItem?: string;
    perks?: string[];
  }>;
};

export const getMyProgress = async () => {
  const res = await api.get('/levels/my-progress');
  return res.data as {
    userId: string;
    xp: number;
    currentLevel: {
      level: number;
      name: string;
      emoji: string;
      color: string;
      badgeUrl?: string;
      minXP: number;
      maxXP: number;
      rewardCoins: number;
      rewardDiamonds: number;
    };
    nextLevel: {
      level: number;
      name: string;
      minXP: number;
      rewardCoins: number;
      rewardDiamonds: number;
    } | null;
    progressPercent: number;
    xpToNextLevel: number;
    inventory: Array<{
      itemId: string;
      name: string;
      type: string;
      imageUrl?: string;
      animationUrl?: string;
      unlockedAt: string;
      source: string;
    }>;
  };
};

// --- Transactions & History ---
export type TransactionRecord = {
  _id: string;
  user: string;
  amount: number;
  type: 'deposit' | 'withdrawal' | 'gift_sent' | 'gift_received' | 'store_purchase' | 'admin_adjustment' | 'other';
  description: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  referenceId?: string;
  createdAt: string;
  updatedAt: string;
};

export const getMyTransactions = async (): Promise<TransactionRecord[]> => {
  try {
    const res = await api.get('/transactions/my');
    return res.data || [];
  } catch (err) {
    console.warn('Failed to fetch transactions from API', err);
    return [];
  }
};

// --- Dynamic Settings & Economy ---
export type CoinPackageItem = {
  id?: string;
  coins: string;
  price: string;
  popular?: boolean;
  badge?: string | null;
};

export const getEconomySettings = async (): Promise<{
  coinPackages: CoinPackageItem[];
  diamondExchangeRate: number;
}> => {
  const fallback = {
    diamondExchangeRate: 10,
    coinPackages: [
      { id: 'pkg_1', coins: '100', price: '$1.99', popular: false, badge: null },
      { id: 'pkg_2', coins: '500', price: '$7.99', popular: true, badge: 'Best Value' },
      { id: 'pkg_3', coins: '1,200', price: '$14.99', popular: false, badge: 'Popular' },
      { id: 'pkg_4', coins: '2,500', price: '$28.99', popular: false, badge: 'VIP Choice' },
    ],
  };

  try {
    const [pkgsRes, rateRes] = await Promise.allSettled([
      api.get('/settings/coin_packages'),
      api.get('/settings/diamond_exchange_rate'),
    ]);

    let coinPackages = fallback.coinPackages;
    if (pkgsRes.status === 'fulfilled' && pkgsRes.value?.data?.value && Array.isArray(pkgsRes.value.data.value)) {
      coinPackages = pkgsRes.value.data.value;
    }

    let diamondExchangeRate = fallback.diamondExchangeRate;
    if (rateRes.status === 'fulfilled' && rateRes.value?.data?.value !== undefined) {
      diamondExchangeRate = Number(rateRes.value.data.value) || 10;
    }

    return { coinPackages, diamondExchangeRate };
  } catch {
    return fallback;
  }
};

// --- Voice Rooms API ---
export const createVoiceRoom = async (data: {
  title: string;
  category: string;
  maxSeats?: number;
  coverUrl?: string;
  description?: string;
}) => {
  const res = await api.post('/voice-rooms', data);
  return res.data;
};

export const getLiveVoiceRooms = async (
  page = 1,
  limit = 20,
  sort: 'viewers' | 'gifts' | 'newest' = 'viewers',
  category?: string,
) => {
  let url = `/voice-rooms?page=${page}&limit=${limit}&sort=${sort}`;
  if (category && category !== 'All') {
    url += `&category=${encodeURIComponent(category)}`;
  }
  const res = await api.get(url);
  return res.data;
};

export const getVoiceRoomById = async (id: string) => {
  const res = await api.get(`/voice-rooms/${id}`);
  return res.data;
};

export const getVoiceRoomAgoraToken = async (id: string) => {
  const res = await api.get(`/voice-rooms/${id}/agora-token`);
  return res.data;
};

export const getMyActiveVoiceRoom = async () => {
  const res = await api.get('/voice-rooms/active/me');
  return res.data;
};

export const sendVoiceRoomHeartbeat = async (id: string) => {
  const res = await api.post(`/voice-rooms/${id}/heartbeat`);
  return res.data;
};

export const endVoiceRoomApi = async (id: string) => {
  const res = await api.delete(`/voice-rooms/${id}`);
  return res.data;
};

export const getVoiceRoomRequests = async (id: string) => {
  const res = await api.get(`/voice-rooms/${id}/requests`);
  return res.data;
};

// --- Leaderboards API ---
export interface LeaderboardUser {
  userId: string;
  rank: number;
  score: number;
  giftsCount?: number;
  username?: string;
  displayName?: string;
  avatarUrl?: string;
  level?: number;
  levelBadgeUrl?: string;
  pkWins?: number;
  pkLosses?: number;
  pkDraws?: number;
  pkWinStreak?: number;
  pkBestStreak?: number;
}

export const getTopGifters = async (
  period: 'daily' | 'weekly' | 'monthly' | 'all_time' = 'weekly',
  limit = 50,
): Promise<LeaderboardUser[]> => {
  const res = await api.get(`/leaderboards/gifters?period=${period}&limit=${limit}`);
  return res.data;
};

export const getTopBroadcasters = async (
  period: 'daily' | 'weekly' | 'monthly' | 'all_time' = 'weekly',
  limit = 50,
): Promise<LeaderboardUser[]> => {
  const res = await api.get(`/leaderboards/broadcasters?period=${period}&limit=${limit}`);
  return res.data;
};

export const getPkChampions = async (
  sortBy: 'streak' | 'wins' = 'streak',
  limit = 50,
): Promise<LeaderboardUser[]> => {
  const res = await api.get(`/leaderboards/pk-champions?sortBy=${sortBy}&limit=${limit}`);
  return res.data;
};

export const getUserLeaderboardRank = async (
  userId: string,
  category: 'gifters' | 'broadcasters' | 'pk-champions',
  period: 'daily' | 'weekly' | 'monthly' | 'all_time' = 'weekly',
  sortBy: 'streak' | 'wins' = 'streak',
) => {
  const res = await api.get(
    `/leaderboards/user-rank?userId=${userId}&category=${category}&period=${period}&sortBy=${sortBy}`,
  );
  return res.data;
};

export interface AppNotification {
  _id: string;
  recipient: string;
  sender?: {
    _id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
  };
  type:
    | 'SYSTEM'
    | 'NEW_FOLLOWER'
    | 'GIFT_RECEIVED'
    | 'PK_INVITE'
    | 'PK_RESULT'
    | 'LEVEL_UP'
    | 'CALL_MISSED'
    | 'EARNINGS_AVAILABLE'
    | 'WITHDRAWAL_UPDATED';
  title: string;
  message: string;
  data?: Record<string, any>;
  isRead: boolean;
  createdAt: string;
}

export type WithdrawalStatus =
  | 'pending' | 'under_review' | 'approved' | 'processing' | 'paid'
  | 'rejected' | 'cancelled' | 'failed' | 'reconciliation_required';

export type WithdrawalRecord = {
  id: string;
  requestId: string;
  payoutMethodId: string;
  diamonds: number;
  currency: string;
  diamondsPerUsd: number;
  grossAmountMinor: number;
  feeBps: number;
  feeAmountMinor: number;
  netAmountMinor: number;
  status: WithdrawalStatus;
  createdAt: string;
  updatedAt: string;
  reason?: string;
  paymentReference?: string;
  canCancel: boolean;
  timeline: { status: WithdrawalStatus; at: string }[];
};

export const getWithdrawal = async (withdrawalId: string): Promise<WithdrawalRecord> => {
  if (typeof withdrawalId !== 'string' || !/^[a-f\d]{24}$/i.test(withdrawalId)) {
    throw new Error('Invalid withdrawal ID');
  }
  const response = await api.get(`/withdrawals/${encodeURIComponent(withdrawalId)}`);
  return response.data;
};

export const getNotifications = async (
  page = 1,
  limit = 20,
): Promise<{
  notifications: AppNotification[];
  total: number;
  unreadCount: number;
  page: number;
  pages: number;
}> => {
  const res = await api.get(`/notifications?page=${page}&limit=${limit}`);
  return res.data;
};

export const getUnreadNotificationsCount = async (): Promise<number> => {
  const res = await api.get('/notifications/unread-count');
  return res.data.count;
};

export const markNotificationAsRead = async (id: string) => {
  const res = await api.patch(`/notifications/${id}/read`);
  return res.data;
};

export const markAllNotificationsAsRead = async () => {
  const res = await api.patch('/notifications/read-all');
  return res.data;
};

export const deleteNotification = async (id: string) => {
  const res = await api.delete(`/notifications/${id}`);
  return res.data;
};

export interface AppBanner {
  _id: string;
  title?: string;
  imageUrl: string;
  linkUrl?: string;
  isActive: boolean;
  sortOrder: number;
}

export const getBanners = async (): Promise<AppBanner[]> => {
  try {
    const res = await api.get('/banners');
    return Array.isArray(res.data) ? res.data : [];
  } catch (err) {
    console.log('Error fetching banners:', err);
    return [];
  }
};
