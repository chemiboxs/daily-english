interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string; count?: number; progress?: { done: number; total: number } }[];
  /** On the page itself, which has the same color as the row on a phone. */
  isRaised?: boolean;
}

/** A row of buttons, one of which is always selected. More than four take two rows on a phone, unless all are as short as "A1". */
export const Segmented = <T extends string>({ label, value, onChange, options, isRaised = false }: SegmentedProps<T>) => (
  <div
    role="group"
    aria-label={label}
    className={`gap-1 rounded-[14px] p-1 ${options.length > 4 && options.some(({ label }) => label.length > 5) ? 'grid grid-cols-3 md:flex' : 'flex'} ${isRaised ? 'bg-line/60' : 'bg-page'}`}
  >
    {options.map(option => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        data-chosen={option.value === value || undefined}
        onClick={() => onChange(option.value)}
        className={`min-h-11 min-w-0 flex-1 rounded-[10px] px-1 text-[15px] font-bold leading-tight ${
          option.value === value ? 'bg-surface text-ink' : 'text-muted hover:text-ink'
        }`}
      >
        {option.label}
        {option.count !== undefined && <span className="block text-sm font-medium">{option.count}</span>}
        {option.progress && (
          <span className="mx-auto mt-1 block h-1 w-4/5 max-w-[88px] overflow-hidden rounded-full bg-ink/20">
            <span className="sr-only">
              , {option.progress.done} of {option.progress.total} done
            </span>
            <span
              aria-hidden="true"
              className="block h-full rounded-full bg-accent"
              style={{ width: `${(100 * option.progress.done) / Math.max(1, option.progress.total)}%` }}
            />
          </span>
        )}
      </button>
    ))}
  </div>
);
