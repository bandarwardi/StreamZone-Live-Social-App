import React, { useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ThemeColors } from '@/constants/colors';
import {
  createPayoutMethod,
  getPayoutMethods,
  removePayoutMethod,
  updatePayoutMethod,
  type PayoutMethod,
} from '@/services/withdrawals';
import type { PayoutCredentials } from '@/services/payout-reauth';
import { useAuth } from '@/store/authStore';
import { usePayoutReauth } from './usePayoutReauth';
import { Button, Card, Field, Loading, Notice, WithdrawalFrame, errorMessage, methodTypeLabels } from './ui';

type MethodType = PayoutMethod['type'];
type FieldSpec = { key: string; label: string; keyboard?: 'email-address' | 'phone-pad'; upper?: boolean };

const fieldsByType: Record<MethodType, FieldSpec[]> = {
  bank: [
    { key: 'accountHolder', label: 'Account holder' },
    { key: 'bankName', label: 'Bank name' },
    { key: 'iban', label: 'IBAN', upper: true },
    { key: 'accountNumber', label: 'Account number (if you have no IBAN)' },
    { key: 'swiftCode', label: 'SWIFT code (optional)', upper: true },
    { key: 'countryCode', label: 'Country code, 2 letters (optional)', upper: true },
  ],
  paypal: [{ key: 'email', label: 'PayPal email', keyboard: 'email-address' }],
  local_wallet: [
    { key: 'providerName', label: 'Wallet provider' },
    { key: 'phoneNumber', label: 'Wallet phone number', keyboard: 'phone-pad' },
    { key: 'countryCode', label: 'Country code, 2 letters', upper: true },
  ],
};

// Mirrors the server rules so mistakes surface before asking for verification.
function detailsProblem(type: MethodType, details: Record<string, string>): string {
  if (details.countryCode && !/^[A-Z]{2}$/.test(details.countryCode)) return 'Use a 2-letter country code, such as EG.';
  if (type === 'bank' && (!details.accountHolder || !details.bankName || !(details.iban || details.accountNumber))) {
    return 'Enter the account holder, bank name, and an IBAN or account number.';
  }
  if (type === 'paypal' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email ?? '')) return 'Enter a valid PayPal email.';
  if (type === 'local_wallet' && (!details.providerName || !details.phoneNumber || !details.countryCode)) {
    return 'Enter the wallet provider, phone number and country code.';
  }
  return '';
}

export function PayoutMethodsScreen({ palette, onBack }: { palette: ThemeColors; onBack: () => void }) {
  const { user } = useAuth();
  const account = user?._id ?? '';
  // Remount per account so typed bank details never carry over to another user.
  return <PayoutMethodsContent key={account} account={account} palette={palette} onBack={onBack} />;
}

function PayoutMethodsContent({ account, palette, onBack }: { account: string; palette: ThemeColors; onBack: () => void }) {
  const client = useQueryClient();
  const { authorize, modal } = usePayoutReauth(palette);
  const methods = useQuery({ queryKey: ['payout-methods', account], queryFn: getPayoutMethods, enabled: !!account, staleTime: 0, retry: 1 });
  const [form, setForm] = useState<{ method?: PayoutMethod } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  const change = async (action: (credentials: PayoutCredentials) => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const credentials = await authorize();
      if (!credentials) return;
      await action(credentials);
      setForm(null);
    } catch (failure) {
      setError(errorMessage(failure, 'Could not save the change. Refresh and check before trying again.'));
    } finally {
      // Refresh even after a failure, since the server may have applied the change.
      void client.invalidateQueries({ queryKey: ['payout-methods', account] });
      lock.current = false;
      setBusy(false);
    }
  };

  const confirmRemove = (method: PayoutMethod) =>
    Alert.alert('Remove payout method?', `${method.label} (${method.maskedDestination})`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void change((credentials) => removePayoutMethod(method.id, credentials)) },
    ]);

  const openForm = (method?: PayoutMethod) => {
    setError('');
    setForm({ method });
  };

  if (form) {
    return (
      <>
        <MethodForm
          method={form.method}
          palette={palette}
          busy={busy}
          error={error}
          onBack={() => {
            if (busy) return;
            setForm(null);
            setError('');
          }}
          onSave={(type, label, details) =>
            void change((credentials) =>
              form.method
                ? updatePayoutMethod(form.method.id, { label, ...(details ? { details } : {}), ...credentials })
                : createPayoutMethod({ type, label, details: details ?? {}, ...credentials }),
            )
          }
        />
        {modal}
      </>
    );
  }

  return (
    <>
      <WithdrawalFrame
        title="Payout methods"
        palette={palette}
        onBack={onBack}
        action={busy ? undefined : { icon: 'add', label: 'Add payout method', onPress: () => openForm() }}
        refreshControl={
          <RefreshControl refreshing={methods.isRefetching} onRefresh={() => void methods.refetch()} tintColor={palette.primary} />
        }
      >
        {error ? <Notice tone="error" title={error} palette={palette} /> : null}
        {methods.isError ? (
          <>
            <Notice tone="error" title="Could not load payout methods" message={errorMessage(methods.error, 'Check your connection and try again.')} palette={palette} />
            <Button label="Try again" palette={palette} onPress={() => void methods.refetch()} />
          </>
        ) : !methods.data ? (
          <Loading palette={palette} />
        ) : methods.data.length === 0 ? (
          <Card title="No payout methods yet" palette={palette}>
            <Text style={{ fontSize: 13, color: palette.mutedForeground }}>Add a bank account, PayPal or local wallet to receive withdrawals.</Text>
            <Button label="Add payout method" palette={palette} onPress={() => openForm()} />
          </Card>
        ) : (
          methods.data.map((method) => (
            <Card key={method.id} palette={palette}>
              <View style={styles.titleRow}>
                <Text style={[styles.title, { color: palette.foreground }]}>{method.label}</Text>
                {method.isDefault ? <Text style={{ fontSize: 12, fontWeight: '800', color: palette.success }}>Default</Text> : null}
              </View>
              <Text style={{ fontSize: 12, color: palette.mutedForeground }}>{methodTypeLabels[method.type]} · {method.maskedDestination}</Text>
              <View style={styles.actions}>
                {method.isDefault ? null : (
                  <TextAction label="Make default" color={palette.cyan} disabled={busy} onPress={() => void change((credentials) => updatePayoutMethod(method.id, { isDefault: true, ...credentials }))} />
                )}
                <TextAction label="Edit" color={palette.cyan} disabled={busy} onPress={() => openForm(method)} />
                <TextAction label="Remove" color={palette.destructive} disabled={busy} onPress={() => confirmRemove(method)} />
              </View>
            </Card>
          ))
        )}
      </WithdrawalFrame>
      {modal}
    </>
  );
}

function MethodForm({
  method,
  palette,
  busy,
  error,
  onBack,
  onSave,
}: {
  method?: PayoutMethod;
  palette: ThemeColors;
  busy: boolean;
  error: string;
  onBack: () => void;
  onSave: (type: MethodType, label: string, details?: Record<string, string>) => void;
}) {
  const [type, setType] = useState<MethodType>(method?.type ?? 'bank');
  const [label, setLabel] = useState(method?.label ?? '');
  const [details, setDetails] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState('');

  const save = () => {
    Keyboard.dismiss();
    const filled = Object.fromEntries(
      Object.entries(details).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value),
    );
    // Saved details are never sent back to the phone, so an untouched edit keeps them.
    const keepDetails = !!method && Object.keys(filled).length === 0;
    const issue = !label.trim() ? 'Give this method a name.' : keepDetails ? '' : detailsProblem(type, filled);
    setProblem(issue);
    if (!issue) onSave(type, label.trim(), keepDetails ? undefined : filled);
  };

  return (
    <WithdrawalFrame title={method ? 'Edit payout method' : 'Add payout method'} palette={palette} onBack={onBack}>
      {method ? null : (
        <View style={styles.types}>
          {(Object.keys(fieldsByType) as MethodType[]).map((item) => (
            <Pressable
              key={item}
              accessibilityRole="radio"
              accessibilityState={{ checked: item === type }}
              disabled={busy}
              onPress={() => {
                setType(item);
                setDetails({});
                setProblem('');
              }}
              style={[styles.type, { borderColor: item === type ? palette.primary : palette.border, backgroundColor: palette.card }]}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', textAlign: 'center', color: item === type ? palette.primary : palette.mutedForeground }}>
                {methodTypeLabels[item]}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <Card palette={palette}>
        <Field label="Method name" palette={palette} value={label} onChangeText={setLabel} maxLength={80} editable={!busy} placeholder="For example, My bank" />
        {method ? (
          <Text style={{ fontSize: 12, lineHeight: 18, color: palette.mutedForeground }}>
            Current destination: {method.maskedDestination}. Leave the fields below empty to keep it, or fill them in to replace it.
          </Text>
        ) : null}
        {fieldsByType[type].map(({ key, label: title, keyboard, upper }) => (
          <Field
            key={`${type}:${key}`}
            label={title}
            palette={palette}
            value={details[key] ?? ''}
            onChangeText={(text) => setDetails((current) => ({ ...current, [key]: upper ? text.toUpperCase() : text }))}
            keyboardType={keyboard ?? 'default'}
            autoCapitalize={upper ? 'characters' : keyboard ? 'none' : 'words'}
            maxLength={key === 'countryCode' ? 2 : 256}
            autoComplete="off"
            editable={!busy}
          />
        ))}
      </Card>
      <Notice title="You will be asked to verify your account" message="Payout details are encrypted on the server and are not stored on this phone." palette={palette} />
      {problem || error ? <Notice tone="error" title={problem || error} palette={palette} /> : null}
      <Button label="Save" palette={palette} busy={busy} onPress={save} />
    </WithdrawalFrame>
  );
}

function TextAction({ label, color, disabled, onPress }: { label: string; color: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} hitSlop={8} onPress={onPress} style={[styles.textAction, disabled && { opacity: 0.5 }]}>
      <Text style={{ fontSize: 13, fontWeight: '800', color }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontSize: 15, fontWeight: '900' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  textAction: { minHeight: 32, justifyContent: 'center' },
  types: { flexDirection: 'row', gap: 8 },
  type: { flex: 1, minHeight: 46, borderWidth: 1, borderRadius: 14, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
});
