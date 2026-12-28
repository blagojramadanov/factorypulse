import type { ReactNode } from 'react';

interface ButtonProps {
  children: ReactNode;
  onClick: () => void;
  isDisabled?: boolean;
  label?: string; // for screen readers, if the visible text alone is not clear
}

// Simple button with a border. 44 px high, so it is easy to hit with a finger.
export function Button({ children, onClick, isDisabled = false, label }: ButtonProps) {
  return (
    // aria-disabled instead of disabled: a disabled button would lose the keyboard focus.
    <button
      type="button"
      aria-disabled={isDisabled}
      aria-label={label}
      onClick={() => {
        if (!isDisabled) onClick();
      }}
      className="h-11 cursor-pointer rounded-lg border border-line px-4 hover:bg-soft aria-disabled:cursor-default aria-disabled:text-mute aria-disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
