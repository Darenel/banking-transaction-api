import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { AccountDetailPage } from './AccountDetail';
import { ACCOUNTS_JSON, ANA, LUIS, mockFetch, renderRoute } from '../test/utils';

const T1 = '40000000-0000-0000-0000-000000000001';
const T2 = '40000000-0000-0000-0000-000000000002';

function setup(url: string) {
  mockFetch((call) => {
    if (call.url.startsWith('/api/v1/accounts?')) return { status: 200, text: ACCOUNTS_JSON };
    if (call.url.startsWith(`/api/v1/accounts/${ANA}/ledger`)) {
      return {
        status: 200,
        text: `[
          {"id":"e1","transferId":"${T1}","accountId":"${ANA}","direction":"DEBIT","amount":25.50,"createdAt":"2026-12-01T20:00:00Z"},
          {"id":"e2","transferId":"${T2}","accountId":"${ANA}","direction":"CREDIT","amount":10.00,"createdAt":"2026-12-01T19:00:00Z"}
        ]`,
      };
    }
    if (call.url.startsWith('/api/v1/transfers')) {
      return {
        status: 200,
        text: `[
          {"id":"${T1}","fromAccountId":"${ANA}","toAccountId":"${LUIS}","amount":25.50,"currency":"PEN","createdAt":"2026-12-01T20:00:00Z"},
          {"id":"${T2}","fromAccountId":"${LUIS}","toAccountId":"${ANA}","amount":10.00,"currency":"PEN","createdAt":"2026-12-01T19:00:00Z"}
        ]`,
      };
    }
    return undefined;
  });
  renderRoute(<AccountDetailPage />, { path: '/accounts/:id', url });
}

describe('Account details', () => {
  it('shows the balance, debit and credit entries, and counterparties', async () => {
    setup(`/accounts/${ANA}`);
    expect(await screen.findByRole('heading', { name: 'Ana Demo' })).toBeInTheDocument();
    expect(await screen.findByText('DEBIT')).toBeInTheDocument();
    expect(screen.getByText('CREDIT')).toBeInTheDocument();
    expect(await screen.findAllByRole('link', { name: /Luis Demo · PEN/ })).toHaveLength(2);
  });

  it('shows a missing account', async () => {
    setup('/accounts/99999999-0000-0000-0000-000000000000');
    expect(await screen.findByText('Account not found')).toBeInTheDocument();
  });
});
