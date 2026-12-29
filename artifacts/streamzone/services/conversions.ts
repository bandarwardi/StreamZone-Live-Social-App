import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';

type Terms = { version: number; rateDiamonds: number; rateCoins: number };
type Balance = { accountId: string; diamonds: number; coins: number };
export type ConversionSettings = Balance & ({ enabled: false } | (Terms & {
  enabled: true; minimum: number; maximum: number; dailyLimit: number;
  available: number; remaining: number; resetAt: string;
}));
export type Quote = Terms & Balance & { diamondsAfter: number; coinsAfter: number };
export type PendingConversion = Quote & { requestId: string };
export type ConversionReceipt = PendingConversion & { operationId: string; createdAt: string };

function own<T extends Balance>(value: T, account: string) {
  if (!value || value.accountId !== account) throw new Error('Account changed. Reopen your wallet.');
  return value;
}

export async function conversionSettings(account: string) {
  return own((await api.get<ConversionSettings>('/transactions/conversion-settings')).data, account);
}

export async function conversionQuote(accountId: string, diamonds: number) {
  return own((await api.post<Quote>('/transactions/conversion-quote', { accountId, diamonds })).data, accountId);
}

export async function conversionReceipt(account: string, requestId: string) {
  if (!/^[A-Za-z0-9_-]{12,128}$/.test(requestId)) throw new Error('Invalid receipt number.');
  const { data } = await api.get<{ receipt: ConversionReceipt | null }>('/transactions/conversion-receipts/' + requestId);
  if (data.receipt === null) return null;
  if (!data.receipt?.operationId || data.receipt.requestId !== requestId) throw new Error('Invalid receipt.');
  return own(data.receipt, account);
}

const key = (account: string) => 'diamond-conversion-v1:' + account;
const locks = new Map<string, Promise<void>>();
async function serial<T>(account: string, task: () => Promise<T>) {
  const result = (locks.get(account) ?? Promise.resolve()).then(task);
  const tail = result.then(() => {}, () => {});
  locks.set(account, tail);
  try { return await result; }
  finally { if (locks.get(account) === tail) locks.delete(account); }
}

async function read(account: string): Promise<PendingConversion | null> {
  const raw = await AsyncStorage.getItem(key(account));
  return raw ? own(JSON.parse(raw) as PendingConversion, account) : null;
}

function checkReceipt(pending: PendingConversion, receipt: ConversionReceipt) {
  if (receipt.accountId !== pending.accountId || receipt.requestId !== pending.requestId ||
      receipt.version !== pending.version || receipt.diamonds !== pending.diamonds || receipt.coins !== pending.coins ||
      receipt.rateDiamonds !== pending.rateDiamonds || receipt.rateCoins !== pending.rateCoins) {
    throw new Error('Receipt mismatch. Contact support with request ' + pending.requestId);
  }
}

export function recoverConversion(account: string) {
  return serial(account, async () => {
    const pending = await read(account);
    if (!pending) return { pending: null, receipt: null };
    const receipt = await conversionReceipt(account, pending.requestId).catch(() => null);
    if (!receipt) return { pending, receipt: null };
    checkReceipt(pending, receipt);
    await AsyncStorage.removeItem(key(account));
    return { pending: null, receipt };
  });
}

export function confirmConversion(input: PendingConversion) {
  const { accountId, diamonds, coins, version, requestId } = input;
  return serial(accountId, async () => {
    const saved = await read(accountId);
    if (saved && (saved.requestId !== requestId || saved.diamonds !== diamonds ||
        saved.coins !== coins || saved.version !== version)) throw new Error('Resolve your previous conversion first.');
    if (!saved) await AsyncStorage.setItem(key(accountId), JSON.stringify(input));
    let receipt: ConversionReceipt | null;
    try {
      const { data } = await api.post<{ receipt: ConversionReceipt }>('/transactions/convert-diamonds',
        { accountId, diamonds, coins, version, requestId });
      if (!data.receipt?.operationId || data.receipt.requestId !== requestId) throw new Error('Missing receipt.');
      receipt = own(data.receipt, accountId);
    } catch (error: any) {
      receipt = await conversionReceipt(accountId, requestId).catch(() => null);
      if (!receipt) {
        const status = error.response?.status;
        if (status === 422) throw new Error('Conversion requires review. Contact support with request ' + requestId);
        if ([400, 409].includes(status)) {
          await AsyncStorage.removeItem(key(accountId));
          throw new Error(error.response.data?.message || 'Review your balance and conversion terms.');
        }
        if (status === 403) throw new Error('Return to the original account to check your conversion.');
        throw new Error('Awaiting confirmation. Check the receipt or retry this same request.');
      }
    }
    checkReceipt(input, receipt);
    await AsyncStorage.removeItem(key(accountId));
    return receipt;
  });
}

export const newRequestId = () =>
  Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);

export function newConversion(quote: Quote): PendingConversion {
  return { ...quote, requestId: newRequestId() };
}
