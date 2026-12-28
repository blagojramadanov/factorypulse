import { getPageCount } from '@/lib/pagination';
import { Button } from './button';

interface PaginationProps {
  label: string; // what the pages belong to, for screen readers
  page: number; // starts at 1
  pageSize: number;
  total: number; // entries on all pages together
  onChange: (page: number) => void;
}

// "Zurück", "Seite 2 von 5", "Weiter". Shows nothing if everything fits on one page.
export function Pagination({ label, page, pageSize, total, onChange }: PaginationProps) {
  const pageCount = getPageCount(total, pageSize);
  if (pageCount === 1) return null;

  return (
    <nav aria-label={label} className="mt-4 flex flex-wrap items-center gap-3">
      <Button onClick={() => onChange(page - 1)} isDisabled={page <= 1}>
        Zurück
      </Button>
      <span className="tabular-nums">
        Seite {page} von {pageCount}
      </span>
      <Button onClick={() => onChange(page + 1)} isDisabled={page >= pageCount}>
        Weiter
      </Button>
    </nav>
  );
}
