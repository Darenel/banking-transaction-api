import type { Decimal } from '../lib/decimal';

export type Uuid = string;
export type IsoDateTime = string;
export type Currency = 'PEN' | 'USD' | (string & {});
export type Direction = 'DEBIT' | 'CREDIT';

export interface Account {
  id: Uuid;
  owner: string;
  currency: Currency;
  balance: Decimal;
}

export interface Transfer {
  id: Uuid;
  fromAccountId: Uuid;
  toAccountId: Uuid;
  amount: Decimal;
  currency: Currency;
  createdAt: IsoDateTime;
}

export interface Entry {
  id: Uuid;
  transferId: Uuid;
  accountId: Uuid;
  direction: Direction;
  amount: Decimal;
  createdAt: IsoDateTime;
}

export interface TransferRequest {
  fromAccountId: Uuid;
  toAccountId: Uuid;
  amount: Decimal;
}

export interface PageParams {
  limit: number;
  offset: number;
}

export type ApiErrorCode =
  | 'INVALID_TRANSFER'
  | 'INVALID_REQUEST'
  | 'ACCOUNT_NOT_FOUND'
  | 'INSUFFICIENT_FUNDS'
  | 'CURRENCY_MISMATCH'
  | 'IDEMPOTENCY_CONFLICT'
  | 'CONFLICT';

export const API_LIMITS = {
  pageMax: 100,
  idempotencyKeyMax: 128,
} as const;
