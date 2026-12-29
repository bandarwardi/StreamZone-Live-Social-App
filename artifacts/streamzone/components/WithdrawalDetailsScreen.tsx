import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors } from '@/constants/colors';
import { getWithdrawal, WithdrawalRecord, WithdrawalStatus } from '@/services/api';
import { socketService } from '@/services/socketService';
import { useAuth } from '@/store/authStore';

const statusLabels: Record<WithdrawalStatus, string> = {
  pending: 'Pending',
  under_review: 'Under review',
  approved: 'Approved',
  processing: 'Payment processing',
  paid: 'Paid',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  failed: 'Payment failed',
  reconciliation_required: 'Under reconciliation',
};

function money(minor: number, currency: string) {
  return `${(minor / 100).toFixed(2)} ${currency}`;
}

export function WithdrawalDetailsScreen({
  withdrawalId,
  palette,
  onBack,
}: {
  withdrawalId: string;
  palette: ThemeColors;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { user, isInitializing } = useAuth();
  const [withdrawal, setWithdrawal] = useState<WithdrawalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!/^[a-f\d]{24}$/i.test(withdrawalId)) {
      setError('This withdrawal link is invalid.');
      setWithdrawal(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (!user?._id) {
      if (!isInitializing) {
        setError('Sign in to view this withdrawal.');
        setWithdrawal(null);
        setLoading(false);
      }
      setRefreshing(false);
      return;
    }
    if (!silent) {
      setLoading(true);
      setWithdrawal(null);
    }
    setError('');
    try {
      const result = await getWithdrawal(withdrawalId);
      setWithdrawal(result);
    } catch (failure: any) {
      setError(failure.response?.data?.message || 'Could not load this withdrawal. Refresh and try again.');
      setWithdrawal(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [withdrawalId, user?._id, isInitializing]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!user?._id) return;
    const handleFinancialStateChanged = (event: {
      userId?: string;
      kind?: string;
      withdrawalId?: string;
    }) => {
      if (event?.userId !== user._id || event.kind !== 'withdrawal' || event.withdrawalId !== withdrawalId) return;
      void load(true);
    };
    socketService.on('financialStateChanged', handleFinancialStateChanged);
    return () => socketService.off('financialStateChanged', handleFinancialStateChanged);
  }, [load, user?._id, withdrawalId]);

  const startRefresh = () => {
    setRefreshing(true);
    void load(true);
  };
  const statusColor = withdrawal?.status === 'paid' ? '#22c55e' :
    ['rejected', 'cancelled', 'failed'].includes(withdrawal?.status ?? '') ? palette.destructive : palette.cyan;

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 6, backgroundColor: palette.panel, borderColor: palette.border }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={25} color={palette.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.foreground }]}>Withdrawal details</Text>
        <Pressable onPress={startRefresh} hitSlop={12} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Refresh withdrawal">
          <Ionicons name="refresh" size={20} color={palette.foreground} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} size="large" />
        </View>
      ) : error && !withdrawal ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={42} color={palette.destructive} />
          <Text style={[styles.errorText, { color: palette.foreground }]}>{error}</Text>
          <Pressable onPress={startRefresh} style={[styles.retryButton, { backgroundColor: palette.primary }]}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : withdrawal ? (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 12) + 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={startRefresh} tintColor={palette.primary} />}
        >
          <View style={[styles.statusCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={[styles.statusIcon, { backgroundColor: `${statusColor}22` }]}>
              <Ionicons name="cash-outline" size={24} color={statusColor} />
            </View>
            <View style={styles.statusCopy}>
              <Text style={[styles.statusLabel, { color: palette.mutedForeground }]}>Current status</Text>
              <Text style={[styles.statusValue, { color: statusColor }]}>{statusLabels[withdrawal.status]}</Text>
            </View>
            <Text style={[styles.diamonds, { color: palette.foreground }]}>{withdrawal.diamonds.toLocaleString()} ◈</Text>
          </View>

          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.cardTitle, { color: palette.foreground }]}>Request</Text>
            <DetailRow label="Request ID" value={withdrawal.requestId} palette={palette} ltr />
            <DetailRow label="Created" value={new Date(withdrawal.createdAt).toLocaleString()} palette={palette} />
            <DetailRow label="Diamonds reserved" value={withdrawal.diamonds.toLocaleString()} palette={palette} />
          </View>

          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.cardTitle, { color: palette.foreground }]}>Payout calculation</Text>
            <DetailRow label="Gross amount" value={money(withdrawal.grossAmountMinor, withdrawal.currency)} palette={palette} />
            <DetailRow label={`Fee (${(withdrawal.feeBps / 100).toFixed(2)}%)`} value={money(withdrawal.feeAmountMinor, withdrawal.currency)} palette={palette} />
            <DetailRow label="Net payout" value={money(withdrawal.netAmountMinor, withdrawal.currency)} palette={palette} strong />
            {withdrawal.paymentReference ? <DetailRow label="Payment reference" value={withdrawal.paymentReference} palette={palette} ltr /> : null}
          </View>

          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.cardTitle, { color: palette.foreground }]}>Status history</Text>
            {[...withdrawal.timeline].reverse().map((item, index) => (
              <View key={`${item.status}:${item.at}:${index}`} style={styles.timelineRow}>
                <View style={[styles.timelineDot, { backgroundColor: index === 0 ? statusColor : palette.border }]} />
                <View style={styles.timelineCopy}>
                  <Text style={[styles.timelineStatus, { color: palette.foreground }]}>{statusLabels[item.status] ?? item.status}</Text>
                  <Text style={[styles.timelineDate, { color: palette.mutedForeground }]}>{new Date(item.at).toLocaleString()}</Text>
                </View>
              </View>
            ))}
            {withdrawal.reason ? <Text style={[styles.reason, { color: palette.mutedForeground }]}>{withdrawal.reason}</Text> : null}
          </View>
          <Text style={[styles.refreshHint, { color: palette.mutedForeground }]}>This page updates when the request changes. Pull down to refresh.</Text>
        </ScrollView>
      ) : null}
    </View>
  );
}

function DetailRow({
  label,
  value,
  palette,
  ltr = false,
  strong = false,
}: {
  label: string;
  value: string;
  palette: ThemeColors;
  ltr?: boolean;
  strong?: boolean;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.detailLabel, { color: palette.mutedForeground }]}>{label}</Text>
      <Text dir={ltr ? 'ltr' : undefined} selectable style={[styles.detailValue, { color: palette.foreground }, strong && styles.strong]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { minHeight: 58, paddingHorizontal: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  errorText: { textAlign: 'center', fontSize: 14, lineHeight: 20 },
  retryButton: { paddingHorizontal: 20, paddingVertical: 11, borderRadius: 12 },
  retryText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  statusCard: { borderWidth: 1, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  statusIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  statusCopy: { flex: 1 },
  statusLabel: { fontSize: 11, fontWeight: '600' },
  statusValue: { marginTop: 3, fontSize: 15, fontWeight: '900' },
  diamonds: { fontSize: 15, fontWeight: '800' },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: '900', marginBottom: 10 },
  detailRow: { minHeight: 39, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(150,150,170,0.18)' },
  detailLabel: { fontSize: 12, flexShrink: 0 },
  detailValue: { fontSize: 12, fontWeight: '700', textAlign: 'right', flexShrink: 1 },
  strong: { fontSize: 14, fontWeight: '900' },
  timelineRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 11 },
  timelineDot: { width: 9, height: 9, borderRadius: 5 },
  timelineCopy: { flex: 1 },
  timelineStatus: { fontSize: 13, fontWeight: '700' },
  timelineDate: { marginTop: 2, fontSize: 11 },
  reason: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(150,150,170,0.18)', paddingTop: 10, marginTop: 4, fontSize: 12, lineHeight: 17 },
  refreshHint: { fontSize: 11, textAlign: 'center', marginBottom: 12 },
});
