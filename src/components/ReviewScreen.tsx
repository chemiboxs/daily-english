import React from 'react';
import { getRules } from '../modes';
import { collectDifficult, countDifficult } from '../progress/difficult';
import { AGAIN_LIMIT, DAILY_LIMIT, countDue, countDueTomorrow } from '../progress/review';
import { Review } from '../progress/useReview';
import { Button } from './Button';
import { PracticeFrame } from './PracticeFrame';
import { ProgressLine } from './ProgressLine';
import { StableHeight } from './StableHeight';

interface ReviewScreenProps {
  review: Review;
  /** Leads back to the screen before. */
  onClose: () => void;
  children: React.ReactNode;
}

/** Frame of the warm-up with learned words. It can be put off at any time. */
export const ReviewScreen: React.FC<ReviewScreenProps> = ({ review, onClose, children }) => {
  const { kind, current, done, total, missedCount } = review;
  const isAgain = kind !== 'review';

  if (!current) {
    const waiting = kind === 'review' ? countDue() : kind === 'difficult' ? collectDifficult().length : 0;
    const size = kind === 'review' ? DAILY_LIMIT : AGAIN_LIMIT;
    const isMoreTricky = kind === 'difficult' && waiting === 0 && countDifficult() > 0;
    const tomorrow = kind === 'review' ? countDueTomorrow() : 0;
    return (
      <PracticeFrame>
        <h1 className="text-[34px] font-bold leading-[1.15] md:text-[44px]">{isAgain ? 'Round finished' : 'Review finished'}</h1>
        <p className="mb-7 mt-3.5 text-[19px] text-muted">
          You remembered {total - missedCount} of {total}.
          {kind === 'difficult'
            ? ' A word leaves “Tricky words” when you know it on two different days.'
            : kind === 'review' && missedCount > 0 && ` The other${missedCount > 1 ? 's' : ''} will come back tomorrow.`}
          {waiting > 0 && ` ${waiting} more ${waiting === 1 ? 'is' : 'are'} waiting.`}
          {tomorrow > 0 && ` Tomorrow: ${tomorrow} to review.`}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Button autoFocus onClick={onClose}>
            Done
          </Button>
          {waiting > 0 && (
            <Button variant="outline" onClick={kind === 'review' ? review.openReview : review.openDifficult}>
              {Math.min(size, waiting)} more
            </Button>
          )}
          {isMoreTricky && (
            <Button variant="outline" onClick={review.openDifficult}>
              One more round
            </Button>
          )}
        </div>
      </PracticeFrame>
    );
  }

  return (
    <PracticeFrame isWide={getRules(current.dictionary.mode).isWide}>
      <div className="text-[15px] font-semibold text-muted">
        <p className="text-ink short:hidden">
          {kind === 'review' ? 'You learned these before' : kind === 'difficult' ? 'You needed help with these' : 'Your learned words and review dates stay as they are'}
        </p>
        <p className="flex justify-between gap-3">
          <span>
            {done} of {total} {isAgain ? 'practiced' : 'reviewed'}
          </span>
          <span className="font-medium">You can finish later</span>
        </p>
        <ProgressLine done={done} total={total} label={isAgain ? 'practiced' : 'reviewed'} className="mt-1.5" />
      </div>
      <StableHeight>{children}</StableHeight>
    </PracticeFrame>
  );
};
