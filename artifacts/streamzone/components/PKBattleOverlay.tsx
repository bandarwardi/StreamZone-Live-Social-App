import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PkSessionData } from '@/store/useStreamStore';
import { Avatar } from './StreamZoneApp';
import { useRouter } from 'expo-router';
import { useAuth } from '@/store/authStore';

interface Props {
  pkSession: PkSessionData;
  isBroadcaster?: boolean;
  currentBroadcastId?: string;
  palette: any;
  topGifters?: { hostA: any[]; hostB: any[] } | null;
  onEndEarly?: () => void;
  onDismissWinner?: () => void;
  onGift?: (side: 'hostA' | 'hostB') => void;
  onNewBattle?: () => void;
  topOffset?: number;
  ending?: boolean;
}

export function PKBattleOverlay({
  pkSession,
  isBroadcaster,
  currentBroadcastId,
  palette,
  topGifters,
  onEndEarly,
  onDismissWinner,
  onGift,
  onNewBattle,
  topOffset = 75,
  ending = false,
}: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (pkSession.endsAt) {
      const diff = Math.max(0, Math.floor((new Date(pkSession.endsAt).getTime() - Date.now()) / 1000));
      return diff;
    }
    return pkSession.durationSeconds || 600;
  });

  // Calculate scores & percentages
  const scoreA = pkSession.scores?.hostA || 0;
  const scoreB = pkSession.scores?.hostB || 0;
  const totalScore = Math.max(scoreA + scoreB, 1);
  const percentA = scoreA + scoreB ? Math.round((scoreA / totalScore) * 100) : 50;

  // Animated progress bar
  const progressAnim = useRef(new Animated.Value(50)).current;
  useEffect(() => {
    Animated.spring(progressAnim, {
      toValue: percentA,
      useNativeDriver: false,
      friction: 8,
      tension: 40,
    }).start();
  }, [percentA]);

  // Countdown timer based on endsAt
  useEffect(() => {
    const interval = setInterval(() => {
      if (pkSession.endsAt) {
        const remaining = Math.max(
          0,
          Math.floor((new Date(pkSession.endsAt).getTime() - Date.now()) / 1000)
        );
        setSecondsLeft(remaining);
      } else {
        setSecondsLeft((prev) => Math.max(0, prev - 1));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [pkSession.endsAt]);

  const formatTimer = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [secondsLeft]);

  // Determine sides
  const hostA = pkSession.hostAUser || {};
  const hostB = pkSession.hostBUser || {};

  const isEnded = pkSession.status === 'ended';
  const isCalculating = !isEnded && secondsLeft <= 0;
  const winnerResult = pkSession.result; // 'hostA' | 'hostB' | 'draw'

  const isHostAWinner = isEnded && winnerResult === 'hostA';
  const isHostBWinner = isEnded && winnerResult === 'hostB';
  const isDraw = isEnded && winnerResult === 'draw';

  // Extract contributors per side
  const giftersA =
    topGifters?.hostA && topGifters.hostA.length > 0
      ? topGifters.hostA
      : pkSession.topGifters?.filter((g: any) => g.side === 'hostA') || [];
  const giftersB =
    topGifters?.hostB && topGifters.hostB.length > 0
      ? topGifters.hostB
      : pkSession.topGifters?.filter((g: any) => g.side === 'hostB') || [];

  return (
    <View style={[styles.container, { top: topOffset }]} pointerEvents="box-none">
      {/* PK score and host cards */}
      <View style={styles.topBar} pointerEvents="box-none">
        <View style={styles.pkTimer}><Text style={styles.timerText}>PK  {formatTimer}</Text></View>
        <View style={styles.pkScores}>
          <Text style={styles.scoreNumber}>{scoreA.toLocaleString()}</Text>
          <Text style={styles.scoreNumber}>{scoreB.toLocaleString()}</Text>
        </View>
        <View style={styles.progressBarWrapper}>
          <View style={styles.progressBarBg}>
            <Animated.View style={[styles.progressSegmentA, { backgroundColor: '#8b5cf6', width: progressAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]} />
          </View>
          <View style={[styles.vsMarker, { left: Math.max(4, Math.min(96, percentA)) + '%' }]}><Text style={styles.vsText}>VS</Text></View>
        </View>
        <View style={styles.hostCards}>
          {(['hostA', 'hostB'] as const).map(side => {
            const host = side === 'hostA' ? hostA : hostB;
            const supporters = side === 'hostA' ? giftersA : giftersB;
            const leading = side === 'hostA' ? scoreA > scoreB : scoreB > scoreA;
            const isSelf = !!host?._id && String(host._id) === String(user?._id);
            return <View key={side} style={styles.hostCard}>
              <View style={styles.crownSlot}>{leading && <Ionicons name="trophy" size={16} color="#fbbf24" />}</View>
              <View style={[styles.hostPortrait, leading && styles.hostLeading]}><Avatar uri={host.avatarUrl} size={52} /></View>
              <Text numberOfLines={1} style={styles.cardName}>{host.displayName || host.username || 'Host'}</Text>
              <View style={styles.supporterStrip}>
                {supporters.slice(0, 3).map((g: any, i: number) => <Pressable key={String(g.userId || i)}
                  accessibilityRole="button" accessibilityLabel={'Supporter ' + (g.displayName || g.username || '') + ', ' + g.totalCoins + ' points'}
                  onPress={() => { const id = g.userId?._id || g.userId; if (id) router.push({ pathname: '/user-profile/[id]', params: { id: String(id) } }); }}
                  style={styles.supporterItem}>
                  <Avatar uri={g.avatarUrl} size={22} /><Text style={styles.topGifterScore}>{g.totalCoins >= 1000 ? (g.totalCoins / 1000).toFixed(1) + 'k' : g.totalCoins}</Text>
                </Pressable>)}
              </View>
              {!isEnded && onGift && <Pressable accessibilityRole="button" disabled={isSelf} onPress={() => onGift(side)}
                style={[styles.cardGift, isSelf && { opacity: 0.45 }]}>
                <Ionicons name="gift-outline" size={14} color="#fff" /><Text style={styles.cardGiftText}>Send gift</Text>
              </Pressable>}
            </View>;
          })}
        </View>
      </View>

      {/* Calculating indicator when time expires before socket event arrives */}
      {isCalculating && (
        <View style={styles.calculatingOverlay}>
          <Ionicons name="hourglass" size={20} color="#f59e0b" />
          <Text style={styles.calculatingText}>Time's Up! Finalizing Battle...</Text>
        </View>
      )}

      {!isEnded && (pkSession.hostConnections || []).filter(host => host.status === 'disconnected').map(host => {
        const name = host.broadcastId === pkSession.broadcastIdA ? hostA.displayName || 'Host A' : hostB.displayName || 'Host B';
        const remaining = host.reconnectDeadline ? Math.max(0, Math.ceil((new Date(host.reconnectDeadline).getTime() - Date.now()) / 1000)) : null;
        return <View key={host.broadcastId} style={styles.connectionNotice}>
          <Text style={styles.timerText}>{name} disconnected{remaining !== null ? ' · Reconnect in ' + remaining + 's' : ''}</Text>
        </View>;
      })}
      {isEnded && <View style={styles.resultSummary}>
        <Ionicons name={isDraw ? 'remove-circle-outline' : 'trophy'} size={24} color="#fbbf24" />
        <Text style={styles.resultTitle}>{isDraw ? 'Draw' : isHostAWinner || isHostBWinner
          ? (isHostAWinner ? hostA.displayName || hostA.username || 'Host A' : hostB.displayName || hostB.username || 'Host B') + ' wins'
          : 'Battle ended'}</Text>
        <Text style={styles.timerText}>{({ time_up: 'Time completed', early_end: 'Ended by a host', admin_forced: 'Ended by an administrator', broadcast_ended: 'A broadcast ended' } as Record<string, string>)[pkSession.reason || ''] || 'Battle ended'}</Text>
        {pkSession.rewardStatus && <Text style={styles.timerText}>Rewards · {pkSession.rewardStatus === 'paid' ? 'Paid' : pkSession.rewardStatus === 'pending' ? 'Pending' : 'None'}</Text>}
        <View style={styles.resultActions}>
          {onDismissWinner && <Pressable style={styles.cardGift} onPress={onDismissWinner}><Text style={styles.cardGiftText}>Back to live</Text></Pressable>}
          {onNewBattle && <Pressable style={styles.cardGift} onPress={onNewBattle}><Text style={styles.cardGiftText}>New battle</Text></Pressable>}
          <Pressable style={styles.cardGift} onPress={() => router.push(pkSession.battleId ? { pathname: '/pk-history', params: { battleId: pkSession.battleId } } : '/pk-history')}><Text style={styles.cardGiftText}>History</Text></Pressable>
        </View>
      </View>}

      {/* Broadcaster controls (End Early button) */}
      {isBroadcaster && !isEnded && onEndEarly && (
        <Pressable disabled={ending} onPress={onEndEarly} style={styles.endEarlyButton}>
          <Ionicons name="stop-circle" size={14} color="#fff" style={{ marginRight: 4 }} />
          <Text style={styles.endEarlyText}>{ending ? 'Ending…' : 'End PK'}</Text>
        </Pressable>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 40 },
  topBar: { paddingHorizontal: 12 },
  pkTimer: { alignSelf: 'center', borderRadius: 12, backgroundColor: '#211942', paddingHorizontal: 12, paddingVertical: 3, marginBottom: 6 },
  timerText: { color: '#fff', fontSize: 11, fontFamily: 'Inter_700Bold' },
  pkScores: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  scoreNumber: { color: '#fff', fontSize: 14, fontFamily: 'Inter_700Bold' },
  progressBarWrapper: { height: 8, borderRadius: 4, backgroundColor: '#302a44' },
  progressBarBg: { flex: 1, borderRadius: 4, overflow: 'hidden' },
  progressSegmentA: { height: '100%', backgroundColor: '#8b5cf6' },
  vsMarker: { position: 'absolute', top: -6, marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: '#211942', alignItems: 'center', justifyContent: 'center' },
  vsText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  hostCards: { flexDirection: 'row', gap: 8, marginTop: 12 },
  hostCard: { flex: 1, minWidth: 0, alignItems: 'center', backgroundColor: 'rgba(36, 24, 43, 0.88)', borderColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderRadius: 16, padding: 8, gap: 4 },
  crownSlot: { height: 16 }, hostPortrait: { borderRadius: 32, borderWidth: 2, borderColor: 'transparent', padding: 2 },
  hostLeading: { borderColor: '#9d4edd' }, cardName: { color: '#fff', fontSize: 14, fontFamily: 'Inter_700Bold', maxWidth: '95%' },
  supporterStrip: { flexDirection: 'row', justifyContent: 'center', gap: 4, minHeight: 24 }, supporterItem: { alignItems: 'center' },
  topGifterScore: { color: '#fbbf24', fontSize: 9, fontWeight: '700' },
  cardGift: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.13)', paddingHorizontal: 10, paddingVertical: 5 },
  cardGiftText: { color: '#fff', fontSize: 12, fontFamily: 'Inter_700Bold' },
  connectionNotice: { alignSelf: 'center', backgroundColor: '#3a2438', borderRadius: 12, padding: 8, marginTop: 8 },
  resultSummary: { alignSelf: 'center', margin: 12, gap: 6, alignItems: 'center', backgroundColor: 'rgba(25, 16, 42, 0.95)', borderRadius: 18, padding: 14 },
  resultTitle: { color: '#fbbf24', fontSize: 18, fontWeight: '800' },
  resultActions: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' },
  endEarlyButton: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', backgroundColor: '#be123c', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginTop: 8 },
  endEarlyText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  calculatingOverlay: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', backgroundColor: '#211942', marginTop: 12, padding: 10, borderRadius: 20, gap: 6 },
  calculatingText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
