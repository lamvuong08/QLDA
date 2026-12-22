import { useRef, useState } from 'react';
import { navigateCustomer } from '../features/chatbot/customerNavigation';

export function useFeatureNotice() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState('');

  function showUpcoming(feature: string) {
    setMessage(`${feature} sẽ được triển khai ở màn hình tiếp theo.`);
    dialogRef.current?.showModal();
  }

  return { dialogRef, message, showUpcoming, book: () => navigateCustomer('/dat-lich') };
}
