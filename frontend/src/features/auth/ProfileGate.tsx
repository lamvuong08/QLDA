import { useEffect } from 'react';
import { useDemoSession } from '../../context/DemoSessionContext';
import { ProfilePage } from '../../pages/ProfilePage';

export function ProfileGate() {
  const { profile } = useDemoSession();
  useEffect(() => {
    if (!profile) window.location.replace('/dang-nhap?next=%2Fho-so');
  }, [profile]);
  return profile ? <ProfilePage profile={profile} /> : null;
}
