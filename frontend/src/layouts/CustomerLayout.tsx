import type { MouseEvent, ReactNode } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { CustomerFooter } from '../components/CustomerFooter';
import type { CustomerFooterProps } from '../components/CustomerFooter';
import { ChatbotWidget } from '../features/chatbot/ChatbotWidget';
import { useChatbot } from '../features/chatbot/ChatbotSession';
import { followCustomerLocation, isCustomerPage } from '../features/chatbot/customerNavigation';

type CustomerLayoutProps = { children: ReactNode; footer: CustomerFooterProps; pageClassName?: string; className?: string; showChatbot?: boolean };

export function CustomerLayout({ children, footer, pageClassName = '', className = '', showChatbot = true }: CustomerLayoutProps) {
  const enabled = Boolean(useChatbot()) && showChatbot && isCustomerPage(window.location.pathname);

  function followLink(event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute('download')) return;
    if (followCustomerLocation(link.href)) event.preventDefault();
  }

  return (
    <Stack className={`customer-layout ${className}`.trim()} onClick={enabled ? followLink : undefined}>
      <Stack className={`home-page ${pageClassName}`.trim()} id="trang-chu">{children}</Stack>
      <CustomerFooter {...footer} />
      {enabled && <ChatbotWidget contact={footer.contact} />}
    </Stack>
  );
}
