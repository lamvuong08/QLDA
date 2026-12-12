# Backend — API tài khoản QLDA-28

## QLDA-29 catalog công khai

Đã bổ sung GET /api/categories, /api/services, /api/packages và detail /:id trong cùng app/pool. Không thêm dependency, không thay schema. [Contract](../docs/03-design/api/service-catalog-api.md), [thực hành và Git](../docs/04-testing/QLDA-29-huong-dan-setup-va-kiem-thu.md), [test report](../docs/04-testing/QLDA-29-test-report.md). Giá DECIMAL trả string. Lệnh riêng: npm.cmd run test:catalog và npm.cmd run test:catalog:integration. Code QLDA-29 nằm ngay trong repo hiện tại, dựa trên nền QLDA-28. Người dùng tự tạo nhánh, commit/push; chưa tự merge.

Node.js >=22, Express 5, JavaScript ES Modules, mysql2/promise, Zod, bcryptjs, JWT HS256, Nodemailer, Helmet và express-rate-limit. Kiểm thử bằng Node test runner và Supertest.

## Bắt đầu

Từ thư mục gốc repo, mở PowerShell:

```powershell
cd backend
npm.cmd ci
Copy-Item .env.example .env
```

Chỉ copy nếu chưa có .env. Điền DB_USER, DB_PASSWORD, JWT_SECRET. Khởi tạo V3 bằng Workbench nếu chưa có schema, rồi:

```powershell
npm.cmd run db:check
npm.cmd run dev
```

Mặc định http://localhost:5000, GET /api/health. MAIL_MODE=disabled trả503 cho forgot-password. Không commit .env.

## Tài liệu

- [Thực hành Windows/MySQL/Postman từng bước](../docs/04-testing/QLDA-28-practice-guide.md).
- [API và giới hạn bảo mật](../docs/03-design/api/QLDA-28-account-api.md).
- [OpenAPI3](../docs/03-design/api/account.openapi.json).
- [Test case](../docs/04-testing/test-cases/QLDA-28-account-test-cases.md).
- [Báo cáo thực tế](../docs/04-testing/reports/QLDA-28-test-report.md).
- [Danh sách file và bàn giao Git/Jira](../docs/04-testing/QLDA-28-handover.md).
- [Postman Collection](../tests/postman/Account_API.postman_collection.json) và [Environment](../tests/postman/Local.postman_environment.json).

## Luồng mã nguồn

server.js kiểm tra cấu hình/DB, listen và shutdown. app.js ghép middleware/route và hỗ trợ tiêm repository để test.
config chứa môi trường và pool. modules/auth tách routes/controller/service/validation/repository. middlewares dùng lại cho các module sau.
services/mail.service.js gửi SMTP; utils xử lý JWT/password/response. Không log thông tin sức khỏe hoặc secret.

Pool và session MySQL dùng +07:00 theo V3. SQL bind giá trị, cột cập nhật lấy từ allowlist trong code.

## Kiểm thử

```powershell
npm.cmd test
npm.cmd run test:unit
npm.cmd run test:http
npm.cmd run db:test:setup
npm.cmd run test:integration
npm.cmd run test:coverage
```

Unit/HTTP không cần MySQL. Setup/integration/coverage cần .env.test và DB test riêng, xem hướng dẫn.
`npm.cmd run fixtures:test` chỉ tạo/cập nhật ba fixture trong DB test, cần TEST_ACCOUNT_PASSWORD tự cấu hình, không in mật khẩu.
`node scripts/build-account-artifacts.js` sinh lại OpenAPI/Postman. Khi đổi contract phải sửa generator, sinh lại và kiểm tra artifacts.

## Phạm vi và tích hợp

Đăng ký, đăng nhập, quên/reset/đổi mật khẩu, hồ sơ, JWT và RBAC. Không quản trị tài khoản hoặc API module khác, không sửa Frontend.
JWT đã cấp chưa bị thu hồi khi đổi mật khẩu; role/status đọc lại DB. Xem giới hạn bảo mật trong tài liệu API.
SQL/ERD V3 mang nguyên bản từ QLDA-27 chưa merge vào develop lúc bắt đầu. QLDA-32 có bộ khung riêng chưa merge; cần đối chiếu wiring config/middleware khi tích hợp.

## Đồng bộ đăng ký QLDA-12

`POST /api/auth/register` yêu cầu `sdt`: chuẩn hóa +84 và dấu phân cách, kiểm tra `^0[35789][0-9]{8}$`, lưu 10 chữ số đầu 0. Đăng ký từ chối mật khẩu toàn khoảng trắng, giữ quy tắc tối thiểu 8 ký tự Unicode / tối đa 72 byte UTF-8. Schema SQL, bcrypt, xác thực tài khoản cũ và validation PATCH hồ sơ giữ nguyên. OpenAPI/Postman đã cập nhật; xem [hướng dẫn QLDA-12](../docs/04-testing/QLDA-12-huong-dan-setup-va-kiem-thu.md).

## QLDA-13 — cookie, CSRF và phân quyền

- Website login dùng X-Auth-Mode: cookie (Origin cũng chọn cookie mode); response chỉ có data.user, không trả JWT. Non-browser Bearer login giữ contract cũ. Cookie đăng nhập cộng Authorization hoặc chế độ xung đột trả 400 AMBIGUOUS_AUTH, không fallback credential khác.
- GET /api/auth/csrf yêu cầu đúng Origin, trả signed CSRF và cookie HttpOnly. Trước mọi write cookie-mode (kể cả register/login/logout), cần Origin khớp CORS_ORIGIN, JSON và X-CSRF-Token khớp cookie/HMAC/session binding.
- POST /api/auth/logout body {} xóa đúng hai cookie. GET /api/auth/workspaces/staff chỉ STAFF, /admin chỉ ADMIN; danh tính từ DB, không có dashboard/API quản trị user mới.
- Cookie dev/test spa_access, spa_csrf; production __Host-spa_access, __Host-spa_csrf, Secure. Luôn HttpOnly/Strict/Path=/, không Domain. Access cookie hết hạn cùng JWT; CSRF 15 phút và xoay khi login. Không Remember Me, refresh token, blacklist hay schema mới.
- npm.cmd run test:auth; npm.cmd run start:test đọc .env.test và chặn DB chính. Hướng dẫn thực hành: [QLDA-13](../docs/04-testing/QLDA-13-huong-dan-setup-va-kiem-thu.md).

## QLDA-89 API quản trị tài khoản

`/api/admin/users` (GET danh sách/lọc/phân trang, GET `/:id`, POST tạo, PATCH sửa tên/SĐT, vai trò, khóa/mở khóa), chỉ ADMIN. Module `src/modules/admin`, chỉ dùng lại `authenticate`/`authorize`/chính sách mật khẩu của QLDA-28, không sửa module auth và không đổi schema. Chặn tự hạ quyền/tự khóa và luôn giữ ít nhất 1 ADMIN hoạt động (khóa transaction). Không xóa cứng. Xem [contract QLDA-89](../docs/03-design/api/QLDA-89-admin-account-api.md); test: `tests/{unit,http,integration}/admin-accounts.test.js`.
