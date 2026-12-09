import type { ReactNode } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { CustomerFooter } from '../components/CustomerFooter';
import type { CustomerFooterProps } from '../components/CustomerFooter';

type CustomerLayoutProps = { children: ReactNode; footer: CustomerFooterProps };

export function CustomerLayout({ children, footer }: CustomerLayoutProps) {
  return (
    <Stack className="customer-layout">
      <Stack className="home-page" id="trang-chu">{children}</Stack>
      <CustomerFooter {...footer} />
    </Stack>
  );
}
