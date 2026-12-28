import { FIELD_CLASS, LABEL_CLASS } from './field';

interface SelectFieldProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

// Selection list with its label above.
// T = the allowed values, so TypeScript finds a wrong value.
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: SelectFieldProps<T>) {
  function handleChange(text: string): void {
    const option = options.find((entry) => entry.value === text);
    if (option) onChange(option.value);
  }

  return (
    <label className={LABEL_CLASS}>
      {label}
      <select
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        className={`${FIELD_CLASS} cursor-pointer text-ink`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
