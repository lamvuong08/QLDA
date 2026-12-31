import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { Leaf, MessageCircle, Minus, RotateCcw, Send } from 'lucide-react';
import type { FooterContact } from '../../components/CustomerFooter';
import { serviceImage } from '../booking/serviceImage';
import { chatActionLink, maxChatLength, suggestions, welcome } from './chatbotModel';
import type { ChatAction } from './chatbotModel';
import { useChatbot } from './ChatbotSession';
import { chatbotAvailable } from './chatbotService';
import './chatbot.css';

const mobilePanel = '(max-width: 36rem), (max-height: 28rem)';
const displayTime = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' });

function ChatLink({ action, onClick }: { action: ChatAction; onClick: (event: MouseEvent<HTMLElement>) => void }) {
  const link = chatActionLink(action);
  return link && <Button className="spa-chat-action" variant={action.kind === 'booking' ? 'primary' : 'secondary'}
    label={link.label} href={link.href} onClick={onClick} />;
}

export function ChatbotWidget({ contact }: { contact?: FooterContact }) {
  const chat = useChatbot();
  return chat && <Widget chat={chat} contact={contact} />;
}

function Widget({ chat, contact }: { chat: NonNullable<ReturnType<typeof useChatbot>>; contact?: FooterContact }) {
  const id = useId();
  const panel = useRef<HTMLDialogElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const composing = useRef(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const hotline = contact?.hotline?.replace(/[^+\d]/g, '');
  const contactHref = hotline ? `tel:${hotline}` : contact?.email ? `mailto:${contact.email}` : null;
  const { open, messages, pending, draft } = chat;

  useLayoutEffect(() => {
    const dialog = panel.current;
    if (!open || !dialog) return;
    const media = window.matchMedia(mobilePanel);
    const viewport = window.visualViewport;
    const originalOverflow = document.body.style.overflow;
    const resize = () => {
      if (!viewport) return;
      dialog.style.setProperty('--chat-viewport-height', `${viewport.height}px`);
      dialog.style.setProperty('--chat-viewport-top', `${viewport.offsetTop}px`);
    };
    const show = () => {
      if (dialog.open) dialog.close();
      if (media.matches) {
        dialog.showModal();
        document.body.style.overflow = 'hidden';
        closeButton.current?.focus({ preventScroll: true });
      } else {
        dialog.show();
        document.body.style.overflow = originalOverflow;
        (input.current ?? closeButton.current)?.focus({ preventScroll: true });
      }
      resize();
    };
    show();
    media.addEventListener('change', show);
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      dialog.close();
      document.body.style.overflow = originalOverflow;
      media.removeEventListener('change', show);
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
    };
  }, [open]);

  useLayoutEffect(() => {
    const field = input.current;
    if (!open || !field) return;
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  }, [open, draft]);

  useLayoutEffect(() => {
    const history = log.current;
    if (open && history && atBottom.current) history.scrollTop = history.scrollHeight;
  }, [open, messages, pending, draft, confirmReset]);

  function minimize(restoreFocus: boolean) {
    setConfirmReset(false);
    composing.current = false;
    panel.current?.close();
    chat.setOpen(false);
    if (restoreFocus) launcher.current?.focus({ preventScroll: true });
  }

  function follow(event: MouseEvent<HTMLElement>) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) minimize(false);
  }

  function reset() {
    atBottom.current = true;
    chat.reset();
    setConfirmReset(false);
    (input.current ?? closeButton.current)?.focus({ preventScroll: true });
  }

  function send(value: string, retry = false) {
    void chat.send(value, retry);
  }

  return (
    <>
      <Tooltip content="Trò chuyện với An Mộc" placement="above" alignment="end" touchTrigger="none" isEnabled={!open}>
        <Button ref={launcher} className="spa-chat-launcher" isIconOnly icon={open ? <Minus aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
          label={open ? 'Thu nhỏ trợ lý' : 'Trò chuyện với An Mộc'}
          aria-expanded={open} aria-controls={id} variant="primary" onClick={() => open ? minimize(true) : chat.setOpen(true)} />
      </Tooltip>
      <dialog ref={panel} id={id} className="spa-chat-panel" aria-labelledby={`${id}-title`}
        onCancel={event => { event.preventDefault(); if (!composing.current) minimize(true); }}
        onKeyDown={event => {
          if (event.key === 'Escape' && !event.nativeEvent.isComposing && !composing.current) {
            event.preventDefault();
            minimize(true);
          }
        }}>
        <header className="spa-chat-header">
          <Stack className="spa-chat-brand">
            <Leaf aria-hidden="true" className="spa-chat-emblem" />
            <Stack className="spa-chat-titles">
              <Heading className="spa-chat-title" level={2} id={`${id}-title`}>Trợ lý An Mộc</Heading>
              <Text className="spa-chat-subtitle">Hỗ trợ tư vấn dịch vụ</Text>
            </Stack>
          </Stack>
          <Button className="spa-chat-header-button" variant="ghost" isIconOnly icon={<RotateCcw aria-hidden="true" />}
            label="Bắt đầu cuộc trò chuyện mới" isDisabled={!messages.length && !draft}
            onClick={() => messages.length ? setConfirmReset(true) : reset()} />
          <Button ref={closeButton} className="spa-chat-header-button" variant="ghost" isIconOnly icon={<Minus aria-hidden="true" />}
            label="Thu nhỏ cửa sổ trò chuyện" onClick={() => minimize(true)} />
        </header>

        {confirmReset && <Stack className="spa-chat-confirm" role="group" aria-label="Xác nhận cuộc trò chuyện mới">
          <Text as="p" role="status">Bắt đầu cuộc trò chuyện mới và xóa hội thoại hiện tại?</Text>
          <Stack className="spa-chat-actions">
            <Button className="spa-chat-action" label="Tiếp tục trò chuyện" onClick={() => { setConfirmReset(false); input.current?.focus(); }} />
            <Button className="spa-chat-action" label="Bắt đầu mới" variant="primary" onClick={reset} />
          </Stack>
        </Stack>}

        <Stack ref={log} className="spa-chat-log" role="log" aria-label="Hội thoại" aria-live="polite" tabIndex={0}
          onScroll={event => {
            const element = event.currentTarget;
            atBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 48;
          }}>
          {!chatbotAvailable ? <Stack className="spa-chat-bubble">
            <Text as="p">Trợ lý An Mộc tạm thời chưa khả dụng. Bạn vẫn có thể xem danh mục hoặc đọc câu hỏi thường gặp.</Text>
            <Stack className="spa-chat-actions">
              <ChatLink action={{ kind: 'services' }} onClick={follow} />
              <Button className="spa-chat-action" label="Câu hỏi thường gặp" href="/#ho-tro" onClick={follow} />
            </Stack>
          </Stack> : !messages.length && <>
            <Stack className="spa-chat-message">
              <Leaf className="spa-chat-avatar" aria-hidden="true" />
              <Stack className="spa-chat-bubble"><Text as="p">{welcome}</Text></Stack>
            </Stack>
            <Stack className="spa-chat-actions spa-chat-suggestions" role="group" aria-label="Câu hỏi gợi ý">
              {suggestions.map(question => <Button key={question} className="spa-chat-action" label={question} onClick={() => send(question)} />)}
            </Stack>
          </>}
          {messages.map((message, index) => (
            <Stack key={index} className={`spa-chat-message spa-chat-message-${message.sender}`}>
              {message.sender === 'assistant' && <Leaf className="spa-chat-avatar" aria-hidden="true" />}
              <Stack className="spa-chat-bubble">
                <Text as="p"><span className="spa-chat-sr-only">{message.sender === 'user' ? 'Bạn: ' : 'Trợ lý An Mộc: '}</span>
                  {message.sender === 'user' ? message.text : message.reply.text}</Text>
                {message.sender === 'assistant' && <>
                  {message.reply.services?.map(service => <article key={service.id} className="spa-chat-service">
                    <img src={serviceImage({ id: service.id, title: service.title, categoryLabel: service.categoryLabel, imageUrl: null })} alt="" width="56" height="56" loading="lazy" />
                    <Stack className="spa-chat-service-information">
                      <Text className="spa-chat-service-title">{service.title}</Text>
                      <Text>{service.price} · {service.duration} phút</Text>
                    </Stack>
                    <Stack className="spa-chat-actions">
                      <ChatLink action={{ kind: 'service', id: service.id }} onClick={follow} />
                      <ChatLink action={{ kind: 'booking', id: service.id }} onClick={follow} />
                    </Stack>
                  </article>)}
                  {message.reply.packages?.map(item => <article key={`package-${item.id}`} className="spa-chat-service">
                    <Stack className="spa-chat-service-information">
                      <Text className="spa-chat-service-title">{item.title}</Text>
                      <Text>{item.price} · {item.sessions} buổi{item.validityDays === null ? '' : ` · ${item.validityDays} ngày`}</Text>
                    </Stack>
                    <Stack className="spa-chat-actions">
                      <ChatLink action={{ kind: 'package', id: item.id }} onClick={follow} />
                    </Stack>
                  </article>)}
                  {(message.reply.actions || message.retry || message.reply.kind === 'outside' || message.reply.kind === 'handoff') && <Stack className="spa-chat-actions">
                    {message.reply.actions?.map((action, position) => <ChatLink key={position} action={action} onClick={follow} />)}
                    {message.retry && index === messages.length - 1 && <Button className="spa-chat-action" label="Thử lại"
                      isDisabled={pending} onClick={() => { if (message.retry) send(message.retry, true); }} />}
                    {(message.retry || message.reply.kind === 'outside' || message.reply.kind === 'handoff') && contactHref &&
                      <Button className="spa-chat-action" label="Liên hệ nhân viên" href={contactHref} />}
                    {(message.reply.kind === 'outside' || message.reply.kind === 'handoff') && !contactHref &&
                      <Button className="spa-chat-action" label="Câu hỏi thường gặp" href="/#ho-tro" onClick={follow} />}
                  </Stack>}
                </>}
                <time dateTime={message.time.toISOString()}>{displayTime.format(message.time)}</time>
              </Stack>
            </Stack>
          ))}
          {pending && <Stack className="spa-chat-message" role="status" aria-label="Đang trả lời...">
            <Leaf className="spa-chat-avatar" aria-hidden="true" />
            <Text className="spa-chat-bubble spa-chat-typing" aria-hidden="true"><i /><i /><i /></Text>
          </Stack>}
        </Stack>

        <footer className="spa-chat-footer">
          {chatbotAvailable && <form className="spa-chat-composer" onSubmit={event => { event.preventDefault(); if (!composing.current) send(draft); }}>
            <textarea ref={input} aria-label="Nhập câu hỏi của bạn" placeholder="Nhập câu hỏi của bạn..." rows={1} maxLength={maxChatLength}
              value={draft} enterKeyHint="send" onChange={event => chat.setDraft(event.currentTarget.value)}
              onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }}
              onKeyDown={event => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229 || composing.current) return;
                event.preventDefault();
                send(draft);
              }} />
            <Button className="spa-chat-send" type="submit" variant="primary" isIconOnly icon={<Send aria-hidden="true" />}
              label="Gửi tin nhắn" isDisabled={!draft.trim() || pending} />
          </form>}
          <Text as="p" className="spa-chat-disclaimer">Thông tin chỉ mang tính tham khảo. Không hỗ trợ tư vấn y khoa.</Text>
        </footer>
      </dialog>
    </>
  );
}
