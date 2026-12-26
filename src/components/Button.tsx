import React from 'react';
import { useEnter } from '../hooks/useEnter';
import { useQuietFocus } from '../hooks/useQuietFocus';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline' | 'danger';
  /** Enter presses it wherever the focus is. A button that takes the focus always does this. */
  takesEnter?: boolean;
}

const VARIANTS = {
  primary: 'border-accent bg-accent text-on-accent hover:brightness-90',
  outline: 'border-edge bg-transparent text-ink hover:bg-accent/10',
  danger: 'border-danger bg-danger text-surface hover:brightness-90',
};

export const Button: React.FC<ButtonProps> = ({ variant = 'primary', className = '', type = 'button', autoFocus = false, takesEnter = autoFocus, ...rest }) => {
  const ref = useQuietFocus<HTMLButtonElement>(autoFocus);
  useEnter(ref, takesEnter);
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={`h-12 min-w-24 shrink-0 rounded-xl border-2 px-5 text-[17px] font-bold disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
    />
  );
};
