import type { Transfer, TransferRequest } from '../api/types';
import { toCents } from './decimal';

export interface TransferIntent {
  key: string;
  body: TransferRequest;
  firstSentAt: number;
  summary?: { from: string; to: string; currency: string };
}

export function sameBody(a: TransferRequest, b: TransferRequest): boolean {
  return a.fromAccountId === b.fromAccountId && a.toAccountId === b.toAccountId && toCents(a.amount) === toCents(b.amount);
}

export function resolveIntent(
  previous: TransferIntent | null,
  body: TransferRequest,
  now: number = Date.now(),
  generateKey: () => string = () => crypto.randomUUID(),
): TransferIntent {
  if (previous && sameBody(previous.body, body)) return previous;
  return { key: generateKey(), body: { ...body }, firstSentAt: now };
}


// Keep uncertain submissions across reloads in this tab.
const STORAGE_KEY = 'banking-sim.uncertain-transfer';

export function saveUncertain(intent: TransferIntent): boolean {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(intent));
    return true;
  } catch {
    return false;
  }
}

export function loadUncertain(): TransferIntent | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<TransferIntent>;
    const body = value.body;
    if (
      typeof value.key === 'string' &&
      typeof value.firstSentAt === 'number' &&
      body &&
      typeof body.fromAccountId === 'string' &&
      typeof body.toAccountId === 'string' &&
      typeof body.amount === 'string' &&
      /^\d{1,14}\.\d{2}$/.test(body.amount)
    ) {
      const summary = value.summary;
      const validSummary = summary && typeof summary.from === 'string'
        && typeof summary.to === 'string' && typeof summary.currency === 'string';
      return { key: value.key, firstSentAt: value.firstSentAt, body: { ...body }, summary: validSummary ? summary : undefined };
    }
  } catch {
  }
  clearUncertain();
  return null;
}

export function clearUncertain(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
  }
}

export function findPossibleMatches(transfers: readonly Transfer[], intent: TransferIntent, skewMs = 5 * 60_000): Transfer[] {
  const since = intent.firstSentAt - skewMs;
  return transfers.filter((t) => {
    const created = Date.parse(t.createdAt);
    return (
      t.fromAccountId === intent.body.fromAccountId &&
      t.toAccountId === intent.body.toAccountId &&
      toCents(t.amount) === toCents(intent.body.amount) &&
      (Number.isNaN(created) || created >= since)
    );
  });
}
