import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { categories } from './data';
import type { ServiceCategory } from './data';
import { emptyRanges, validateServiceRanges } from './filterServices';
import type { ServiceRangeErrors, ServiceRanges } from './filterServices';
import { formatPrice } from './format';

type ServiceFiltersProps = {
  query: string;
  category: ServiceCategory;
  ranges: ServiceRanges;
  resetVersion: number;
  onQueryChange: (query: string) => void;
  onCategoryChange: (category: ServiceCategory) => void;
  onRangesChange: (ranges: ServiceRanges) => void;
  onReset: () => void;
};

const rangeFields: { key: keyof ServiceRanges; label: string; isPrice: boolean }[] = [
  { key: 'minPrice', label: 'Giá từ (đ)', isPrice: true },
  { key: 'maxPrice', label: 'Giá đến (đ)', isPrice: true },
  { key: 'minDuration', label: 'Thời lượng từ (phút)', isPrice: false },
  { key: 'maxDuration', label: 'Thời lượng đến (phút)', isPrice: false },
];

export function ServiceFilters({ query, category, ranges, resetVersion, onQueryChange, onCategoryChange, onRangesChange, onReset }: ServiceFiltersProps) {
  const [expanded, setExpanded] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<ServiceRanges>(ranges);
  const [errors, setErrors] = useState<ServiceRangeErrors>({});
  // Reset transient fields too when the empty-state action clears parent filters.
  useEffect(() => {
    if (resetVersion === 0) return;
    setDraft(emptyRanges);
    setErrors({});
    setExpanded(false);
    triggerRef.current?.focus();
  }, [resetVersion]);
  const rangeCount = Object.values(ranges).filter(value => value !== '').length;
  const hasFilters = query !== '' || category !== 'all' || rangeCount > 0;
  const appliedDescription = rangeFields
    .filter(field => ranges[field.key] !== '')
    .map(field => `${field.label.replace(/ \(.+\)/, '')}: ${field.isPrice ? formatPrice(Number(ranges[field.key])) : `${ranges[field.key]} phút`}`)
    .join(' · ');

  function togglePanel() {
    if (!expanded) { setDraft(ranges); setErrors({}); }
    setExpanded(!expanded);
  }

  function applyRanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateServiceRanges(draft);
    for (const field of rangeFields) {
      if (event.currentTarget.querySelector<HTMLInputElement>(`[name="${field.key}"]`)?.validity.badInput) {
        validation[field.key] = 'Vui lòng nhập một số nguyên hợp lệ.';
      }
    }
    setErrors(validation);
    const firstInvalid = Object.keys(validation)[0];
    if (firstInvalid) {
      event.currentTarget.querySelector<HTMLInputElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }
    onRangesChange({ ...draft });
    setExpanded(false);
    triggerRef.current?.focus();
  }

  function clearQuery() {
    onQueryChange('');
    searchRef.current?.focus();
  }

  return (
    <Stack className="catalog-filter-area">
      <Stack className="catalog-filter-bar">
        <Stack className="catalog-search">
          <Icon icon={Search} size="md" className="catalog-search-icon" />
          <label className="catalog-sr-only" htmlFor="service-search">Tìm dịch vụ</label>
          <input ref={searchRef} id="service-search" type="search" placeholder="Tìm kiếm dịch vụ..." value={query} onChange={event => onQueryChange(event.target.value)} />
          {query && <Button className="catalog-search-clear" label="Xóa từ khóa tìm kiếm" isIconOnly icon={<Icon icon={X} size="sm" />} variant="ghost" onClick={clearQuery} />}
        </Stack>
        <button ref={triggerRef} type="button" className={`catalog-filter-button catalog-range-trigger${rangeCount ? ' has-filters' : ''}`} aria-label="Bộ lọc" aria-description={rangeCount ? `${rangeCount} điều kiện đang áp dụng` : undefined} aria-expanded={expanded} aria-controls={expanded ? 'catalog-filter-panel' : undefined} onClick={togglePanel}>
          <Icon icon={SlidersHorizontal} size="sm" />
          <Text type="inherit">Bộ lọc</Text>
          {rangeCount > 0 && <Text className="catalog-filter-count" aria-hidden="true">{rangeCount}</Text>}
          <Icon icon={ChevronDown} size="sm" className={`catalog-filter-chevron${expanded ? ' is-expanded' : ''}`} />
        </button>
      </Stack>

      <Stack className="catalog-category-row">
        <Stack className="catalog-category-buttons" role="group" aria-label="Danh mục dịch vụ">
          {categories.map(item => <button key={item.value} type="button" className={`catalog-filter-button catalog-category-chip${category === item.value ? ' is-selected' : ''}`} aria-pressed={category === item.value} onClick={() => onCategoryChange(item.value)}>{item.label}</button>)}
        </Stack>
        {hasFilters && <button className="catalog-reset" type="button" onClick={onReset}>Xóa bộ lọc</button>}
      </Stack>

      {expanded && (
        <form id="catalog-filter-panel" className="catalog-filter-panel" onSubmit={applyRanges} noValidate aria-label="Lọc theo giá và thời lượng">
          <Text as="p" className="catalog-panel-title">Chọn khoảng giá và thời lượng phù hợp với bạn</Text>
          <Stack className="catalog-range-fields">
            {rangeFields.map(field => {
              const error = errors[field.key];
              const value = draft[field.key];
              const hint = field.isPrice && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? formatPrice(Number(value)) : '';
              const fieldId = `catalog-${field.key}`;
              return (
                <Stack className="catalog-range-field" key={field.key}>
                  <label htmlFor={fieldId}>{field.label}</label>
                  <input id={fieldId} name={field.key} type="number" min="0" step="1" inputMode="numeric" placeholder="Không giới hạn" value={value} aria-invalid={Boolean(error)} aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined} onChange={event => { setDraft({ ...draft, [field.key]: event.target.value }); setErrors({}); }} />
                  {error ? <Text as="p" id={`${fieldId}-error`} className="catalog-field-error">{error}</Text> : hint && <Text as="p" id={`${fieldId}-hint`} className="catalog-field-hint">{hint}</Text>}
                </Stack>
              );
            })}
          </Stack>
          {Object.keys(errors).length > 0 && <Text as="p" className="catalog-filter-error" role="alert">Vui lòng kiểm tra các giá trị được đánh dấu trước khi áp dụng.</Text>}
          <Stack className="catalog-filter-actions" direction="horizontal" gap={4} wrap="wrap">
            <Button className="spa-button" label="Áp dụng bộ lọc" variant="primary" type="submit" />
            <button className="catalog-reset" type="button" onClick={onReset}>Xóa bộ lọc</button>
          </Stack>
        </form>
      )}
      {rangeCount > 0 && <Text as="p" className="catalog-applied-summary">{appliedDescription}</Text>}
    </Stack>
  );
}
