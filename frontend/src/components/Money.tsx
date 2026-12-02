import type { Direction } from '../api/types';
import { formatMoney, type Decimal } from '../lib/decimal';

export function Money({ value, currency, sign }: { value: Decimal | bigint; currency: string; sign?: Direction }) {
  const text = formatMoney(value, currency);
  if (!sign) return <span className="money">{text}</span>;
  const prefix = sign === 'CREDIT' ? '+' : '−';
  return (
    <span className={`money money--${sign.toLowerCase()}`}>
      <span aria-hidden="true">{prefix} </span>
      <span className="sr-only">{sign === 'CREDIT' ? 'Credit of ' : 'Debit of '}</span>
      {text}
    </span>
  );
}

export function DirectionBadge({ direction }: { direction: Direction }) {
  return (
    <span className={`badge badge--${direction.toLowerCase()}`}>
      {direction === 'DEBIT' ? 'DEBIT' : 'CREDIT'}
    </span>
  );
}

export function SimulationBadge() {
  return (
    <span className="sim-badge" title="Simulated funds only">
      SIMULATION
    </span>
  );
}
