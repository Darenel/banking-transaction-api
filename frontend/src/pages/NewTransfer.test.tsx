import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewTransferPage } from './NewTransfer';
import { loadUncertain, saveUncertain } from '../lib/intent';
import { ACCOUNTS_JSON, ANA, LUIS, mockFetch, renderRoute } from '../test/utils';

const TRANSFER = {
  id: '40000000-0000-0000-0000-000000000001',
  fromAccountId: ANA,
  toAccountId: LUIS,
  amount: 150.75,
  currency: 'PEN',
  createdAt: '2026-12-01T20:00:00Z',
};

type Reply = { status: number; body?: unknown; text?: string } | Error;

function setup(postReplies: Reply[], accountsReply: Reply = { status: 200, text: ACCOUNTS_JSON }) {
  const replies = [...postReplies];
  const { calls, fn } = mockFetch((call) => {
    if (call.method === 'GET' && call.url.startsWith('/api/v1/accounts')) return accountsReply;
    if (call.method === 'GET' && call.url.startsWith('/api/v1/transfers')) return { status: 200, body: [] };
    if (call.method === 'POST' && call.url === '/api/v1/transfers') return replies.shift();
    return undefined;
  });
  const { unmount } = renderRoute(<NewTransferPage />, { path: '/transfers/new', url: '/transfers/new' });
  return { posts: () => calls.filter((c) => c.method === 'POST'), unmount, fetch: fn };
}

async function fillAndConfirm(user: ReturnType<typeof userEvent.setup>, amount = '150.75') {
  await user.selectOptions(await screen.findByLabelText('Source account'), ANA);
  await user.selectOptions(screen.getByLabelText('Destination account'), LUIS);
  const input = screen.getByLabelText(/^Amount/);
  await user.clear(input);
  await user.type(input, amount);
  await user.click(screen.getByRole('button', { name: 'Review transfer' }));
  const dialog = await screen.findByRole('dialog', { name: 'Confirm transfer' });
  await user.click(within(dialog).getByRole('button', { name: 'Confirm transfer' }));
}

beforeEach(() => {
  sessionStorage.clear();
});

describe('New transfer', () => {
  it('filters destinations by currency and validates the amount before submission', async () => {
    const user = userEvent.setup();
    const { posts } = setup([]);
    await user.selectOptions(await screen.findByLabelText('Source account'), ANA);

    const to = screen.getByLabelText('Destination account');
    expect(within(to).getByRole('option', { name: /Luis Demo/ })).toBeInTheDocument();
    expect(within(to).queryByRole('option', { name: /Camila Demo/ })).not.toBeInTheDocument();
    expect(within(to).queryByRole('option', { name: /Ana Demo/ })).not.toBeInTheDocument();

    await user.selectOptions(to, LUIS);
    await user.type(screen.getByLabelText(/^Amount/), '1.234');
    await user.click(screen.getByRole('button', { name: 'Review transfer' }));
    expect(screen.getByText('Use at most two decimal places.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it('asks for confirmation before sending', async () => {
    const user = userEvent.setup();
    const { posts } = setup([]);
    await user.selectOptions(await screen.findByLabelText('Source account'), ANA);
    await user.selectOptions(screen.getByLabelText('Destination account'), LUIS);
    await user.type(screen.getByLabelText(/^Amount/), '10');
    await user.click(screen.getByRole('button', { name: 'Review transfer' }));

    const dialog = await screen.findByRole('dialog', { name: 'Confirm transfer' });
    expect(within(dialog).getByText(/No real funds are moved/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(posts()).toHaveLength(0);
  });

  it('locks the fields after a network failure and retries with the original key and body', async () => {
    const user = userEvent.setup();
    const { posts } = setup([new TypeError('Failed to fetch'), { status: 200, body: TRANSFER }]);
    await fillAndConfirm(user);

    expect(await screen.findByRole('heading', { name: 'Outcome unknown' })).toHaveFocus();
    expect(screen.getByText(/We didn’t receive confirmation/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Amount/)).toBeDisabled();
    expect(screen.getByLabelText('Source account')).toBeDisabled();
    expect(sessionStorage.length).toBe(1);

    await user.click(screen.getByRole('button', { name: 'Retry with the same key' }));
    expect(await screen.findByRole('heading', { name: 'Transfer recorded' })).toBeInTheDocument();

    const [first, second] = posts();
    expect(first!.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
    expect(second!.headers['Idempotency-Key']).toBe(first!.headers['Idempotency-Key']);
    expect(second!.rawBody).toBe(first!.rawBody);
    expect(first!.rawBody).toBe(`{"fromAccountId":"${ANA}","toAccountId":"${LUIS}","amount":150.75}`);
    expect(sessionStorage.length).toBe(0);
  });

  it('allows editing after an insufficient funds error', async () => {
    const user = userEvent.setup();
    setup([{ status: 409, body: { code: 'INSUFFICIENT_FUNDS', message: 'Insufficient balance' } }]);
    await fillAndConfirm(user, '5000');

    expect(await screen.findByText(/Insufficient funds in the source account/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Outcome unknown' })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Amount/)).toBeEnabled();
  });

  it('assigns a new key after discarding and editing a transfer', async () => {
    const user = userEvent.setup();
    const { posts } = setup([{ status: 503 }, { status: 200, body: { ...TRANSFER, amount: 20 } }]);
    await fillAndConfirm(user, '10');
    await screen.findByRole('heading', { name: 'Outcome unknown' });

    await user.click(screen.getByRole('button', { name: 'Discard and edit' }));
    const dialog = screen.getByRole('dialog', { name: /Discard the pending transfer/ });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Discard' }));

    const input = screen.getByLabelText(/^Amount/);
    await user.clear(input);
    await user.type(input, '20');
    await user.click(screen.getByRole('button', { name: 'Review transfer' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Confirm transfer' })).getByRole('button', { name: 'Confirm transfer' }));

    await waitFor(() => expect(posts()).toHaveLength(2));
    const [first, second] = posts();
    expect(second!.headers['Idempotency-Key']).not.toBe(first!.headers['Idempotency-Key']);
    expect(second!.rawBody).toContain('"amount":20.00');
  });

  it('restores the submitted details before the first response and keeps them after a late success', async () => {
    const user = userEvent.setup();
    const first = setup([]);
    await screen.findByLabelText('Source account');
    let finish!: (value: Response) => void;
    first.fetch.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
    await fillAndConfirm(user);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveFocus();
    await user.tab();
    await user.tab({ shift: true });
    expect(dialog).toHaveFocus();
    const pending = loadUncertain()!;
    expect(pending.body.amount).toBe('150.75');
    first.unmount();
    const second = setup([{ status: 200, body: TRANSFER }], new TypeError('offline'));
    expect(await screen.findByRole('heading', { name: 'Outcome unknown' })).toHaveFocus();
    const alert = within(screen.getByRole('alert'));
    expect(alert.getByText(/Ana Demo/)).toBeVisible();
    expect(alert.getByText(/Luis Demo/)).toBeVisible();
    expect(alert.getByText(/PEN\s+150\.75/)).toBeVisible();
    await act(async () => { finish(new Response(JSON.stringify(TRANSFER))); });
    expect(loadUncertain()?.key).toBe(pending.key);
    await user.click(screen.getByRole('button', { name: 'Retry with the same key' }));
    await screen.findByRole('heading', { name: 'Transfer recorded' });
    expect(second.posts()[0]!.headers['Idempotency-Key']).toBe(pending.key);
    expect(loadUncertain()).toBeNull();
  });

  it('keeps the confirmation open without sending if session storage is unavailable', async () => {
    const user = userEvent.setup();
    const { posts } = setup([]);
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('unavailable'); });
    try {
      await fillAndConfirm(user);
      expect(await screen.findByText(/Nothing was sent/)).toBeVisible();
      expect(posts()).toHaveLength(0);
    } finally {
      write.mockRestore();
    }
  });

  it.each([
    { availability: 'available', accounts: { status: 200, text: ACCOUNTS_JSON } },
    { availability: 'offline', accounts: new TypeError('Failed to fetch') },
  ])('restores the pending transfer on reload when accounts are $availability', async ({ accounts }) => {
    const user = userEvent.setup();
    saveUncertain({ key: 'saved-key-123', firstSentAt: Date.now(), body: { fromAccountId: ANA, toAccountId: LUIS, amount: '42.00' } });
    const { posts } = setup([{ status: 200, body: { ...TRANSFER, amount: 42 } }], accounts);

    expect(await screen.findByText(/Restored a transfer/)).toBeInTheDocument();
    expect(screen.getByLabelText('Source account')).toHaveValue(ANA);
    expect(screen.getByLabelText('Destination account')).toHaveValue(LUIS);
    expect(screen.getByLabelText(/^Amount/)).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Retry with the same key' }));
    await screen.findByRole('heading', { name: 'Transfer recorded' });
    expect(posts()[0]!.headers['Idempotency-Key']).toBe('saved-key-123');
    expect(posts()[0]!.rawBody).toBe(`{"fromAccountId":"${ANA}","toAccountId":"${LUIS}","amount":42.00}`);
  });
});
