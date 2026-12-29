import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewProps,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors } from '@/constants/colors';
import type { PayoutMethod, WithdrawalStatus } from '@/services/withdrawals';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const statusLabels: Record<WithdrawalStatus, string> = {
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

export const methodTypeLabels: Record<PayoutMethod['type'], string> = {
  bank: 'Bank account',
  paypal: 'PayPal',
  local_wallet: 'Local wallet',
};

const reasonLabels: Record<string, string> = {
  withdrawals_disabled: 'Cash withdrawals are paused',
  financial_identity_unverified: 'Financial verification is required',
  below_minimum: 'The amount is below the minimum',
  amount_not_representable: 'The amount does not convert to whole cents',
  above_request_limit: 'The amount is above the limit for one request',
  insufficient_eligible_balance: 'Not enough diamonds available to withdraw',
  open_request_limit: 'You already have an open withdrawal request',
  daily_limit: 'This would pass your daily limit',
  monthly_limit: 'This would pass your monthly limit',
};

export const reasonText = (reasons: string[]) => reasons.map((reason) => reasonLabels[reason] ?? reason).join('\n');

export const money = (minor: number, currency: string) => `${(minor / 100).toFixed(2)} ${currency}`;

export function errorMessage(error: any, fallback: string): string {
  const message = error?.response?.data?.message;
  if (Array.isArray(message)) return message.join(', ');
  if (message) return String(message);
  // Axios transport errors carry no server message and read as technical noise.
  return error?.isAxiosError ? fallback : error?.message || fallback;
}

export function statusColor(status: WithdrawalStatus, palette: ThemeColors) {
  if (status === 'paid') return palette.success;
  return ['rejected', 'cancelled', 'failed'].includes(status) ? palette.destructive : palette.cyan;
}

export function WithdrawalFrame({
  title,
  palette,
  onBack,
  action,
  refreshControl,
  children,
}: {
  title: string;
  palette: ThemeColors;
  onBack: () => void;
  action?: { icon: IconName; label: string; onPress: () => void };
  refreshControl?: ScrollViewProps['refreshControl'];
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <View style={[styles.header, { paddingTop: insets.top + 6, backgroundColor: palette.panel, borderColor: palette.border }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.headerButton} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={25} color={palette.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.foreground }]}>{title}</Text>
        {action ? (
          <Pressable onPress={action.onPress} hitSlop={12} style={styles.headerButton} accessibilityRole="button" accessibilityLabel={action.label}>
            <Ionicons name={action.icon} size={22} color={palette.foreground} />
          </Pressable>
        ) : (
          <View style={styles.headerButton} />
        )}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: Math.max(insets.bottom, 12) + 24 }}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export function Card({ title, palette, children }: { title?: string; palette: ThemeColors; children: React.ReactNode }) {
  return (
    <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
      {title ? <Text style={[styles.cardTitle, { color: palette.foreground }]}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function Row({ label, value, palette, strong }: { label: string; value: string; palette: ThemeColors; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={{ fontSize: 12, color: palette.mutedForeground }}>{label}</Text>
      <Text selectable style={[styles.rowValue, { color: palette.foreground }, strong && styles.rowStrong]}>{value}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  palette,
  secondary,
  disabled,
  busy,
}: {
  label: string;
  onPress: () => void;
  palette: ThemeColors;
  secondary?: boolean;
  disabled?: boolean;
  busy?: boolean;
}) {
  const inactive = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      disabled={inactive}
      onPress={onPress}
      style={[
        styles.button,
        secondary
          ? { borderWidth: 1, borderColor: palette.border, backgroundColor: palette.secondary }
          : { backgroundColor: palette.primary },
        inactive && { opacity: 0.5 },
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color="#fff" />
      ) : (
        <Text style={{ fontSize: 14, fontWeight: '800', color: secondary ? palette.foreground : palette.primaryForeground }}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Notice({
  title,
  message,
  palette,
  tone = 'warning',
}: {
  title: string;
  message?: string;
  palette: ThemeColors;
  tone?: 'warning' | 'error';
}) {
  const color = tone === 'error' ? palette.destructive : palette.gold;
  return (
    <View accessibilityRole="alert" style={[styles.notice, { borderColor: `${color}55`, backgroundColor: `${color}14` }]}>
      <Ionicons name={tone === 'error' ? 'alert-circle-outline' : 'information-circle-outline'} size={19} color={color} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontSize: 13, fontWeight: '800', color: palette.foreground }}>{title}</Text>
        {message ? <Text selectable style={{ fontSize: 12, lineHeight: 18, color: palette.mutedForeground }}>{message}</Text> : null}
      </View>
    </View>
  );
}

export function Field({ label, palette, ...props }: { label: string; palette: ThemeColors } & TextInputProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: palette.mutedForeground }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={palette.mutedForeground}
        autoCorrect={false}
        {...props}
        style={[styles.input, { color: palette.foreground, borderColor: palette.border, backgroundColor: palette.input }]}
      />
    </View>
  );
}

export function Loading({ palette }: { palette: ThemeColors }) {
  return <ActivityIndicator style={{ paddingVertical: 32 }} size="large" color={palette.primary} />;
}

const styles = StyleSheet.create({
  header: { minHeight: 58, paddingHorizontal: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  headerButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '900' },
  row: { minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  rowValue: { fontSize: 12, fontWeight: '700', textAlign: 'right', flexShrink: 1 },
  rowStrong: { fontSize: 15, fontWeight: '900' },
  button: { minHeight: 48, borderRadius: 16, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 14, padding: 12 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 15 },
});
