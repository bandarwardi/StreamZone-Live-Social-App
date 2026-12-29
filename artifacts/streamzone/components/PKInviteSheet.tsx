import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getPkCandidates, getPkStatus } from '@/services/api';
import { socketService } from '@/services/socketService';
import { Avatar } from './StreamZoneApp';

interface Props {
  visible: boolean;
  onClose: () => void;
  currentBroadcastId: string;
  palette: any;
  pendingInvite?: any;
}

export function PKInviteSheet({
  visible,
  onClose,
  currentBroadcastId,
  palette,
  pendingInvite: restoredInvite,
}: Props) {
  const insets = useSafeAreaInsets();
  const [broadcasts, setBroadcasts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [available, setAvailable] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyBroadcastId, setBusyBroadcastId] = useState<string | null>(null);
  const [pending, setPending] = useState<any>(null);
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [clockTick, setClockTick] = useState(0);
  const requestGeneration = useRef(0);
  const restoredBattleId = useRef<string | null>(null);

  useEffect(() => {
    if (restoredInvite?.status === 'active' || restoredInvite?.status === 'ended') {
      restoredBattleId.current = null;
      setPending(null);
      return;
    }
    if (restoredInvite) {
      restoredBattleId.current = restoredInvite.battleId || null;
      const expiresAt = new Date(restoredInvite.expiresAt).getTime();
      const serverTime = restoredInvite.serverTime ? new Date(restoredInvite.serverTime).getTime() : Date.now();
      setPending({
        ...restoredInvite,
        fromSnapshot: true,
        deadlineLocalMs: Date.now() + Math.max(0, expiresAt - serverTime),
      });
    } else {
      const previousBattleId = restoredBattleId.current;
      restoredBattleId.current = null;
      setPending((current: any) => current?.fromSnapshot || current?.battleId === previousBattleId ? null : current);
    }
  }, [restoredInvite?.battleId, restoredInvite?.expiresAt, restoredInvite?.revision, restoredInvite?.status]);

  useEffect(() => {
    if (!visible) return;
    const generation = ++requestGeneration.current;
    let active = true;
    setLoading(true);
    setNotice('');
    const timer = setTimeout(() => {
      getPkCandidates(currentBroadcastId, query, null, 20)
        .then((page) => {
          if (!active || requestGeneration.current !== generation) return;
          setBroadcasts(Array.isArray(page?.data) ? page.data : []);
          setNextCursor(page?.nextCursor ?? null);
          setHasMore(!!page?.hasMore);
          setAvailable(page?.available !== false);
        })
        .catch((error) => {
          if (active && requestGeneration.current === generation) {
            setBroadcasts([]);
            setNotice(error?.response?.data?.message || 'Could not load eligible broadcasters.');
          }
        })
        .finally(() => {
          if (active && requestGeneration.current === generation) setLoading(false);
        });
    }, query ? 250 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [visible, currentBroadcastId, query, refresh]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    getPkStatus(currentBroadcastId).then((snapshot) => {
      if (!active) return;
      const pk = snapshot?.pk;
      if (pk?.status === 'invited' && pk?.pkRole === 'hostA') {
        const expiresAt = pk.inviteExpiresAt;
        const expiresAtMs = new Date(expiresAt).getTime();
        const serverTimeMs = new Date(snapshot.serverTime).getTime();
        setPending({
          battleId: pk.battleId?.toString?.() || pk.battleId,
          revision: pk.revision,
          expiresAt,
          serverTime: snapshot.serverTime,
          fromSnapshot: true,
          deadlineLocalMs: Date.now() + Math.max(0, expiresAtMs - serverTimeMs),
          opponentBroadcastId: pk.opponentBroadcastId?._id || pk.opponentBroadcastId,
          opponentName: snapshot.battle?.hostB?.displayName || snapshot.battle?.hostB?.username,
        });
      } else if (pk?.status !== 'invited' || pk?.pkRole !== 'hostA') {
        setPending((current: any) => current?.battleId ? null : current);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [visible, currentBroadcastId]);

  useEffect(() => {
    if (!visible || !pending?.expiresAt) return;
    const timer = setInterval(() => setClockTick((tick) => tick + 1), 1000);
    return () => clearInterval(timer);
  }, [visible, pending?.battleId, pending?.expiresAt]);

  useEffect(() => {
    if (!visible) return;
    const handleClosed = (event: any) => {
      if (event?.battleId && pending?.battleId && event.battleId !== pending.battleId) return;
      if (event?.broadcastA !== currentBroadcastId) return;
      setPending(null);
      setNotice(event.status === 'declined' ? 'The invited broadcaster declined.' : 'The PK invitation is no longer active.');
    };
    const handleStarted = (event: any) => {
      if (pending?.battleId && event?.battleId !== pending.battleId) return;
      const broadcastAId = (event?.broadcastA?._id || event?.broadcastIdA || event?.broadcastA || '').toString();
      if (broadcastAId !== currentBroadcastId) return;
      setPending(null);
      setNotice('The PK battle has started.');
    };
    socketService.on('pkInvitationClosed', handleClosed);
    socketService.on('pkStarted', handleStarted);
    return () => {
      socketService.off('pkInvitationClosed', handleClosed);
      socketService.off('pkStarted', handleStarted);
    };
  }, [visible, currentBroadcastId, pending?.battleId]);

  const remainingSeconds = pending?.deadlineLocalMs
    ? Math.max(0, Math.ceil((pending.deadlineLocalMs - Date.now()) / 1000))
    : 0;
  void clockTick;

  const loadMore = async () => {
    if (!hasMore || loadingMore || !nextCursor) return;
    setLoadingMore(true);
    try {
      const page = await getPkCandidates(currentBroadcastId, query, nextCursor, 20);
      setBroadcasts((current) => {
        const seen = new Set(current.map((item) => item._id));
        return [...current, ...(page?.data ?? []).filter((item: any) => !seen.has(item._id))];
      });
      setNextCursor(page?.nextCursor ?? null);
      setHasMore(!!page?.hasMore);
    } catch (error: any) {
      setNotice(error?.response?.data?.message || 'Could not load more broadcasters.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleInvite = async (opponentBroadcastId: string, opponentName: string) => {
    if (busyBroadcastId || pending) return;
    setBusyBroadcastId(opponentBroadcastId);
    setNotice('');
    try {
      const response = await socketService.invitePk(currentBroadcastId, opponentBroadcastId);
      if (response?.status !== 'invited') throw new Error('That broadcast is no longer eligible for PK.');
      setPending({
        battleId: response.battleId,
        revision: response.revision,
        expiresAt: response.expiresAt,
        serverTime: response.serverTime || new Date().toISOString(),
        deadlineLocalMs: Date.now() + Math.max(0,
          new Date(response.expiresAt).getTime() - new Date(response.serverTime || Date.now()).getTime()),
        opponentBroadcastId,
        opponentName,
        fromSnapshot: false,
      });
    } catch (error: any) {
      setNotice(error?.message || 'Could not send the PK invitation.');
    } finally {
      setBusyBroadcastId(null);
    }
  };

  const handleCancel = async () => {
    if (!pending) return;
    setBusyBroadcastId(pending.opponentBroadcastId || currentBroadcastId);
    setNotice('');
    try {
      await socketService.cancelPkInvite(currentBroadcastId, pending.battleId);
      setPending(null);
    } catch (error: any) {
      setNotice(error?.message || 'Could not cancel the PK invitation.');
    } finally {
      setBusyBroadcastId(null);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: palette.panel || '#1e102d', paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="flame" size={20} color="#f43f5e" style={{ marginRight: 6 }} />
              <Text style={[styles.title, { color: palette.foreground || '#fff' }]}>
                Challenge a Live Streamer (PK)
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={24} color={palette.mutedForeground || '#94a3b8'} />
            </Pressable>
          </View>
          <Text style={[styles.subtitle, { color: palette.mutedText || '#94a3b8' }]}>
            Highest gift score wins!
          </Text>

          <View style={styles.searchBox}>
            <Ionicons name="search" size={17} color="#94a3b8" style={{ marginRight: 8 }} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search live broadcasters"
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
              style={styles.searchInput}
            />
            <Pressable onPress={() => setQuery('')} hitSlop={10}>
              <Ionicons name="close-circle" size={17} color={query ? '#cbd5e1' : 'transparent'} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Refresh candidates" onPress={() => setRefresh(n => n + 1)} hitSlop={8}>
              <Ionicons name="refresh" size={18} color="#cbd5e1" />
            </Pressable>
          </View>

          {pending && (
            <View style={styles.outgoingInvite}>
              <View style={{ flex: 1 }}>
                <Text style={styles.outgoingTitle}>Invitation sent{pending.opponentName ? ' · ' + pending.opponentName : ''}</Text>
                <Text style={styles.outgoingMeta}>
                  {remainingSeconds > 0 ? `Expires in ${remainingSeconds}s` : 'Waiting for the invitation to close'}
                </Text>
              </View>
              <Pressable onPress={handleCancel} disabled={!!busyBroadcastId} style={styles.cancelButton}>
                {busyBroadcastId ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.cancelText}>Cancel</Text>}
              </Pressable>
            </View>
          )}
          {!!notice && <Text style={styles.noticeText}>{notice}</Text>}

          {loading ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color="#f43f5e" />
              <Text style={{ color: '#94a3b8', marginTop: 12 }}>Finding active broadcasters...</Text>
            </View>
          ) : broadcasts.length === 0 ? (
            <View style={styles.centerContainer}>
              <Ionicons name="videocam-off-outline" size={48} color="#64748b" />
              <Text style={{ color: '#cbd5e1', fontSize: 16, fontWeight: '700', marginTop: 12 }}>
                {!available ? 'Video PK is currently unavailable' : query ? 'No eligible broadcasters match your search' : 'No eligible streamers are live right now'}
              </Text>
              <Text style={{ color: '#94a3b8', fontSize: 12, textAlign: 'center', marginTop: 6, paddingHorizontal: 30 }}>
                {available ? 'When another user starts a live broadcast, you can challenge them to a PK battle.' : 'Please check again later.'}
              </Text>
            </View>
          ) : (
            <FlatList
              keyboardShouldPersistTaps="handled"
              data={broadcasts}
              keyExtractor={(item) => item._id}
              contentContainerStyle={{ paddingBottom: 24 }}
              onEndReached={loadMore}
              onEndReachedThreshold={0.35}
              ListFooterComponent={loadingMore ? <ActivityIndicator color="#f43f5e" style={{ padding: 16 }} /> : null}
              renderItem={({ item }) => {
                const broadcaster = item.broadcaster || {};
                const isPending = pending?.opponentBroadcastId === item._id;
                const isBusy = busyBroadcastId === item._id;

                return (
                  <View style={[styles.userRow, { borderColor: 'rgba(255,255,255,0.08)' }]}>
                    <Avatar uri={broadcaster.avatarUrl} size={46} ring />
                    <View style={styles.userInfo}>
                      <Text style={[styles.username, { color: '#ffffff' }]} numberOfLines={1}>
                        {broadcaster.displayName || broadcaster.username || 'Live Streamer'}
                      </Text>
                      <Text style={[styles.metaText, { color: '#94a3b8' }]} numberOfLines={1}>
                        {item.title || 'Live Broadcast'} • {item.category || 'General'}
                      </Text>
                      <View style={styles.badgeRow}>
                        <View style={styles.liveTag}>
                          <View style={styles.liveDot} />
                          <Text style={styles.liveText}>LIVE</Text>
                        </View>
                        <Text style={styles.viewerCount}>
                          👥 {item.viewerCount || 0}
                        </Text>
                      </View>
                    </View>

                    {isPending ? (
                      <View style={styles.pendingBadge}>
                        <ActivityIndicator size="small" color="#f59e0b" style={{ marginRight: 6 }} />
                        <Text style={styles.pendingText}>Waiting ({remainingSeconds}s)</Text>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => handleInvite(item._id, broadcaster.displayName || broadcaster.username || 'Broadcaster')}
                        disabled={!!pending || !!busyBroadcastId}
                        style={styles.challengeButton}
                      >
                        {isBusy ? <ActivityIndicator size="small" color="#fff" style={{ marginRight: 4 }} /> : <Ionicons name="flash" size={15} color="#ffffff" style={{ marginRight: 4 }} />}
                        <Text style={styles.challengeText}>Challenge</Text>
                      </Pressable>
                    )}
                  </View>
                );
              }}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 16,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 16,
  },
  searchBox: {
    height: 42,
    borderRadius: 14,
    paddingHorizontal: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  searchInput: { flex: 1, color: '#fff', fontSize: 13, paddingVertical: 0 },
  outgoingInvite: {
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
    backgroundColor: 'rgba(245,158,11,0.10)',
    borderRadius: 14,
    padding: 10,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  outgoingTitle: { color: '#fbbf24', fontSize: 13, fontWeight: '800' },
  outgoingMeta: { color: '#cbd5e1', fontSize: 11, marginTop: 2 },
  cancelButton: { backgroundColor: '#be123c', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 16, minWidth: 68, alignItems: 'center' },
  cancelText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  noticeText: { color: '#fda4af', fontSize: 12, marginBottom: 8 },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#f43f5e',
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  username: {
    fontSize: 15,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 12,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 8,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#ef4444',
    marginRight: 4,
  },
  liveText: {
    color: '#ef4444',
    fontSize: 10,
    fontWeight: '800',
  },
  viewerCount: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  challengeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f43f5e',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  challengeText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  pendingText: {
    color: '#f59e0b',
    fontSize: 12,
    fontWeight: '700',
  },
});
