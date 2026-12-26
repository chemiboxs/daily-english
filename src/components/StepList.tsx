import React from 'react';

/** Where the learner is in a group. It is text, because a bar always means progress. */
export const StepList: React.FC<{ steps: { step: string; label: string }[]; current: string }> = ({ steps, current }) => {
  const index = steps.findIndex(({ step }) => step === current);
  return (
    <p className="mt-3 text-[15px] font-semibold text-muted">
      Step {index + 1} of {steps.length}: <span className="font-bold text-ink">{steps[index]?.label}</span>
    </p>
  );
};
