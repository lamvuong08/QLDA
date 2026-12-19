import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { useAuth } from '../../context/AuthContext';
type LogoutButtonProps = { className?: string; icon?: ReactNode };

export function LogoutButton({ className = 'spa-button', icon }: LogoutButtonProps) {
  const { logout } = useAuth();
  const [pending, setPending] = useState(false), [failure, setFailure] = useState('');
  const busy = useRef(false);
  async function submit() {
    if (busy.current) return;
    busy.current = true; setPending(true); setFailure('');
    try { await logout(); window.location.replace('/dang-nhap'); }
    catch { setFailure('Chưa đăng xuất được khỏi máy chủ. Vui lòng kiểm tra kết nối rồi thử lại.'); }
    finally { busy.current = false; setPending(false); }
  }
  return (
    <>
      <Button className={className} icon={icon} label={pending ? 'Đang đăng xuất…' : 'Đăng xuất'} isDisabled={pending} onClick={submit} />
      {failure && <Text as="p" role="alert" className="account-form-error">{failure}</Text>}
    </>
  );
}
