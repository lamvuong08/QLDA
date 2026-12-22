import { useEffect, useRef, useState } from 'react';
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
import { chatMockEnabled } from '../features/chatbot/chatbotModel';
import { adminChatbotNavKey } from '../features/admin-chatbot/routes';
import type { FaqDraft, FaqEntry, Interaction } from '../features/admin-chatbot/adminChatbot';
import { createAdminChatbotDemo } from '../features/admin-chatbot/adminChatbotService';
import type { AssistantSnapshot } from '../features/admin-chatbot/adminChatbotService';
import { ChatbotTableLoading, FaqTab, LogsTab } from '../features/admin-chatbot/AdminChatbotTables';
import { AssistantConfirmation, FaqDetails, FaqForm, InteractionDetails } from '../features/admin-chatbot/AdminChatbotDialogs';
import '../features/admin-chatbot/adminChatbot.css';

type AdminDialog =
  | { kind: 'create' }
  | { kind: 'edit' | 'detail' | 'visibility'; entry: FaqEntry }
  | { kind: 'interaction'; entry: Interaction }
  | { kind: 'status'; next: boolean };
type LoadState = { status: 'loading' | 'error' } | { status: 'ready'; data: AssistantSnapshot };
type Feedback = { message: string; error: boolean };

const demoEnabled = chatMockEnabled(import.meta.env.DEV, import.meta.env.VITE_ADMIN_CHATBOT_MOCK_ENABLED);
const loadError = 'Không thể tải dữ liệu. Vui lòng thử lại.';
const saveError = 'Không thể lưu thay đổi. Vui lòng thử lại.';

export default function AdminChatbotPage() {
  const notice = useFeatureNotice();
  const fallbackFocus = useRef<HTMLDivElement>(null);
  const saving = useRef(false);
  const mounted = useRef(false);
  const [service] = useState(createAdminChatbotDemo);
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

  useEffect(() => {
    if (!demoEnabled) return;
    let active = true;
    service.load().then(data => {
      if (active) setResource({ status: 'ready', data });
    }).catch(() => {
      if (active) setResource({ status: 'error' });
    });
    return () => { active = false; };
  }, [attempt, service]);

  async function save(action: () => Promise<AssistantSnapshot>, message: string) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    setFeedback(null);
    try {
      const data = await action();
      if (!mounted.current) return;
      setResource({ status: 'ready', data });
      setDialog(null);
      setFeedback({ message, error: false });
    } catch {
      if (!mounted.current) return;
      setError(saveError);
      setFeedback({ message: saveError, error: true });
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
    void save(() => service.saveFaq(draft, editing?.id), editing ? 'Đã cập nhật câu hỏi.' : 'Đã thêm câu hỏi.');
  }
  const dialogProps = { fallbackFocus, onClose: close };

  return <>
    <AdminLayout activeItem={adminChatbotNavKey} title="Trợ lý An Mộc"
      description="Quản lý nội dung tư vấn và theo dõi hoạt động của trợ lý." onUnavailable={notice.showUpcoming}
      headerActions={<Stack direction="horizontal" className="assistant-status">
        {data && <Badge label={data.enabled ? 'Đang hoạt động' : 'Tạm ngừng'} variant={data.enabled ? 'success' : 'neutral'} />}
        <Switch label="Bật hoặc tắt Trợ lý An Mộc" isLabelHidden value={data?.enabled ?? false}
          isDisabled={!data || busy} isLoading={busy && dialog?.kind === 'status'} onChange={next => open({ kind: 'status', next })} />
      </Stack>}>
      {demoEnabled ? <>
        <Text as="p" className="assistant-demo-note">Dữ liệu demo. Thay đổi chỉ có hiệu lực trên trang này cho đến khi tải lại hoặc rời trang.</Text>
        <Stack className="assistant-tabs" ref={fallbackFocus} tabIndex={-1}>
          <TabList value={tab} onChange={setTab} role="tablist" hasDivider>
            <Tab value="faq" label="Câu hỏi thường gặp" panelId="assistant-faq-panel" />
            <Tab value="logs" label="Nhật ký tương tác" panelId="assistant-logs-panel" />
          </TabList>
        </Stack>
        {resource.status === 'loading' && <ChatbotTableLoading />}
        {resource.status === 'error' && <Stack className="admin-card assistant-loading" align="start" gap={3}>
          <Text as="p" className="assistant-error" role="alert">{loadError}</Text>
          <Button className="admin-secondary-button" label="Thử lại" onClick={() => { setResource({ status: 'loading' }); setAttempt(value => value + 1); }} />
        </Stack>}
        <section id="assistant-faq-panel" className="assistant-panel" role="tabpanel" aria-label="Câu hỏi thường gặp" hidden={tab !== 'faq'} tabIndex={0}>
          {data && <FaqTab entries={data.faqs} onAdd={() => open({ kind: 'create' })}
            onEntry={(kind, entry) => open({ kind, entry })} />}
        </section>
        <section id="assistant-logs-panel" className="assistant-panel" role="tabpanel" aria-label="Nhật ký tương tác" hidden={tab !== 'logs'} tabIndex={0}>
          {data && <LogsTab entries={data.logs} onSelect={entry => open({ kind: 'interaction', entry })} />}
        </section>
      </> : <Text as="p" className="admin-card assistant-loading" role="status">Dữ liệu quản trị trợ lý hiện chưa khả dụng.</Text>}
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
        void save(() => service.setFaqVisibility(visibilityEntry.id, !visibilityEntry.visible),
          visibilityEntry.visible ? 'Đã ẩn câu hỏi.' : 'Đã hiện lại câu hỏi.');
      }} />
    <AssistantConfirmation id="assistant-status-confirmation" open={dialog?.kind === 'status'} busy={busy} error={error} {...dialogProps}
      title={nextStatus ? 'Bật lại Trợ lý An Mộc?' : 'Tạm tắt Trợ lý An Mộc?'}
      message={(nextStatus ? 'Khách hàng có thể tiếp tục sử dụng trợ lý để tìm hiểu dịch vụ và đặt lịch.'
        : 'Khách hàng sẽ được hướng dẫn liên hệ nhân viên trong thời gian trợ lý tạm ngừng hoạt động.')
        + ' Trong bản demo, trạng thái chỉ thay đổi trên trang quản trị này.'}
      label={nextStatus ? 'Bật lại' : 'Tạm tắt'}
      onConfirm={() => void save(() => service.setEnabled(nextStatus), nextStatus ? 'Đã bật lại trợ lý trong demo.' : 'Đã tạm tắt trợ lý trong demo.')} />
    {feedback && <Stack className="assistant-toast">
      <Toast type={feedback.error ? 'error' : 'info'} body={feedback.message} isAutoHide autoHideDuration={4500}
        onDismiss={() => setFeedback(null)} />
    </Stack>}
    <FeatureNotice dialogRef={notice.dialogRef} message={notice.message} />
  </>;
}
