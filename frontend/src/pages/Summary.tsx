import { Link } from 'react-router-dom';
import { useAllAccounts, useRecentTransfers } from '../api/queries';
import type { Account } from '../api/types';
import { Money } from '../components/Money';
import { Empty, ErrorState, InlineAlert, Loading } from '../components/States';
import { sumCents } from '../lib/decimal';
import { accountLabel, compareCurrency, formatDateTime } from '../lib/format';

export interface CurrencyGroup {
  currency: string;
  accounts: Account[];
  totalCents: bigint;
}

export function groupByCurrency(accounts: readonly Account[]): CurrencyGroup[] {
  const map = new Map<string, Account[]>();
  for (const account of accounts) {
    const list = map.get(account.currency) ?? [];
    list.push(account);
    map.set(account.currency, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => compareCurrency(a, b))
    .map(([currency, list]) => ({
      currency,
      accounts: [...list].sort((x, y) => x.owner.localeCompare(y.owner)),
      totalCents: sumCents(list.map((a) => a.balance)),
    }));
}

export function SummaryPage() {
  const accounts = useAllAccounts();
  const recent = useRecentTransfers(5);
  const byId = new Map<string, Account>((accounts.data?.items ?? []).map((a) => [a.id, a] as const));

  return (
    <section className="page" aria-labelledby="summary-title">
      <header className="page__header">
        <div>
          <h1 id="summary-title">Account overview</h1>
          <p className="muted">Balances from the API, grouped by currency.</p>
        </div>
        <div className="actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              void accounts.refetch();
              void recent.refetch();
            }}
            disabled={accounts.isFetching || recent.isFetching}
          >
            {accounts.isFetching || recent.isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link to="/transfers/new" className="btn btn--primary">New transfer</Link>
        </div>
      </header>

      {accounts.isPending ? (
        <Loading label="Loading accounts…" />
      ) : accounts.isError ? (
        <ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} />
      ) : accounts.data.items.length === 0 ? (
        <Empty title="No accounts available" />
      ) : (
        <>
          {!accounts.data.complete && (
            <InlineAlert tone="warning">
              <strong>Partial data:</strong> Loaded {accounts.data.items.length} accounts before reaching the page limit. Totals may be incomplete.
            </InlineAlert>
          )}
          {groupByCurrency(accounts.data.items).map((group) => (
            <section key={group.currency} className="currency-group" aria-labelledby={`cur-${group.currency}`}>
              <header className="currency-group__header">
                <h2 id={`cur-${group.currency}`}>
                  Accounts in {group.currency} <span className="muted small">({group.accounts.length})</span>
                </h2>
                <p className="currency-group__total">
                  <span className="muted small">Total balance in {group.currency}</span>
                  <Money value={group.totalCents} currency={group.currency} />
                </p>
              </header>
              <div className="table-wrap">
                <table>
                  <caption className="sr-only">Accounts in {group.currency}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Account holder</th>
                      <th scope="col">Account</th>
                      <th scope="col" className="num">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.accounts.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <Link to={`/accounts/${a.id}`}>{a.owner}</Link>
                        </td>
                        <td><code>{a.id}</code></td>
                        <td className="num"><Money value={a.balance} currency={a.currency} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </>
      )}

      <section aria-labelledby="recent-title" className="stack">
        <div className="page__header">
          <h2 id="recent-title">Recent transfers</h2>
          <Link to="/transfers">View full history →</Link>
        </div>
        {recent.isPending ? (
          <Loading label="Loading transfers…" />
        ) : recent.isError ? (
          <ErrorState error={recent.error} onRetry={() => void recent.refetch()} />
        ) : recent.data.length === 0 ? (
          <Empty title="No transfers yet" />
        ) : (
          <ul className="transfer-list">
            {recent.data.map((t) => (
              <li key={t.id} className="transfer-item">
                <div>
                  <p>
                    {accountLabel(byId.get(t.fromAccountId), t.fromAccountId)} <span aria-label="to">→</span>{' '}
                    {accountLabel(byId.get(t.toAccountId), t.toAccountId)}
                  </p>
                  <p className="muted small">{formatDateTime(t.createdAt)}</p>
                </div>
                <Money value={t.amount} currency={t.currency} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
