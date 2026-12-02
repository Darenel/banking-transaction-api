import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAllAccounts, useLedgerPage, useTransfersIndex } from '../api/queries';
import type { Account, Entry, Transfer } from '../api/types';
import { DirectionBadge, Money } from '../components/Money';
import { Pagination } from '../components/Pagination';
import { Empty, ErrorState, Loading, SkeletonRows } from '../components/States';
import { accountLabel, formatDateTime, shortId } from '../lib/format';

const LEDGER_LIMIT = 20;

export function counterpartyId(entry: Entry, transfer: Transfer | undefined): string | null {
  if (!transfer) return null;
  return entry.direction === 'DEBIT' ? transfer.toAccountId : transfer.fromAccountId;
}

export function AccountDetailPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const offsetParam = Number(params.get('offset'));
  const offset = Number.isInteger(offsetParam) && offsetParam >= 0 ? offsetParam : 0;

  const accounts = useAllAccounts();
  const ledger = useLedgerPage(id, { limit: LEDGER_LIMIT, offset });
  const transfers = useTransfersIndex();

  if (accounts.isPending) return <Loading label="Loading account…" />;
  if (accounts.isError) return <ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} />;

  const byId = new Map<string, Account>(accounts.data.items.map((a) => [a.id, a] as const));
  const account = byId.get(id);
  if (!account) {
    return (
      <section className="page page--narrow">
        <p><Link to="/">← Overview</Link></p>
        <Empty title={accounts.data.complete ? 'Account not found' : 'Account missing from the loaded results'}>
          <p className="muted">The API has no account with ID <code>{id}</code>.</p>
        </Empty>
      </section>
    );
  }

  const transferById = new Map<string, Transfer>((transfers.data?.items ?? []).map((t) => [t.id, t] as const));
  const rows = ledger.data ?? [];

  return (
    <section className="page" aria-labelledby="acc-title">
      <p><Link to="/">← Overview</Link></p>
      <header className="page__header">
        <div>
          <h1 id="acc-title">{account.owner}</h1>
          <p className="muted small">
            Account {account.currency} · <code>{account.id}</code>
          </p>
        </div>
        <div className="balance-box">
          <span className="muted small">Current balance (API)</span>
          <strong><Money value={account.balance} currency={account.currency} /></strong>
        </div>
      </header>
      <div className="actions">
        <Link to={`/transfers/new?from=${encodeURIComponent(account.id)}`} className="btn btn--primary">
          Transfer from this account
        </Link>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => {
            void accounts.refetch();
            void ledger.refetch();
          }}
          disabled={ledger.isFetching || accounts.isFetching}
        >
          {ledger.isFetching || accounts.isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <h2>Account ledger</h2>
      <p className="muted small">
        Each transfer creates two entries. Newest entries appear first. Opening balances are excluded.
      </p>

      {ledger.isError ? (
        <ErrorState
          error={ledger.error}
          byCode={{ INVALID_REQUEST: 'The account ID must be a valid UUID.' }}
          onRetry={() => void ledger.refetch()}
        />
      ) : (
        <div className="table-wrap" aria-busy={ledger.isFetching}>
          <table>
            <caption className="sr-only">Ledger for {account.owner}</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Direction</th>
                <th scope="col">Counterparty</th>
                <th scope="col">Transfer</th>
                <th scope="col" className="num">Amount</th>
              </tr>
            </thead>
            {ledger.isPending ? (
              <SkeletonRows cols={5} />
            ) : (
              <tbody>
                {rows.map((entry) => {
                  const other = counterpartyId(entry, transferById.get(entry.transferId));
                  return (
                    <tr key={entry.id}>
                      <td>{formatDateTime(entry.createdAt)}</td>
                      <td><DirectionBadge direction={entry.direction} /></td>
                      <td>
                        {other ? (
                          <Link to={`/accounts/${other}`}>{accountLabel(byId.get(other), other)}</Link>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td><code>{shortId(entry.transferId)}</code></td>
                      <td className="num">
                        <Money value={entry.amount} currency={account.currency} sign={entry.direction} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            )}
          </table>
          {!ledger.isPending && rows.length === 0 && (
            <Empty title={offset === 0 ? 'No entries yet' : 'No more entries'}>
              {offset > 0 && (
                <button type="button" className="btn btn--ghost" onClick={() => setParams({})}>Back to first page</button>
              )}
            </Empty>
          )}
        </div>
      )}

      <Pagination
        label="Ledger pagination"
        limit={LEDGER_LIMIT}
        offset={offset}
        received={rows.length}
        disabled={ledger.isFetching}
        onChange={(next) => setParams(next === 0 ? {} : { offset: String(next) })}
      />
    </section>
  );
}
