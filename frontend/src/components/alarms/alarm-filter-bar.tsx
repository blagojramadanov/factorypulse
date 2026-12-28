import { useEffect, useRef, useState } from 'react';
import { hasFilters, LEVEL_OPTIONS, MAX_SEARCH_LENGTH, STATUS_OPTIONS } from '@/lib/alarm-filters';
import type { AlarmFilters } from '@/lib/alarm-filters';
import { Button } from '../ui/button';
import { SelectField } from '../ui/select-field';
import { TextField } from '../ui/text-field';

// Wait until the user stops typing, so not every letter sends a request.
const SEARCH_DELAY_MS = 400;

interface AlarmFilterBarProps {
  filters: AlarmFilters;
  machineNames: Map<string, string>; // machine ID → name
  onChange: (changes: Partial<AlarmFilters>) => void;
  onReset: () => void;
}

// All filters of the alarm list. Only the text that is being typed is stored here,
// everything else is in the address of the page (see useAlarmView).
export function AlarmFilterBar({ filters, machineNames, onChange, onReset }: AlarmFilterBarProps) {
  const [searchText, setSearchText] = useState(filters.q);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(searchTimer.current), []); // when the bar disappears

  const machineOptions = [
    { value: '', label: 'Alle' },
    ...[...machineNames].map(([value, label]) => ({ value, label })),
  ];

  function handleSearch(text: string): void {
    setSearchText(text);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => onChange({ q: text.trim() }), SEARCH_DELAY_MS);
  }

  function handleReset(): void {
    clearTimeout(searchTimer.current);
    setSearchText('');
    onReset();
  }

  return (
    <div
      role="search"
      aria-label="Alarme filtern"
      className="mt-4 grid grid-cols-2 items-end gap-3 min-[720px]:grid-cols-3 min-[1080px]:grid-cols-[1.4fr_1.2fr_0.8fr_1.2fr_1fr_1fr_auto]"
    >
      <TextField
        label="Suche"
        placeholder="Maschine oder Nr."
        value={searchText}
        maxLength={MAX_SEARCH_LENGTH}
        onChange={handleSearch}
      />
      <SelectField
        label="Maschine"
        value={filters.machineId}
        options={machineOptions}
        onChange={(machineId) => onChange({ machineId })}
      />
      <SelectField
        label="Stufe"
        value={filters.level}
        options={LEVEL_OPTIONS}
        onChange={(level) => onChange({ level })}
      />
      <SelectField
        label="Status"
        value={filters.status}
        options={STATUS_OPTIONS}
        onChange={(status) => onChange({ status })}
      />
      <TextField
        label="Ausgelöst von"
        type="date"
        value={filters.from}
        max={filters.to || undefined}
        onChange={(from) => onChange({ from })}
      />
      <TextField
        label="bis"
        type="date"
        value={filters.to}
        min={filters.from || undefined}
        onChange={(to) => onChange({ to })}
      />
      <Button onClick={handleReset} isDisabled={!hasFilters(filters) && searchText === ''}>
        Zurücksetzen
      </Button>
    </div>
  );
}
