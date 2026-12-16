import type { AdminAccount } from './accounts';

// Sample accounts from the A11 design. Not real users; replace with the admin account API when it is available.
export const demoAccounts: AdminAccount[] = [
  { id: 1, fullName: 'Nguyễn An', email: 'an@example.com', phone: '0900000000', role: 'CUSTOMER', active: true },
  { id: 2, fullName: 'Nhân viên mẫu', email: 'staff@example.com', phone: '0900000001', role: 'STAFF', active: true },
  { id: 3, fullName: 'Quản trị mẫu', email: 'admin@example.com', phone: '0900000002', role: 'ADMIN', active: true },
  { id: 4, fullName: 'Trần Thu Hà', email: 'ha@example.com', phone: '0900000003', role: 'STAFF', active: false },
  { id: 5, fullName: 'Lê Minh Khôi', email: 'khoi@example.com', phone: '0900000004', role: 'CUSTOMER', active: false },
];

/** The sample admin treated as signed in for this demo; used to block self-lockout. */
export const demoAdminId = 3;
