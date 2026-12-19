# QLDA-28 — Hướng dẫn thực hành trên Windows

Repo: `QLDA`. Mở chính thư mục có `frontend`, `backend`, `database`, `docs` trong VS Code.
Backend task này là JavaScript ES Modules, Node.js >=22, Express 5, MySQL V3. Không sửa Frontend.
Mọi lệnh dưới đây dùng PowerShell. `npm.cmd` tránh lỗi ExecutionPolicy chặn `npm.ps1`, không cần hạ chính sách bảo mật Windows.

## 1. Kiểm tra môi trường

Cài Node.js >=22, MySQL Server 8.0.16+, Workbench, Postman và Git nếu chưa có.
Trong VS Code chọn Terminal → New Terminal:

```powershell
node --version
npm.cmd --version
git --version
Get-Service -Name '*mysql*'
```

Node phải hiện v22 trở lên, npm hiện số phiên bản. MySQL service phải Running; tên thường là MySQL80.
Workbench là ứng dụng quản lý và vẽ ERD; MySQL Server mới là tiến trình thực sự lưu/truy vấn dữ liệu.
Nếu service dừng, mở Services của Windows và Start đúng MySQL Server đã cài. Không tạo lại server hoặc xóa datadir.
Mở Postman từ Start Menu. Không cần đăng nhập tài khoản Spa thật để test.

## 2. Khởi tạo Database phát triển bằng Workbench

1. Mở Workbench, chọn MySQL Connection đến Server local, nhập mật khẩu đã đặt khi cài Server.
2. File → Open SQL Script → chọn `database/schema/01_web_spa_v3_erd.sql` trong repo này.
3. Đọc đầu file: không có DROP, schema chính là `web_spa_v3`. Không chạy file SQL 11 bảng cũ.
4. Nếu schema V3 chưa có, chạy script bằng nút tia sét Execute All. Nếu đã có dữ liệu, kiểm tra cấu trúc trước; CREATE IF NOT EXISTS không nâng cấp một bảng cũ sai cấu trúc.
5. Refresh Schemas, mở `web_spa_v3` → Tables, xác minh 14 bảng bằng SQL sau.

```sql
SELECT VERSION();
SELECT TABLE_NAME FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'web_spa_v3' ORDER BY TABLE_NAME;
SHOW CREATE TABLE web_spa_v3.user;
SHOW CREATE TABLE web_spa_v3.hoso;
```

Kiểm tra UNIQUE email, UNIQUE hoso.user_id, role CUSTOMER/STAFF/ADMIN và các cột reset token.
Import SQL để vẽ ERD trong Workbench không đồng nghĩa đã chạy SQL trên MySQL Server.
SQL và ERD trong nhánh này được lấy nguyên bản từ nhánh QLDA-27; không có thay đổi schema.

## 3. Cài Backend

Từ thư mục gốc repo:

```powershell
cd backend
npm.cmd ci
Copy-Item .env.example .env
```

Chỉ copy nếu chưa có `.env`; không ghi đè file bạn đã cấu hình. `npm ci` cài đúng lockfile; chỉ dùng `npm install` khi chủ động thay dependency.
`package.json` khai báo lệnh chạy; `package-lock.json` chốt phiên bản. Không commit node_modules hoặc file .env.

## 4. Cấu hình `.env`

Mở `backend/.env` trong VS Code, điền DB_USER, DB_PASSWORD, JWT_SECRET.

| Biến | Cách điền |
|---|---|
| NODE_ENV | `development` khi làm local; `production` khi triển khai thật |
| PORT | `5000`, cổng API; dùng cổng khác nếu đã có ứng dụng chiếm |
| DB_HOST / DB_PORT | `127.0.0.1` / `3306` cho MySQL local thông thường |
| DB_USER | User MySQL được cấp quyền vào V3; không phải email đăng nhập Spa |
| DB_PASSWORD | Mật khẩu của user MySQL đã chọn, bạn tự điền trên máy |
| DB_NAME | `web_spa_v3` cho phát triển, schema test riêng khi kiểm thử |
| JWT_SECRET | Chuỗi ngẫu nhiên ít nhất 32 ký tự, giữ kín |
| JWT_EXPIRES_IN | `1h`: token sống 1 giờ; có thể dùng đơn vị s/m/h/d |
| CORS_ORIGIN | Origin Frontend được phép đọc response, mặc định `http://localhost:5173` |
| FRONTEND_URL | Gốc URL Frontend để tạo liên kết `/reset-password?token=...` |
| RESET_TOKEN_EXPIRES_MINUTES | `15`, thời hạn reset token |
| MAIL_MODE | `disabled` khi chưa có SMTP; forgot-password sẽ trả 503. `smtp` để gửi thư |
| SMTP_HOST / SMTP_PORT | Địa chỉ/cổng SMTP: ví dụ loopback `127.0.0.1:1025` cho hộp thư local |
| SMTP_USER / SMTP_PASSWORD | Chỉ cần nếu SMTP yêu cầu đăng nhập |
| MAIL_FROM | Địa chỉ người gửi khi dùng SMTP, ví dụ `spa@example.test` ở local |

Tạo JWT secret trên máy bằng lệnh sau rồi tự chép output vào `.env`:

```powershell
node -p "require('node:crypto').randomBytes(48).toString('hex')"
```

Không gửi output/secret, mật khẩu MySQL hoặc file .env vào chat/Git. Những biến SMTP được để trống khi MAIL_MODE=disabled.
Production yêu cầu SMTP và FRONTEND_URL HTTPS. Không dùng secret của bộ unit test cho server.

## 5. Kiểm tra DB và chạy Backend

```powershell
npm.cmd run db:check
npm.cmd run dev
```

Lệnh đầu đọc cấu trúc, không đổi dữ liệu. Kết quả mong đợi: đúng tên schema, MySQL version, table_count=14, account_tables=OK.
Lệnh thứ hai giữ Terminal chạy để server tiếp nhận request. Output minh họa:

```text
Backend: http://localhost:5000 | MySQL đã kết nối
```

Gọi `GET http://localhost:5000/api/health` bằng browser/Postman, mong đợi 200 và `data.status=ok`.
Startup đã kiểm tra user/hoso trước khi listen. Health là liveness, không kiểm tra lại DB mỗi request.
Ctrl+C để dừng. Sau khi thay .env hãy dừng và chạy lại; không dựa vào watch để nạp lại cấu hình.

## 6. Import và hiểu Postman

1. Mở Workspace trong Postman → Import.
2. Chọn `tests/postman/Account_API.postman_collection.json` từ gốc repo.
3. Import `tests/postman/Local.postman_environment.json`.
4. Chọn Environment **QLDA28 Local** ở bộ chọn môi trường.
5. Mở Environment, kiểm tra `base_url=http://localhost:5000`. Đổi cổng nếu đã sửa PORT.
6. Mở Collection **QLDA-28 Account API** → **01 Main flow**.

Collection là bộ request/test; Environment lưu biến theo môi trường. `base_url` là địa chỉ Backend, `access_token` là JWT nhận khi đăng nhập.
Params là tham số URL; Authorization cấu hình xác thực; Headers chứa metadata; Body → raw → JSON chứa dữ liệu request.
Scripts có Pre-request (trước gửi) và Post-response/Tests (sau phản hồi). Một số phiên bản gọi tab này là Tests.
Test Results cho biết assertion PASS/FAIL; HTTP status nằm cạnh thời gian/kích thước response.
Các biến password/token dùng giá trị local/secret; không chia sẻ hoặc export giá trị đã điền.

## 7. Test đăng ký

Mở **01 Register unique customer**:

1. Method POST, URL `{{base_url}}/api/auth/register`.
2. Body → raw → JSON đã có email, password, ho_ten, sdt mẫu.
3. Nhấn Send. Pre-request tự sinh email duy nhất và đặt mật khẩu thử nghiệm.
4. Mong đợi HTTP 201: đã tạo tài khoản mới, `success=true`, role CUSTOMER, trang_thai=1.
5. Xem Test Results: kiểm tra status, cấu trúc và không lộ trường bí mật.
6. Chạy **02 Duplicate email** ngay sau đó để giữ cùng email, mong đợi 409.

Trong Workbench, thay email mẫu bằng email vừa sinh. Chỉ hiển thị kiểm tra boolean, không chụp hash thật:

```sql
SELECT user_id, email, role, trang_thai,
       (password_hash LIKE '$2%') AS has_bcrypt_hash
FROM web_spa_v3.user
WHERE email = 'EMAIL_THU_NGHIEM_VUA_TAO';
```

Kiểm tra has_bcrypt_hash=1 chỉ là dấu hiệu định dạng; test tự động còn kiểm tra hash xác minh được mật khẩu.
Frontend xác nhận lại mật khẩu tại giao diện; API không nhận trường confirm_password. sdt là tùy chọn, nếu có phải 9–15 chữ số, có thể bắt đầu `+`.
Chính sách triển khai: mật khẩu >=8 ký tự Unicode, <=72 byte UTF-8, không trim mật khẩu. Cần nhóm xác nhận chính sách trước release.

## 8. Test đăng nhập

Chạy **05 Login**, mong đợi 200. Script lưu `data.access_token` vào biến `access_token` của Environment.
Bearer token nghĩa là client gửi `Authorization: Bearer <token>` trong request cần đăng nhập.
Các request hồ sơ đã dùng `{{access_token}}` tự động. Nếu nhập tay, Authorization → Bearer Token → dán giá trị local, không chụp màn hình token.
Nếu 401, kiểm tra email/password từ cùng lần đăng ký và trạng thái tài khoản.

## 9. Test xác thực và hồ sơ

Chạy **07 My profile** → 200, `hoso=null` là hợp lệ nếu chưa nhập hồ sơ.
Chạy **08 Missing token**, **09 Invalid token** → 401.
Chạy **10 Update account and profile** → 200, tạo hoso khi cần và cập nhật cả hai bảng trong transaction.
Chạy **11 Prevent privilege change** → 400: đây là input trái phép, không phải kiểm tra quyền ADMIN.

```sql
SELECT u.user_id, u.email, u.ho_ten, h.ngay_sinh, h.gioi_tinh
FROM web_spa_v3.user u LEFT JOIN web_spa_v3.hoso h ON h.user_id=u.user_id
WHERE u.email='EMAIL_THU_NGHIEM_VUA_TAO';
```

Không gửi user_id từ client để chọn người khác. API luôn lấy id từ JWT đã xác thực. Không đưa ghi chú sức khỏe vào ảnh/log.
Để test hết hạn thủ công, tạm đặt JWT_EXPIRES_IN=1s ở local, restart, login, đợi >1 giây rồi gọi me: 401. Trả về 1h và restart sau đó.

## 10. Test phân quyền

401: chưa xác thực được. 403: đã xác thực nhưng vai trò không được phép.
Task này chưa có nghiệp vụ admin cần endpoint riêng, nên không tạo route debug công khai chỉ để lấy 403.
`test:http` và `test:integration` tự gắn `/test/admin` vào app test, kiểm tra CUSTOMER/STAFF=403, ADMIN=200, đổi role/khóa tài khoản có hiệu lực với JWT đã cấp.
Route này không tồn tại trên server chạy bình thường, kể cả NODE_ENV=test nếu không có hàm testRoutes được tiêm bởi test.

Để dùng fixture ba vai trò trên Postman, chuẩn bị DB test theo bước 14, đặt TEST_ACCOUNT_PASSWORD trong `.env.test`, chạy:

```powershell
npm.cmd run fixtures:test
```

Script chỉ chấp nhận NODE_ENV=test, schema `web_spa_test[_suffix]`; không tạo admin mặc định trên DB phát triển.
Chạy API trỏ vào chính DB test bằng cấu hình .env riêng trên phiên local, rồi nhóm **02 Authorization** với fixture_password bạn tự đặt trong Environment.
Nhóm này kiểm tra role trả về và hồ sơ của từng tài khoản; kiểm tra từ chối quyền 403 nằm trong test tự động.
Không cần tạo route mới ở module dịch vụ/đơn hàng thuộc task khác.

## 11. Quên, đặt lại và đổi mật khẩu

Đổi mật khẩu có sẵn trong Main flow: sai mật khẩu hiện tại →401; đổi đúng →200; mật khẩu cũ →401; login mật khẩu mới →200 và lưu token mới.
Quên/reset cần SMTP thật hoặc hộp thư local như Mailpit. Ví dụ nếu máy có Docker:

```powershell
docker run --rm --name qlda28-mailpit -p 127.0.0.1:1025:1025 -p 127.0.0.1:8025:8025 axllent/mailpit
```

Giữ Terminal này chạy. Cấu hình .env: MAIL_MODE=smtp, SMTP_HOST=127.0.0.1, SMTP_PORT=1025, MAIL_FROM=spa@example.test; SMTP_USER/PASSWORD trống. Restart Backend.
Không có Docker thì dùng bản Mailpit local hoặc SMTP thử nghiệm của nhóm; không cần đổi code.
Tham khảo [hướng dẫn Docker chính thức của Mailpit](https://mailpit.axllent.org/docs/install/docker/).
Mở `http://localhost:8025` để xem thư thử nghiệm, không phải route Backend.

1. Sau Main flow, chạy nhóm **03 Forgot Password**.
2. Response 200 chỉ xác nhận tiếp nhận yêu cầu, không khẳng định email đã gửi; email không tồn tại cũng có cùng response.
3. Mở hộp thư local, lấy token trong liên kết reset. Dán vào giá trị local `reset_token` của Postman. Không lấy reset_token_hash trong DB để thay cho token.
4. Chạy nhóm **04 Reset Password**: lần đầu 200, dùng lại token 400, login mật khẩu mới 200.
5. Thử mật khẩu cũ: 401. Token mặc định hết hạn sau 15 phút. Test tự động kiểm tra hết hạn mà không cần chờ 15 phút.
6. Nếu SMTP chưa bật, forgot trả 503. Nếu SMTP lỗi chuyển phát, response vẫn trung tính, token chưa gửi được sẽ bị xóa; kiểm tra hộp thư/SMTP thay vì kết luận đã gửi.

Không có Frontend reset trong task này: có thể copy token từ thư vào Postman mà không cần mở liên kết.

## 12. Collection Runner

Send chạy một request. Runner chạy nhiều request theo thứ tự và tổng hợp assertion.
Chọn Run collection / Run folder / biểu tượng chạy (tùy phiên bản), **chỉ chọn 01 Main flow**, Environment QLDA28 Local, Iterations=1, Run.
Mong đợi 18 request và 59 assertion đạt. Mỗi lần Main flow chạy sẽ sinh email mới, nên có thể chạy lại; request duplicate dùng lại đúng email vừa sinh.
Không chọn tất cả nhóm ngay: nhóm 02 cần fixture_password và DB test; nhóm 03/04 cần SMTP và token từ thư.
Chạy lặp quá nhiều có thể chạm rate limit 15 phút; chờ hoặc restart server local rồi thử lại. Không bỏ rate limit production để demo.
Xem request FAIL, status/body và assertion tương ứng; sửa dữ liệu/cấu hình rồi chạy lại nhóm cần thiết. Export kết quả nếu Postman hỗ trợ; che token/password trước khi chia sẻ.

## 13. Unit Test và HTTP component test

Unit test kiểm tra logic nhỏ; mock Database nghĩa là thay truy vấn thật bằng đối tượng thử nghiệm có hành vi điều khiển được.
`tests/unit/account.test.js` dùng repository/email mock và thuật toán password/JWT thật. Không cần MySQL để chạy.
`tests/http/account.test.js` dùng Supertest gọi app thật nhưng repository trong bộ nhớ; không gọi đây là integration MySQL.

```powershell
npm.cmd run test:unit
npm.cmd run test:http
npm.cmd test
node --test tests/unit/account.test.js
```

File `.test.js` là code gửi đầu vào rồi dùng assertion so sánh kết quả. PASS là đạt assertion, FAIL xem tên bài và stack trace, không sửa test chỉ để làm xanh.
Node test runner dùng `tests`, `pass`, `fail`, `suites`; không dùng nhãn Test Suites của Jest. Không cài Jest trùng chức năng.

## 14. Integration Test với MySQL thật

Integration test đi qua HTTP → middleware → service → repository → MySQL test; SMTP loopback được tự dựng trong tiến trình test.

```powershell
Copy-Item .env.test.example .env.test
```

Chỉ copy nếu chưa có file. Điền NODE_ENV=test, DB_NAME=web_spa_test, DB_USER/DB_PASSWORD của user MySQL dành cho test, JWT_SECRET mới.
DB_PORT thông thường 3306. Cổng 3307 trong báo cáo là MySQL tạm của phiên kiểm thử Codex, không tự động có trên máy sau phiên này.
Tài khoản MySQL test phải có quyền tạo schema test (hoặc nhờ người quản trị tạo trước) và thao tác 14 bảng trong đó. Nên giới hạn quyền vào schema test.

```powershell
npm.cmd run db:test:setup
npm.cmd run test:integration
```

Script giữ nguyên file V3, thay mọi định danh schema trong bản sao ở bộ nhớ; CREATE/USE đều trỏ vào test. Từ chối NODE_ENV khác test hoặc tên schema không đúng `web_spa_test[_suffix]`.
Không dùng TRUNCATE, DROP hoặc tắt khóa ngoại. Sau test chỉ xóa các user/hoso trong namespace ngẫu nhiên của chính lần chạy; không xóa dữ liệu khác.
Fixture tạo qua script fixtures:test được giữ cho kiểm thử thủ công; integration fixtures được dọn tự động, pool/SMTP đóng sau test.
Nếu hook setup thất bại, các bài có thể hiện cancelled: chưa chạy, không được ghi PASS. Không đổi DB_NAME sang DB chính để thử sửa lỗi.

## 15. Coverage

```powershell
npm.cmd run test:coverage
```

Cần DB test đúng cấu hình, vì lệnh này chạy unit + HTTP + integration.
Coverage là mức mã nguồn được thực thi: Lines=dòng, Branches=nhánh điều kiện, Functions=hàm; Statements là câu lệnh (bộ báo cáo Node này không xuất cột Statements riêng).
Lệnh chỉ tính `src/**/*.js` đã được nạp trong test. `server.js` là entrypoint chạy thật, không nằm trong coverage này.
Đọc cột uncovered lines và tỷ lệ branches; coverage cao không bảo đảm mọi nghiệp vụ đúng. Config lỗi, SMTP nhà cung cấp thật và shutdown vẫn cần kiểm tra bổ sung.
Hiện báo cáo dạng bảng Terminal, không tự sinh HTML. Có thể lưu output bằng `npm.cmd run test:coverage > coverage-local.txt`; không commit báo cáo có secret.

## 16. Xử lý lỗi

| Triệu chứng | Kiểm tra và xử lý |
|---|---|
| npm không được nhận diện | `node --version`, cài Node, đóng/mở lại VS Code để nạp PATH |
| npm.ps1 bị chặn | Dùng `npm.cmd`, không cần Set-ExecutionPolicy |
| Node không tương thích | `node --version`, dùng >=22; mở lại Terminal sau cài |
| Cannot find module | `pwd` phải là backend, chạy npm.cmd ci |
| npm install/ci thất bại | Đọc mã lỗi; kiểm tra registry/mạng và quyền thư mục cache. Có thể `npm.cmd ci --cache .local-test/npm-cache` |
| EADDRINUSE / port in use | Kiểm tra ứng dụng chiếm PORT, dừng đúng ứng dụng của mình hoặc đổi PORT và base_url |
| ECONNREFUSED / Postman Could not send | Kiểm tra server đang chạy, host/cổng; với MySQL kiểm tra service và DB_PORT |
| Access denied for user | Kiểm tra DB_USER/PASSWORD và quyền schema trong Workbench; không dán password vào chat |
| Unknown database | Kiểm tra DB_NAME, chạy đúng schema script ở Workbench/test setup |
| Table does not exist | SHOW TABLES, đúng V3 chưa; không dùng script cũ |
| JWT secret missing/config invalid | Điền JWT_SECRET >=32 ký tự, kiểm tra tên biến, restart |
| Invalid/expired token, 401 | Login lại, kiểm tra Environment/token, tài khoản hoạt động và thời hạn |
| 400 | So Body với OpenAPI, bỏ trường cấm, kiểm tra email/ngày/giới tính/password |
| 403 | Role hiện tại không thuộc danh sách authorize; không sửa role bằng request hồ sơ |
| 404 | Kiểm tra path và method; /test/admin không có trên app chạy bình thường |
| 409 | Email đã dùng, chạy lại request Register đầu tiên để sinh email mới |
| 429 | Vượt hạn IP, đợi 15 phút; không chạy Runner lặp vô hạn |
| 500 | Kiểm tra kết nối DB bằng db:check, schema/NOT NULL; lỗi nội bộ bị ẩn có chủ đích |
| 503 forgot-password | MAIL_MODE đang disabled, cấu hình SMTP rồi restart |
| Chưa chọn Environment | Chọn QLDA28 Local; URL không còn hiện biến chưa được giải |
| Biến không cập nhật | Xem Post-response script/Test Results, phải login 200; kiểm tra đang xem đúng Environment |
| DB test chưa khởi tạo | Cấu hình .env.test và chạy db:test:setup; kiểm tra quyền CREATE |
| SMTP chưa có thư | Kiểm tra MAIL_MODE, host/cổng/from, hộp thư local; response 200 không chứng minh delivery |
| Test process treo | Kiểm tra test đã đóng pool/server/SMTP trong after; Ctrl+C nếu cần, xem tài nguyên còn mở; dự án dùng Node test, không dùng Jest |

## 17. Minh chứng và thứ tự demo

Tạo thư mục `docs/04-testing/evidence/QLDA-28/` khi bạn chụp ảnh thật, không dùng ảnh dựng làm kết quả.
Thứ tự demo: Backend/DB check → Register 201 → Login 200 → Me/Update → thiếu token 401 → automated RBAC 403/200 → reset qua SMTP → Runner → unit/integration/coverage.
Chụp Backend chạy, db:check, register/login response đã che JWT, me, 401, terminal test 403, SELECT boolean hash, Runner, unit/integration và coverage.
Không chụp request chứa password, Authorization/token, reset link, file .env hoặc ghi chú sức khỏe. Che/cắt những vùng đó trước khi bàn giao.
Sau khi test xong làm theo [hướng dẫn Git/Jira](QLDA-28-handover.md).
