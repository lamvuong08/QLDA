# QLDA-13 — hướng dẫn chạy, kiểm thử và bàn giao

## 1. Đúng thư mục, đúng nền

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA"
git rev-parse --show-toplevel
git branch --show-current
git status
```

Khi triển khai, nền là develop tại 1df92b0, đã merge QLDA-12 qua PR #8 và có commit 907674c trong lịch sử. Theo chỉ dẫn cuối của người dùng, code QLDA-13 được làm chưa commit tại đây; chưa tạo branch, stage, commit, push, merge/rebase hay cập nhật Jira. Không dùng folder API test.

## 2. Chạy bình thường với tài khoản thật đã đăng ký

MySQL Server phải chạy (Workbench chỉ là công cụ quản lý):

```powershell
Get-Service MySQL80
```

Terminal 1:

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA\backend"
npm.cmd run db:check
npm.cmd run dev
```

Giữ .env đang có, không copy đè. Cấu hình đã xác minh: DB_NAME=web_spa_v3, PORT=5000, CORS_ORIGIN=http://localhost:5173. JWT_EXPIRES_IN hiện có là 1d và không bị thay đổi; ví dụ trong repo mặc định 1h chỉ là ví dụ, không phải thay đổi Remember Me.

Terminal 2:

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA\frontend"
npm.cmd run dev
```

Dependencies đã có tại thời điểm bàn giao. Nếu máy mới hoặc thiếu module thì npm.cmd ci đúng từng thư mục. Không cần tạo lại 14 bảng hoặc import lại database.

Mở **http://localhost:5173/dang-nhap**. API base URL frontend là http://localhost:5000/api, lấy từ VITE_API_BASE_URL hoặc fallback cùng URL. Dùng cùng hostname localhost cho FE/API, không trộn localhost với 127.0.0.1. Nếu .env.local từng chỉ sang server test thì đổi lại đúng URL hoặc dùng terminal/frontend bình thường; restart Vite sau khi đổi cấu hình.

Dùng email/password tài khoản bạn đã tạo ở QLDA-12 trong web_spa_v3. Tài khoản này là CUSTOMER và sẽ về /ho-so. Sai thông tin không mở phiên demo. Quên/đổi mật khẩu trên UI chưa tích hợp trong QLDA-13.

## 3. Luồng xác thực thật

1. Mở trang: AuthProvider gọi GET /api/users/me với cookie để khôi phục danh tính.
2. Trước POST login, API client gọi GET /api/auth/csrf và nhận signed CSRF.
3. POST /api/auth/login body {email,password}, có X-Auth-Mode: cookie, X-CSRF-Token và cookie tự gửi.
4. Backend kiểm tra exact Origin, CSRF, validation, bcrypt và trạng thái DB; tạo JWT rồi chỉ đặt vào cookie HttpOnly.
5. JSON cookie login chỉ có data.user, không access_token/token_type. Frontend không lưu JWT vào localStorage/sessionStorage.
6. GET me xác nhận lại danh tính; AuthProvider cập nhật state rồi điều hướng theo role.
7. Native link/F5 tải lại trang sẽ khôi phục bằng cookie; không dùng dữ liệu demo cũ để cấp quyền.

Cookie dev/test: spa_access và spa_csrf, cả hai HttpOnly/SameSite=Strict/Path=/, không Domain. Cookie access hết hạn cùng JWT. CSRF 15 phút, xoay từ anonymous sang token gắn JWT khi login; trước mỗi write client bootstrap lại token hợp cookie hiện tại, không tự retry POST.

Cookie production: __Host-spa_access và __Host-spa_csrf, thêm Secure; CORS_ORIGIN/FRONTEND_URL phải HTTPS. FE/API cần cùng site cho SameSite Strict. Không hạ Secure hoặc mở CORS * để sửa lỗi triển khai. Khi deploy thực tế cần HTTPS và cấu hình host phù hợp; lần kiểm thử local không phải triển khai HTTPS production.

## 4. Kiểm thử ba vai trò an toàn

**Tài khoản fixture trong DB test không nằm trong web_spa_v3.** Không tạo fixture ở DB test rồi dùng backend chính 5000 để login và kết luận API lỗi. Có hai chế độ rõ ràng:

| Chế độ | Backend | Database | Tài khoản |
|---|---|---|---|
| Chạy dự án bình thường | npm.cmd run dev, cổng 5000 | web_spa_v3 | Tài khoản đăng ký thật |
| Kiểm thử ba vai trò | npm.cmd run start:test, ví dụ cổng 5001 | web_spa_test_qlda13 | Fixtures riêng |

Để thử role, dừng terminal backend/frontend bình thường rồi dùng các terminal test bên dưới. Nên dùng cửa sổ Incognito/profile browser riêng: cookie localhost không phân biệt port, nên không nên thử hai backend khác JWT secret trong cùng profile cùng lúc.

Tại backend, chỉ copy khi chưa có:

```powershell
if (-not (Test-Path -LiteralPath '.env.test')) {
    Copy-Item -LiteralPath '.env.test.example' -Destination '.env.test'
}
```

Điền .env.test riêng trên máy (thay các phần trong dấu <>):

```env
NODE_ENV=test
PORT=5001
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=web_spa_test_qlda13
DB_USER=root
DB_PASSWORD=<mật khẩu MySQL local của bạn>
JWT_SECRET=<secret ngẫu nhiên riêng ít nhất 32 ký tự>
JWT_EXPIRES_IN=1h
CORS_ORIGIN=http://localhost:5173
FRONTEND_URL=http://localhost:5173
MAIL_MODE=disabled
SMTP_PORT=1025
TEST_ACCOUNT_PASSWORD=<mật khẩu riêng cho ba tài khoản test>
```

Mật khẩu test ít nhất 8 ký tự, không toàn khoảng trắng, tối đa 72 byte UTF-8. Không đưa .env.test lên Git. Tạo JWT secret test bằng node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))" rồi giữ riêng. Không dùng lại secret production. Nếu đã đặt NODE_ENV/DB_NAME ở terminal thì mở terminal mới hoặc kiểm tra các biến đó, vì process env ưu tiên hơn dotenv.

```powershell
npm.cmd run db:test:setup
npm.cmd run fixtures:test
npm.cmd run start:test
```

start:test đọc .env.test và từ chối DB chính/chế độ không phải test trước khi kết nối. Startup phải in `Backend TEST: http://localhost:5001 | schema web_spa_test_qlda13`. db:check đọc .env bình thường, không phải lệnh kiểm tra .env.test; xem đúng startup/schema test và Workbench để kiểm tra chế độ test.

Trong terminal frontend test mới:

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA\frontend"
$env:VITE_API_BASE_URL = 'http://localhost:5001/api'
npm.cmd run dev
```

Biến trên chỉ dành cho terminal/process test, không sửa .env thật. Nếu PORT/CORS trong .env.test khác ví dụ, dùng đúng port/origin tương ứng. Không sửa frontend để cấp quyền theo email.

Ba email do fixtures:test tạo, password là TEST_ACCOUNT_PASSWORD bạn vừa điền:

| Vai trò | Email test | Trang đích | Kiểm tra trái quyền |
|---|---|---|---|
| CUSTOMER | qlda28-fixture-customer@example.test | /ho-so | /nhan-vien và /quan-tri bị từ chối |
| STAFF | qlda28-fixture-staff@example.test | /nhan-vien | /quan-tri bị từ chối |
| ADMIN | qlda28-fixture-admin@example.test | /quan-tri | /nhan-vien bị từ chối |

Tên qlda28-fixture được giữ để tái sử dụng script/collection cũ. Đây là record test có bcrypt/role trong MySQL test, không phải tài khoản hardcode trong frontend. Đăng xuất giữa mỗi vai trò. ADMIN không mặc định kế thừa STAFF.

Sau khi thử, Ctrl+C hai server test. Mở terminal/frontend bình thường để biến override không còn, chạy lại backend dev với web_spa_v3 và frontend API 5000. Không copy .env.test đè .env.

## 5. Hồ sơ, menu và đặt lịch

- /ho-so hiển thị chính tài khoản từ GET me, cho cả ba role; các trường tạm thời disabled/chỉ đọc. Không có chức năng lưu giả.
- Header “Tài khoản” dẫn tới trang đích theo role. Các trang vai trò chỉ hiển thị danh tính/role/logout và link đã có; chưa có quản trị user hay thống kê giả.
- /dat-lich/xac-nhan có thể prefill tên/email/phone CUSTOMER thật, không ghi đè draft hoặc dữ liệu người dùng đã sửa.
- Danh mục/booking UI vẫn giữ dữ liệu nghiệp vụ mock chưa tích hợp. QLDA-13 không tạo lịch thật, đơn hàng, thanh toán hay thay đổi schema.

## 6. Kiểm tra Cookie và Network

Chrome/Edge F12 → Network → Fetch/XHR, bật Preserve log vì login có chuyển trang.

Mong đợi: GET users/me (401 khi chưa login là bình thường) → GET auth/csrf → POST auth/login 200 → GET users/me 200. OPTIONS có thể xuất hiện do CORS; không phải một login dư.

Request login: JSON chỉ email/password, X-Auth-Mode cookie, X-CSRF-Token. Origin do browser tự gửi. Response JSON chỉ data.user; không có JWT. Không chụp payload chứa mật khẩu thật.

Application → Cookies → localhost: kiểm tra tên, HttpOnly, SameSite, Path và Expires/Max-Age. Local HTTP không có Secure là cấu hình development; production mới bắt buộc Secure với __Host- prefix. Che cột Value khi chụp vì chứa credential, kể cả test.

Application → Local Storage/Session Storage: không có JWT/password/role dùng để xác thực. Dữ liệu draft/booking mock còn theo task trước là dữ liệu nghiệp vụ, không cấp quyền. Key demo profile cũ bị loại bỏ.

401: token hết hạn/không hợp lệ/tài khoản bị khóa hoặc chưa login. 403 ở workspace: không đúng role. 403 CSRF_*: yêu cầu bảo vệ phiên không hợp lệ. 403 không mặc định đăng xuất tài khoản. Khi backend mất kết nối lúc restore, trang báo chưa kiểm tra được phiên và có Thử lại, không mở hồ sơ demo.

## 7. Đăng xuất và giới hạn stateless

Nhấn Đăng xuất ở hồ sơ/khu vực vai trò. Client lấy CSRF gắn phiên hiện tại rồi POST /api/auth/logout, JSON {}. Backend xóa hai cookie cùng Path/flags. GET me sau đó 401, mở lại URL bảo vệ sẽ về login.

Nếu logout lỗi kết nối, UI báo chưa đăng xuất được; không giả vờ thành công. Khi JWT đã hết hạn, vẫn có thể bootstrap CSRF phù hợp để xóa cookie hỏng/hết hạn.

Logout không thu hồi được token đã bị sao chép trước đó. Bản copy vẫn có thể dùng đến exp, trừ khi tài khoản đã bị khóa/xóa hoặc không còn quyền theo DB. Không có refresh, blacklist/session table hay Remember Me trong task này. Không tăng JWT_EXPIRES_IN trong .env để né lỗi hết phiên.

## 8. Kiểm tra dữ liệu Workbench

Đối chiếu DB theo chế độ đang chạy. Ví dụ kiểm tra role fixtures (không SELECT hash/token):

```sql
SELECT user_id, email, ho_ten, sdt, role, trang_thai
FROM web_spa_test_qlda13.`user`
WHERE email IN (
  'qlda28-fixture-customer@example.test',
  'qlda28-fixture-staff@example.test',
  'qlda28-fixture-admin@example.test'
);
```

Backend đọc role/status hiện tại từ DB cho mỗi request có xác thực, không chỉ đọc role trong JWT. Các ca khóa/đổi role được integration suite làm trên record ngẫu nhiên riêng và khôi phục/dọn sau test. Không chỉnh role/khóa tài khoản thật chỉ để làm minh chứng.

## 9. Postman — dùng collection cũ

File import/cập nhật: `tests/postman/Account_API.postman_collection.json`. Giữ environment hiện có, không import trùng environment để mất biến catalog.

Đặt base_url theo server đang chạy (5000 bình thường, 5001 test). frontend_origin là http://localhost:5173, đã có collection variable mặc định; nếu environment cũng có cùng tên thì phải đúng origin vì nó được ưu tiên. Với role groups, điền fixture_password riêng trong environment local, cùng password .env.test.

- **01 Main flow**: 18 request Bearer cũ.
- **05 QLDA-12 Registration validation**: 12 request hồi quy đăng ký.
- **06 QLDA-13 Cookie roles - test fixtures**: 27 request, ba subgroup CUSTOMER/STAFF/ADMIN.
- **07 QLDA-13 Cookie CSRF defenses - test fixtures**: 9 request phủ login/logout CSRF, Origin và credential xung đột.

Trước Bearer groups, mở Cookies của localhost trong Postman và xóa cookie spa_access/spa_csrf hoặc dùng cookie jar riêng. Cookie login và Authorization cùng request cố ý bị trả 400; không sửa backend thành fallback token. Cookie requests trong collection là No Auth, có Origin/X-Auth-Mode/CSRF; Postman cookie jar nhận Set-Cookie tự động.

Chạy group 06/07 đúng thứ tự cả subgroup, không nhảy vào logout mà chưa bootstrap. Login xoay CSRF, nên phải lấy lại bằng request “Refresh session-bound CSRF” trước logout. 400/401/403 trong các ca âm là PASS khi assertions đúng. Không dùng “Fix auth” để đổi các ca từ chối quyền thành thành công.

Cửa sổ rate limit login mặc định 10/IP/15 phút, register 20. Test server dùng cùng limiter thật; các lần chạy trước cũng tính. Nếu 429, chờ hoặc restart backend test local rồi chạy lại phần cần thiết. Không Run toàn bộ optional SMTP/reset groups khi chưa chuẩn bị mail/token.

CLI tùy chọn, từ root QLDA, khi .env.test/fixture/server test đã sẵn sàng: có thể dùng npm exec/newman với environment local riêng chứa base_url/frontend_origin/fixture_password. Không đưa password vào command line, file export/report thô hoặc Git. Lần Codex đã chạy 66 request/276 assertion trên DB test riêng; GUI Postman của người dùng chưa được thao tác.

## 10. Chạy test tự động

Frontend:

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA\frontend"
npm.cmd test
npm.cmd run test:auth
npm.cmd run test:register
node --experimental-strip-types --test tests/authentication.test.mjs
npm.cmd run build
```

Backend:

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA\backend"
npm.cmd test
npm.cmd run test:auth
node --test tests/http/cookie-auth.test.js
```

Unit/HTTP dùng repository trong bộ nhớ. Integration cần .env.test đúng schema riêng như mục 4:

```powershell
npm.cmd run db:test:setup
npm.cmd run test:integration
npm.cmd run test:coverage
```

Không trỏ DB_NAME test sang web_spa_v3. Suite random prefix, dọn đúng fixture và đóng pool; catalog seed còn trong DB test theo thiết kế cũ. test:coverage đã gồm unit/HTTP/integration, không cộng trùng số lần chạy. Xem tổng pass/fail và tên assertion; chạy lại file lỗi trước. Dự án chưa có script lint, không có kết quả lint giả.

File mới: frontend/tests/authentication.test.mjs; backend/tests/unit/cookie-session.test.js, tests/unit/test-server.test.js, tests/http/cookie-auth.test.js, tests/integration/cookie-auth.test.js. Các test cũ tiếp tục chạy; hai test demo storage đã được thay vì module demo bị xóa, xem giải thích trong report.

## 11. Lỗi thường gặp

| Hiện tượng | Kiểm tra / xử lý |
|---|---|
| Sai folder hoặc Cannot find module | Xem repo root/package.json, npm.cmd ci ở đúng backend/frontend |
| Backend/MySQL không chạy | Get-Service MySQL80, db:check cho chế độ chính, startup start:test cho chế độ test |
| Access denied / ECONNREFUSED / Unknown database | Đối chiếu user/password/host/port/schema trong đúng env, không chia sẻ secret |
| Port in use | Dừng đúng terminal cũ, không kill mọi node; giữ port khớp API URL/CORS |
| Login 401 dù password test đúng | Kiểm tra fixture nằm DB test nhưng API có đang chạy DB chính không |
| CSRF_ORIGIN | Dùng cùng localhost, đúng frontend port, Origin đúng CORS_ORIGIN, không wildcard |
| CSRF_INVALID | Bootstrap CSRF lại sau login/expiry; chạy collection đúng thứ tự; không tự replay POST trong source |
| 415 JSON_REQUIRED | Body raw JSON và Content-Type application/json, logout gửi {} |
| AMBIGUOUS_AUTH | Xóa Authorization trong cookie mode hoặc xóa cookie jar trước Bearer mode; không gửi cả hai |
| COOKIE_MODE_REQUIRED | Website có Origin phải dùng cookie, không yêu cầu JWT body |
| Cookie không được gửi | Kiểm tra credentials include, hostname/site, Path/SameSite/Secure; HTTP local khác HTTPS production |
| Restore lỗi/mạng/500 | Kiểm tra API, chọn Thử lại, không dùng demo để vượt qua |
| Trang từ chối quyền / API 403 | Xem role DB thật; ADMIN không phải STAFF |
| Browser không đọc được cookie bằng JS | Đúng hành vi HttpOnly; xem metadata trong Application, không hạ HttpOnly |
| Logout xong Bearer copy còn dùng được | Giới hạn stateless đã ghi; chưa có blacklist/refresh/session table |
| Test guard từ chối | NODE_ENV phải test, DB_NAME phải web_spa_test[_suffix]; mở terminal mới nếu biến env đang ghi đè |
| Build có cảnh báo 500kB | Build vẫn thành công; chưa tối ưu bundle ngoài scope |

## 12. Minh chứng và giới hạn

Ảnh tự động trong `.local-test/QLDA-13-*.png`, số liệu an toàn tại `docs/04-testing/reports/QLDA-13-results.json`. Báo cáo: [test report](QLDA-13-test-report.md); danh sách ca: [test cases](QLDA-13-test-cases.md).

Ảnh nên chụp: login đúng/sai; profile thật; STAFF/ADMIN landing; trang từ chối quyền; Network bootstrap/login/me/logout; cookie flags đã che Value; Workbench role không có hash; Postman Test Results; tổng FE/BE/integration/build; mobile. Nếu cần commit ảnh, nhóm có thể dùng docs/04-testing/evidence/QLDA-13 sau khi kiểm tra dữ liệu; không stage cả .local-test.

Chrome đã kiểm thử viewport emulation, không phải điện thoại vật lý. Production preview đã chạy login thật với API test HTTP; chưa phải triển khai HTTPS production. Thuộc tính Secure/__Host- của cookie production được test ở unit, không tuyên bố đã kiểm thử TLS deployment. Lỗi offline được tạo có kiểm soát trong harness. Những ca clock/tamper/expiry có unit/HTTP/integration tương ứng, không báo chúng là thao tác thủ công GUI.

## 13. Tự tạo branch và commit/push sau khi nghiệm thu

Code vẫn chưa commit ở develop như người dùng yêu cầu. QLDA-12 đã merge nên nền phù hợp cho QLDA-13 là develop đã xác minh. Không cần tạo từ branch QLDA-12 cũ hoặc mang lại các task nền.

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA"
git branch --show-current
git status
git diff --check
```

Khi bạn đã test xong, lấy nguyên văn Create branch QLDA-13 từ Jira rồi chạy ngay ở nền hiện tại, trước khi commit. Branch mới sẽ mang các file chưa commit. Tài liệu chưa có lệnh Jira chính thức nên không tự đặt tên branch hoặc message. Không commit trực tiếp lên develop.

Danh sách stage cụ thể (chỉ chạy sau khi tự tạo đúng branch):

```powershell
git add -- backend/.env.example
git add -- backend/.env.test.example
git add -- backend/README.md
git add -- backend/package.json
git add -- backend/scripts/build-account-artifacts.js backend/scripts/test-fixtures.js backend/scripts/start-test-server.js
git add -- backend/src/app.js backend/src/config/env.js backend/src/middlewares/authenticate.js
git add -- backend/src/modules/auth/auth.controller.js backend/src/modules/auth/auth.routes.js backend/src/services/cookie-session.js
git add -- docs/03-design/api/QLDA-28-account-api.md docs/03-design/api/account.openapi.json
git add -- frontend/README.md
git add -- frontend/package.json
git add -- frontend/src/App.tsx frontend/src/components/CustomerHeader.tsx frontend/src/features/auth/ProfileGate.tsx
git add -- frontend/src/features/auth/auth.api.ts frontend/src/features/auth/registration.ts frontend/src/features/auth/validation.ts
git add -- frontend/src/layouts/AccountLayout.tsx frontend/src/main.tsx frontend/src/pages/BookingConfirmationPage.tsx
git add -- frontend/src/pages/LoginPage.tsx frontend/src/pages/ProfilePage.tsx frontend/src/pages/RegisterPage.tsx
git add -- frontend/src/services/apiClient.ts frontend/src/context/AuthContext.tsx frontend/src/features/auth/LogoutButton.tsx
git add -- frontend/src/features/auth/ProtectedRoute.tsx frontend/src/features/auth/auth.session.ts frontend/src/features/auth/authorization.ts
git add -- frontend/src/pages/RoleHomePage.tsx
git add -- frontend/tests/account.test.mjs frontend/tests/api-client.test.mjs frontend/tests/registration.test.mjs
git add -- frontend/tests/authentication.test.mjs
git add -- tests/postman/Account_API.postman_collection.json
git add -- backend/tests/http/cookie-auth.test.js backend/tests/integration/cookie-auth.test.js backend/tests/unit/cookie-session.test.js
git add -- backend/tests/unit/test-server.test.js
git add -- docs/04-testing/QLDA-13-huong-dan-setup-va-kiem-thu.md docs/04-testing/QLDA-13-test-cases.md docs/04-testing/QLDA-13-test-report.md
git add -- docs/04-testing/reports/QLDA-13-results.json
git add -u -- frontend/src/context/DemoSessionContext.tsx frontend/src/features/auth/demoSession.ts
```

Sau đó:

```powershell
git diff --cached --check
git diff --cached --stat
git status
```

Kiểm tra không có .env/.env.test/.env.local, node_modules, dist, .local-test, raw token/report. Commit bằng đúng lệnh Create commit Jira. Push `git push -u origin` kèm đúng tên branch Jira; không force push. Mình không tự thực hiện các thao tác này.

PR dự kiến base develop, compare QLDA-13, kiểm tra Files changed thật trước khi tạo; không tự merge. Nội dung mẫu:

> Trang login trước đây chỉ mở phiên demo. QLDA-13 nối API tài khoản hiện có với JWT HttpOnly cookie, signed CSRF gắn phiên, restore/logout và guard ba role độc lập. Website không nhận/lưu JWT trong JSON/Web Storage; Bearer client vẫn tương thích, cookie+Authorization bị từ chối. Tái sử dụng UI và DB V3; profile chỉ đọc, hai role landing không có dashboard giả. Kiểm thử và giới hạn chi tiết trong docs/04-testing/QLDA-13-test-report.md. QLDA-12 đã ở develop; diff PR cần chỉ chứa thay đổi QLDA-13.

Jira: người dùng tự kiểm tra Development branch/commit/PR sau push, đính kèm report/ảnh và comment:

> Đã tích hợp đăng nhập thật, cookie HttpOnly, CSRF login/logout, khôi phục phiên và phân quyền CUSTOMER/STAFF/ADMIN. Có hồi quy đăng ký/catalog/booking UI, integration DB riêng, Postman/Newman và Chrome development/production preview. Hồ sơ tạm chỉ đọc; logout stateless chưa thu hồi JWT copy. Nhờ review theo test report và hướng dẫn kèm theo.

Không tự chuyển Done, thay estimate, ghi worklog hoặc tính lại công việc API QLDA-28/UI QLDA-42.
