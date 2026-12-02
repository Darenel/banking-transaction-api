import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { invalidateAfterTransfer, queryKeys, useAllAccounts } from '../api/queries';
import type { Account, Transfer, TransferRequest } from '../api/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { Money } from '../components/Money';
import { Empty, ErrorState, InlineAlert, Loading } from '../components/States';
import { parseAmountInput, toCents } from '../lib/decimal';
import { describeError, TRANSFER_ERRORS } from '../lib/errors';
import { accountLabel, compareCurrency, formatDateTime } from '../lib/format';
import {
  clearUncertain,
  findPossibleMatches,
  loadUncertain,
  resolveIntent,
  saveUncertain,
  type TransferIntent,
} from '../lib/intent';

type Fields = { from: string; to: string; amount: string };
type Errors = Partial<Record<keyof Fields, string>>;
type Phase = 'editing' | 'uncertain' | 'done';

export function validateTransfer(fields: Fields, accounts: ReadonlyMap<string, Account>): { errors: Errors; body: TransferRequest | null } {
  const errors: Errors = {};
  const from = accounts.get(fields.from);
  const to = accounts.get(fields.to);
  if (!from) errors.from = 'Choose a source account.';
  if (!to) errors.to = 'Choose a destination account.';
  else if (fields.to === fields.from) errors.to = 'Choose two different accounts.';
  else if (from && from.currency !== to.currency) errors.to = `The destination account must use ${from.currency}. Currency conversion is unavailable.`;
  const amount = parseAmountInput(fields.amount);
  if (!amount.ok) errors.amount = amount.error;
  if (Object.keys(errors).length > 0 || !amount.ok) return { errors, body: null };
  return { errors, body: { fromAccountId: fields.from, toAccountId: fields.to, amount: amount.decimal } };
}

export function NewTransferPage() {
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const accounts = useAllAccounts();

  const [restored] = useState<TransferIntent | null>(() => loadUncertain());
  const [intent, setIntent] = useState<TransferIntent | null>(restored);
  const [phase, setPhase] = useState<Phase>(restored ? 'uncertain' : 'editing');
  const [fields, setFields] = useState<Fields>(() =>
    restored
      ? { from: restored.body.fromAccountId, to: restored.body.toAccountId, amount: restored.body.amount }
      : { from: params.get('from') ?? '', to: '', amount: '' },
  );
  const [errors, setErrors] = useState<Errors>({});
  const [reviewing, setReviewing] = useState<TransferRequest | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [checkHistory, setCheckHistory] = useState(false);
  const [result, setResult] = useState<Transfer | null>(null);
  const [uncertainReason, setUncertainReason] = useState<string>(
    restored ? 'Restored a transfer whose outcome is still unknown.' : '',
  );

  const mutation = useMutation({
    mutationFn: (current: TransferIntent) => api.createTransfer(current.body, current.key),
    onSuccess: (transfer) => {
      clearUncertain();
      setIntent(null);
      setReviewing(null);
      setResult(transfer);
      setPhase('done');
      void invalidateAfterTransfer(queryClient);
    },
    onError: (error, current) => {
      setReviewing(null);
      if (error instanceof ApiError && error.isUncertain) {
        saveUncertain(current);
        setUncertainReason(describeError(error));
        setPhase('uncertain');
        return;
      }
      clearUncertain();
      setPhase('editing');
      if (error instanceof ApiError && error.code === 'IDEMPOTENCY_CONFLICT') setIntent(null);
      if (error instanceof ApiError && error.code === 'ACCOUNT_NOT_FOUND') void accounts.refetch();
    },
  });

  const history = useQuery({
    queryKey: queryKeys.transfersPage({ limit: 100, offset: 0 }),
    queryFn: ({ signal }) => api.listTransfers({ limit: 100, offset: 0 }, signal),
    enabled: checkHistory && phase === 'uncertain',
  });

  const accountMap = useMemo(
    () => new Map<string, Account>((accounts.data?.items ?? []).map((a) => [a.id, a] as const)),
    [accounts.data],
  );

  if (phase === 'editing') {
    if (accounts.isPending) return <Loading label="Loading accounts…" />;
    if (accounts.isError) return <ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} />;
    if (accounts.data.items.length < 2) return <Empty title="Transfers require at least two accounts" />;
  }

  const sorted = [...accountMap.values()].sort((a, b) => compareCurrency(a.currency, b.currency) || a.owner.localeCompare(b.owner));
  const currencies = [...new Set(sorted.map((a) => a.currency))];
  const fromAccount = accountMap.get(fields.from);
  const destinations = sorted.filter((a) => fromAccount && a.currency === fromAccount.currency && a.id !== fromAccount.id);
  const parsedAmount = parseAmountInput(fields.amount);
  const exceedsBalance = Boolean(fromAccount && parsedAmount.ok && parsedAmount.cents > toCents(fromAccount.balance));
  const locked = phase !== 'editing' || mutation.isPending;

  function update<K extends keyof Fields>(key: K, value: string) {
    setFields((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'from') {
        const newFrom = accountMap.get(value);
        const currentTo = accountMap.get(prev.to);
        if (!newFrom || !currentTo || currentTo.currency !== newFrom.currency || currentTo.id === newFrom.id) next.to = '';
      }
      return next;
    });
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (mutation.isError) mutation.reset();
  }

  function onReview(event: FormEvent) {
    event.preventDefault();
    if (locked) return;
    const validation = validateTransfer(fields, accountMap);
    setErrors(validation.errors);
    if (validation.body) setReviewing(validation.body);
  }

  function onConfirm() {
    if (!reviewing || mutation.isPending) return;
    const next = resolveIntent(intent, reviewing);
    setIntent(next);
    mutation.mutate(next);
  }

  function retrySame() {
    if (!intent || mutation.isPending) return;
    mutation.mutate(intent);
  }

  function discardIntent() {
    clearUncertain();
    setIntent(null);
    setConfirmDiscard(false);
    setCheckHistory(false);
    mutation.reset();
    setPhase('editing');
  }

  function startAnother() {
    setResult(null);
    setFields((prev) => ({ from: prev.from, to: '', amount: '' }));
    mutation.reset();
    setPhase('editing');
  }

  const definitiveError = phase === 'editing' && mutation.isError ? mutation.error : null;
  const matches = intent && history.data ? findPossibleMatches(history.data, intent) : [];

  return (
    <section className="page page--narrow" aria-labelledby="nt-title">
      <p><Link to="/">← Overview</Link></p>
      <h1 id="nt-title">New transfer</h1>
      <p className="muted">Transfer between accounts in the same currency using simulated funds.</p>

      {phase === 'done' && result && (
        <div className="result-card" role="status" aria-live="polite">
          <h2>Transfer recorded</h2>
          <p>
            <Money value={result.amount} currency={result.currency} /> de{' '}
            <strong>{accountLabel(accountMap.get(result.fromAccountId), result.fromAccountId)}</strong> a{' '}
            <strong>{accountLabel(accountMap.get(result.toAccountId), result.toAccountId)}</strong>.
          </p>
          <p className="muted small">
            ID <code>{result.id}</code> · {formatDateTime(result.createdAt)}. Balances are refreshed from the API.
          </p>
          <div className="actions">
            <Link to={`/accounts/${result.fromAccountId}`} className="btn btn--ghost">View source account</Link>
            <Link to="/transfers" className="btn btn--ghost">View history</Link>
            <button type="button" className="btn btn--primary" onClick={startAnother}>New transfer</button>
          </div>
        </div>
      )}

      {phase === 'uncertain' && intent && (
        <div className="uncertain-card" role="alert">
          <h2>Outcome unknown</h2>
          <p>
            {uncertainReason}{' '}
            The API may have recorded this transfer. <strong>You can retry safely</strong>: the same key and request body return the original transfer if it already exists.
          </p>
          <dl className="frozen">
            <div><dt>From</dt><dd>{fromAccount ? accountLabel(fromAccount, fields.from) : fields.from}</dd></div>
            <div><dt>To</dt><dd>{accountMap.has(fields.to) ? accountLabel(accountMap.get(fields.to), fields.to) : fields.to}</dd></div>
            <div>
              <dt>Amount</dt>
              <dd>
                {fromAccount ? <Money value={intent.body.amount} currency={fromAccount.currency} /> : intent.body.amount}
              </dd>
            </div>
            <div><dt>Key</dt><dd><code>{intent.key}</code></dd></div>
          </dl>
          <div className="actions">
            <button type="button" className="btn btn--primary" onClick={retrySame} disabled={mutation.isPending}>
              {mutation.isPending ? 'Retrying…' : 'Retry with the same key'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => { setCheckHistory(true); void history.refetch(); }} disabled={history.isFetching}>
              {history.isFetching ? 'Checking…' : 'Check history'}
            </button>
            <button type="button" className="btn btn--danger-ghost" onClick={() => setConfirmDiscard(true)} disabled={mutation.isPending}>
              Discard and edit
            </button>
          </div>
          {checkHistory && history.isError && <InlineAlert tone="error">{describeError(history.error)}</InlineAlert>}
          {checkHistory && history.data && (
            <InlineAlert tone={matches.length > 0 ? 'warning' : 'info'}>
              {matches.length > 0
                ? `Found ${matches.length} recent transfer(s) with the same accounts and amount (${matches.map((m) => m.id.slice(0, 8)).join(', ')}). Retry with the same key to confirm the result.`
                : 'No match in the last 100 transfers. Retry with the same key.'}{' '}
              <Link to="/transfers">Open history</Link>
            </InlineAlert>
          )}
        </div>
      )}

      {phase !== 'done' && (
        <form className="form card-panel" onSubmit={onReview} noValidate aria-busy={mutation.isPending}>
          {phase === 'uncertain' && (
            <p className="muted small">The transfer details are locked until the outcome is known.</p>
          )}
          <Field label="Source account" id="t-from" error={errors.from}>
            <select id="t-from" value={fields.from} onChange={(e) => update('from', e.target.value)} disabled={locked}>
              <option value="">Select…</option>
              {phase === 'uncertain' && !fromAccount && <option value={fields.from}>{fields.from}</option>}
              {currencies.map((currency) => (
                <optgroup key={currency} label={currency}>
                  {sorted.filter((a) => a.currency === currency).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.owner} · {a.currency} · {a.id.slice(0, 8)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          {fromAccount && (
            <p className="muted small">
              Balance from API: <Money value={fromAccount.balance} currency={fromAccount.currency} />
            </p>
          )}

          <Field
            label="Destination account"
            id="t-to"
            error={errors.to}
            hint={fromAccount ? `Other accounts in ${fromAccount.currency}only.` : 'Choose the source account first.'}
          >
            <select id="t-to" value={fields.to} onChange={(e) => update('to', e.target.value)} disabled={locked || !fromAccount}>
              <option value="">Select…</option>
              {phase === 'uncertain' && !destinations.some((a) => a.id === fields.to) && <option value={fields.to}>{fields.to}</option>}
              {destinations.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.owner} · {a.currency} · {a.id.slice(0, 8)}
                </option>
              ))}
            </select>
          </Field>
          {fromAccount && destinations.length === 0 && (
            <InlineAlert tone="info">No other account uses {fromAccount.currency} for incoming transfers.</InlineAlert>
          )}

          <Field label={`Amount${fromAccount ? ` (${fromAccount.currency})` : ''}`} id="t-amount" error={errors.amount} hint="Positive amount, up to two decimal places (e.g. 150.75).">
            <input
              id="t-amount"
              inputMode="decimal"
              autoComplete="off"
              value={fields.amount}
              onChange={(e) => update('amount', e.target.value)}
              disabled={locked}
            />
          </Field>
          {exceedsBalance && phase === 'editing' && (
            <InlineAlert tone="warning">This amount exceeds the last reported balance.</InlineAlert>
          )}

          {definitiveError != null && (
            <InlineAlert tone="error">{describeError(definitiveError, TRANSFER_ERRORS)}</InlineAlert>
          )}

          {phase === 'editing' && (
            <div className="actions">
              <Link to="/" className="btn btn--ghost">Cancel</Link>
              <button type="submit" className="btn btn--primary" disabled={mutation.isPending}>
                Review transfer
              </button>
            </div>
          )}
        </form>
      )}

      {reviewing && (
        <ConfirmDialog
          title="Confirm transfer"
          confirmLabel="Confirm transfer"
          busy={mutation.isPending}
          onCancel={() => setReviewing(null)}
          onConfirm={onConfirm}
        >
          <dl className="frozen">
            <div><dt>From</dt><dd>{accountLabel(accountMap.get(reviewing.fromAccountId), reviewing.fromAccountId)}</dd></div>
            <div><dt>To</dt><dd>{accountLabel(accountMap.get(reviewing.toAccountId), reviewing.toAccountId)}</dd></div>
            <div>
              <dt>Amount</dt>
              <dd><strong><Money value={reviewing.amount} currency={accountMap.get(reviewing.fromAccountId)?.currency ?? 'PEN'} /></strong></dd>
            </div>
          </dl>
          <p className="muted small">This transfer is recorded in the local demo database. No real funds are moved.</p>
        </ConfirmDialog>
      )}

      {confirmDiscard && (
        <ConfirmDialog
          title="Discard the pending transfer?"
          confirmLabel="Discard"
          onCancel={() => setConfirmDiscard(false)}
          onConfirm={discardIntent}
        >
          <p>
            If the API already recorded the first request, submitting a new transfer could
            <strong> duplicate it</strong>. Check the history before discarding.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}
