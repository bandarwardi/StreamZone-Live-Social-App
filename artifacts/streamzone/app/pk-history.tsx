import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import colors from '@/constants/colors';
import { Avatar, Icon } from '@/components/StreamZoneApp';
import { getVideoPkBattle, getVideoPkHistory } from '@/services/api';

const nameOf = (user: any) => user?.displayName || user?.username || 'Host';
const dateOf = (value: string | null | undefined) => value && !Number.isNaN(Date.parse(value))
  ? new Date(value).toLocaleString() : 'Unavailable';
const outcome = (battle: any) => battle.result === 'draw' ? 'Draw' : battle.result === 'hostA'
  ? `${nameOf(battle.hostA)} won` : battle.result === 'hostB' ? `${nameOf(battle.hostB)} won` : 'Invitation closed';
const reasons: Record<string, string> = {
  time_up: 'Time completed', early_end: 'Ended by a host', admin_forced: 'Ended by an administrator',
  broadcast_ended: 'A broadcast ended', declined: 'Invitation declined', expired: 'Invitation expired',
  invite_expired: 'Invitation expired', cancelled: 'Invitation cancelled',
};

export default function VideoPkHistory() {
  const { battleId } = useLocalSearchParams<{ battleId?: string }>();
  const router = useRouter();
  const [records, setRecords] = useState<any[]>([]);
  const [battle, setBattle] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [side, setSide] = useState<'hostA' | 'hostB'>('hostA');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let current = true;
    setLoading(true); setError(false); setBattle(null); setSide('hostA');
    const load = battleId ? getVideoPkBattle(battleId).then(value => { if (current) setBattle(value); })
      : getVideoPkHistory().then(value => {
        if (!current) return;
        setRecords(value.data || []); setPage(1); setHasMore(!!value.hasMore);
      });
    load.catch(() => { if (current) setError(true); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [battleId, refresh]);
  const loadMore = useCallback(async () => {
    if (loading || battleId) return;
    setLoading(true); setError(false);
    try {
      const value = await getVideoPkHistory(page + 1);
      setRecords(previous => [...new Map([...previous, ...(value.data || [])].map(item => [item._id, item])).values()]);
      setPage(page + 1); setHasMore(!!value.hasMore);
    } catch { setError(true); } finally { setLoading(false); }
  }, [loading, battleId, page]);
  const openProfile = (id: string | undefined) => { if (id) router.push({ pathname: '/user-profile/[id]', params: { id } }); };
  return <SafeAreaView style={s.screen}>
    <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={s.round}><Icon name="arrow-back" size={22} color="#fff" /></Pressable>
      <Text style={s.title}>{battleId ? 'PK result' : 'Battle history'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Refresh" onPress={() => setRefresh(n => n + 1)} style={s.round}><Icon name="refresh" size={20} color="#fff" /></Pressable>
    </View>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      {loading && <ActivityIndicator color={colors.dark.primary} />}
      {error && <View style={s.card}><Text style={s.body}>Could not load battle history.</Text><Pressable onPress={() => setRefresh(n => n + 1)}><Text style={s.link}>Try again</Text></Pressable></View>}
      {!loading && !error && !battleId && !records.length && <View style={s.card}><Text style={s.body}>No finished battles yet.</Text></View>}
      {!battleId && records.map(item => <Pressable key={item._id} accessibilityRole="button" style={s.card}
        onPress={() => router.push({ pathname: '/pk-history', params: { battleId: item._id } })}>
        <Text style={s.gold}>{outcome(item)}</Text>
        <Text style={s.body}>{nameOf(item.hostA)}  {item.scores?.hostA ?? 0} – {item.scores?.hostB ?? 0}  {nameOf(item.hostB)}</Text>
        <Text style={s.muted}>{dateOf(item.endedAt)}</Text>
      </Pressable>)}
      {!battleId && hasMore && <Pressable disabled={loading} onPress={loadMore} style={s.button}><Text style={s.white}>Load more</Text></Pressable>}
      {battle && <>
        <View style={s.card}>
          <Text style={s.gold}>{outcome(battle)}</Text>
          <View style={s.row}>{(['hostA', 'hostB'] as const).map(team => <Pressable key={team} style={[s.team, battle.result === team && s.winner]}
            onPress={() => openProfile(battle[team]?._id || (typeof battle[team] === 'string' ? battle[team] : undefined))}>
            <Avatar uri={battle[team]?.avatarUrl} size={50} ring />
            <Text numberOfLines={1} style={s.body}>{nameOf(battle[team])}</Text>
            <Text style={s.title}>{(battle.scores?.[team] ?? 0).toLocaleString()}</Text>
          </Pressable>)}</View>
          <Text style={s.muted}>Started · {dateOf(battle.startedAt)}</Text>
          <Text style={s.muted}>Ended · {dateOf(battle.endedAt)}</Text>
          <Text style={s.body}>{reasons[battle.endReason] || battle.endReason || 'Battle ended'}</Text>
          <Text style={s.muted}>Rewards · {battle.rewardStatus === 'paid' ? 'Paid' : battle.rewardStatus === 'pending' ? 'Pending' : battle.rewardStatus === 'not_applicable' ? 'None' : 'Unavailable'}</Text>
        </View>
        <View style={s.card}><Text style={s.title}>Top supporters</Text>
          <View style={s.row}>{(['hostA', 'hostB'] as const).map(team => <Pressable key={team} onPress={() => setSide(team)} style={[s.tab, side === team && s.winner]}><Text style={s.body}>{nameOf(battle[team])}</Text></Pressable>)}</View>
          {(battle.topGifters || []).filter((g: any) => g.side === side).map((g: any, index: number) => <Pressable key={String(g.userId)} style={s.row}
            onPress={() => openProfile(g.userId?._id || String(g.userId || ''))}>
            <Text style={s.gold}>{index + 1}</Text><Avatar uri={g.avatarUrl} size={36} />
            <Text style={[s.body, { flex: 1 }]}>{g.displayName || g.username || 'Supporter'}</Text><Text style={s.muted}>{g.totalCoins?.toLocaleString()}</Text>
          </Pressable>)}
          {!(battle.topGifters || []).some((g: any) => g.side === side) && <Text style={s.muted}>No recorded supporters.</Text>}
        </View>
      </>}
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.dark.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  round: { padding: 9, borderRadius: 24, backgroundColor: colors.dark.panel },
  title: { color: '#fff', fontSize: 19, fontWeight: '700' }, body: { color: '#fff', fontSize: 14, fontWeight: '600' },
  muted: { color: colors.dark.mutedText, fontSize: 12 }, gold: { color: colors.dark.gold, fontWeight: '700', fontSize: 15 },
  link: { color: colors.dark.primary, paddingVertical: 8 }, white: { color: '#fff', fontWeight: '700' },
  card: { padding: 16, gap: 12, backgroundColor: colors.dark.panel, borderRadius: 16, borderWidth: 1, borderColor: colors.dark.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  team: { flex: 1, alignItems: 'center', padding: 12, gap: 6, borderWidth: 1, borderColor: colors.dark.border, borderRadius: 14 },
  tab: { flex: 1, alignItems: 'center', padding: 10, borderRadius: 20, borderWidth: 1, borderColor: colors.dark.border },
  winner: { borderColor: colors.dark.gold }, button: { backgroundColor: colors.dark.primary, padding: 14, borderRadius: 24, alignItems: 'center' },
});
