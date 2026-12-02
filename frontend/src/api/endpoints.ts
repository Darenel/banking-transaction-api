import { pageQuery, request } from './client';
import type { Account, Entry, PageParams, Transfer, TransferRequest, Uuid } from './types';

export const TRANSFER_TIMEOUT_MS = 15_000;

export function serializeTransfer(body: TransferRequest): string {
  if (!/^\d{1,14}\.\d{2}$/.test(body.amount)) throw new Error('Invalid decimal amount');
  return `{"fromAccountId":${JSON.stringify(body.fromAccountId)},"toAccountId":${JSON.stringify(body.toAccountId)},"amount":${body.amount}}`;
}

export const api = {
  listAccounts: (page: PageParams, signal?: AbortSignal) =>
    request<Account[]>(`/accounts${pageQuery(page.limit, page.offset)}`, { signal }),

  listTransfers: (page: PageParams, signal?: AbortSignal) =>
    request<Transfer[]>(`/transfers${pageQuery(page.limit, page.offset)}`, { signal }),

  listLedger: (accountId: Uuid, page: PageParams, signal?: AbortSignal) =>
    request<Entry[]>(`/accounts/${encodeURIComponent(accountId)}/ledger${pageQuery(page.limit, page.offset)}`, { signal }),

  createTransfer: (body: TransferRequest, idempotencyKey: string) =>
    request<Transfer>('/transfers', {
      method: 'POST',
      rawBody: serializeTransfer(body),
      headers: { 'Idempotency-Key': idempotencyKey },
      timeoutMs: TRANSFER_TIMEOUT_MS,
    }),
};
