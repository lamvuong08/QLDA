import type { ReactNode } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { CustomerFooter } from '../components/CustomerFooter';
import type { CustomerFooterProps } from '../components/CustomerFooter';

type CustomerLayoutProps = { children: ReactNode; footer: CustomerFooterProps; pageClassName?: string; className?: string };

export function CustomerLayout({ children, footer, pageClassName = '', className = '' }: CustomerLayoutProps) {
  return (
    <Stack className={`customer-layout ${className}`.trim()}>
      <Stack className={`home-page ${pageClassName}`.trim()} id="trang-chu">{children}</Stack>
      <CustomerFooter {...footer} />
    </Stack>
  );
}
