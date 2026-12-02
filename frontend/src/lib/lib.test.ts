import { describe, expect, it } from 'vitest';
import { preserveDecimals } from '../api/client';
import { serializeTransfer } from '../api/endpoints';
import type { Account, Entry, Transfer } from '../api/types';
import { counterpartyId } from '../pages/AccountDetail';
import { groupByCurrency } from '../pages/Summary';
import { formatMoney, fromCents, parseAmountInput, sumCents, toCents } from './decimal';
import { findPossibleMatches, resolveIntent, type TransferIntent } from './intent';

describe('exact decimals', () => {
  it('converts decimal amounts to integer cents', () => {
    expect(toCents('1500.00')).toBe(150000n);
    expect(toCents('1500')).toBe(150000n);
    expect(toCents('0.10')).toBe(10n);
    expect(toCents('1.5E+2')).toBe(15000n);
    expect(toCents('99999999999999.99')).toBe(9999999999999999n);
    expect(() => toCents('1.234')).toThrow();
    expect(fromCents(-1230n)).toBe('-12.30');
    expect(sumCents(['0.10', '0.20'])).toBe(30n);
  });

  it('preserves large amounts when parsing a response', () => {
    const parsed = JSON.parse(preserveDecimals('{"balance":99999999999999.99,"amount":1.25}')) as Record<string, string>;
    expect(parsed.balance).toBe('99999999999999.99');
    expect(parsed.amount).toBe('1.25');
  });

  it('leaves quoted text containing amount unchanged', () => {
    const raw = '{"owner":"x \\"amount\\":5","amount":7}';
    const parsed = JSON.parse(preserveDecimals(raw)) as Record<string, string>;
    expect(parsed.owner).toBe('x "amount":5');
    expect(parsed.amount).toBe('7');
  });

  it('formats amounts with their currency code', () => {
    expect(formatMoney('2300.5', 'PEN')).toMatch(/PEN\s?2,300\.50/);
    expect(formatMoney(50000n, 'USD')).toMatch(/USD\s?500\.00/);
  });
});

describe('amount validation', () => {
  it('accepts positive amounts with up to two decimal places', () => {
    expect(parseAmountInput('150.75')).toMatchObject({ ok: true, decimal: '150.75' });
    expect(parseAmountInput('12,5')).toMatchObject({ ok: true, decimal: '12.50' });
    expect(parseAmountInput('00012.5')).toMatchObject({ ok: true, decimal: '12.50' });
    expect(parseAmountInput('99999999999999.99')).toMatchObject({ ok: true, decimal: '99999999999999.99' });
  });

  it('rejects zero, negative amounts and excess digits', () => {
    expect(parseAmountInput('0').ok).toBe(false);
    expect(parseAmountInput('-5').ok).toBe(false);
    expect(parseAmountInput('1,250').ok).toBe(false);
    expect(parseAmountInput('1.234')).toEqual({ ok: false, error: 'Use at most two decimal places.' });
    expect(parseAmountInput('100000000000000').ok).toBe(false);
    expect(parseAmountInput('').ok).toBe(false);
  });

  it('writes the amount as an exact JSON number', () => {
    const raw = serializeTransfer({ fromAccountId: 'a', toAccountId: 'b', amount: '99999999999999.99' });
    expect(raw).toBe('{"fromAccountId":"a","toAccountId":"b","amount":99999999999999.99}');
  });
});

describe('transfer idempotency', () => {
  const body = { fromAccountId: 'a', toAccountId: 'b', amount: '10.00' };
  let n = 0;
  const gen = () => `k${++n}`;

  it('reuses the key until the amount or accounts change', () => {
    const first = resolveIntent(null, body, 1, gen);
    expect(resolveIntent(first, { ...body }, 2, gen)).toBe(first);
    expect(resolveIntent(first, { ...body, amount: '10.01' }, 2, gen).key).not.toBe(first.key);
    expect(resolveIntent(first, { ...body, toAccountId: 'c' }, 2, gen).key).not.toBe(first.key);
  });

  it('finds matching recent transfers', () => {
    const intent: TransferIntent = { key: 'k', body, firstSentAt: Date.parse('2026-12-01T10:00:00Z') };
    const t = (over: Partial<Transfer>): Transfer => ({
      id: 'x', fromAccountId: 'a', toAccountId: 'b', amount: '10', currency: 'PEN', createdAt: '2026-12-01T10:00:05Z', ...over,
    });
    expect(findPossibleMatches([t({}), t({ amount: '11' }), t({ createdAt: '2026-11-30T10:00:00Z' })], intent)).toHaveLength(1);
  });
});

describe('overview and ledger', () => {
  it('totals PEN and USD separately', () => {
    const accounts: Account[] = [
      { id: '1', owner: 'Ana', currency: 'PEN', balance: '1500.00' },
      { id: '3', owner: 'Camila', currency: 'USD', balance: '500.00' },
      { id: '2', owner: 'Luis', currency: 'PEN', balance: '800.00' },
    ];
    const groups = groupByCurrency(accounts);
    expect(groups.map((g) => [g.currency, g.totalCents])).toEqual([
      ['PEN', 230000n],
      ['USD', 50000n],
    ]);
  });

  it('selects the counterparty from the entry direction', () => {
    const transfer: Transfer = { id: 't', fromAccountId: 'a', toAccountId: 'b', amount: '1', currency: 'PEN', createdAt: '' };
    const entry = (direction: Entry['direction']): Entry => ({ id: 'e', transferId: 't', accountId: 'x', direction, amount: '1', createdAt: '' });
    expect(counterpartyId(entry('DEBIT'), transfer)).toBe('b');
    expect(counterpartyId(entry('CREDIT'), transfer)).toBe('a');
    expect(counterpartyId(entry('CREDIT'), undefined)).toBeNull();
  });
});
