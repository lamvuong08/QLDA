import { useState } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Eye, EyeOff } from 'lucide-react';

type AccountFieldProps = {
  id: string;
  name: string;
  label: string;
  mobileLabel?: string;
  type?: 'text' | 'email' | 'tel' | 'password';
  value: string;
  placeholder?: string;
  autoComplete: string;
  error?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  onChange?: (value: string) => void;
};

export function AccountField({ id, name, label, mobileLabel, type = 'text', value, placeholder, autoComplete, error, disabled = false, readOnly = false, required = true, onChange }: AccountFieldProps) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  return (
    <Stack className="account-field-group">
      <Stack className={`account-field-shell${isPassword ? ' has-password' : ''}${error ? ' has-error' : ''}`}>
        <label htmlFor={id}>
          <Text className={mobileLabel ? 'account-desktop-only' : undefined}>{label}</Text>
          {mobileLabel && <Text className="account-mobile-only">{mobileLabel}</Text>}
        </label>
        <input id={id} name={name} aria-label={label} type={isPassword && visible ? 'text' : type} value={value} placeholder={placeholder} autoComplete={autoComplete} disabled={disabled} readOnly={readOnly} required={required} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} onChange={onChange && (event => onChange(event.target.value))} />
        {isPassword && <Button isDisabled={disabled} type="button" className="account-password-toggle" label={`${visible ? 'Ẩn' : 'Hiện'} ${label.toLocaleLowerCase('vi')}`} variant="ghost" isIconOnly icon={<Icon icon={visible ? EyeOff : Eye} size="sm" />} onClick={() => setVisible(!visible)} />}
      </Stack>
      {error && <Text as="p" id={`${id}-error`} className="account-field-error">{error}</Text>}
    </Stack>
  );
}
