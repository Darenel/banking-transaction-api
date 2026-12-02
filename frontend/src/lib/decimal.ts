
export type Decimal = string;

const DECIMAL_TOKEN = /^(-)?(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/;

export function toCents(value: Decimal): bigint {
  const match = DECIMAL_TOKEN.exec(value.trim());
  if (!match) throw new Error(`Invalid amount: ${value}`);
  const [, sign, intPart = '0', fracPart = '', expPart] = match;
  let digits = intPart + fracPart;
  let scale = fracPart.length - (expPart ? Number(expPart) : 0);
  if (scale < 0) {
    digits += '0'.repeat(-scale);
    scale = 0;
  }
  if (scale > 2) {
    const extra = digits.slice(digits.length - (scale - 2));
    if (/[^0]/.test(extra)) throw new Error(`More than two decimal places: ${value}`);
    digits = digits.slice(0, digits.length - (scale - 2));
    scale = 2;
  }
  digits += '0'.repeat(2 - scale);
  const cents = BigInt(digits || '0');
  return sign ? -cents : cents;
}

export function fromCents(cents: bigint): Decimal {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const units = abs / 100n;
  const rest = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${units}.${rest}`;
}

export function sumCents(values: readonly Decimal[]): bigint {
  return values.reduce((acc, value) => acc + toCents(value), 0n);
}

const formatters = new Map<string, Intl.NumberFormat>();

function formatterFor(currency: string): Intl.NumberFormat {
  let formatter = formatters.get(currency);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' });
    } catch {
      formatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    formatters.set(currency, formatter);
  }
  return formatter;
}

export function formatMoney(value: Decimal | bigint, currency: string): string {
  const decimal = typeof value === 'bigint' ? fromCents(value) : fromCents(toCents(value));
  return (formatterFor(currency).format as (v: string) => string)(decimal);
}

export const AMOUNT_MAX_INTEGER_DIGITS = 14;

export type AmountParse =
  | { ok: true; cents: bigint; decimal: Decimal }
  | { ok: false; error: string };

export function parseAmountInput(raw: string): AmountParse {
  let text = raw.trim().replace(/\s+/g, '');
  if (!text) return { ok: false, error: 'Enter an amount.' };
  if (!text.includes('.') && /^\d+,\d{1,2}$/.test(text)) text = text.replace(',', '.');
  if (text.includes(',')) return { ok: false, error: 'Use a decimal point and omit thousands separators (e.g. 1250.50).' };
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) {
    return /^\d+\.\d{3,}$/.test(text)
      ? { ok: false, error: 'Use at most two decimal places.' }
      : { ok: false, error: 'Enter a positive number, such as 150.75.' };
  }
  const intDigits = match[1]!.replace(/^0+(?=\d)/, '');
  if (intDigits.length > AMOUNT_MAX_INTEGER_DIGITS) {
    return { ok: false, error: `Maximum: ${AMOUNT_MAX_INTEGER_DIGITS} whole-number digits.` };
  }
  const cents = toCents(`${intDigits}.${match[2] ?? '0'}`);
  if (cents <= 0n) return { ok: false, error: 'The amount must be greater than zero.' };
  return { ok: true, cents, decimal: fromCents(cents) };
}
