# QLDA-12 — hướng dẫn setup, thực hành và kiểm thử

## 1. Đúng thư mục và đúng nhánh

Mở Terminal PowerShell trong VS Code:

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA"
git rev-parse --show-toplevel
git branch --show-current
git status
```

Khi bàn giao code, nhánh vẫn là `QLDA-29-tạo-api-dịch-vụ-goi`, nền `242b900`. Người dùng đã chốt làm code ở đây, tự tạo QLDA-12 sau khi xong. Chưa có branch/commit QLDA-12, chưa stage/commit/push/merge. Không làm trong folder API test.

Nhánh QLDA-29 hiện chứa QLDA-28, QLDA-29 và UI đã pull từ develop. Tạo branch mới tại đây sẽ giữ các file chưa commit và kế thừa lịch sử đó. GitHub chỉ nhận thay đổi khi bạn push; tạo nhánh/commit local không cập nhật GitHub. Không checkout sang nhánh nền khác trong khi chuẩn bị bàn giao.

## 2. Kiểm tra MySQL đang có

Mở Workbench → connection hiện có `Local instance MySQL80` → SQL Editor. Không import lại hoặc tạo lại DB chính. Chạy:

```sql
SELECT VERSION();
SELECT COUNT(*) AS table_count
FROM information_schema.tables
WHERE table_schema = 'web_spa_v3';
SHOW COLUMNS FROM web_spa_v3.`user`;
SHOW COLUMNS FROM web_spa_v3.hoso;
```

DB chính cần có 14 bảng. API đăng ký tạo `user`; `hoso` có thể chưa có row, được tạo khi API cập nhật hồ sơ cần dùng. Không tự tạo hoso từ frontend.

## 3. Terminal 1 — chạy backend

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA\backend"
```

Giữ file `.env` hiện tại. Cấu hình đã kiểm tra: `DB_NAME=web_spa_v3`, `PORT=5000`, `CORS_ORIGIN=http://localhost:5173`. Không thay DB password/JWT nếu vẫn hoạt động. Chỉ cài lại nếu dependencies thiếu:

```powershell
npm.cmd ci
```

Sau đó:

```powershell
npm.cmd run db:check
npm.cmd run dev
```

Mong đợi `Backend: http://localhost:5000 | MySQL đã kết nối`. Mở `http://localhost:5000/api/health`, cần `success: true`. Health không thay db:check vì health chỉ xác nhận HTTP app hoạt động. Đăng ký không cần SMTP.

## 4. Terminal 2 — chạy frontend

```powershell
cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA\frontend"
npm.cmd ci
```

Chỉ copy cấu hình khi chưa có file local:

```powershell
if (-not (Test-Path -LiteralPath '.env.local')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env.local'
}
```

Xem `.env.local`, chỉ cần:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Nếu đã có `.env` với cấu hình API thì đối chiếu trước khi thêm `.env.local` vì Vite ưu tiên file local. Không đưa DB password/JWT/SMTP secret vào frontend. API client có fallback cùng URL trên; cấu hình sai chuỗi rỗng không dùng fallback và sẽ báo lỗi.

```powershell
npm.cmd run dev
```

Mở **http://localhost:5173/dang-ky**. Script cố định `localhost:5173` và strictPort, không tự nhảy sang port khác. Dùng đúng hostname `localhost` để khớp CORS; `127.0.0.1:5173` là origin khác. Giữ cả hai terminal chạy: Vite phục vụ website, Express xử lý API/MySQL. Sau khi đổi biến VITE, khởi động lại Vite.

## 5. Đăng ký trên website

1. Nhập họ tên `QLDA12 Manual Test`.
2. Email mới, ví dụ `qlda12-manual-001@example.test`; lần sau đổi số.
3. Điện thoại `+84 (901) 234-567`.
4. Mật khẩu thử `TestPassword123!`.
5. Xác nhận đúng nguyên văn.
6. Nhấn **Đăng ký**. Nút đổi thành “Đang đăng ký…”, input disabled, nút Astryx có `aria-disabled=true` và chặn click. Enter liên tiếp cũng không gửi request đồng thời.
7. Response 201 mới hiện thông báo thành công, sau khoảng 1,2 giây sang `/dang-nhap?registered=success`. Có link Tiếp tục đăng nhập dự phòng.

Tài khoản được lưu thật. Trang login vẫn là demo trong development, không xác thực tài khoản vừa tạo. Không nhập mật khẩu thật vào login demo. Đăng ký không cấp JWT, không tự mở phiên demo và không lưu/chuyển mật khẩu sang login. Demo login/hồ sơ bị khóa trong bản production, chờ QLDA-13.

Mapping:

| Form | Request body | MySQL |
|---|---|---|
| fullName | ho_ten, trim, 1–100 ký tự | user.ho_ten |
| email | email, trim/lowercase, tối đa 254 | user.email UNIQUE |
| phone | sdt, bỏ khoảng trắng/ngoặc/chấm/gạch nối, +84 → 0 | user.sdt |
| password | password, giữ nguyên | bcrypt cost 12 → user.password_hash |
| confirmPassword | Chỉ đối chiếu ở FE, không gửi | Không có cột |
| Không có trường role/status | Server tự quyết định | CUSTOMER / 1 |

Điện thoại cần 10 chữ số, đầu 03/05/07/08/09 sau chuẩn hóa. Đây là kiểm tra cú pháp, không xác minh số được cấp hay quyền sở hữu; không OTP và không UNIQUE số điện thoại. Mật khẩu tối thiểu 8 Unicode code point, tối đa 72 byte UTF-8. Không trim, không cắt hoặc chuẩn hóa Unicode của mật khẩu.

## 6. Kiểm tra bằng Developer Tools

F12 → Network → Fetch/XHR → bật Preserve log vì có redirect → đăng ký email mới → chọn request `register`:

- Request URL: `http://localhost:5000/api/auth/register` (không `/api/api`).
- Method: POST. Status: 201 hoặc mã lỗi phù hợp.
- Payload: đúng 4 trường `email`, `ho_ten`, `sdt`, `password`. Không role/trang_thai/confirmPassword.
- Response: `success`, `data`, `message`; không password_hash/reset token.
- OPTIONS 204 có thể xuất hiện trước POST do CORS, không phải request đăng ký thứ hai.
- Không có POST: xem lỗi form/Console. Có POST 400: validation backend. Bị CORS: đối chiếu Origin và Access-Control-Allow-Origin. Kết nối từ chối/timeout: kiểm tra backend. HTTP 500: lỗi server/DB, giao diện không đưa chi tiết SQL ra ngoài.

Payload chứa mật khẩu thử. Không chụp/chia sẻ payload với mật khẩu thật; che password khi lưu minh chứng.

## 7. Xác minh MySQL Workbench

Đổi đúng email vừa tạo, chỉ SELECT tài khoản thử:

```sql
SELECT user_id, email, ho_ten, sdt, role, trang_thai,
       LEFT(password_hash, 7) IN ('$2a$12$', '$2b$12$') AS bcrypt_cost12_format
FROM web_spa_v3.`user`
WHERE email = 'qlda12-manual-001@example.test';
```

Mong đợi một row, sdt `0901234567`, role CUSTOMER, trạng thái 1. Cột boolean chỉ kiểm tra định dạng; không chứng minh hash đúng bằng độ dài/tiền tố. Integration test dùng bcrypt compare mật khẩu chính xác, mật khẩu sai và bản trim để xác minh thật. Không chụp toàn bộ hash, không `SELECT *` tài khoản thật.

## 8. Thử trường hợp thất bại

- Email đã dùng: 409, lỗi email; tên/email/điện thoại giữ lại, hai ô mật khẩu xóa sau lỗi từ API.
- Email sai, thiếu tên/điện thoại, số `0201234567`, mật khẩu ngắn, toàn khoảng trắng hoặc xác nhận lệch: lỗi tại trường, chưa gửi request.
- 72 chữ `a` hợp lệ; 73 chữ `a` bị từ chối. 24 chữ `ắ` là 72 byte; 25 chữ `ắ` là 75 byte. Không đánh đồng 72 byte với 72 ký tự.
- Click/Enter nhiều lần khi loading: một POST.
- Dừng backend bằng Ctrl+C ở Terminal 1 rồi submit: thông báo kết nối, không giả thành công. Chạy lại `npm.cmd run dev` để tiếp tục.
- Timeout 12 giây: báo chưa xác nhận kết quả vì tài khoản có thể đã được server tạo; không tự retry POST. Kiểm tra email thử trong DB trước khi gửi lại.
- 429: chờ hết cửa sổ rate limit. Khi thử local có thể restart tiến trình backend vì limiter hiện lưu trong bộ nhớ. Không lặp hàng loạt request trên môi trường dùng chung.

Các ca chi tiết nằm ở [test cases](QLDA-12-test-cases.md). Thử responsive trong DevTools device toolbar: desktop 1440, tablet 768, mobile 390; cuộn xuống xem lỗi và nút.

## 9. Postman

Dùng Postman desktop đã có. Collection nằm tại:

```text
tests/postman/Account_API.postman_collection.json
```

1. Mở workspace cũ và Account API collection.
2. Nếu bản cũ chưa có folder **05 QLDA-12 Registration validation**, import file trên và chọn cập nhật/thay bản cũ; không tạo collection trùng nếu Postman cho lựa chọn. Nếu UI không cho thay, sao lưu cấu hình rồi thay collection cũ trong workspace test.
3. Giữ environment hiện có `QLDA28 Local`, bao gồm biến catalog từ QLDA-29. Không cần import lại environment.
4. Xem `base_url=http://localhost:5000`, không thêm `/api` vì URL request đã có prefix.
5. Chạy **01 Main flow** đúng thứ tự nếu cần hồi quy toàn bộ tài khoản, 18 request.
6. Chạy riêng **05 QLDA-12 Registration validation**, 12 request độc lập, email GUID mới cho mỗi request. Không cần token.
7. Mỗi request: Body → raw JSON → Send → status/Response → Test Results. 400/409 ở ca lỗi dự kiến là kết quả đúng, không dùng AI “Fix auth” để biến ca âm thành ca thành công.
8. Các nhóm 02/03/04 cần fixtures/SMTP/reset token; không Run toàn bộ collection tùy tiện.

API mặc định giới hạn 20 đăng ký/IP/15 phút. Chạy main và group 05 một lần dùng 17 lượt đăng ký; những lần thử trước đó cũng được tính. Nếu 429, chờ hoặc restart backend local rồi chạy lại nhóm cần kiểm tra.

CLI tùy chọn từ thư mục QLDA (tải Newman theo yêu cầu npm, không sửa package.json):

```powershell
npm.cmd exec --yes --package=newman -- newman run tests/postman/Account_API.postman_collection.json --environment tests/postman/Local.postman_environment.json --env-var base_url=http://localhost:5000 --folder "01 Main flow" --folder "05 QLDA-12 Registration validation"
```

Trong lần kiểm thử của Codex, cùng collection đã chạy bằng Newman với API test 5006/schema test, 30 request và 107 assertion PASS. Đây không phải thao tác trực tiếp trong GUI Postman của bạn.

## 10. Unit test và test HTTP

Frontend, mở terminal tại frontend:

```powershell
npm.cmd test
npm.cmd run test:register
node --experimental-strip-types --test tests/registration.test.mjs
```

File: `tests/registration.test.mjs`, `tests/api-client.test.mjs`; hồi quy sẵn có `tests/account.test.mjs`, booking/catalog test. Dùng Node test runner cho validation/service/flow, không cài Jest/Vitest/React DOM test framework. Browser testing kiểm tra hành vi DOM thực tế riêng.

Backend, terminal tại backend:

```powershell
npm.cmd test
npm.cmd run test:unit
npm.cmd run test:http
node --test tests/http/account.test.js
```

Unit/HTTP không dùng MySQL thật, repository trong bộ nhớ. Đọc tổng `tests`, `pass`, `fail`, tìm tên test và dòng assertion khi fail. Sau khi sửa, chạy lại file lỗi trước, rồi test liên quan. Những script trên có thật trong package.json.

## 11. Integration test trên database riêng

Không chạy suite này lên `web_spa_v3`. Dùng terminal mới tại backend, giữ terminal backend development riêng.

```powershell
if (-not (Test-Path -LiteralPath '.env.test')) {
    Copy-Item -LiteralPath '.env.test.example' -Destination '.env.test'
}
```

Mở `.env.test` và điền local, không đưa lên Git:

```env
NODE_ENV=test
PORT=5001
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=web_spa_test_qlda12
DB_USER=root
DB_PASSWORD=<điền riêng trên máy>
JWT_SECRET=<secret ngẫu nhiên ít nhất 32 ký tự, chỉ cho test>
JWT_EXPIRES_IN=1h
CORS_ORIGIN=http://localhost:5173
FRONTEND_URL=http://localhost:5173
MAIL_MODE=disabled
SMTP_PORT=1025
```

Hai giá trị trong dấu `<...>` phải thay trước khi chạy. Tạo secret test bằng `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`, không chia sẻ output. Không ghi đè `.env` thật. Nếu terminal đã có DB_NAME/NODE_ENV từ trước, các biến đó được ưu tiên hơn dotenv: kiểm tra hoặc mở terminal mới. Guard từ chối mọi schema ngoài `web_spa_test[_suffix]` và yêu cầu NODE_ENV=test.

```powershell
npm.cmd run db:test:setup
npm.cmd run test:integration
npm.cmd run test:coverage
```

Setup dùng schema V3 nguyên bản, đổi tên database test, không DROP. Suite tạo fixture email ngẫu nhiên, dọn đúng row của suite và đóng pool. Test catalog giữ seed catalog mẫu trong DB test, dọn các tài nguyên hidden tạo riêng. Account suite dùng SMTP loopback của test; không gửi mail ra ngoài. Không cần chạy `fixtures:test` cho suite này. `test:coverage` đã gồm unit + HTTP + integration, không cộng lại thành số test độc lập mới.

QLDA-29 có trên nền đang dùng nên catalog regression đã chạy. Không cần merge thêm nhánh nào để chạy test.

## 12. Build và hồi quy

Tại frontend:

```powershell
npm.cmd test
npm.cmd run build
```

Build kiểm tra TypeScript rồi tạo dist. Dự án chưa có script lint, không chạy `npm run lint` giả định. Cảnh báo bundle trên 500 kB đã có trong kết quả build; build vẫn thành công. Không mở rộng tối ưu bundle ngoài task.

Kiểm tra lại login/hồ sơ demo trong development và xác nhận đặt lịch; các test validation/booking cũ phải tiếp tục PASS. Nếu xem production:

```powershell
npm.cmd run preview -- --port 5174 --strictPort
```

Mở `http://127.0.0.1:5174/dang-nhap`: demo login bị khóa, `/ho-so` không nhận dữ liệu demo cũ làm xác thực. Đây là chủ ý đến QLDA-13.

## 13. Xử lý lỗi

| Thông báo / hiện tượng | Nguyên nhân thường gặp | Kiểm tra và cách xử lý |
|---|---|---|
| Frontend không khởi chạy | Sai thư mục, thiếu dependencies | Xem package.json, chạy npm.cmd ci trong frontend |
| Backend không khởi chạy | Env/DB chưa hợp lệ | db:check, kiểm tra tên khóa env, không chia sẻ secret |
| Cannot find module | Chưa cài deps hoặc thiếu file | Chạy npm.cmd ci đúng backend/frontend, xem đường dẫn trong lỗi |
| Port already in use | 5000/5173 đã được dùng | Dừng đúng server cũ bằng Ctrl+C, giữ port khớp cấu hình; không kill mọi node |
| Failed to fetch / Network Error | API không chạy, URL hoặc CORS sai | Kiểm tra health, Network, API base URL và CORS |
| CORS error | localhost khác 127.0.0.1 hoặc sai port | Dùng http://localhost:5173 và CORS_ORIGIN đúng origin; không dùng * |
| API base URL sai | Sai port/prefix hoặc Vite chưa restart | Base có /api, service chỉ /auth/register, restart Vite |
| HTTP 400 | Validation hoặc trường lạ | Đối chiếu 4 trường strict, phone bắt buộc, UTF-8 bytes |
| HTTP 404 | Sai endpoint/server | Kiểm tra POST /api/auth/register, backend đúng project |
| HTTP 409 | Email đã có | Chọn email thử mới; đây là ca PASS khi test email trùng |
| HTTP 429 | Giới hạn IP 15 phút | Chờ; ở local có thể restart backend; không bỏ limiter trong source |
| HTTP 500 | DB/server lỗi | db:check, kiểm tra schema V3 và kết nối, không đưa stack/SQL ra UI |
| MySQL Access denied | User/password/quyền sai | Test connection trong Workbench; sửa riêng env local |
| MySQL ECONNREFUSED | Dịch vụ/host/port sai | Kiểm tra MySQL80 đang chạy, host/3306 |
| Unknown database | Tên schema sai | Đối chiếu DB_NAME; DB test dùng db:test:setup, không tạo lại DB chính |
| Unknown column | Đang dùng schema khác V3 | Đối chiếu SQL chính thức và SHOW COLUMNS, không tự sửa ERD |
| Đăng ký xong login không xác thực | Login vẫn demo | Chờ QLDA-13; không xem login demo là kiểm tra mật khẩu tài khoản thật |
| Test fail/treo | Test env sai, service/socket còn mở | Đọc test fail, guard DB test, dùng suite có after đóng pool; Ctrl+C tiến trình test nếu cần |
| Timeout đăng ký | Không nhận được kết quả kịp | Kiểm tra row email thử trước khi gửi lại; không báo chắc chắn chưa tạo |

## 14. Minh chứng

Nên lưu ảnh đã che dữ liệu tại `docs/04-testing/evidence/QLDA-12/` nếu nhóm muốn commit, hoặc giữ local để đính kèm Jira. Ảnh tự động của lần này nằm trong `.local-test/QLDA-12-desktop.png`, `QLDA-12-tablet.png`, `QLDA-12-mobile.png`, `QLDA-12-success.png`, được Git ignore; không tự stage.

Checklist ảnh tự chụp: terminal frontend/backend hoạt động; form; success và redirect; email trùng/validation; Network URL/status/Response; SELECT chỉ dữ liệu thử; Postman Test Results; tổng unit/integration; build; hồi quy hồ sơ/booking; mobile. Không để lộ JWT/reset token/hash/secret hoặc payload có mật khẩu thật. Báo cáo JSON Newman thô trong .local-test có token thử, không đưa lên Git.

## 15. Tự tạo branch, commit, push khi đã kiểm thử xong

Codex chưa thực hiện thao tác Git ghi nào. Dùng đúng folder QLDA:

```powershell
git branch --show-current
git status
git diff --check
```

Xác nhận vẫn đứng QLDA-29. Lúc này chạy **nguyên văn lệnh Create branch QLDA-12 từ Jira**. Tài liệu chưa có tên chính thức nên không tự đặt. Không chạy lại lệnh tạo QLDA-29, không checkout QLDA-28/develop để tạo QLDA-12. Tạo nhánh mới mang theo các file chưa commit, không tự commit lên QLDA-29.

Sau đó kiểm tra branch, stage các file QLDA-12 (không git add .):

```powershell
git add backend/README.md backend/scripts/build-account-artifacts.js backend/src/modules/auth/auth.validation.js
git add backend/tests/unit/account.test.js backend/tests/http/account.test.js backend/tests/integration/account.test.js
git add frontend/README.md frontend/.env.example frontend/package.json
git add frontend/src/services/apiClient.ts frontend/src/features/auth/auth.api.ts frontend/src/features/auth/registration.ts frontend/src/features/auth/validation.ts frontend/src/features/auth/AccountField.tsx
git add frontend/src/context/DemoSessionContext.tsx frontend/src/layouts/AccountLayout.tsx frontend/src/pages/RegisterPage.tsx frontend/src/pages/LoginPage.tsx
git add frontend/tests/api-client.test.mjs frontend/tests/registration.test.mjs
git add docs/03-design/api/QLDA-28-account-api.md docs/03-design/api/account.openapi.json tests/postman/Account_API.postman_collection.json
git add docs/04-testing/QLDA-12-test-cases.md docs/04-testing/QLDA-12-test-report.md docs/04-testing/QLDA-12-huong-dan-setup-va-kiem-thu.md docs/04-testing/reports/QLDA-12-results.json
git diff --cached --check
git diff --cached --stat
git status
```

Không có .env/.env.test/.env.local/node_modules/dist/.local-test trong staged list. Đọc diff rồi dùng **đúng lệnh Create commit Jira**, tiếp theo push đúng tên QLDA-12 bằng `git push -u origin <tên nhánh Jira>` (thay phần trong ngoặc, không chạy nguyên văn placeholder). Không force push. Các commit QLDA-28/29/UI được kế thừa sẽ xuất hiện trong lịch sử nhánh mới, không sửa nhánh remote cũ khi chỉ push QLDA-12.

Nếu nhóm cần PR: QLDA-12 hiện phụ thuộc QLDA-29, nên có thể review với base QLDA-29 / compare QLDA-12 để thấy diff riêng. Kiểm tra diff thật trước. Nếu base develop chưa chứa QLDA-28/29 thì PR về develop sẽ kèm các phần đó. Không tuyên bố PR chỉ có QLDA-12 nếu chưa đối chiếu. Chưa merge PR, chưa tự sửa base về develop. Khi các task nền đã merge, nhóm kiểm tra lại base phù hợp.

Nội dung PR mẫu (điền nhánh/link Jira đúng thực tế):

> Form đăng ký trước đây chỉ kiểm tra dữ liệu rồi chuyển sang login demo. QLDA-12 nối form hiện có với POST /api/auth/register, chỉ thông báo thành công sau 201 và lưu MySQL. Đồng bộ điện thoại bắt buộc/chuẩn hóa +84, kiểm tra mật khẩu 8 Unicode code point đến 72 byte, thêm pending/guard/error handling. Login/hồ sơ vẫn demo ở development và bị khóa trong production. Tái sử dụng UI, bcrypt và schema V3. Nền QLDA-29 đã chứa QLDA-28 và UI develop. Kiểm thử: FE 58, BE 63 (gồm 26 integration), Newman 30 request/107 assertion, browser 11 nhóm development + 2 kiểm tra production. Chi tiết và giới hạn xem test report. Jira: QLDA-12.

Jira: mở QLDA-12 → Development kiểm tra branch/commit/PR sau khi bạn push; đính kèm ảnh và report. Nội dung bàn giao có thể dùng:

> Đã tích hợp đăng ký website với API và MySQL; đồng bộ validation điện thoại/mật khẩu. Đã kiểm thử tự động, Chrome headless và collection Postman qua Newman trên schema test riêng. Login/hồ sơ thật chờ QLDA-13; không thay schema V3. Báo cáo: docs/04-testing/QLDA-12-test-report.md; hướng dẫn setup và test đính kèm. Nhờ review theo quy trình nhóm.

Chỉ cập nhật trạng thái theo nghiệm thu của nhóm. Chưa tự chuyển Done, tạo PR hay merge.
