interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string; count?: number; progress?: { done: number; total: number; /** Of the bar, if it also counts what is done in part. */ share?: number } }[];
  /** On the page itself, which has the same color as the row on a phone. */
  isRaised?: boolean;
}

/** A row of buttons, one of which is always selected. More than four take two rows on a phone, unless all are as short as "A1". So do four with a word as long as "Conversational". */
export const Segmented = <T extends string>({ label, value, onChange, options, isRaised = false }: SegmentedProps<T>) => (
  <div
    role="group"
    aria-label={label}
    className={`gap-1 rounded-[14px] p-1 ${options.length > 4 && options.some(({ label }) => label.length > 5) ? 'grid auto-rows-fr grid-cols-3 md:flex' : options.length === 4 && options.some(({ label }) => /\S{13}/.test(label)) ? 'grid auto-rows-fr grid-cols-2 md:flex' : 'flex'} ${isRaised ? 'bg-line/60' : 'bg-page'}`}
  >
    {options.map(option => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        data-chosen={option.value === value || undefined}
        onClick={() => onChange(option.value)}
        className={`flex min-h-11 min-w-0 flex-1 flex-col items-center rounded-[10px] px-1 py-1 text-[15px] font-bold leading-tight ${
          option.value === value ? 'bg-surface text-ink' : 'text-muted hover:text-ink'
        }`}
      >
        {/* The bars stand on one line, also if one name takes two */}
        <span className="my-auto max-w-full">{option.label}</span>
        {option.count !== undefined && <span className="block text-sm font-medium">{option.count}</span>}
        {option.progress && (
          <span className="mb-0.5 mt-1 block h-1 w-4/5 max-w-[88px] shrink-0 overflow-hidden rounded-full bg-ink/20">
            <span className="sr-only">
              , {option.progress.done} of {option.progress.total} done
            </span>
            <span
              aria-hidden="true"
              className="block h-full rounded-full bg-accent"
              style={{ width: `${100 * (option.progress.share ?? option.progress.done / Math.max(1, option.progress.total))}%` }}
            />
          </span>
        )}
      </button>
    ))}
  </div>
);
