import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';
import { newRequestId } from './conversions';

export type EarningsSummary = {
  total: number; earned: number; bonus: number; pending: number; availableForWithdrawal: number;
  frozen: number; legacy: number; totalWithdrawn: number; withdrawalsEnabled: boolean;
};
export type WithdrawalSettings = {
  enabled: boolean; currency: string; diamondsPerUsd: number; minimumDiamonds: number;
  maximumUsdCents: number; dailyLimitUsdCents: number; monthlyLimitUsdCents: number; feeBps: number;
  settlementDays: number; maxOpenRequests: number; requireVerifiedAccount: boolean; accountVerified: boolean;
  availableDiamonds: number;
};
export type WithdrawalQuote = {
  enabled: boolean; canSubmit: boolean; reasons: string[]; currency: string; diamonds: number;
  availableDiamonds: number; diamondsPerUsd: number; grossAmountMinor: number; feeBps: number;
  feeAmountMinor: number; netAmountMinor: number; grossAmount: string; feeAmount: string; netAmount: string;
  dailyUsdCentsUsed: number; monthlyUsdCentsUsed: number; dailyUsdCentsRemaining: number;
  monthlyUsdCentsRemaining: number; openRequests: number; policyVersion: string;
};
export type PayoutMethod = {
  id: string; type: 'bank' | 'paypal' | 'local_wallet'; label: string; maskedDestination: string;
  verificationStatus: 'unverified' | 'pending' | 'verified'; isDefault: boolean; createdAt: string;
};
export type WithdrawalStatus =
  | 'pending' | 'under_review' | 'approved' | 'processing' | 'paid'
  | 'rejected' | 'cancelled' | 'failed' | 'reconciliation_required';
export type Withdrawal = {
  id: string; requestId: string; payoutMethodId: string; destination: { type: string; label: string; maskedDestination: string; verificationStatus: string };
  diamonds: number; currency: string; diamondsPerUsd: number; grossAmountMinor: number; feeBps: number;
  feeAmountMinor: number; netAmountMinor: number; status: WithdrawalStatus; policyVersion: string;
  createdAt: string; updatedAt: string; cancelledAt?: string; reviewedAt?: string; approvedAt?: string;
  processingAt?: string; paidAt?: string; rejectedAt?: string; failedAt?: string; reconciliationRequiredAt?: string;
  timeline: Array<{ status: WithdrawalStatus; at: string }>; reason?: string; paymentReference?: string; canCancel: boolean;
};
export type PendingWithdrawal = {
  accountId: string; requestId: string; diamonds: number; payoutMethodId: string; policyVersion: string;
  quote: WithdrawalQuote; createdAt: string;
};

export const getEarningsSummary = async () => (await api.get<EarningsSummary>('/earnings/summary')).data;
export const getWithdrawalSettings = async () => (await api.get<WithdrawalSettings>('/withdrawals/settings')).data;
export const getWithdrawalQuote = async (diamonds: number) => (await api.post<WithdrawalQuote>('/withdrawals/quote', { diamonds })).data;
export const getPayoutMethods = async () => (await api.get<PayoutMethod[]>('/withdrawals/methods')).data;
export const createPayoutMethod = async (input: { type: PayoutMethod['type']; label: string; details: Record<string, string>; reauthToken?: string; password?: string }) =>
  (await api.post<PayoutMethod>('/withdrawals/methods', input)).data;
export const updatePayoutMethod = async (id: string, input: { isDefault?: boolean; label?: string; details?: Record<string, string>; reauthToken?: string; password?: string }) =>
  (await api.patch<PayoutMethod>(`/withdrawals/methods/${encodeURIComponent(id)}`, input)).data;
export const removePayoutMethod = async (id: string, credentials: { reauthToken?: string; password?: string }) =>
  (await api.delete<{ id: string; deleted: boolean }>(`/withdrawals/methods/${encodeURIComponent(id)}`, { data: credentials })).data;
export const getWithdrawals = async (page = 1) =>
  (await api.get<{ data: Withdrawal[]; page: number; limit: number; total: number }>('/withdrawals', { params: { page, limit: 20 } })).data;
export const getWithdrawal = async (id: string) => {
  if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id)) throw new Error('Invalid withdrawal ID');
  return (await api.get<Withdrawal>(`/withdrawals/${encodeURIComponent(id)}`)).data;
};
export const cancelWithdrawal = async (id: string) => (await api.post<Withdrawal>(`/withdrawals/${encodeURIComponent(id)}/cancel`)).data;

const pendingKey = (account: string) => `cash-withdrawal-v1:${account}`;
const locks = new Map<string, Promise<void>>();
async function serial<T>(account: string, work: () => Promise<T>) {
  const result = (locks.get(account) ?? Promise.resolve()).then(work);
  const tail = result.then(() => undefined, () => undefined);
  locks.set(account, tail);
  try { return await result; }
  finally { if (locks.get(account) === tail) locks.delete(account); }
}
function assertOwner<T extends { accountId: string }>(value: T, account: string): T {
  if (!value || value.accountId !== account) throw new Error('Account changed. Reopen withdrawals.');
  return value;
}
async function readPending(account: string): Promise<PendingWithdrawal | null> {
  const raw = await AsyncStorage.getItem(pendingKey(account));
  if (!raw) return null;
  let value: PendingWithdrawal;
  try { value = assertOwner(JSON.parse(raw) as PendingWithdrawal, account); }
  catch { throw new Error('The saved withdrawal could not be read. Keep the app data intact and contact support before retrying.'); }
  if (!/^[A-Za-z0-9_-]{12,128}$/.test(value.requestId) || !value.payoutMethodId || !value.policyVersion) {
    throw new Error('The saved withdrawal is incomplete. Contact support before retrying.');
  }
  if (!Number.isSafeInteger(value.diamonds) || value.diamonds <= 0 || value.quote?.diamonds !== value.diamonds ||
      value.quote?.policyVersion !== value.policyVersion) {
    throw new Error('The saved withdrawal details do not match. Contact support before retrying.');
  }
  return value;
}
export function newPendingWithdrawal(accountId: string, quote: WithdrawalQuote, payoutMethodId: string): PendingWithdrawal {
  if (!accountId || !payoutMethodId || !quote.policyVersion) throw new Error('Review the withdrawal details first.');
  return { accountId, requestId: newRequestId(), diamonds: quote.diamonds, payoutMethodId,
    policyVersion: quote.policyVersion, quote, createdAt: new Date().toISOString() };
}
export function recoverWithdrawal(account: string) {
  return serial(account, async () => {
    const pending = await readPending(account);
    if (!pending) return { pending: null, withdrawal: null };
    const result = await api.get<{ withdrawal: Withdrawal | null }>(`/withdrawals/requests/${encodeURIComponent(pending.requestId)}`);
    const withdrawal = result.data?.withdrawal ?? null;
    if (withdrawal) {
      assertWithdrawalMatches(pending, withdrawal);
      await AsyncStorage.removeItem(pendingKey(account));
      return { pending: null, withdrawal };
    }
    return { pending, withdrawal: null };
  });
}
export function submitWithdrawal(input: PendingWithdrawal) {
  return serial(input.accountId, async () => {
    const saved = await readPending(input.accountId);
    if (saved && (saved.requestId !== input.requestId || saved.diamonds !== input.diamonds ||
      saved.payoutMethodId !== input.payoutMethodId || saved.policyVersion !== input.policyVersion)) {
      throw new Error('Resolve your previous withdrawal request first.');
    }
    if (!saved) await AsyncStorage.setItem(pendingKey(input.accountId), JSON.stringify(input));
    try {
      const { data } = await api.post<{ withdrawal: Withdrawal }>('/withdrawals', {
        diamonds: input.diamonds, payoutMethodId: input.payoutMethodId,
        requestId: input.requestId, policyVersion: input.policyVersion,
      });
      if (!data.withdrawal?.id) throw new Error('Missing withdrawal receipt.');
      assertWithdrawalMatches(input, data.withdrawal);
      await AsyncStorage.removeItem(pendingKey(input.accountId));
      return data.withdrawal;
    } catch (error: any) {
      const recovered = await api.get<{ withdrawal: Withdrawal | null }>(`/withdrawals/requests/${encodeURIComponent(input.requestId)}`).catch(() => null);
      if (recovered?.data?.withdrawal) {
        const withdrawal = recovered.data.withdrawal;
        assertWithdrawalMatches(input, withdrawal);
        await AsyncStorage.removeItem(pendingKey(input.accountId));
        return withdrawal;
      }
      const status = error?.response?.status;
      if ([400, 403, 404, 409, 422].includes(status)) {
        // Only forget the request once the server has also confirmed it holds no
        // record of it. Otherwise a refused request would block every later one.
        if (recovered?.data?.withdrawal === null) await AsyncStorage.removeItem(pendingKey(input.accountId));
        const message = error.response?.data?.message;
        throw new Error((Array.isArray(message) ? message.join(', ') : message) || 'Withdrawal requires review');
      }
      throw new Error(`The request may still be processing. Check request ${input.requestId} before trying again.`);
    }
  });
}

function assertWithdrawalMatches(pending: PendingWithdrawal, withdrawal: Withdrawal) {
  if (withdrawal.requestId !== pending.requestId || withdrawal.diamonds !== pending.diamonds ||
      withdrawal.payoutMethodId !== pending.payoutMethodId || withdrawal.policyVersion !== pending.policyVersion) {
    throw new Error('Withdrawal recovery response did not match. Keep the request saved and contact support.');
  }
}
