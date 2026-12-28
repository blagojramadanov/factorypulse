import { FIELD_CLASS, LABEL_CLASS } from './field';

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'search' | 'date';
  placeholder?: string;
  maxLength?: number;
  min?: string; // only for dates
  max?: string;
}

// Input field for a text or a day, with its label above
export function TextField({ label, onChange, type = 'search', ...input }: TextFieldProps) {
  return (
    <label className={LABEL_CLASS}>
      {label}
      <input
        {...input}
        type={type}
        onChange={(event) => onChange(event.target.value)}
        className={`${FIELD_CLASS} text-ink`}
      />
    </label>
  );
}
