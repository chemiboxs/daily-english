import React, { useState } from 'react';
import { FILTER_OPTIONS, FilterName, Filters, hasWordTypes, toggleFilter } from '../searchFilters';
import { Icon } from './Icon';

interface ChipProps {
  isOn: boolean;
  /** How many entries it would leave. */
  count?: number;
  /** A cross, for a chosen value that a tap takes away. */
  canRemove?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const Chip: React.FC<ChipProps> = ({ isOn, count, canRemove = false, onClick, children }) => (
  <button
    type="button"
    aria-pressed={isOn}
    onClick={onClick}
    className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 px-2 text-[16px] font-semibold hover:border-accent md:px-3.5 ${
      isOn ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface'
    }`}
  >
    {children}
    {count !== undefined && <span className={`text-[14px] ${isOn ? '' : 'text-muted'}`}>{count.toLocaleString('en')}</span>}
    {canRemove && <Icon name="close" size={16} />}
  </button>
);

const MENUS = [
  { name: 'sections', label: 'Section' },
  { name: 'types', label: 'Word type' },
  { name: 'topics', label: 'Topic' },
  { name: 'states', label: 'My progress' },
] as const satisfies readonly { name: FilterName; label: string }[];

const ROW = 'flex flex-wrap items-center gap-2';

interface SearchFiltersProps {
  value: Filters;
  onChange: (filters: Filters) => void;
  /** How many of the found entries fit. */
  onCount: (filters: Filters) => number;
}

/** Levels are always there. Each other filter opens with one tap, and what is chosen stays in view. */
export const SearchFilters: React.FC<SearchFiltersProps> = ({ value, onChange, onCount }) => {
  const [opened, setOpened] = useState<FilterName>();
  const menus = MENUS.filter(({ name }) => name !== 'types' || hasWordTypes(value));
  const open = menus.find(({ name }) => name === opened);
  const chosen = menus.flatMap(({ name }) =>
    FILTER_OPTIONS[name].filter(option => (value[name] as string[]).includes(option.value)).map(option => ({ name, ...option }))
  );
  const toggle = (name: FilterName, option: string) => onChange(toggleFilter(value, name, option));
  return (
    <>
      <div role="group" aria-label="Level" className="grid grid-cols-6 items-center gap-2 md:flex">
        <span aria-hidden="true" className="col-span-6 text-[15px] font-semibold text-muted md:w-12">
          Level
        </span>
        {FILTER_OPTIONS.levels.map(option => (
          <Chip key={option.value} isOn={(value.levels as string[]).includes(option.value)} onClick={() => toggle('levels', option.value)}>
            {option.label}
          </Chip>
        ))}
      </div>
      <div role="group" aria-label="More filters" className="grid grid-cols-2 gap-2 md:flex">
        {menus.map(({ name, label }) => (
          <button
            key={name}
            type="button"
            aria-expanded={name === open?.name}
            onClick={() => setOpened(name === open?.name ? undefined : name)}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 bg-field px-2 text-[16px] font-semibold hover:border-accent md:px-3.5 ${
              name === open?.name ? 'border-accent' : 'border-edge'
            }`}
          >
            {value[name].length > 0 ? `${label} · ${value[name].length}` : label}
            <span className={name === open?.name ? 'rotate-180' : ''}>
              <Icon name="down" size={16} />
            </span>
          </button>
        ))}
      </div>
      {open && (
        <div role="group" aria-label={open.label} className={`${ROW} rounded-2xl border-2 border-line bg-field p-3`}>
          {FILTER_OPTIONS[open.name].map(option => (
            <Chip
              key={option.value}
              isOn={(value[open.name] as string[]).includes(option.value)}
              count={onCount({ ...value, [open.name]: [option.value] })}
              onClick={() => toggle(open.name, option.value)}
            >
              {option.label}
            </Chip>
          ))}
        </div>
      )}
      {chosen.length > 0 && (
        <div role="group" aria-label="Chosen filters" className={ROW}>
          {chosen.map(({ name, value: option, label }) => (
            <Chip key={`${name} ${option}`} isOn canRemove onClick={() => toggle(name, option)}>
              {label}
            </Chip>
          ))}
        </div>
      )}
    </>
  );
};
