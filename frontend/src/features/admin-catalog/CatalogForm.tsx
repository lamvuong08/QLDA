import { useState } from 'react';
import type { FormEvent } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { AdminSelectField } from '../admin/AdminSelectField';
import { focusFirstError } from '../auth/focusFirstError';
import { serviceCategories, validateCatalogEntry } from './catalog';
import type { CatalogEntry, CatalogEntryDetails, CatalogField } from './catalog';
import type { CatalogSection } from './routes';

type CatalogFormProps = {
  section: CatalogSection;
  entry?: CatalogEntry;
  entries: readonly CatalogEntry[];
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
};

function CatalogInput({ name, label, value, error, multiline = false, optional = false }: FieldProps) {
  const id = `catalog-${name}`;
  const props = { id, name, defaultValue: value, required: !optional, 'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${id}-error` : undefined };
  return (
    <div className="account-field-group">
      <div className={`account-field-shell${error ? ' has-error' : ''}`}>
        <label htmlFor={id}><Text>{label}</Text></label>
        {multiline ? <textarea {...props} rows={1} /> : (
          <input {...props} inputMode={name === 'name' || name === 'policy' ? 'text' : 'numeric'} autoComplete="off" />
        )}
      </div>
      {error && <Text as="p" id={`${id}-error`} className="account-field-error">{error}</Text>}
    </div>
  );
}

export function CatalogForm({ section, entry, entries, onSave, onCancel }: CatalogFormProps) {
  const service = entry?.section === 'services' ? entry : undefined;
  const treatmentPackage = entry?.section === 'packages' ? entry : undefined;
  const isService = section === 'services';
  const [category, setCategory] = useState(service?.category ?? '');
  const [serviceId, setServiceId] = useState(treatmentPackage?.serviceId ?? '');
  const [visible, setVisible] = useState(entry?.visible ?? true);
  const [errors, setErrors] = useState<Partial<Record<CatalogField, string>>>({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { details, errors: validation } = validateCatalogEntry(section, new FormData(event.currentTarget), entries);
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
      <CatalogInput name="name" label={isService ? 'Tên dịch vụ' : 'Tên gói'} value={entry?.name} error={errors.name} />
      {isService ? (
        <AdminSelectField id="catalog-category" name="category" label="Loại dịch vụ" value={category}
          options={[{ value: '', label: 'Chọn loại dịch vụ' }, ...serviceCategories.map(value => ({ value, label: value }))]}
          error={errors.category} onChange={setCategory} />
      ) : (
        <AdminSelectField id="catalog-service" name="serviceId" label="Dịch vụ liên kết" value={serviceId}
          options={[{ value: '', label: 'Chọn dịch vụ liên kết' }, ...entries.filter(item => item.section === 'services')
            .map(item => ({ value: item.id, label: item.visible ? item.name : `${item.name} (Đã ẩn)` }))]}
          error={errors.serviceId} onChange={setServiceId} />
      )}
      <div className="admin-catalog-field-row">
        {isService ? (
          <>
            <CatalogInput name="price" label="Giá (VNĐ)" value={service?.price} error={errors.price} />
            <CatalogInput name="minutes" label="Thời lượng (phút)" value={service?.minutes} error={errors.minutes} />
          </>
        ) : (
          <>
            <CatalogInput name="sessions" label="Số buổi" value={treatmentPackage?.sessions} error={errors.sessions} />
            <CatalogInput name="price" label="Giá gói (VNĐ)" value={treatmentPackage?.price} error={errors.price} />
          </>
        )}
      </div>
      {isService ? (
        <CatalogInput name="description" label="Mô tả" value={service?.description} error={errors.description} multiline />
      ) : (
        <CatalogInput name="policy" label="Chính sách / thời hạn" value={treatmentPackage?.policy} optional />
      )}
      <label className="admin-catalog-visibility">
        <input type="checkbox" name="visible" checked={visible} onChange={event => setVisible(event.target.checked)} />
        <span className="admin-sr-only">Hiển thị trong danh mục</span>
        <Badge variant={visible ? 'success' : 'neutral'} label={visible ? 'Đang hiển thị' : 'Đã ẩn'} />
      </label>
      {Object.keys(errors).length > 0 && <Text as="p" className="account-field-error" role="alert">Vui lòng kiểm tra các trường đã đánh dấu.</Text>}
      <div className="admin-catalog-actions">
        <Button className="admin-create-button" label={isService ? 'Lưu dịch vụ' : 'Lưu gói liệu trình'} variant="primary" type="submit" />
        <Button className="admin-secondary-button" label="Hủy thay đổi" variant="ghost" onClick={onCancel} />
      </div>
    </form>
  );
}
