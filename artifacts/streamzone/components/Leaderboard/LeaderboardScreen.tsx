import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/store/authStore';
import colors, { ThemeColors } from '@/constants/colors';
import {
  getTopGifters,
  getTopBroadcasters,
  getPkChampions,
  getUserLeaderboardRank,
  LeaderboardUser,
} from '@/services/api';

const { width } = Dimensions.get('window');

type LeaderboardCategory = 'gifters' | 'broadcasters' | 'pk';
type LeaderboardPeriod = 'daily' | 'weekly' | 'monthly' | 'all_time';
type PkSort = 'streak' | 'wins';

interface LeaderboardScreenProps {
  palette?: ThemeColors;
  onBack?: () => void;
}

export function LeaderboardScreen({
  palette = colors.dark,
  onBack,
}: LeaderboardScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [category, setCategory] = useState<LeaderboardCategory>('gifters');
  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly');
  const [pkSort, setPkSort] = useState<PkSort>('streak');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [myRankInfo, setMyRankInfo] = useState<{ rank: number | null; entry: any } | null>(null);

  const formatNumber = (num: number = 0) => {
    if (num >= 1_000_000) {
      return (num / 1_000_000).toFixed(1) + 'M';
    }
    if (num >= 1_000) {
      return (num / 1_000).toFixed(1) + 'K';
    }
    return num.toLocaleString();
  };

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setMyRankInfo(null);
      let data: LeaderboardUser[] = [];

      if (category === 'gifters') {
        data = await getTopGifters(period, 50);
      } else if (category === 'broadcasters') {
        data = await getTopBroadcasters(period, 50);
      } else {
        data = await getPkChampions(pkSort, 50);
      }

      setUsers(Array.isArray(data) ? data : []);

      // Fetch user's own rank if logged in
      const currentUserId = (user as any)?._id || (user as any)?.id;
      if (currentUserId) {
        try {
          const apiCat = category === 'pk' ? 'pk-champions' : category;
          const rankRes = await getUserLeaderboardRank(
            currentUserId,
            apiCat as any,
            period,
            pkSort,
          );
          setMyRankInfo(rankRes);
        } catch (e) {
          // ignore rank error
        }
      }
    } catch (error) {
      console.error('Failed to load leaderboard:', error);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [category, period, pkSort, user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleUserPress = (userId?: string) => {
    if (userId) {
      router.push({
        pathname: '/user-profile/[id]',
        params: { id: userId },
      });
    }
  };

  // Top 3 for Podium
  const top1 = users[0] || null;
  const top2 = users[1] || null;
  const top3 = users[2] || null;
  const remainingUsers = users.slice(3);

  const getMetricLabel = (item: LeaderboardUser) => {
    if (category === 'gifters') {
      return {
        val: formatNumber(item.score),
        unit: 'Coins',
        icon: 'wallet' as const,
        color: palette.gold,
      };
    }
    if (category === 'broadcasters') {
      return {
        val: formatNumber(item.score),
        unit: 'Diamonds',
        icon: 'diamond' as const,
        color: palette.cyan,
      };
    }
    return {
      val: pkSort === 'streak' ? `${item.pkWinStreak || item.score || 0} Streaks` : `${item.pkWins || item.score || 0} Wins`,
      unit: '',
      icon: 'flash' as const,
      color: '#FF6B6B',
    };
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      {/* Top Header */}
      <LinearGradient
        colors={['#2A164D', '#150E28', palette.background]}
        style={[styles.headerGradient, { paddingTop: Math.max(insets.top, 16) + 4 }]}
      >
        <View style={styles.navBar}>
          <Pressable
            onPress={onBack ? onBack : () => router.back()}
            style={[styles.navBtn, { backgroundColor: 'rgba(255,255,255,0.08)' }]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={22} color={palette.foreground} />
          </Pressable>

          <View style={styles.titleContainer}>
            <View style={styles.titleRow}>
              <Ionicons name="trophy" size={22} color={palette.gold} style={{ marginRight: 6 }} />
              <Text style={[styles.headerTitle, { color: palette.foreground }]}>
                Leaderboard & Rankings
              </Text>
            </View>
            <Text style={[styles.headerSubtitle, { color: palette.mutedForeground }]}>
              HALL OF FAME
            </Text>
          </View>

          <View style={{ width: 40 }} />
        </View>

        {/* Main Category Tabs */}
        <View style={[styles.categoryTabsContainer, { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
          <Pressable
            onPress={() => setCategory('gifters')}
            style={[
              styles.categoryTab,
              category === 'gifters' && [styles.categoryTabActive, { backgroundColor: palette.primary }],
            ]}
          >
            <Ionicons
              name="gift"
              size={16}
              color={category === 'gifters' ? '#fff' : palette.mutedForeground}
            />
            <Text
              style={[
                styles.categoryTabText,
                { color: category === 'gifters' ? '#fff' : palette.mutedForeground },
              ]}
            >
              Gifters
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setCategory('broadcasters')}
            style={[
              styles.categoryTab,
              category === 'broadcasters' && [styles.categoryTabActive, { backgroundColor: palette.purple }],
            ]}
          >
            <Ionicons
              name="radio"
              size={16}
              color={category === 'broadcasters' ? '#fff' : palette.mutedForeground}
            />
            <Text
              style={[
                styles.categoryTabText,
                { color: category === 'broadcasters' ? '#fff' : palette.mutedForeground },
              ]}
            >
              Broadcasters
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setCategory('pk')}
            style={[
              styles.categoryTab,
              category === 'pk' && [styles.categoryTabActive, { backgroundColor: '#E11D48' }],
            ]}
          >
            <Ionicons
              name="flame"
              size={16}
              color={category === 'pk' ? '#fff' : palette.mutedForeground}
            />
            <Text
              style={[
                styles.categoryTabText,
                { color: category === 'pk' ? '#fff' : palette.mutedForeground },
              ]}
            >
              PK Champions
            </Text>
          </Pressable>
        </View>

        {/* Filter Sub-Tabs */}
        <View style={styles.periodFilterRow}>
          {category !== 'pk' ? (
            <>
              {(['daily', 'weekly', 'monthly', 'all_time'] as LeaderboardPeriod[]).map((p) => {
                const labels: Record<LeaderboardPeriod, string> = {
                  daily: 'Daily',
                  weekly: 'Weekly',
                  monthly: 'Monthly',
                  all_time: 'All Time',
                };
                const active = period === p;
                return (
                  <Pressable
                    key={p}
                    onPress={() => setPeriod(p)}
                    style={[
                      styles.periodPill,
                      active && [styles.periodPillActive, { borderColor: palette.gold }],
                    ]}
                  >
                    <Text
                      style={[
                        styles.periodPillText,
                        { color: active ? palette.gold : palette.mutedForeground },
                        active && { fontWeight: '700' },
                      ]}
                    >
                      {labels[p]}
                    </Text>
                  </Pressable>
                );
              })}
            </>
          ) : (
            <>
              <Pressable
                onPress={() => setPkSort('streak')}
                style={[
                  styles.periodPill,
                  pkSort === 'streak' && [styles.periodPillActive, { borderColor: '#F43F5E' }],
                ]}
              >
                <Ionicons
                  name="flame"
                  size={13}
                  color={pkSort === 'streak' ? '#F43F5E' : palette.mutedForeground}
                  style={{ marginRight: 4 }}
                />
                <Text
                  style={[
                    styles.periodPillText,
                    { color: pkSort === 'streak' ? '#F43F5E' : palette.mutedForeground },
                    pkSort === 'streak' && { fontWeight: '700' },
                  ]}
                >
                  Win Streaks
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setPkSort('wins')}
                style={[
                  styles.periodPill,
                  pkSort === 'wins' && [styles.periodPillActive, { borderColor: palette.gold }],
                ]}
              >
                <Ionicons
                  name="trophy"
                  size={13}
                  color={pkSort === 'wins' ? palette.gold : palette.mutedForeground}
                  style={{ marginRight: 4 }}
                />
                <Text
                  style={[
                    styles.periodPillText,
                    { color: pkSort === 'wins' ? palette.gold : palette.mutedForeground },
                    pkSort === 'wins' && { fontWeight: '700' },
                  ]}
                >
                  Most Wins
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </LinearGradient>

      {/* Main Content Area */}
      {loading && !refreshing ? (
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={palette.primary} />
          <Text style={[styles.loadingText, { color: palette.mutedForeground }]}>
            Loading leaderboard...
          </Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 20) + 70,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={palette.primary}
              colors={[palette.primary]}
            />
          }
        >
          {users.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyIconCircle, { backgroundColor: 'rgba(255,255,255,0.04)' }]}>
                <Ionicons name="trophy-outline" size={54} color={palette.mutedForeground} />
              </View>
              <Text style={[styles.emptyTitle, { color: palette.foreground }]}>
                No leaders in this period yet
              </Text>
              <Text style={[styles.emptySubtitle, { color: palette.mutedForeground }]}>
                Be the first to compete and take the podium!
              </Text>
            </View>
          ) : (
            <>
              {/* Podium Section for Top 3 */}
              <View style={styles.podiumWrapper}>
                {/* 2nd Place (Left) */}
                {top2 ? (
                  <View style={styles.podiumColumn}>
                    <Pressable
                      style={styles.podiumUserCard}
                      onPress={() => handleUserPress(top2.userId)}
                    >
                      <View style={styles.crownContainer}>
                        <Ionicons name="ribbon" size={20} color="#CBD5E1" />
                      </View>
                      <View style={[styles.avatarRing, { borderColor: '#94A3B8', width: 68, height: 68, borderRadius: 34 }]}>
                        {top2.avatarUrl ? (
                          <Image source={{ uri: top2.avatarUrl }} style={styles.avatarImg} />
                        ) : (
                          <View style={[styles.avatarPlaceholder, { backgroundColor: '#334155' }]}>
                            <Text style={styles.avatarInitial}>
                              {(top2.displayName || top2.username || '2')[0]?.toUpperCase()}
                            </Text>
                          </View>
                        )}
                        <View style={[styles.rankTag, { backgroundColor: '#64748B' }]}>
                          <Text style={styles.rankTagText}>2</Text>
                        </View>
                      </View>
                      <Text style={[styles.podiumName, { color: palette.foreground }]} numberOfLines={1}>
                        {top2.displayName || top2.username || 'User'}
                      </Text>
                      {top2.level ? (
                        <View style={[styles.levelBadge, { backgroundColor: 'rgba(100, 116, 139, 0.4)' }]}>
                          <Text style={styles.levelBadgeText}>Lv.{top2.level}</Text>
                        </View>
                      ) : null}
                      <View style={styles.podiumScoreRow}>
                        <Ionicons name={getMetricLabel(top2).icon} size={12} color={getMetricLabel(top2).color} />
                        <Text style={[styles.podiumScoreText, { color: getMetricLabel(top2).color }]}>
                          {getMetricLabel(top2).val}
                        </Text>
                      </View>
                    </Pressable>
                    {/* Pillar 2 */}
                    <LinearGradient
                      colors={['#475569', '#1E293B', '#0F172A']}
                      style={[styles.podiumPillar, { height: 90 }]}
                    >
                      <Text style={styles.pillarNumber}>2</Text>
                    </LinearGradient>
                  </View>
                ) : null}

                {/* 1st Place (Center - Elevated) */}
                {top1 ? (
                  <View style={[styles.podiumColumn, styles.firstPlaceColumn]}>
                    <Pressable
                      style={styles.podiumUserCard}
                      onPress={() => handleUserPress(top1.userId)}
                    >
                      <View style={styles.crownContainer}>
                        <Ionicons name="trophy" size={28} color="#F59E0B" />
                      </View>
                      <View style={[styles.avatarRing, { borderColor: '#F59E0B', width: 84, height: 84, borderRadius: 42, borderWidth: 3 }]}>
                        {top1.avatarUrl ? (
                          <Image source={{ uri: top1.avatarUrl }} style={styles.avatarImg} />
                        ) : (
                          <View style={[styles.avatarPlaceholder, { backgroundColor: '#78350F' }]}>
                            <Text style={[styles.avatarInitial, { fontSize: 24 }]}>
                              {(top1.displayName || top1.username || '1')[0]?.toUpperCase()}
                            </Text>
                          </View>
                        )}
                        <View style={[styles.rankTag, { backgroundColor: '#F59E0B', width: 22, height: 22, borderRadius: 11 }]}>
                          <Text style={styles.rankTagText}>1</Text>
                        </View>
                      </View>
                      <Text style={[styles.podiumName, { color: palette.foreground, fontWeight: '800', fontSize: 14 }]} numberOfLines={1}>
                        {top1.displayName || top1.username || 'Champion'}
                      </Text>
                      {top1.level ? (
                        <View style={[styles.levelBadge, { backgroundColor: 'rgba(245, 158, 11, 0.3)' }]}>
                          <Text style={[styles.levelBadgeText, { color: '#FDE68A' }]}>Lv.{top1.level}</Text>
                        </View>
                      ) : null}
                      <View style={styles.podiumScoreRow}>
                        <Ionicons name={getMetricLabel(top1).icon} size={13} color={getMetricLabel(top1).color} />
                        <Text style={[styles.podiumScoreText, { color: getMetricLabel(top1).color, fontWeight: '800', fontSize: 13 }]}>
                          {getMetricLabel(top1).val}
                        </Text>
                      </View>
                    </Pressable>
                    {/* Pillar 1 */}
                    <LinearGradient
                      colors={['#F59E0B', '#B45309', '#78350F']}
                      style={[styles.podiumPillar, { height: 120 }]}
                    >
                      <Ionicons name="star" size={16} color="#FEF3C7" style={{ marginBottom: 2 }} />
                      <Text style={[styles.pillarNumber, { color: '#FFFBEB', fontSize: 28 }]}>1</Text>
                    </LinearGradient>
                  </View>
                ) : null}

                {/* 3rd Place (Right) */}
                {top3 ? (
                  <View style={styles.podiumColumn}>
                    <Pressable
                      style={styles.podiumUserCard}
                      onPress={() => handleUserPress(top3.userId)}
                    >
                      <View style={styles.crownContainer}>
                        <Ionicons name="ribbon-outline" size={18} color="#D97706" />
                      </View>
                      <View style={[styles.avatarRing, { borderColor: '#CD7F32', width: 68, height: 68, borderRadius: 34 }]}>
                        {top3.avatarUrl ? (
                          <Image source={{ uri: top3.avatarUrl }} style={styles.avatarImg} />
                        ) : (
                          <View style={[styles.avatarPlaceholder, { backgroundColor: '#451A03' }]}>
                            <Text style={styles.avatarInitial}>
                              {(top3.displayName || top3.username || '3')[0]?.toUpperCase()}
                            </Text>
                          </View>
                        )}
                        <View style={[styles.rankTag, { backgroundColor: '#B45309' }]}>
                          <Text style={styles.rankTagText}>3</Text>
                        </View>
                      </View>
                      <Text style={[styles.podiumName, { color: palette.foreground }]} numberOfLines={1}>
                        {top3.displayName || top3.username || 'User'}
                      </Text>
                      {top3.level ? (
                        <View style={[styles.levelBadge, { backgroundColor: 'rgba(180, 83, 9, 0.4)' }]}>
                          <Text style={styles.levelBadgeText}>Lv.{top3.level}</Text>
                        </View>
                      ) : null}
                      <View style={styles.podiumScoreRow}>
                        <Ionicons name={getMetricLabel(top3).icon} size={12} color={getMetricLabel(top3).color} />
                        <Text style={[styles.podiumScoreText, { color: getMetricLabel(top3).color }]}>
                          {getMetricLabel(top3).val}
                        </Text>
                      </View>
                    </Pressable>
                    {/* Pillar 3 */}
                    <LinearGradient
                      colors={['#92400E', '#78350F', '#451A03']}
                      style={[styles.podiumPillar, { height: 75 }]}
                    >
                      <Text style={styles.pillarNumber}>3</Text>
                    </LinearGradient>
                  </View>
                ) : null}
              </View>

              {/* Remaining Rank List (#4+) */}
              {remainingUsers.length > 0 && (
                <View style={styles.listSection}>
                  <Text style={[styles.listSectionTitle, { color: palette.mutedForeground }]}>
                    All Rankings
                  </Text>

                  {remainingUsers.map((item, idx) => {
                    const metric = getMetricLabel(item);
                    const rankNum = idx + 4;
                    return (
                      <Pressable
                        key={item.userId || idx}
                        onPress={() => handleUserPress(item.userId)}
                        style={[
                          styles.rankRow,
                          {
                            backgroundColor: palette.card,
                            borderColor: 'rgba(255,255,255,0.05)',
                          },
                        ]}
                      >
                        {/* Rank Position */}
                        <View style={styles.rankBadgeBox}>
                          <Text style={[styles.rankNumberText, { color: palette.mutedForeground }]}>
                            #{rankNum}
                          </Text>
                        </View>

                        {/* Avatar */}
                        <View style={styles.listAvatarWrapper}>
                          {item.avatarUrl ? (
                            <Image source={{ uri: item.avatarUrl }} style={styles.listAvatar} />
                          ) : (
                            <View style={[styles.listAvatar, { backgroundColor: palette.secondary, justifyContent: 'center', alignItems: 'center' }]}>
                              <Text style={[styles.avatarInitial, { fontSize: 14 }]}>
                                {(item.displayName || item.username || '?')[0]?.toUpperCase()}
                              </Text>
                            </View>
                          )}
                          {item.level ? (
                            <View style={[styles.smallLevelBadge, { backgroundColor: palette.primary }]}>
                              <Text style={styles.smallLevelText}>{item.level}</Text>
                            </View>
                          ) : null}
                        </View>

                        {/* User Details */}
                        <View style={styles.listUserDetails}>
                          <Text style={[styles.listUserName, { color: palette.foreground }]} numberOfLines={1}>
                            {item.displayName || item.username || 'User'}
                          </Text>
                          <Text style={[styles.listUserHandle, { color: palette.mutedForeground }]} numberOfLines={1}>
                            @{item.username || 'user'}
                          </Text>
                        </View>

                        {/* Score Metric */}
                        <View style={styles.listMetricBox}>
                          <View style={styles.scoreWithIcon}>
                            <Ionicons name={metric.icon} size={14} color={metric.color} style={{ marginRight: 4 }} />
                            <Text style={[styles.listScoreValue, { color: metric.color }]}>
                              {metric.val}
                            </Text>
                          </View>
                          {category === 'gifters' && item.giftsCount ? (
                            <Text style={[styles.listSubMetric, { color: palette.mutedForeground }]}>
                              {item.giftsCount} gifts
                            </Text>
                          ) : null}
                          {category === 'pk' && (
                            <Text style={[styles.listSubMetric, { color: palette.mutedForeground }]}>
                              W:{item.pkWins || 0} / L:{item.pkLosses || 0}
                            </Text>
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Sticky Current User Ranking Footer */}
      {user && (
        <View
          style={[
            styles.myRankBar,
            {
              backgroundColor: '#16102A',
              borderTopColor: 'rgba(255,255,255,0.1)',
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={styles.myRankContent}>
            <View style={styles.myRankLeft}>
              <View style={styles.myRankPill}>
                <Text style={styles.myRankPillText}>
                  {myRankInfo?.rank ? `#${myRankInfo.rank}` : 'Unranked'}
                </Text>
              </View>
              <View style={styles.myRankInfoCol}>
                <Text style={[styles.myRankTitle, { color: palette.foreground }]} numberOfLines={1}>
                  {user.displayName || user.username || 'You'}
                </Text>
                <Text style={[styles.myRankSubtitle, { color: palette.mutedForeground }]}>
                  {myRankInfo?.rank ? 'Your current rank in this leaderboard' : 'Not enough points yet'}
                </Text>
              </View>
            </View>

            <View style={styles.myRankScoreCol}>
              <View style={styles.scoreWithIcon}>
                <Ionicons
                  name={
                    category === 'gifters'
                      ? 'wallet'
                      : category === 'broadcasters'
                      ? 'diamond'
                      : 'flash'
                  }
                  size={14}
                  color={
                    category === 'gifters'
                      ? palette.gold
                      : category === 'broadcasters'
                      ? palette.cyan
                      : '#FF6B6B'
                  }
                  style={{ marginRight: 4 }}
                />
                <Text
                  style={[
                    styles.myRankScore,
                    {
                      color:
                        category === 'gifters'
                          ? palette.gold
                          : category === 'broadcasters'
                          ? palette.cyan
                          : '#FF6B6B',
                    },
                  ]}
                >
                  {myRankInfo?.entry?.score
                    ? formatNumber(myRankInfo.entry.score)
                    : '0'}
                </Text>
              </View>
              <Text style={[styles.listSubMetric, { color: palette.mutedForeground, textAlign: 'right' }]}>
                {category === 'gifters'
                  ? 'Coins'
                  : category === 'broadcasters'
                  ? 'Diamonds'
                  : pkSort === 'streak'
                  ? 'Streak'
                  : 'Wins'}
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerGradient: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  navBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleContainer: {
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 10,
    letterSpacing: 1.5,
    marginTop: 2,
    fontWeight: '600',
  },
  categoryTabsContainer: {
    flexDirection: 'row',
    borderRadius: 24,
    padding: 4,
    marginBottom: 12,
  },
  categoryTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  categoryTabActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  categoryTabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  periodFilterRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  periodPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
  },
  periodPillActive: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  periodPillText: {
    fontSize: 12,
  },
  centerLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 30,
  },
  emptyIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  podiumWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingTop: 24,
    marginBottom: 20,
  },
  podiumColumn: {
    flex: 1,
    alignItems: 'center',
  },
  firstPlaceColumn: {
    zIndex: 10,
    marginHorizontal: 4,
  },
  podiumUserCard: {
    alignItems: 'center',
    marginBottom: 8,
    width: '100%',
  },
  crownContainer: {
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarRing: {
    borderWidth: 2,
    padding: 2,
    position: 'relative',
    marginBottom: 6,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  rankTag: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  rankTagText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
  },
  podiumName: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    maxWidth: 95,
  },
  levelBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 8,
    marginTop: 2,
  },
  levelBadgeText: {
    color: '#CBD5E1',
    fontSize: 9,
    fontWeight: '700',
  },
  podiumScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 4,
  },
  podiumScoreText: {
    fontSize: 11,
    fontWeight: '700',
  },
  podiumPillar: {
    width: '100%',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
  },
  pillarNumber: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 22,
    fontWeight: '900',
  },
  listSection: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  listSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  rankBadgeBox: {
    width: 32,
    alignItems: 'flex-start',
  },
  rankNumberText: {
    fontSize: 14,
    fontWeight: '800',
  },
  listAvatarWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  listAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  smallLevelBadge: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fff',
  },
  smallLevelText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '800',
  },
  listUserDetails: {
    flex: 1,
  },
  listUserName: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  listUserHandle: {
    fontSize: 11,
  },
  listMetricBox: {
    alignItems: 'flex-end',
  },
  scoreWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listScoreValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  listSubMetric: {
    fontSize: 10,
    marginTop: 2,
  },
  myRankBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    paddingTop: 10,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 10,
  },
  myRankContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  myRankLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  myRankPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  myRankPillText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  myRankInfoCol: {},
  myRankTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  myRankSubtitle: {
    fontSize: 10,
    marginTop: 1,
  },
  myRankScoreCol: {
    alignItems: 'flex-end',
  },
  myRankScore: {
    fontSize: 15,
    fontWeight: '800',
  },
});
