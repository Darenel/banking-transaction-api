import { keepPreviousData, QueryClient, useQuery } from '@tanstack/react-query';
import { ApiError } from './client';
import { api } from './endpoints';
import { fetchAllPages } from './fetchAll';
import type { PageParams } from './types';

export const queryKeys = {
  accounts: ['accounts'] as const,
  accountsAll: ['accounts', 'all'] as const,
  transfers: ['transfers'] as const,
  transfersPage: (page: PageParams) => ['transfers', 'page', page.limit, page.offset] as const,
  transfersRecent: ['transfers', 'recent'] as const,
  transfersAll: ['transfers', 'all'] as const,
  ledger: ['ledger'] as const,
  ledgerPage: (accountId: string, page: PageParams) => ['ledger', accountId, page.limit, page.offset] as const,
};

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return error instanceof ApiError && error.isUncertain && failureCount < 2;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 10_000, retry: shouldRetryQuery, refetchOnWindowFocus: true },
      mutations: { retry: false },
    },
  });
}

export function invalidateAfterTransfer(client: QueryClient): Promise<unknown> {
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.accounts }),
    client.invalidateQueries({ queryKey: queryKeys.transfers }),
    client.invalidateQueries({ queryKey: queryKeys.ledger }),
  ]);
}

export function useAllAccounts() {
  return useQuery({
    queryKey: queryKeys.accountsAll,
    queryFn: ({ signal }) => fetchAllPages(api.listAccounts, { signal }),
  });
}

export function useTransfersPage(page: PageParams) {
  return useQuery({
    queryKey: queryKeys.transfersPage(page),
    queryFn: ({ signal }) => api.listTransfers(page, signal),
    placeholderData: keepPreviousData,
  });
}

export function useRecentTransfers(limit = 5) {
  return useQuery({
    queryKey: queryKeys.transfersRecent,
    queryFn: ({ signal }) => api.listTransfers({ limit, offset: 0 }, signal),
  });
}

export function useTransfersIndex() {
  return useQuery({
    queryKey: queryKeys.transfersAll,
    queryFn: ({ signal }) => fetchAllPages(api.listTransfers, { signal, maxPages: 10 }),
  });
}

export function useLedgerPage(accountId: string, page: PageParams) {
  return useQuery({
    queryKey: queryKeys.ledgerPage(accountId, page),
    queryFn: ({ signal }) => api.listLedger(accountId, page, signal),
    placeholderData: keepPreviousData,
    enabled: accountId !== '',
  });
}
