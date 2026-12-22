import { useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { WorkspaceDialog } from '../../components/WorkspaceDialog';
import { AdminSelectField } from '../admin/AdminSelectField';
import { AccountField } from '../auth/AccountField';
import { focusFirstError } from '../auth/focusFirstError';
import { faqCategories, formatInteractionTime, validateFaq } from './adminChatbot';
import type { FaqDraft, FaqEntry, Interaction } from './adminChatbot';
import { InteractionBadge } from './AdminChatbotTables';

type DialogProps = { open: boolean; fallbackFocus: RefObject<HTMLElement | null>; onClose: () => void };
type ActionProps = { label: string; busy: boolean; onClose: () => void; onConfirm?: () => void };

function FormActions({ label, busy, onClose, onConfirm }: ActionProps) {
  return <Stack className="admin-dialog-actions" direction="horizontal">
    <Button className="admin-secondary-button" label="Hủy" variant="ghost" isDisabled={busy} onClick={onClose} />
    <Button className="spa-button" variant="primary" label={label} isLoading={busy} type={onConfirm ? 'button' : 'submit'} onClick={onConfirm} />
  </Stack>;
}

export function FaqForm({ entries, entry, busy, error, onSave, onClose }: {
  entries: FaqEntry[]; entry?: FaqEntry; busy: boolean; error: string; onSave: (draft: FaqDraft) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState<FaqDraft>(entry ?? { category: '', question: '', answer: '', visible: true });
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateFaq(draft, entries, entry?.id).errors : {};
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    const validation = validateFaq(draft, entries, entry?.id);
    if (Object.keys(validation.errors).length) {
      const form = event.currentTarget;
      requestAnimationFrame(() => focusFirstError(form, validation.errors));
    } else onSave(validation.values);
  }

  return <form className="admin-form" onSubmit={submit} noValidate aria-busy={busy}>
    <Text id="assistant-faq-form-description" as="p" className="admin-form-hint">Bổ sung nội dung để trợ lý có thể hỗ trợ khách hàng.</Text>
    <AdminSelectField id="assistant-faq-category" name="category" label="Danh mục (bắt buộc)" value={draft.category}
      options={[{ value: '', label: 'Chọn danh mục' }, ...Object.entries(faqCategories).map(([value, label]) => ({ value, label }))]}
      disabled={busy} error={errors.category} onChange={category => setDraft({ ...draft, category })} required />
    <AccountField id="assistant-faq-question" name="question" label="Câu hỏi (bắt buộc)" value={draft.question} autoComplete="off" disabled={busy}
      error={errors.question} onChange={question => setDraft({ ...draft, question })} />
    <TextArea htmlName="answer" label="Câu trả lời" value={draft.answer} rows={4} isRequired isDisabled={busy}
      status={errors.answer ? { type: 'error', message: errors.answer } : undefined}
      containerClassName="assistant-answer-field" onChange={answer => setDraft({ ...draft, answer })} />
    <label className="assistant-visibility"><input name="visible" type="checkbox" checked={draft.visible} disabled={busy}
      onChange={event => setDraft({ ...draft, visible: event.currentTarget.checked })} /> Hiển thị câu hỏi</label>
    {error && <Text as="p" className="assistant-error" role="alert">{error}</Text>}
    <FormActions label={entry ? 'Lưu thay đổi' : 'Thêm câu hỏi'} busy={busy} onClose={onClose} />
  </form>;
}

export function AssistantConfirmation({ id, title, message, error, ...props }: DialogProps & ActionProps & {
  id: string; title: string; message: string; error: string;
}) {
  return <WorkspaceDialog id={id} open={props.open} onClose={props.onClose} fallbackFocus={props.fallbackFocus}
    title={title} descriptionId={`${id}-description`}>
    <Text id={`${id}-description`} as="p" className="admin-form-hint">{message}</Text>
    {error && <Text as="p" className="assistant-error" role="alert">{error}</Text>}
    <FormActions {...props} />
  </WorkspaceDialog>;
}

export function FaqDetails({ entry, ...dialog }: DialogProps & { entry?: FaqEntry }) {
  return <WorkspaceDialog id="assistant-faq-details" title="Chi tiết câu hỏi" showCloseButton {...dialog}>
    {entry && <>
      <Stack className="assistant-detail-tags" direction="horizontal" wrap="wrap" gap={2}>
        <Badge variant="blue" label={faqCategories[entry.category]} />
        <Badge variant={entry.visible ? 'success' : 'neutral'} label={entry.visible ? 'Đang hiển thị' : 'Đã ẩn'} />
      </Stack>
      <Text as="p" className="assistant-detail-question">{entry.question}</Text>
      <Text as="p" className="assistant-detail-copy">{entry.answer}</Text>
      <Text as="p" className="admin-form-hint">Cập nhật <time dateTime={entry.updatedAt}>{formatInteractionTime(entry.updatedAt)}</time></Text>
    </>}
  </WorkspaceDialog>;
}

export function InteractionDetails({ entry, ...dialog }: DialogProps & { entry?: Interaction }) {
  return <WorkspaceDialog id="assistant-log-details" title="Chi tiết tương tác" showCloseButton {...dialog}>
    {entry && <>
      <dl className="assistant-detail-meta">
        <dt>Mã tương tác</dt><dd>{entry.code}</dd>
        <dt>Thời gian (Việt Nam)</dt><dd><time dateTime={entry.time}>{formatInteractionTime(entry.time)}</time></dd>
        <dt>Trạng thái</dt><dd><InteractionBadge status={entry.status} /></dd>
        {entry.durationMs !== undefined && <><dt>Thời gian phản hồi</dt><dd>{entry.durationMs} ms</dd></>}
      </dl>
      <Stack className="assistant-log-question assistant-dialog-bubble">
        <Text as="p" className="assistant-detail-question">Khách hàng</Text><Text as="p" className="assistant-detail-copy">{entry.question}</Text>
      </Stack>
      <Stack className="assistant-dialog-bubble">
        <Text as="p" className="assistant-detail-question">Trợ lý An Mộc</Text><Text as="p" className="assistant-detail-copy">{entry.reply}</Text>
      </Stack>
      {entry.errorMessage && <Text as="p" className="assistant-error">{entry.errorMessage}</Text>}
    </>}
  </WorkspaceDialog>;
}
