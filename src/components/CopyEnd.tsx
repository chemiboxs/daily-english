import React from 'react';
import { countOf } from '../sections';
import { Button } from './Button';

interface CopyEndProps {
  /** One entry: "idiom" */
  noun: string;
  total: number;
  onHide: () => void;
  /** Missing if nothing in the list is new. */
  onMeet?: () => void;
  /** The next list, when this one is gone through. */
  next?: { label: string; onClick: () => void };
  onRepeat: () => void;
}

/** The end of "Write" with the answer shown. Nothing was learned, but the learner can go on. */
export const CopyEnd: React.FC<CopyEndProps> = ({ noun, total, onHide, onMeet, next, onRepeat }) => (
  <>
    <h2 className="mt-2 text-[28px] font-bold leading-tight">
      {total > 1 && 'All '}
      {countOf(total, noun)} practiced
    </h2>
    <p className="mb-6 mt-2 text-[19px] text-muted">Hide the answer to learn {total === 1 ? 'it' : 'them'}.</p>
    <div className="flex flex-wrap items-center gap-2.5">
      <Button takesEnter onClick={onHide}>Hide the answer</Button>
      {onMeet && (
        <Button variant="outline" onClick={onMeet}>
          Choose new {noun}s
        </Button>
      )}
      {next && (
        <Button variant="outline" onClick={next.onClick}>
          {next.label}
        </Button>
      )}
      <button type="button" onClick={onRepeat} className="text-button">
        Again
      </button>
    </div>
  </>
);
