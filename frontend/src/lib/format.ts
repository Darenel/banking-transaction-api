import type { Account } from '../api/types';

const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTime.format(date);
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}

export function accountLabel(account: Account | undefined, fallbackId: string): string {
  return account ? `${account.owner} · ${account.currency} · ${shortId(account.id)}` : shortId(fallbackId);
}

export function compareCurrency(a: string, b: string): number {
  const rank = (c: string) => (c === 'PEN' ? 0 : c === 'USD' ? 1 : 2);
  return rank(a) - rank(b) || a.localeCompare(b);
}
