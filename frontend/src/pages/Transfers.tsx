import { Link, useSearchParams } from 'react-router-dom';
import { useAllAccounts, useTransfersPage } from '../api/queries';
import type { Account } from '../api/types';
import { Money } from '../components/Money';
import { Pagination } from '../components/Pagination';
import { Empty, ErrorState, SkeletonRows } from '../components/States';
import { accountLabel, formatDateTime } from '../lib/format';

const LIMIT = 25;

export function TransfersPage() {
  const [params, setParams] = useSearchParams();
  const offsetParam = Number(params.get('offset'));
  const offset = Number.isInteger(offsetParam) && offsetParam >= 0 ? offsetParam : 0;

  const transfers = useTransfersPage({ limit: LIMIT, offset });
  const accounts = useAllAccounts();
  const byId = new Map<string, Account>((accounts.data?.items ?? []).map((a) => [a.id, a] as const));
  const rows = transfers.data ?? [];

  return (
    <section className="page" aria-labelledby="tr-title">
      <header className="page__header">
        <div>
          <h1 id="tr-title">Transfer history</h1>
          <p className="muted">Newest first. Each transfer creates a debit and a credit.</p>
        </div>
        <div className="actions">
          <button type="button" className="btn btn--ghost" onClick={() => void transfers.refetch()} disabled={transfers.isFetching}>
            {transfers.isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link to="/transfers/new" className="btn btn--primary">New transfer</Link>
        </div>
      </header>

      {transfers.isError ? (
        <ErrorState error={transfers.error} onRetry={() => void transfers.refetch()} />
      ) : (
        <div className="table-wrap" aria-busy={transfers.isFetching}>
          <table>
            <caption className="sr-only">Transfers</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">From</th>
                <th scope="col">To</th>
                <th scope="col" className="num">Amount</th>
                <th scope="col">ID</th>
              </tr>
            </thead>
            {transfers.isPending ? (
              <SkeletonRows cols={5} />
            ) : (
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id}>
                    <td>{formatDateTime(t.createdAt)}</td>
                    <td><Link to={`/accounts/${t.fromAccountId}`}>{accountLabel(byId.get(t.fromAccountId), t.fromAccountId)}</Link></td>
                    <td><Link to={`/accounts/${t.toAccountId}`}>{accountLabel(byId.get(t.toAccountId), t.toAccountId)}</Link></td>
                    <td className="num"><Money value={t.amount} currency={t.currency} /></td>
                    <td><code title={t.id}>{t.id.slice(0, 8)}</code></td>
                  </tr>
                ))}
              </tbody>
            )}
          </table>
          {!transfers.isPending && rows.length === 0 && (
            <Empty title={offset === 0 ? 'No transfers yet' : 'No more transfers'}>
              {offset === 0 ? (
                <Link to="/transfers/new" className="btn btn--primary">Make a transfer</Link>
              ) : (
                <button type="button" className="btn btn--ghost" onClick={() => setParams({})}>Back to first page</button>
              )}
            </Empty>
          )}
        </div>
      )}

      <Pagination
        label="Transfer pagination"
        limit={LIMIT}
        offset={offset}
        received={rows.length}
        disabled={transfers.isFetching}
        onChange={(next) => setParams(next === 0 ? {} : { offset: String(next) })}
      />
    </section>
  );
}
