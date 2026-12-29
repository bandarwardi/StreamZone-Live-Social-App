import React, { useEffect } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ThemeColors } from '@/constants/colors';
import { getWithdrawals } from '@/services/withdrawals';
import { socketService } from '@/services/socketService';
import { useAuth } from '@/store/authStore';
import { Button, Card, Loading, Notice, WithdrawalFrame, errorMessage, money, statusColor, statusLabels } from './ui';

export function WithdrawalHistoryScreen({
  palette,
  onBack,
  onNew,
  onOpenWithdrawal,
}: {
  palette: ThemeColors;
  onBack: () => void;
  onNew: () => void;
  onOpenWithdrawal: (id: string) => void;
}) {
  const { user } = useAuth();
  const account = user?._id ?? '';
  const client = useQueryClient();
  const history = useInfiniteQuery({
    queryKey: ['withdrawal-history', account],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => getWithdrawals(pageParam),
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    enabled: !!account,
    staleTime: 0,
    retry: 1,
  });

  useEffect(() => {
    if (!account) return;
    const refresh = (event: { userId?: string; kind?: string }) => {
      if (event?.userId !== account || event.kind !== 'withdrawal') return;
      void client.invalidateQueries({ queryKey: ['withdrawal-history', account] });
    };
    socketService.on('financialStateChanged', refresh);
    return () => socketService.off('financialStateChanged', refresh);
  }, [account, client]);

  // A request created while paging shifts later pages, so the same row can repeat.
  const rows = [...new Map((history.data?.pages ?? []).flatMap((page) => page.data).map((row) => [row.id, row])).values()];

  return (
    <WithdrawalFrame
      title="Withdrawal history"
      palette={palette}
      onBack={onBack}
      refreshControl={
        <RefreshControl
          refreshing={history.isRefetching && !history.isFetchingNextPage}
          onRefresh={() => void history.refetch()}
          tintColor={palette.primary}
        />
      }
    >
      {history.isError ? (
        <>
          <Notice tone="error" title="Could not load your requests" message={errorMessage(history.error, 'Check your connection and try again.')} palette={palette} />
          <Button label="Try again" palette={palette} onPress={() => void history.refetch()} />
        </>
      ) : null}
      {!history.data && !history.isError ? <Loading palette={palette} /> : null}
      {history.data && rows.length === 0 ? (
        <Card title="No withdrawal requests" palette={palette}>
          <Text style={{ fontSize: 13, color: palette.mutedForeground }}>Your withdrawal requests will appear here.</Text>
          <Button label="New withdrawal" palette={palette} onPress={onNew} />
        </Card>
      ) : null}
      {rows.map((row) => (
        <Pressable
          key={row.id}
          accessibilityRole="button"
          onPress={() => onOpenWithdrawal(row.id)}
          style={[styles.row, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 15, fontWeight: '900', color: palette.foreground }}>{money(row.netAmountMinor, row.currency)}</Text>
            <Text style={{ fontSize: 12, color: palette.mutedForeground }}>
              {row.diamonds.toLocaleString()} ◈{row.destination?.maskedDestination ? ` · ${row.destination.maskedDestination}` : ''}
            </Text>
            <Text style={{ fontSize: 11, color: palette.mutedForeground }}>{new Date(row.createdAt).toLocaleString()}</Text>
          </View>
          <Text style={{ fontSize: 12, fontWeight: '800', color: statusColor(row.status, palette) }}>{statusLabels[row.status] ?? row.status}</Text>
        </Pressable>
      ))}
      {history.hasNextPage ? (
        <Button label="Load more" palette={palette} secondary busy={history.isFetchingNextPage} onPress={() => void history.fetchNextPage()} />
      ) : null}
    </WithdrawalFrame>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, padding: 16 },
});
