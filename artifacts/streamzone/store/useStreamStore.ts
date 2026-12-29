import { create } from 'zustand';

type Theme = 'dark' | 'light';
type Tab = 'home' | 'rooms' | 'messages' | 'profile';

export type TopGifter = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  totalCoins: number;
  side: 'hostA' | 'hostB';
};

export type PkStreakMilestone = {
  streak: number;
  diamonds: number;
  xp: number;
  badge?: string | null;
  label: string;
};

export type PkSessionData = {
  status: 'idle' | 'invited' | 'active' | 'ended';
  battleId?: string;
  revision?: number;
  broadcastIdA: string;
  broadcastIdB: string;
  hostAUser: any;
  hostBUser: any;
  scores: { hostA: number; hostB: number };
  startedAt: string | null;
  endsAt: string | null;
  durationSeconds: number;
  winnerId: string | null;
  result: 'hostA' | 'hostB' | 'draw' | null;
  reason?: string;
  rewardStatus?: 'pending' | 'paid' | 'not_applicable' | null;
  hostConnections?: Array<{ broadcastId: string; status: string; reconnectDeadline: string | null }>;
  bonusDiamonds?: number;
  streakMilestone?: PkStreakMilestone | null;
  winnerNewStreak?: number;
  topGifters?: TopGifter[];
};

export type IncomingPkInvite = {
  battleId?: string;
  revision?: number;
  serverTime?: string;
  fromBroadcast: any;
  toBroadcast: any;
  fromUser: any;
  toUser: any;
  durationSeconds: number;
  expiresAt: string;
};

type StreamStore = {
  theme: Theme;
  activeTab: Tab;
  loggedIn: boolean;
  coins: number;
  diamonds: number;
  following: string[];
  likedPosts: string[];
  readConversationIds: string[];
  pkScores: { left: number; right: number };
  pkSession: PkSessionData | null;
  incomingPkInvite: IncomingPkInvite | null;
  pkTopGifters: { hostA: TopGifter[]; hostB: TopGifter[] } | null;
  sentGiftCount: number;
  beautyOptions: { enabled: boolean; values: Record<string, number> };
  toggleTheme: () => void;
  setActiveTab: (tab: Tab) => void;
  setLoggedIn: (loggedIn: boolean) => void;
  toggleFollowing: (id: string) => void;
  togglePostLike: (id: string) => void;
  markConversationRead: (id: string) => void;
  addPkScore: (side: 'left' | 'right', amount: number) => void;
  resetPkScores: () => void;
  setPkSession: (
    session:
      | PkSessionData
      | null
      | ((prev: PkSessionData | null) => PkSessionData | null)
  ) => void;
  setIncomingPkInvite: (invite: IncomingPkInvite | null) => void;
  setPkTopGifters: (
    gifters: { hostA: TopGifter[]; hostB: TopGifter[] } | null,
  ) => void;
  updatePkBattleScores: (scores: { hostA: number; hostB: number }, revision?: number) => void;
  clearPkBattle: () => void;
  sendGift: (price: number) => boolean;
  recharge: (amount: number) => void;
  setBalances: (balances: { coins?: number; diamonds?: number }) => void;
  setBeautyOptions: (enabled: boolean, values: Record<string, number>) => void;
};

export const useStreamStore = create<StreamStore>((set, get) => ({
  theme: 'dark',
  activeTab: 'home',
  loggedIn: true,
  coins: 14690,
  diamonds: 25000,
  following: [],
  likedPosts: [],
  readConversationIds: [],
  pkScores: { left: 0, right: 0 },
  pkSession: null,
  incomingPkInvite: null,
  pkTopGifters: null,
  sentGiftCount: 0,
  beautyOptions: {
    enabled: false,
    values: { 'Smooth Skin': 0.5, 'Whiten': 0.7, 'Rosy': 0.1, 'Sharpness': 0.1 }
  },
  toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
  setActiveTab: (activeTab) => set({ activeTab }),
  setLoggedIn: (loggedIn) => set({ loggedIn }),
  toggleFollowing: (id) =>
    set((state) => ({
      following: state.following.includes(id)
        ? state.following.filter((item) => item !== id)
        : [...state.following, id],
    })),
  togglePostLike: (id) =>
    set((state) => ({
      likedPosts: state.likedPosts.includes(id)
        ? state.likedPosts.filter((item) => item !== id)
        : [...state.likedPosts, id],
    })),
  markConversationRead: (id) =>
    set((state) => ({
      readConversationIds: state.readConversationIds.includes(id)
        ? state.readConversationIds
        : [...state.readConversationIds, id],
    })),
  addPkScore: (side, amount) =>
    set((state) => ({
      pkScores: { ...state.pkScores, [side]: state.pkScores[side] + amount },
    })),
  resetPkScores: () => set({ pkScores: { left: 0, right: 0 } }),
  setPkSession: (session) =>
    set((state) => ({
      pkSession: typeof session === 'function' ? (session as any)(state.pkSession) : session,
    })),
  setIncomingPkInvite: (invite) => set({ incomingPkInvite: invite }),
  setPkTopGifters: (pkTopGifters) => set({ pkTopGifters }),
  updatePkBattleScores: (scores, revision) =>
    set((state) => ({
      pkSession: state.pkSession ? { ...state.pkSession, scores, ...(revision !== undefined ? { revision } : {}) } : null,
      pkScores: { left: scores.hostA, right: scores.hostB },
    })),
  clearPkBattle: () => set({ pkSession: null, incomingPkInvite: null, pkTopGifters: null }),
  sendGift: (price) => {
    if (get().coins < price) return false;
    set((state) => ({
      coins: state.coins - price,
      sentGiftCount: state.sentGiftCount + 1,
    }));
    return true;
  },
  recharge: (amount) => set((state) => ({ coins: state.coins + amount })),
  setBalances: (balances) =>
    set((state) => ({
      coins: balances.coins !== undefined ? balances.coins : state.coins,
      diamonds: balances.diamonds !== undefined ? balances.diamonds : state.diamonds,
    })),
  setBeautyOptions: (enabled, values) => set({ beautyOptions: { enabled, values } }),
}));
