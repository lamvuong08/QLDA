import { useState } from 'react';
import type { FormEvent } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { AdminSelectField } from '../admin/AdminSelectField';
import { focusFirstError } from '../auth/focusFirstError';
import { optionLabel, validateCatalogEntry } from './catalog';
import type { CatalogEntryDetails, CatalogField, CatalogOption } from './catalog';
import type { CatalogSection } from './routes';

type CatalogFormProps = {
  section: CatalogSection;
  entry?: CatalogEntryDetails;
  options: readonly CatalogOption[];
  busy: boolean;
  saveError: string;
  onSave: (details: CatalogEntryDetails) => void;
  onCancel: () => void;
};

type FieldProps = {
  name: CatalogField;
  label: string;
  value?: string | number;
  error?: string;
  multiline?: boolean;
  optional?: boolean;
  inputMode?: 'text' | 'numeric' | 'decimal' | 'url';
};

function CatalogInput({ name, label, value, error, multiline = false, optional = false, inputMode }: FieldProps) {
  const id = `catalog-${name}`;
  const props = { id, name, defaultValue: value, required: !optional, 'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${id}-error` : undefined };
  return (
    <Stack className="account-field-group">
      <Stack className={`account-field-shell${error ? ' has-error' : ''}`}>
        <label htmlFor={id}><Text>{label}</Text></label>
        {multiline ? <textarea {...props} rows={1} /> : (
          <input {...props} inputMode={inputMode} autoComplete="off" />
        )}
      </Stack>
      {error && <Text as="p" id={`${id}-error`} className="account-field-error">{error}</Text>}
    </Stack>
  );
}

export function CatalogForm({ section, entry, options, busy, saveError, onSave, onCancel }: CatalogFormProps) {
  const service = entry?.section === 'services' ? entry : undefined;
  const treatmentPackage = entry?.section === 'packages' ? entry : undefined;
  const isService = section === 'services';
  const [parent, setParent] = useState(String(service?.categoryId ?? treatmentPackage?.serviceId ?? ''));
  const [visible, setVisible] = useState(entry?.visible ?? true);
  const [errors, setErrors] = useState<Partial<Record<CatalogField, string>>>({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const { details, errors: validation } = validateCatalogEntry(section, new FormData(event.currentTarget), options);
    setErrors(validation);
    if (!details) {
      focusFirstError(event.currentTarget, validation);
      return;
    }
    onSave(details);
  }

  return (
    <form className="admin-card admin-form admin-catalog-form" onSubmit={submit} noValidate onChange={event => {
      const field = event.target.getAttribute('name') as CatalogField | null;
      if (!field || !errors[field]) return;
      setErrors(previous => {
        const next = { ...previous };
        delete next[field];
        return next;
      });
    }}>
      <fieldset className="admin-catalog-fields" disabled={busy}>
        <CatalogInput name="name" label={isService ? 'Tên dịch vụ' : 'Tên gói'} value={entry?.name} error={errors.name} />
        <AdminSelectField id="catalog-parent" name={isService ? 'categoryId' : 'serviceId'}
          label={isService ? 'Loại dịch vụ' : 'Dịch vụ liên kết'} value={parent}
          options={[{ value: '', label: isService ? 'Chọn loại dịch vụ' : 'Chọn dịch vụ liên kết' },
            ...options.map(option => ({ value: String(option.id), label: optionLabel(option) }))]}
          error={isService ? errors.categoryId : errors.serviceId} onChange={setParent} />
        <Stack className="admin-catalog-field-row">
          {isService ? (
            <>
              <CatalogInput name="price" label="Giá (VNĐ)" value={service?.price} error={errors.price} inputMode="decimal" />
              <CatalogInput name="minutes" label="Thời lượng (phút)" value={service?.minutes} error={errors.minutes} inputMode="numeric" />
            </>
          ) : (
            <>
              <CatalogInput name="sessions" label="Số buổi" value={treatmentPackage?.sessions} error={errors.sessions} inputMode="numeric" />
              <CatalogInput name="price" label="Giá cả gói (VNĐ)" value={treatmentPackage?.price} error={errors.price} inputMode="decimal" />
            </>
          )}
        </Stack>
        {isService ? (
          <>
            <CatalogInput name="description" label="Mô tả ngắn" value={service?.description} error={errors.description} multiline optional />
            <CatalogInput name="detailedDescription" label="Mô tả chi tiết" value={service?.detailedDescription} error={errors.detailedDescription} multiline optional />
            <CatalogInput name="benefits" label="Lợi ích" value={service?.benefits} error={errors.benefits} multiline optional />
            <CatalogInput name="process" label="Quy trình" value={service?.process} error={errors.process} multiline optional />
            <CatalogInput name="notes" label="Lưu ý" value={service?.notes} error={errors.notes} multiline optional />
          </>
        ) : (
          <>
            <CatalogInput name="validityDays" label="Thời hạn sử dụng (ngày)" value={treatmentPackage?.validityDays} error={errors.validityDays} inputMode="numeric" />
            <CatalogInput name="description" label="Mô tả" value={treatmentPackage?.description} error={errors.description} multiline optional />
            <CatalogInput name="policy" label="Chính sách" value={treatmentPackage?.policy} error={errors.policy} multiline optional />
          </>
        )}
        <CatalogInput name="image" label="Đường dẫn hình ảnh" value={entry?.image} error={errors.image} inputMode="url" optional />
        <label className="admin-catalog-visibility">
          <input type="checkbox" name="visible" checked={visible} onChange={event => setVisible(event.target.checked)} />
          <Text className="admin-sr-only">Hiển thị trong danh mục</Text>
          <Badge variant={visible ? 'success' : 'neutral'} label={visible ? 'Đang hiển thị' : 'Đã ẩn'} />
        </label>
      </fieldset>
      {saveError && <Text as="p" className="admin-catalog-error" role="alert">{saveError}</Text>}
      {Object.keys(errors).length > 0 && <Text as="p" className="account-field-error" role="alert">Vui lòng kiểm tra các trường đã đánh dấu.</Text>}
      <Stack className="admin-catalog-actions" direction="horizontal" wrap="wrap">
        <Button className="admin-create-button" label={isService ? 'Lưu dịch vụ' : 'Lưu gói liệu trình'} variant="primary" type="submit" isLoading={busy} />
        <Button className="admin-secondary-button" label="Hủy thay đổi" variant="ghost" onClick={onCancel} isDisabled={busy} />
      </Stack>
    </form>
  );
}
