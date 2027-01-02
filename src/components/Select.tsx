import React from 'react';
import { Icon } from './Icon';

interface SelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  /** In a line with other text. */
  isSmall?: boolean;
}

/** The list of the browser itself: on phones it opens as the usual picker. */
export const Select: React.FC<SelectProps> = ({ id, value, onChange, options, isSmall = false }) => (
  <div className="relative">
    <select
      id={id}
      value={value}
      onChange={e => onChange(e.target.value)}
      className={`w-full appearance-none truncate rounded-xl border-edge bg-field text-ink ${
        isSmall ? 'h-11 border pl-3 pr-9 text-[15px] font-semibold' : 'h-12 border-2 pl-4 pr-11 text-[17px] font-medium'
      }`}
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
    <span className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${isSmall ? 'right-2.5' : 'right-3.5'}`}>
      <Icon name="down" size={18} />
    </span>
  </div>
);
