import React, { useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { BRAND } from '@/constants/brand';
import { ThemeColors } from '@/constants/colors';
import { getWithdrawals, type WithdrawalStatus } from '@/services/withdrawals';
import { useAuth } from '@/store/authStore';
import { Button, Card, errorMessage, Field, Loading, Notice, Row, WithdrawalFrame } from './withdrawals/ui';

const CONFIRMATION = 'DELETE';
const openStatuses: WithdrawalStatus[] = ['pending', 'under_review', 'approved', 'processing', 'reconciliation_required'];

type Props = {
  palette: ThemeColors;
  onBack: () => void;
  onEditProfile: () => void;
  onOpenWithdrawals: () => void;
  onSignedOut: () => void;
};

export function SettingsScreen({ palette, onBack, onEditProfile, onOpenWithdrawals, onSignedOut }: Props) {
  const { logout } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  if (deleting) {
    return (
      <DeleteAccount
        palette={palette}
        onBack={() => setDeleting(false)}
        onOpenWithdrawals={onOpenWithdrawals}
        onSignedOut={onSignedOut}
      />
    );
  }

  const contactSupport = () => {
    Linking.openURL(`mailto:${BRAND.supportEmail}`).catch(() =>
      Alert.alert('No email app found', `Write to us at ${BRAND.supportEmail}.`),
    );
  };

  const signOut = async () => {
    setSigningOut(true);
    await logout();
    onSignedOut();
  };

  return (
    <WithdrawalFrame title="Settings" palette={palette} onBack={onBack}>
      <Card title="Account" palette={palette}>
        <Item icon="person-outline" label="Edit profile" palette={palette} onPress={onEditProfile} />
        <Item icon="mail-outline" label="Contact support" detail={BRAND.supportEmail} palette={palette} onPress={contactSupport} />
      </Card>
      <Button label="Sign out" palette={palette} secondary busy={signingOut} onPress={() => void signOut()} />
      <Card palette={palette}>
        <Item icon="trash-outline" label="Delete account" danger palette={palette} onPress={() => setDeleting(true)} />
      </Card>
    </WithdrawalFrame>
  );
}

function DeleteAccount({ palette, onBack, onOpenWithdrawals, onSignedOut }: Omit<Props, 'onEditProfile'>) {
  const { user, deleteAccount } = useAuth();
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const withdrawals = useQuery({
    queryKey: ['open-withdrawals', user?._id],
    queryFn: async () => (await getWithdrawals(1)).data.filter((item) => openStatuses.includes(item.status)),
    enabled: !!user?._id,
    staleTime: 0,
  });

  const coins = user?.coins ?? 0;
  const diamonds = user?.diamonds ?? 0;
  const open = withdrawals.data?.length ?? 0;
  const confirmed = confirmation.trim().toUpperCase() === CONFIRMATION;

  const submit = async () => {
    if (busy || !confirmed) return;
    setBusy(true);
    setError('');
    try {
      await deleteAccount();
      Alert.alert('Account scheduled for deletion', 'Your account is disabled. Sign in within 7 days to restore it.');
      onSignedOut();
    } catch (failure) {
      setError(errorMessage(failure, 'We could not confirm the deletion. Check your connection and try again.'));
      setBusy(false);
    }
  };

  return (
    <WithdrawalFrame title="Delete account" palette={palette} onBack={busy ? () => {} : onBack}>
      <Notice
        title="Your account is disabled right away"
        message="Your profile, messages and saved payout methods are permanently deleted after 7 days. Signing in during those 7 days restores the account and cancels the deletion. Financial records are kept."
        palette={palette}
      />
      {withdrawals.isLoading ? <Loading palette={palette} /> : null}
      {withdrawals.isError ? (
        <Notice title="We could not check your withdrawals" message="Make sure you have no open withdrawal request before you continue." palette={palette} />
      ) : null}
      {open ? (
        <>
          <Notice
            title="You have an open withdrawal request"
            message="You will not be able to follow it after deleting your account. Wait for it to finish, or cancel it if it is still pending."
            palette={palette}
          />
          <Button label="View withdrawals" palette={palette} secondary disabled={busy} onPress={onOpenWithdrawals} />
        </>
      ) : null}
      {coins > 0 || diamonds > 0 ? (
        <Card title="You will lose your balance" palette={palette}>
          <Row label="Coins" value={coins.toLocaleString()} palette={palette} strong />
          <Row label="Diamonds" value={diamonds.toLocaleString()} palette={palette} strong />
        </Card>
      ) : null}
      <Field
        label={`Type ${CONFIRMATION} to confirm`}
        value={confirmation}
        onChangeText={setConfirmation}
        autoCapitalize="characters"
        editable={!busy}
        palette={palette}
      />
      {error ? <Notice title="Account not deleted" message={error} tone="error" palette={palette} /> : null}
      <Button
        label="Delete my account"
        palette={palette}
        busy={busy}
        disabled={!confirmed || withdrawals.isLoading}
        onPress={() => void submit()}
      />
      <Button label="Keep my account" palette={palette} secondary disabled={busy} onPress={onBack} />
    </WithdrawalFrame>
  );
}

function Item({ icon, label, detail, danger, palette, onPress }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  detail?: string;
  danger?: boolean;
  palette: ThemeColors;
  onPress: () => void;
}) {
  const color = danger ? palette.destructive : palette.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name={icon} size={20} color={color} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color }}>{label}</Text>
        {detail ? <Text style={{ fontSize: 12, color: palette.mutedForeground }}>{detail}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={palette.mutedForeground} />
    </Pressable>
  );
}
