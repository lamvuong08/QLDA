import { ProtectedRoute } from './ProtectedRoute';
import { ProfilePage } from '../../pages/ProfilePage';

export function ProfileGate() {
  return <ProtectedRoute>{user => <ProfilePage key={user.user_id} user={user} />}</ProtectedRoute>;
}
