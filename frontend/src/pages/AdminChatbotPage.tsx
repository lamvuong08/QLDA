import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Text } from '@astryxdesign/core/Text';
import { Toast } from '@astryxdesign/core/Toast';
import { FeatureNotice } from '../components/FeatureNotice';
import { WorkspaceDialog } from '../components/WorkspaceDialog';
import { AdminLayout } from '../layouts/AdminLayout';
import { useFeatureNotice } from '../hooks/useFeatureNotice';
import { useAuth } from '../context/AuthContext';
import { adminChatbotNavKey } from '../features/admin-chatbot/routes';
import { formatUsageMonth } from '../features/admin-chatbot/adminChatbot';
import type { FaqDraft, FaqEntry, Interaction } from '../features/admin-chatbot/adminChatbot';
import { adminChatbotApi, adminChatbotErrorMessage } from '../features/admin-chatbot/adminChatbotService';
import type { AssistantSnapshot } from '../features/admin-chatbot/adminChatbotService';
import { ChatbotTableLoading, FaqTab, LogsTab } from '../features/admin-chatbot/AdminChatbotTables';
import { AssistantConfirmation, FaqDetails, FaqForm, InteractionDetails } from '../features/admin-chatbot/AdminChatbotDialogs';
import { ApiError } from '../services/apiClient';
import '../features/admin-chatbot/adminChatbot.css';

type AdminDialog =
  | { kind: 'create' }
  | { kind: 'edit' | 'detail' | 'visibility'; entry: FaqEntry }
  | { kind: 'interaction'; entry: Interaction }
  | { kind: 'status'; next: boolean };
type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: AssistantSnapshot };
type Feedback = { message: string; error: boolean };

const saveError = 'Không thể lưu thay đổi. Vui lòng thử lại.';

export default function AdminChatbotPage() {
  const notice = useFeatureNotice();
  const { unauthorized, restore } = useAuth();
  const fallbackFocus = useRef<HTMLDivElement>(null);
  const saving = useRef(false);
  const mounted = useRef(false);
  const [service] = useState(() => adminChatbotApi);
  const [tab, setTab] = useState('faq');
  const [resource, setResource] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [dialog, setDialog] = useState<AdminDialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const reportError = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401) unauthorized();
    if (cause instanceof ApiError && cause.status === 403 && !cause.code.startsWith('CSRF_')) void restore({ background: true });
    return adminChatbotErrorMessage(cause);
  }, [unauthorized, restore]);

  useEffect(() => {
    let active = true;
    service.load().then(data => {
      if (active) setResource({ status: 'ready', data });
    }).catch(cause => {
      if (active) setResource({ status: 'error', message: reportError(cause) });
    });
    return () => { active = false; };
  }, [attempt, service, reportError]);

  async function save<T>(action: () => Promise<T>, update: (current: AssistantSnapshot, result: T) => AssistantSnapshot, message: string) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    setFeedback(null);
    try {
      const result = await action();
      if (!mounted.current) return;
      setResource(current => current.status === 'ready'
        ? { status: 'ready', data: update(current.data, result) }
        : current);
      setDialog(null);
      setFeedback({ message, error: false });
    } catch (cause) {
      if (!mounted.current) return;
      const message = reportError(cause) || saveError;
      setError(message);
      setFeedback({ message, error: true });
    } finally {
      saving.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const data = resource.status === 'ready' ? resource.data : undefined;
  const editing = dialog?.kind === 'edit' ? dialog.entry : undefined;
  const visibilityEntry = dialog?.kind === 'visibility' ? dialog.entry : undefined;
  const nextStatus = dialog?.kind === 'status' ? dialog.next : false;
  function open(next: AdminDialog) { setError(''); setDialog(next); }
  function close() { if (!saving.current) setDialog(null); }
  function saveFaq(draft: FaqDraft) {
    void save(() => service.saveFaq(draft, editing?.id), (current, entry) => ({
      ...current, faqs: [...current.faqs.filter(item => item.id !== entry.id), entry],
    }), editing ? 'Đã cập nhật câu hỏi.' : 'Đã thêm câu hỏi.');
  }
  const dialogProps = { fallbackFocus, onClose: close };
  const money = (amount: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount);

  return <>
    <AdminLayout activeItem={adminChatbotNavKey} title="Trợ lý An Mộc"
      description="Quản lý nội dung tư vấn và theo dõi hoạt động của trợ lý." onUnavailable={notice.showUpcoming}
      headerActions={<div className="assistant-status">
        {data && <Badge label={data.effectiveEnabled ? 'Đang hoạt động' : data.enabled ? 'Chưa sẵn sàng' : 'Tạm ngừng'}
          variant={data.effectiveEnabled ? 'success' : 'neutral'} />}
        <div className="assistant-status-control">
          <span className="assistant-status-label">Trợ lý trên website</span>
          <Switch label="Bật hoặc tắt Trợ lý An Mộc" isLabelHidden value={data?.enabled ?? false}
            isDisabled={!data || busy} isLoading={busy && dialog?.kind === 'status'} onChange={next => open({ kind: 'status', next })} />
        </div>
      </div>}>
      {resource.status === 'loading' && <ChatbotTableLoading />}
      {resource.status === 'error' && <Stack className="admin-card assistant-loading" align="start" gap={3}>
        <Text as="p" className="assistant-error" role="alert">{resource.message}</Text>
        <Button className="admin-secondary-button" label="Thử lại" onClick={() => { setResource({ status: 'loading' }); setAttempt(value => value + 1); }} />
      </Stack>}
      {data && <>
        <section className="assistant-usage" aria-labelledby="assistant-usage-heading">
          <h2 id="assistant-usage-heading" className="assistant-usage-title">
            Sử dụng trong tháng {formatUsageMonth(data.usage.month)}
          </h2>
          <dl className="assistant-usage-grid">
            <div className="assistant-usage-card">
              <dt>Chi phí đã dùng</dt>
              <dd className="assistant-usage-value">{money(data.usage.spentVnd)}</dd>
            </div>
            <div className="assistant-usage-card">
              <dt>Lượt gọi AI</dt>
              <dd className="assistant-usage-value">{data.usage.requests}</dd>
            </div>
            <div className="assistant-usage-card">
              <dt>Chi phí tạm giữ</dt>
              <dd className="assistant-usage-value">{money(data.usage.reservedVnd)}</dd>
              <dd className="assistant-usage-sub">Cho lượt đang xử lý</dd>
            </div>
            <div className="assistant-usage-card">
              <dt>Hạn mức tháng</dt>
              <dd className={`assistant-usage-value${data.effectiveLimitVnd ? '' : ' assistant-usage-value-text'}`}>
                {data.effectiveLimitVnd ? money(data.effectiveLimitVnd) : 'Không giới hạn'}
              </dd>
            </div>
          </dl>
          {data.usage.estimated > 0 && (
            <Text as="p" className="assistant-usage-note">
              Có {data.usage.estimated} lượt được tính chi phí theo mức ước tính.
            </Text>
          )}
          {data.enabled && !data.effectiveEnabled && (
            <Text as="p" className="assistant-usage-warning" role="status">
              Công tắc đang bật nhưng trợ lý chưa sẵn sàng phục vụ.
            </Text>
          )}
        </section>
        <Stack className="assistant-tabs" ref={fallbackFocus} tabIndex={-1}>
          <TabList value={tab} onChange={setTab} role="tablist" hasDivider>
            <Tab value="faq" label="Câu hỏi thường gặp" panelId="assistant-faq-panel" />
            <Tab value="logs" label="Nhật ký tương tác" panelId="assistant-logs-panel" />
          </TabList>
        </Stack>
        <section id="assistant-faq-panel" className="assistant-panel" role="tabpanel" aria-label="Câu hỏi thường gặp" hidden={tab !== 'faq'} tabIndex={0}>
          <FaqTab entries={data.faqs} onAdd={() => open({ kind: 'create' })} onEntry={(kind, entry) => open({ kind, entry })} />
        </section>
        <section id="assistant-logs-panel" className="assistant-panel" role="tabpanel" aria-label="Nhật ký tương tác" hidden={tab !== 'logs'} tabIndex={0}>
          <LogsTab entries={data.logs} onSelect={entry => open({ kind: 'interaction', entry })} />
        </section>
      </>}
    </AdminLayout>

    <WorkspaceDialog id="assistant-faq-form" title={editing ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi'}
      descriptionId="assistant-faq-form-description" open={dialog?.kind === 'create' || Boolean(editing)} {...dialogProps}>
      {data && <FaqForm key={editing?.id ?? 'new'} entry={editing} entries={data.faqs} busy={busy} error={error} onClose={close} onSave={saveFaq} />}
    </WorkspaceDialog>
    <FaqDetails entry={dialog?.kind === 'detail' ? dialog.entry : undefined} open={dialog?.kind === 'detail'} {...dialogProps} />
    <InteractionDetails entry={dialog?.kind === 'interaction' ? dialog.entry : undefined} open={dialog?.kind === 'interaction'} {...dialogProps} />
    <AssistantConfirmation id="assistant-faq-visibility" title={visibilityEntry?.visible ? 'Ẩn câu hỏi này?' : 'Hiện lại câu hỏi này?'}
      message={visibilityEntry?.visible ? 'Trợ lý sẽ không sử dụng nội dung này để tư vấn cho khách hàng.' : 'Câu hỏi sẽ xuất hiện lại trong danh sách nội dung tư vấn.'}
      label={visibilityEntry?.visible ? 'Ẩn câu hỏi' : 'Hiện lại'} busy={busy} error={error} open={Boolean(visibilityEntry)} {...dialogProps}
      onConfirm={() => {
        if (!visibilityEntry) return;
        void save(() => service.setFaqVisibility(visibilityEntry.id, !visibilityEntry.visible), (current, entry) => ({
          ...current, faqs: current.faqs.map(item => item.id === entry.id ? entry : item),
        }),
          visibilityEntry.visible ? 'Đã ẩn câu hỏi.' : 'Đã hiện lại câu hỏi.');
      }} />
    <AssistantConfirmation id="assistant-status-confirmation" open={dialog?.kind === 'status'} busy={busy} error={error} {...dialogProps}
      title={nextStatus ? 'Bật lại Trợ lý An Mộc?' : 'Tạm tắt Trợ lý An Mộc?'}
      message={(nextStatus ? 'Khách hàng có thể tiếp tục sử dụng trợ lý để tìm hiểu dịch vụ và đặt lịch.'
        : 'Khách hàng sẽ được hướng dẫn liên hệ nhân viên trong thời gian trợ lý tạm ngừng hoạt động.')}
      label={nextStatus ? 'Bật lại' : 'Tạm tắt'}
      onConfirm={() => void save(() => service.setEnabled(nextStatus), (current, settings) => ({ ...current, ...settings }),
        nextStatus ? 'Đã bật lại Trợ lý An Mộc.' : 'Đã tạm tắt Trợ lý An Mộc.')} />
    {feedback && <Stack className="assistant-toast">
      <Toast type={feedback.error ? 'error' : 'info'} body={feedback.message} isAutoHide autoHideDuration={4500}
        onDismiss={() => setFeedback(null)} />
    </Stack>}
    <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
  </>;
}
