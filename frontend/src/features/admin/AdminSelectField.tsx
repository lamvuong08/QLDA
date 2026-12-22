import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';

type AdminSelectFieldProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  error?: string;
  disabled?: boolean;
  required?: boolean;
  onChange: (value: string) => void;
};

export function AdminSelectField({ id, name, label, value, options, error, disabled, required, onChange }: AdminSelectFieldProps) {
  return (
    <Stack className="account-field-group">
      <Stack className={`account-field-shell${error ? ' has-error' : ''}`}>
        <label htmlFor={id}><Text>{label}</Text></label>
        <select id={id} name={name} className="admin-select" value={value} disabled={disabled} required={required} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} onChange={event => onChange(event.target.value)}>
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </Stack>
      {error && <Text as="p" id={`${id}-error`} className="account-field-error">{error}</Text>}
    </Stack>
  );
}
