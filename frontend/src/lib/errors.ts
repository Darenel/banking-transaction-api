import { ApiError } from '../api/client';

export type CodeMessages = Partial<Record<string, string>>;

export const TRANSFER_ERRORS: CodeMessages = {
  INSUFFICIENT_FUNDS: 'Insufficient funds in the source account. No funds were moved.',
  CURRENCY_MISMATCH: 'Choose accounts that use the same currency.',
  IDEMPOTENCY_CONFLICT:
    'This key belongs to a different transfer. The next submission will use a new key.',
  ACCOUNT_NOT_FOUND: 'An account could not be found. Refresh the account list and try again.',
  INVALID_TRANSFER: 'Choose different accounts and include an idempotency key.',
  INVALID_REQUEST: 'Check the accounts and enter a positive amount with at most two decimal places.',
  CONFLICT: 'The account data has changed. Refresh and try again.',
};

export function describeError(error: unknown, byCode: CodeMessages = {}): string {
  if (!(error instanceof ApiError)) return 'An unexpected error occurred.';
  if (error.code && byCode[error.code]) return byCode[error.code] as string;
  if (error.code === 'TIMEOUT') return 'The API timed out.';
  if (error.isNetwork || error.code === 'NETWORK') {
    return 'Could not reach the API on localhost:8090. Check that the backend is running.';
  }
  switch (error.status) {
    case 400:
      return 'Check the request details.';
    case 404:
      return 'Resource not found.';
    case 409:
      return `Conflict (${error.code ?? 'CONFLICT'}). Refresh before continuing.`;
    default:
      return error.status >= 500 ? `Server error (HTTP ${error.status}).` : `HTTP error ${error.status}.`;
  }
}
