import { useRef, useState } from 'react';

export function useFeatureNotice() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState('');

  function showUpcoming(feature: string) {
    setMessage(`${feature} sẽ được triển khai ở màn hình tiếp theo.`);
    dialogRef.current?.showModal();
  }

  return { dialogRef, message, showUpcoming, book: () => window.location.assign('/dat-lich') };
}
