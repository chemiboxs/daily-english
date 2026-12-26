import React from 'react';
import { DailyMix } from '../progress/useMix';
import { getSection } from '../sections';
import { Button } from './Button';
import { PracticeFrame } from './PracticeFrame';
import { ProgressLine } from './ProgressLine';
import { StableHeight } from './StableHeight';

interface MixScreenProps {
  mix: DailyMix;
  /** Leads back to the home screen. */
  onClose: () => void;
  children: React.ReactNode;
}

export const MixScreen: React.FC<MixScreenProps> = ({ mix, onClose, children }) => {
  const { current, done, total, missed } = mix;

  if (!current) {
    return (
      <PracticeFrame>
        <h2 className="text-[34px] font-bold leading-[1.15] md:text-[44px]">Mix finished</h2>
        <p className="mt-3.5 text-[19px] text-muted">
          You knew {total - missed.length} of {total} at once.
        </p>
        {missed.length > 0 && (
          <>
            <h3 className="mt-5 text-[17px] font-bold">You needed another try with</h3>
            <ul className="mt-1.5 text-[19px]">
              {missed.map(({ mode, id, english }) => (
                <li key={`${mode}:${id}`} className="py-0.5">
                  {english}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-7 flex flex-wrap gap-2.5">
          <Button autoFocus onClick={onClose}>
            Done
          </Button>
          <Button variant="outline" onClick={mix.start}>
            Another mix
          </Button>
        </div>
      </PracticeFrame>
    );
  }

  return (
    <PracticeFrame>
      <div className="text-[15px] font-semibold text-muted">
        <p className="text-ink short:hidden">{getSection(current.dictionary).title}</p>
        <p className="flex justify-between gap-3">
          <span>
            {done} of {total} done
          </span>
          <span className="font-medium">You can finish later</span>
        </p>
        <ProgressLine done={done} total={total} className="mt-1.5" />
      </div>
      <StableHeight>{children}</StableHeight>
    </PracticeFrame>
  );
};
