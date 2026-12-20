import { ProtectedRoute } from './ProtectedRoute';
import { ProfilePage } from '../../pages/ProfilePage';
export function ProfileGate() { return <ProtectedRoute>{user => <ProfilePage user={user} />}</ProtectedRoute>; }
