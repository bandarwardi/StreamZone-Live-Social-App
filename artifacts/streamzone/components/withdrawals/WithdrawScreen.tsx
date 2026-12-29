import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { ThemeColors } from '@/constants/colors';
import { BRAND } from '@/constants/brand';
import {
  getEarningsSummary,
  getPayoutMethods,
  getWithdrawalQuote,
  getWithdrawalSettings,
  newPendingWithdrawal,
  recoverWithdrawal,
  submitWithdrawal,
  type PayoutMethod,
  type PendingWithdrawal,
} from '@/services/withdrawals';
import { useAuth } from '@/store/authStore';
import { Button, Card, Field, Loading, Notice, Row, WithdrawalFrame, errorMessage, methodTypeLabels, money, reasonText } from './ui';

type Props = {
  palette: ThemeColors;
  onBack: () => void;
  onManageMethods: () => void;
  onHistory: () => void;
  onOpenWithdrawal: (id: string) => void;
};

export function WithdrawScreen(props: Props) {
  const { user } = useAuth();
  const account = user?._id ?? '';
  // Remount per account so a reviewed request never carries over to another user.
  return <WithdrawContent key={account} account={account} {...props} />;
}

function WithdrawContent({ account, palette, onBack, onManageMethods, onHistory, onOpenWithdrawal }: Props & { account: string }) {
  const client = useQueryClient();
  const options = { enabled: !!account, staleTime: 0, retry: 1 };
  const settings = useQuery({ queryKey: ['withdrawal-settings', account], queryFn: getWithdrawalSettings, ...options });
  const summary = useQuery({ queryKey: ['earnings-summary', account], queryFn: getEarningsSummary, ...options });
  const methods = useQuery({ queryKey: ['payout-methods', account], queryFn: getPayoutMethods, ...options });

  const [amount, setAmount] = useState('');
  const [methodId, setMethodId] = useState('');
  const [reviewed, setReviewed] = useState<PendingWithdrawal | null>(null);
  // True once the reviewed request may already have reached the server.
  const [unresolved, setUnresolved] = useState(false);
  const [recovery, setRecovery] = useState<'checking' | 'ready' | 'failed'>('checking');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const mounted = useRef(true);

  const finish = (id: string) => {
    for (const key of ['withdrawal-settings', 'earnings-summary', 'withdrawal-history']) {
      void client.invalidateQueries({ queryKey: [key, account] });
    }
    if (mounted.current) onOpenWithdrawal(id);
  };

  const recover = async () => {
    if (!account) return;
    setRecovery('checking');
    try {
      const result = await recoverWithdrawal(account);
      if (result.withdrawal) {
        finish(result.withdrawal.id);
        return;
      }
      if (!mounted.current) return;
      setReviewed(result.pending);
      setUnresolved(!!result.pending);
      setRecovery('ready');
    } catch (failure) {
      if (!mounted.current) return;
      setError(errorMessage(failure, 'Could not check for an earlier request. Check your connection and try again.'));
      setRecovery('failed');
    }
  };

  useEffect(() => {
    mounted.current = true;
    void recover();
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = async (task: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (failure) {
      if (mounted.current) setError(errorMessage(failure, 'Could not reach the server. Try again.'));
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const terms = settings.data;
  const available = terms?.availableDiamonds ?? 0;
  // One cent is the smallest payable step, so amounts must be a multiple of it.
  const step = terms ? terms.diamondsPerUsd / 100 : 1;
  const maximum = terms ? Math.floor(Math.min(available, terms.maximumUsdCents * step) / step) * step : 0;
  const diamonds = Number(amount);
  const selected = methods.data?.find((method) => method.id === methodId) ?? methods.data?.find((method) => method.isDefault) ?? methods.data?.[0];
  const reviewedMethod = methods.data?.find((method) => method.id === reviewed?.payoutMethodId);
  const needsVerification = !!terms?.requireVerifiedAccount && !terms.accountVerified;
  const open = !!terms?.enabled && !needsVerification;

  const review = () => {
    Keyboard.dismiss();
    void run(async () => {
      if (!selected) throw new Error('Add a payout method first.');
      const quote = await getWithdrawalQuote(diamonds);
      if (!mounted.current) return;
      if (!quote.canSubmit) throw new Error(reasonText(quote.reasons) || 'This withdrawal is not available.');
      setReviewed(newPendingWithdrawal(account, quote, selected.id));
    });
  };

  const submit = () => {
    if (!reviewed) return;
    void run(async () => {
      try {
        const withdrawal = await submitWithdrawal(reviewed);
        finish(withdrawal.id);
      } catch (failure) {
        // A refused request is dropped; one with no clear answer stays for a retry.
        await recover();
        void settings.refetch();
        throw failure;
      }
    });
  };

  const retryAll = () => {
    setError('');
    void settings.refetch();
    void summary.refetch();
    void methods.refetch();
    void recover();
  };

  const frame = { title: reviewed ? 'Review withdrawal' : 'Withdraw', palette };
  const historyAction = { icon: 'receipt-outline' as const, label: 'Withdrawal history', onPress: onHistory };

  if (recovery === 'failed' || settings.isError || methods.isError) {
    const failure = settings.error ?? methods.error;
    return (
      <WithdrawalFrame {...frame} onBack={onBack} action={historyAction}>
        <Notice
          tone="error"
          title="Could not load withdrawals"
          message={error || errorMessage(failure, 'Check your connection and try again.')}
          palette={palette}
        />
        <Button label="Try again" palette={palette} onPress={retryAll} />
      </WithdrawalFrame>
    );
  }

  if (!busy && (recovery === 'checking' || !terms || methods.isLoading)) {
    return (
      <WithdrawalFrame {...frame} onBack={onBack}>
        <Loading palette={palette} />
      </WithdrawalFrame>
    );
  }

  if (reviewed) {
    const { quote } = reviewed;
    const leave = () => {
      if (busy) return;
      if (unresolved) onBack();
      else {
        setReviewed(null);
        setError('');
      }
    };
    return (
      <WithdrawalFrame {...frame} onBack={leave}>
        <Card title="Payout summary" palette={palette}>
          <Row label="Diamonds to reserve" value={quote.diamonds.toLocaleString()} palette={palette} />
          <Row label="Rate" value={`${quote.diamondsPerUsd.toLocaleString()} diamonds = 1 ${quote.currency}`} palette={palette} />
          <Row label="Gross amount" value={money(quote.grossAmountMinor, quote.currency)} palette={palette} />
          <Row label={`Fee (${(quote.feeBps / 100).toFixed(2)}%)`} value={money(quote.feeAmountMinor, quote.currency)} palette={palette} />
          <Row label="You receive" value={money(quote.netAmountMinor, quote.currency)} palette={palette} strong />
        </Card>
        <Card title="Payout method" palette={palette}>
          {reviewedMethod ? (
            <Row label={reviewedMethod.label} value={reviewedMethod.maskedDestination} palette={palette} />
          ) : (
            <Text style={{ fontSize: 12, color: palette.mutedForeground }}>This payout method is no longer available.</Text>
          )}
        </Card>
        {unresolved ? (
          <Notice
            title="Waiting for confirmation"
            message={`The server has not confirmed this request yet. Retrying sends the same request, so it cannot be created twice.\nRequest ${reviewed.requestId}`}
            palette={palette}
          />
        ) : null}
        {error ? <Notice tone="error" title={error} palette={palette} /> : null}
        <Button label={unresolved ? 'Retry same request' : 'Confirm withdrawal'} palette={palette} busy={busy} onPress={submit} />
        <Button
          label={unresolved ? 'Check status' : 'Edit'}
          palette={palette}
          secondary
          disabled={busy}
          onPress={unresolved ? () => void run(recover) : leave}
        />
      </WithdrawalFrame>
    );
  }

  return (
    <WithdrawalFrame {...frame} onBack={onBack} action={historyAction}>
      <Card palette={palette}>
        <Text style={{ fontSize: 12, color: palette.mutedForeground }}>Available to withdraw</Text>
        <Text style={[styles.balance, { color: palette.foreground }]}>{available.toLocaleString()} ◈</Text>
        {summary.data ? (
          <>
            <Row label="Awaiting settlement" value={summary.data.pending.toLocaleString()} palette={palette} />
            <Row label="Reserved for open requests" value={summary.data.frozen.toLocaleString()} palette={palette} />
            <Row label="Bonus (not withdrawable)" value={summary.data.bonus.toLocaleString()} palette={palette} />
          </>
        ) : null}
        {terms ? (
          <Text style={{ fontSize: 11, color: palette.mutedForeground }}>Gift earnings settle after {terms.settlementDays} days.</Text>
        ) : null}
      </Card>

      {terms && !terms.enabled ? (
        <Notice title="Cash withdrawals are paused" message="You can still manage your payout methods and past requests." palette={palette} />
      ) : null}
      {needsVerification ? (
        <Notice
          title="Financial verification required"
          message={`Contact ${BRAND.supportEmail} to verify your account before withdrawing.`}
          palette={palette}
        />
      ) : null}

      {terms ? (
        <Card title="Amount" palette={palette}>
          <Field
            label="Diamonds to withdraw"
            palette={palette}
            value={amount}
            onChangeText={(text) => {
              setAmount(text.replace(/[^0-9]/g, ''));
              setError('');
            }}
            keyboardType="number-pad"
            placeholder="0"
            maxLength={12}
            editable={open && !busy}
          />
          <Text style={{ fontSize: 12, lineHeight: 18, color: palette.mutedForeground }}>
            Min {terms.minimumDiamonds.toLocaleString()} · Max {maximum.toLocaleString()} · Multiples of {step.toLocaleString()}
          </Text>
          <Button
            label="Use maximum"
            palette={palette}
            secondary
            disabled={!open || busy || maximum < terms.minimumDiamonds}
            onPress={() => {
              setAmount(String(maximum));
              setError('');
            }}
          />
        </Card>
      ) : null}

      <Card title="Payout method" palette={palette}>
        {methods.data?.map((method) => (
          <MethodOption key={method.id} method={method} selected={method.id === selected?.id} palette={palette} onPress={() => setMethodId(method.id)} />
        ))}
        <Button label={methods.data?.length ? 'Manage payout methods' : 'Add payout method'} palette={palette} secondary onPress={onManageMethods} />
      </Card>

      {error ? <Notice tone="error" title={error} palette={palette} /> : null}
      <Button
        label="Review withdrawal"
        palette={palette}
        busy={busy}
        disabled={!open || !selected || !Number.isSafeInteger(diamonds) || diamonds <= 0}
        onPress={review}
      />
    </WithdrawalFrame>
  );
}

function MethodOption({ method, selected, palette, onPress }: { method: PayoutMethod; selected: boolean; palette: ThemeColors; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.method, { borderColor: selected ? palette.primary : palette.border }]}
    >
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={19} color={selected ? palette.primary : palette.mutedForeground} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 13, fontWeight: '800', color: palette.foreground }}>{method.label}</Text>
        <Text style={{ fontSize: 12, color: palette.mutedForeground }}>{methodTypeLabels[method.type]} · {method.maskedDestination}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  balance: { fontSize: 28, fontWeight: '900' },
  method: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
});
