import { navigateCustomer } from '../features/chatbot/customerNavigation';
import type { ReactNode } from 'react';
import { Stack } from '@astryxdesign/core/Stack';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { CalendarPlus } from 'lucide-react';
import { CustomerLayout } from './CustomerLayout';
import { CustomerHeader } from '../components/CustomerHeader';

type Props = { title: string; mobileTitle?: string; subtitle: string; mobileSubtitle?: string; children: ReactNode; detail?: boolean; newBooking?: boolean };

export function AppointmentsLayout({ title, mobileTitle, subtitle, mobileSubtitle, children, detail = false, newBooking = false }: Props) {
  const book = () => navigateCustomer('/dat-lich');
  return <>
    <a className="skip-link" href="#main-content">Đến nội dung chính</a>
    <CustomerLayout className="appointments-layout" pageClassName={`appointments-page${detail ? ' appointment-detail-page' : ''}`} footer={{ onBook: book }}>
      <CustomerHeader activePage="appointments" onBook={book} />
      <Stack as="main" id="main-content" className="appointments-main">
        <Stack className="appointments-heading-row">
          <Stack className="appointments-heading">
            <Heading level={1} className="appointments-title"><Text className="appointments-desktop">{title}</Text><Text className="appointments-mobile">{mobileTitle ?? title}</Text></Heading>
            <Text as="p" className="appointments-subtitle"><Text className="appointments-desktop">{subtitle}</Text><Text className="appointments-mobile">{mobileSubtitle ?? subtitle}</Text></Text>
          </Stack>
          {newBooking && <Button className="spa-button appointments-new-booking" label="Đặt lịch mới" icon={<Icon icon={CalendarPlus} size="sm" />} href="/dat-lich" />}
        </Stack>
        {children}
      </Stack>
    </CustomerLayout>
  </>;
}
