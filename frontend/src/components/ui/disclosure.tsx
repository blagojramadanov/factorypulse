import { useState } from 'react';
import type { ReactNode } from 'react';

interface DisclosureProps {
  label: string;
  children: ReactNode;
}

// Text that opens and closes more content. Unlike <details>, the content only exists while it
// is open. So components inside load their data only when the user wants to see it.
export function Disclosure({ label, children }: DisclosureProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="cursor-pointer py-1 text-left underline underline-offset-4"
      >
        {label}
      </button>
      {isOpen && children}
    </div>
  );
}
