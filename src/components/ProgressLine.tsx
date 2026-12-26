import React from 'react';

export const ProgressLine: React.FC<{ done: number; total: number; label?: string; className?: string }> = ({
  done,
  total,
  label = 'done',
  className = '',
}) => (
  <span className={`block h-1.5 w-full overflow-hidden rounded-full bg-line ${className}`}>
    <span className="sr-only">
      {done} of {total} {label}
    </span>
    <span
      aria-hidden="true"
      className="block h-full rounded-full bg-accent"
      style={{ width: `${total ? (done / total) * 100 : 0}%` }}
    />
  </span>
);
