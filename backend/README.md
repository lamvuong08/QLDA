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

Nếu MySQL local báo `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` sau khi khởi động lại, đặt `DB_SERVER_PUBLIC_KEY_PATH` trong `.env` (hoặc `.env.test` cho MySQL test) trỏ đến `public_key.pem` lấy từ thư mục dữ liệu của dịch vụ MySQL. Có thể dùng đường dẫn tuyệt đối hoặc tương đối từ `backend/`. Sau đó chạy lại `npm.cmd run db:check` và `npm.cmd run dev`.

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

QLDA-28 bao gồm đăng ký, đăng nhập, quên/reset/đổi mật khẩu, hồ sơ, JWT và RBAC.
JWT đã cấp chưa bị thu hồi khi đổi mật khẩu; role/status đọc lại DB. Xem giới hạn bảo mật trong tài liệu API.
SQL/ERD V3 mang nguyên bản từ QLDA-27 chưa merge vào develop lúc bắt đầu. QLDA-32 có bộ khung riêng chưa merge; cần đối chiếu wiring config/middleware khi tích hợp.

## Đồng bộ đăng ký QLDA-12

`POST /api/auth/register` yêu cầu `sdt`: chuẩn hóa +84 và dấu phân cách, kiểm tra `^0[35789][0-9]{8}$`, lưu 10 chữ số đầu 0. Đăng ký từ chối mật khẩu toàn khoảng trắng, giữ quy tắc tối thiểu 8 ký tự Unicode / tối đa 72 byte UTF-8. Schema SQL, bcrypt, xác thực tài khoản cũ và validation PATCH hồ sơ giữ nguyên. OpenAPI/Postman đã cập nhật; xem [hướng dẫn QLDA-12](../docs/04-testing/QLDA-12-huong-dan-setup-va-kiem-thu.md).

## QLDA-13 — cookie, CSRF và phân quyền

- Website login dùng X-Auth-Mode: cookie (Origin cũng chọn cookie mode); response chỉ có data.user, không trả JWT. Non-browser Bearer login giữ contract cũ. Cookie đăng nhập cộng Authorization hoặc chế độ xung đột trả 400 AMBIGUOUS_AUTH, không fallback credential khác.
- GET /api/auth/csrf yêu cầu đúng Origin, trả signed CSRF và cookie HttpOnly. Trước mọi write cookie-mode (kể cả register/login/logout), cần Origin khớp CORS_ORIGIN, JSON và X-CSRF-Token khớp cookie/HMAC/session binding.
- POST /api/auth/logout body {} xóa đúng hai cookie. GET /api/auth/workspaces/staff chỉ STAFF, /admin chỉ ADMIN. Danh tính được đọc từ DB.
- Cookie dev/test spa_access, spa_csrf; production __Host-spa_access, __Host-spa_csrf, Secure. Luôn HttpOnly/Strict/Path=/, không Domain. Access cookie hết hạn cùng JWT; CSRF 15 phút và xoay khi login. Không Remember Me, refresh token, blacklist hay schema mới.
- npm.cmd run test:auth; npm.cmd run start:test đọc .env.test và chặn DB chính. Hướng dẫn thực hành: [QLDA-13](../docs/04-testing/QLDA-13-huong-dan-setup-va-kiem-thu.md).

## QLDA-86 · Swagger UI, kiểm thử và log API

Trong VS Code, mở đúng thư mục `New folder (2)\QLDA`. Dùng `git rev-parse --show-toplevel`, `git branch --show-current` và `git status -sb` để kiểm tra repo và nhánh. Giữ cấu hình MySQL và tài khoản đã chuẩn bị ở QLDA-85.

1. Trong terminal Backend, chạy `npm.cmd ci` để cài tài nguyên Swagger UI theo lockfile. Chạy `npm.cmd run dev` với cấu hình local sẵn có hoặc `npm.cmd run start:test` với `.env.test` nếu dùng fixture. Mở **http://localhost:5000/api/docs** cho Backend thông thường hoặc **http://localhost:5001/api/docs** nếu Backend test dùng cổng 5001. Swagger UI có ở development/test; production trả 404 cho các đường dẫn này.

2. Trong Swagger UI, chọn bộ **Tài khoản và phân quyền** hoặc **Danh mục, dịch vụ và gói** ở đầu trang. Chọn `GET /api/services`, bấm **Try it out → Execute** và xem response 200. Thử `limit=101` để xem lỗi 400, hoặc mở `GET /api/packages/{id}` với ID không tồn tại để xem 404. UI chỉ bật thử GET. API ghi được mô tả đầy đủ trong tài liệu và dùng website hoặc Postman để gửi request theo Origin và CSRF thực tế.

3. Đăng nhập website bằng từng tài khoản CUSTOMER, STAFF, ADMIN đã tạo ở QLDA-85. Mở Swagger qua cùng hostname với website, rồi thử `GET /api/users/me` và hai endpoint workspace. Cookie HttpOnly do trình duyệt gửi. CUSTOMER nhận 403 ở cả hai workspace, STAFF nhận 200 ở staff và 403 ở admin, ADMIN nhận kết quả ngược lại. Chưa đăng nhập thì nhận 401. Nếu thử Bearer qua nút **Authorize**, lấy JWT từ Postman chạy luồng Bearer, dùng cửa sổ riêng không có cookie xác thực và nhập token tạm thời. Không trộn Bearer với cookie trong một request. `GET /api/auth/csrf` yêu cầu Origin frontend do trình duyệt tự gửi hoặc cấu hình từ Postman như trong collection.

4. Terminal Backend ghi một dòng JSON cho mỗi request hoàn tất. So khớp header `X-Request-ID` với `requestId` trong log khi thử 200, 400, 401, 403, 404, 429 hoặc 500. Các trường gồm thời điểm, method, mẫu route, status, thời gian xử lý, mức độ và mã lỗi khi có. `unmatched` dùng cho request chưa vào route chuẩn. Logger không lưu URL thô, query, headers, body, dữ liệu SQL hoặc stack. Log hiện chỉ xuất stdout, chưa có lưu file, xoay vòng hoặc thời hạn lưu. Khi chụp minh chứng, che token, cookie, mật khẩu và email thật.

5. Trong Workbench, ở chế độ test chạy `SELECT DATABASE();` sau khi chọn đúng schema `web_spa_test[_suffix]`. Có thể truy vấn `SELECT role, COUNT(*) FROM user GROUP BY role;` để kiểm tra vai trò của fixture. Giữ nguyên DB chính khi chạy kiểm thử hồi quy.

6. Tại Backend, dùng `npm.cmd run test:unit`, `npm.cmd run test:http`, `npm.cmd run test:integration` hoặc chạy gộp bằng `npm.cmd run test:coverage`. Integration và coverage cần `.env.test` trỏ tới MySQL test đúng như QLDA-85. Trong Postman Desktop, tái sử dụng collection Account nhóm 01/05/06/07 và Catalog nhóm 01–09. Chọn URL của Backend test, đặt `frontend_origin` đúng và dùng fixture riêng. Tham khảo cấu hình cookie, CSRF và Bearer ở [hướng dẫn QLDA-13](../docs/04-testing/QLDA-13-huong-dan-setup-va-kiem-thu.md).

7. Chụp trang Swagger, status và response lỗi, Request ID khớp log, kết quả test/coverage và Postman. Trước khi commit, chạy `git diff --stat`, `git diff --check` và `git status --short`. Dùng nguyên lệnh Create branch và Create commit của Jira. Push bằng `git push -u origin HEAD` và chọn PR base `develop`. Kiểm tra Files changed chỉ gồm QLDA-86.

| WBS | Kết quả nghiệm thu |
|---|---|
| 1.5.3.1 · 3 giờ | Dùng lại các ca tài khoản và phân quyền cho JWT, bcrypt, validation, quyền sở hữu, cookie, CSRF, reset và ba role. Unit 32/32, HTTP 30/30, MySQL Integration 35/35. |
| 1.5.3.6 · 2 giờ | Swagger UI mở được trong Chrome headless. Hai OpenAPI tương ứng 11 operation tài khoản và 6 operation catalog. HTTP test xác nhận CSP, tài nguyên local, production 404, log tương quan request và bảo vệ dữ liệu nhạy cảm. |

Kết quả chạy trên nền QLDA-85 `f56cef9` với thay đổi QLDA-86. Coverage Backend 99,86% dòng, 93,80% nhánh, 96,90% hàm. Newman 88 request, 348 assertion đạt. Frontend 79/79. Postman Desktop GUI và nhóm Postman tùy chọn chưa chạy trong lượt này. Phạm vi Swagger dựa trên các route có ở thời điểm nghiệm thu QLDA-86.

## QLDA-30 · API khung giờ và lịch hẹn

Xem [contract và hướng dẫn nghiệm thu QLDA-30](../docs/03-design/api/appointments-api.md) để chạy Swagger, Postman và MySQL Integration trên schema test.

## QLDA-22 API quản trị dịch vụ và gói liệu trình

`/api/admin/categories` (đọc), `/api/admin/services` và `/api/admin/packages` (GET danh sách/chi tiết gồm cả mục đã ẩn, POST thêm, PATCH sửa hoặc ẩn/hiện bằng `trang_thai`), chỉ ADMIN. Code `src/modules/catalog/catalog.admin.*.js`; không xóa cứng, không đổi schema, không sửa API catalog công khai. Gói đã có đơn không được đổi dịch vụ liên kết (`409 PACKAGE_IN_USE`). Xem [contract QLDA-22](../docs/03-design/api/QLDA-22-admin-catalog-api.md); test `tests/{unit,http,integration}/catalog-admin.test.js`.

## QLDA-89 API quản trị tài khoản

Module `src/modules/admin` cung cấp các endpoint sau cho vai trò `ADMIN`.

| Endpoint | Chức năng |
|---|---|
| `GET /api/admin/users` | Liệt kê, tìm kiếm, lọc theo vai trò hoặc trạng thái và phân trang |
| `GET /api/admin/users/:id` | Xem chi tiết tài khoản |
| `POST /api/admin/users` | Tạo tài khoản |
| `PATCH /api/admin/users/:id` | Sửa họ tên, số điện thoại, vai trò hoặc trạng thái khóa |

API dùng chung cơ chế xác thực và phân quyền, kiểm tra vai trò hiện tại từ DB và đặt `Cache-Control: no-store`. Yêu cầu `POST` và `PATCH` dùng cookie tuân theo quy tắc CSRF của QLDA-13. API chặn tự hạ quyền và tự khóa, đồng thời dùng transaction để giữ ít nhất một `ADMIN` đang hoạt động.

Các bộ test Unit, HTTP và Integration tương ứng ở `tests/{unit,http,integration}/admin-accounts.test.js`. Xem [contract QLDA-89](../docs/03-design/api/QLDA-89-admin-account-api.md).

## QLDA-51 Trạng thái thanh toán tại quầy và email xác nhận đơn mua gói

- `GET /api/orders` (STAFF/ADMIN): mọi đơn, lọc `trang_thai`, `user_id`, `tu_ngay`, `den_ngay`, phân trang. `GET /api/orders/:id` nay cho STAFF/ADMIN đọc mọi đơn; CUSTOMER vẫn chỉ đọc đơn của mình.
- `POST /api/orders/:id/confirm-payment` (QLDA-21, giữ nguyên quyền STAFF): sau khi transaction ghi thanh toán commit, đơn có gói được gửi email xác nhận (`src/modules/orders/orders.email.js`, `mailer.send`). Kết quả ở `data.email_xac_nhan`: `SENT`, `FAILED` (thanh toán vẫn được lưu), `DISABLED` (`MAIL_MODE=disabled`), `NOT_APPLICABLE` (đơn dịch vụ lẻ — xác nhận đặt lịch do QLDA-30 xếp vào `nhaclich`).
- Không đổi schema. Email gửi trực tiếp vì `nhaclich` gắn với lịch hẹn, đơn gói chưa có lịch. Xem `docs/03-design/api/orders.openapi.yaml`; test `tests/unit/orders-payment-email.test.js`, `tests/integration/counter-payment-email.test.js` (MySQL + SMTP loopback).

## QLDA-52 Tích hợp API đơn và theo dõi số buổi

- Mỗi mục `chi_tiet` của đơn (`GET /api/orders`, `/my`, `/:id`, lập đơn, thu tiền) trả thêm `ten_dich_vu`, `so_buoi_da_dung` (lịch `COMPLETED`), `so_buoi_da_dat` (`BOOKED`/`CHECKED_IN`/`IN_SERVICE`) và `so_buoi_con_lai` = tổng − đã dùng − đã đặt. Tính từ `lichhen`, không thêm cột; `CANCELLED`/`NO_SHOW` không tính.
- `GET /api/orders?search=` (STAFF/ADMIN): tìm theo mã đơn, tên, email, SĐT khách. `GET /api/orders/customers?search=&limit=` (STAFF/ADMIN): khách hàng đang hoạt động để quầy lập đơn.
- Frontend QLDA-44 (Staff bán gói/thu tiền) và QLDA-45 (khách xem đơn, số buổi) đã dùng API thật (`frontend/src/features/staff-orders/orders.api.ts`), bỏ dữ liệu minh họa.
- Test `tests/integration/order-sessions.test.js`.
