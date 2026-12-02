interface PaginationProps {
  limit: number;
  offset: number;
  received: number;
  onChange: (offset: number) => void;
  disabled?: boolean;
  label: string;
}

export function Pagination({ limit, offset, received, onChange, disabled = false, label }: PaginationProps) {
  const page = Math.floor(offset / limit) + 1;
  const hasNext = received >= limit;
  const from = received === 0 ? 0 : offset + 1;
  const to = offset + received;

  return (
    <nav className="pagination" aria-label={label}>
      <span className="muted small">
        Page {page} · {received === 0 ? 'no records' : `records ${from}–${to}`}
      </span>
      <div className="actions">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => onChange(Math.max(0, offset - limit))}
          disabled={disabled || offset === 0}
        >
          ← Previous
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => onChange(offset + limit)}
          disabled={disabled || !hasNext}
        >
          Next →
        </button>
      </div>
    </nav>
  );
}
