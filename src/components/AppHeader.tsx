import React from 'react';
import { Icon } from './Icon';

interface AppHeaderProps {
  title: string;
  /** The section of the list, above its name: "At home" is in Words and in Phrasal Verbs. */
  section?: string;
  /** Learned words come up again. The bar has its own color, so that it is not taken for a list. */
  isReview?: boolean;
  /** One level up. Missing on the home screen. */
  back?: { label: string; onClick: () => void };
  /** The words of the list that is practiced. */
  words?: { label: string; onOpen: () => void };
  /** Always finds everything. Missing in reviews, where it would give the answers away. */
  onSearch?: () => void;
  onOpenSettings: () => void;
}

const BUTTON =
  'flex h-11 min-w-11 items-center justify-center gap-2 rounded-[10px] px-2.5 font-semibold hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)]';

export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  section,
  isReview = false,
  back,
  words,
  onSearch,
  onOpenSettings,
}) => (
  <header className={`shrink-0 pt-[env(safe-area-inset-top,0px)] ${isReview ? 'bar bg-bar text-on-bar' : ''}`}>
    <div className="flex h-[60px] items-center justify-between gap-2 px-5 md:px-7">
      <div className="flex min-w-0 items-center gap-1">
        {back && (
          <button type="button" onClick={back.onClick} aria-label={`Back to ${back.label}`} className={`-ml-3 ${BUTTON}`}>
            <Icon name="back" />
          </button>
        )}
        <div className="min-w-0">
          {section && <p className="truncate text-[14px] font-semibold leading-tight text-muted">{section}</p>}
          <h1 className={`truncate font-bold ${back ? 'text-[17px]' : 'text-[21px]'} ${section ? 'leading-tight' : ''}`}>
            {title}
          </h1>
        </div>
      </div>
      <div className="-mr-2.5 flex shrink-0 items-center gap-1">
        {onSearch && (
          <button type="button" onClick={onSearch} className={BUTTON}>
            <Icon name="search" />
            <span className="sr-only md:not-sr-only">Search</span>
          </button>
        )}
        {words && (
          <button type="button" onClick={words.onOpen} className={BUTTON}>
            <Icon name="list" />
            <span className="sr-only md:not-sr-only">{words.label}</span>
          </button>
        )}
        <button type="button" onClick={onOpenSettings} className={BUTTON}>
          <Icon name="settings" />
          <span className="sr-only md:not-sr-only">Settings</span>
        </button>
      </div>
    </div>
  </header>
);
