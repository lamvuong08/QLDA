# QLDA-12 — kết quả triển khai và kiểm thử

Ngày 12/12/2026, múi giờ Asia/Bangkok. Kết quả dưới đây là các lần chạy thật, không suy ra PASS từ việc tạo test. Tổng hợp máy đọc: [QLDA-12-results.json](reports/QLDA-12-results.json). Hướng dẫn thực hành: [setup và kiểm thử](QLDA-12-huong-dan-setup-va-kiem-thu.md).

## A. Git và nền mã nguồn

- Đúng thư mục `C:/Users/nguye/OneDrive/Máy tính/New folder (2)/QLDA`; không làm ở API test.
- Nhánh hiện tại `QLDA-29-tạo-api-dịch-vụ-goi`, HEAD nền `242b900`. Các thay đổi QLDA-12 chưa commit.
- Kế thừa API tài khoản `01dfe1b`, catalog `90f9a26`, UI tài khoản `2f1eba9` và UI đặt lịch `284d641` qua các merge develop đã có trước task.
- Người dùng đã đổi phương án: làm trên nền QLDA-29, tự tạo QLDA-12 sau khi code xong; không dùng phương án cũ tạo từ QLDA-28.
- Chưa tạo branch QLDA-12, chưa stage/commit/push, chưa merge/rebase/cherry-pick, chưa tạo PR/cập nhật Jira. Không thay đổi GitHub trong phiên triển khai này.

## B. Chức năng

Tái sử dụng trang RegisterPage, AccountLayout, AccountField, CSS, API POST /api/auth/register, repository user và bcrypt hiện có. Form gửi thật, chỉ thành công sau response 201 hợp lệ. Mọi dữ liệu còn được backend kiểm tra. Có loading, guard đồng bộ chống submit nhanh/Enter, thông báo tiếng Việt, email trùng gắn với trường email, bảo toàn dữ liệu không nhạy cảm khi lỗi và xóa password/confirm.

Điện thoại bắt buộc, bỏ khoảng trắng và `().-`, đổi +84 thành 0, kiểm tra `^0[35789][0-9]{8}$` trước khi lưu. Đây là quy tắc cú pháp, không xác minh thuê bao/OTP. Đăng ký giữ mật khẩu 8 Unicode code point trở lên và tối đa 72 UTF-8 byte; từ chối toàn khoảng trắng nhưng giữ nguyên khoảng trắng hợp lệ, không trim/normalize/cắt mật khẩu. Tên đăng ký 1–100 sau trim, email đồng bộ regex/trim/lowercase/max254 với backend.

API client Fetch tập trung, timeout 12 giây, giữ status/code, ẩn diagnostics từ server, không tự retry POST, không gửi cookie xác thực ngầm. Không thêm Axios hoặc frontend test framework. Guard submit được tách nhỏ để kiểm thử bằng Node runner đang có.

Sau thành công hiện message từ API rồi chuyển `/dang-nhap?registered=success`. Không tạo JWT/demo session từ đăng ký. Login/hồ sơ giữ demo trong development; production không khởi tạo/ghi nhận demo profile và chặn login demo, kể cả dữ liệu demo còn từ trước. Chưa triển khai QLDA-13/30.

Validation profile backend, login password, reset/change password policy cũ và validateProfile frontend giữ nguyên. Không thay schema/ERD, UNIQUE số điện thoại hoặc thuật toán bcrypt. Backend thay đổi chỉ nằm ở schema validation đăng ký (phone bắt buộc/chuẩn hóa, mật khẩu không toàn khoảng trắng).

## C. File

| File / nhóm | Vai trò |
|---|---|
| frontend/src/services/apiClient.ts (mới) | HTTP JSON, base URL, timeout và lỗi an toàn |
| frontend/src/features/auth/auth.api.ts (mới) | Mapping 4 trường, gọi API đăng ký, xác nhận 201/CUSTOMER |
| frontend/src/features/auth/registration.ts (mới) | Submit guard, validation, ánh xạ lỗi và kết quả điều hướng |
| frontend/src/pages/RegisterPage.tsx | Nối UI với flow thật, pending/error/success, focus và redirect |
| frontend/src/features/auth/validation.ts | Validation riêng đăng ký; không sửa hàm validateProfile |
| frontend/src/features/auth/AccountField.tsx | Prop disabled tùy chọn; nút hiện mật khẩu type=button |
| frontend/src/layouts/AccountLayout.tsx | Ghi chú đăng ký dùng dữ liệu thật, mặc định trang khác vẫn demo |
| frontend/src/pages/LoginPage.tsx | Thông báo sau đăng ký, chặn demo ngoài development |
| frontend/src/context/DemoSessionContext.tsx | Không nhận/ghi demo profile trong production |
| frontend/package.json, frontend/.env.example, frontend/README.md | Script dev localhost:5173 strictPort, script test:register, cấu hình/hướng dẫn |
| backend/src/modules/auth/auth.validation.js | Đồng bộ nghiệp vụ đăng ký, không đổi validation hồ sơ |
| backend/tests/unit/account.test.js, tests/http/account.test.js, tests/integration/account.test.js | Fixture điện thoại hợp lệ, các test mới và hồi quy QLDA-28 |
| frontend/tests/api-client.test.mjs, tests/registration.test.mjs (mới) | Validation/payload/timeout/errors/loading/guard |
| backend/scripts/build-account-artifacts.js | Sinh contract và collection có 12 ca mới, giữ environment đã có |
| docs/03-design/api/QLDA-28-account-api.md, account.openapi.json | Contract đăng ký v1.1.0 |
| tests/postman/Account_API.postman_collection.json | Giữ collection cũ, bổ sung folder 05; không đổi environment |
| backend/README.md | Ghi nhận validation mới và hướng dẫn |
| docs/04-testing/QLDA-12-*.md, reports/QLDA-12-results.json (mới) | Test case, report, hướng dẫn và số liệu an toàn |

Các đường dẫn tests trong hàng backend/frontend tương ứng tính từ thư mục backend/frontend. Không đổi file CSS, database SQL/ERD hay code catalog/booking. Dependencies backend/frontend và lockfile không thay đổi. Newman chỉ dùng qua npm exec/cache local để chạy collection, không thêm vào package.json.

## D. Luồng và dữ liệu

UI kiểm tra 5 trường → mapping `{email,ho_ten,sdt,password}` → API client POST `/api/auth/register` → strict validation backend/normalization → bcrypt cost12 → INSERT user qua repository tham số hóa → response user an toàn → success/redirect. Confirm password chỉ ở FE. Server tự cấp CUSTOMER/1; không lấy role/status từ client. Không tạo hoso nếu chưa có nghiệp vụ hồ sơ.

## E. Kết quả

Môi trường: Windows, Node 24.21.0, MySQL 8.0.46, Chrome headless 158.0.8127.108. React/Vite/TypeScript theo lockfile hiện có. MySQL test `web_spa_test_qlda12`; không ghi database chính `web_spa_v3`. Backend test browser/Newman ở 127.0.0.1:5006, Vite localhost:5173, preview production 127.0.0.1:5174; VITE_API_BASE_URL override chỉ trong process test, không ghi .env thật. Khi tự chạy bình thường, backend vẫn 5000.

| Bộ kiểm tra | Kết quả |
|---|---|
| Frontend npm.cmd test | 58/58 PASS (31 cũ + 27 mới), 0 fail |
| Backend npm.cmd test | 37/37 PASS unit + HTTP, có QLDA-28/29 |
| Backend MySQL integration | 26/26 PASS: 16 account + 10 catalog |
| Backend tất cả + coverage | 63/63 PASS; không cộng 37 lần nữa |
| Backend coverage toàn src | Line 99.79%, branch 92.89%, functions 95.88% |
| Postman collection qua Newman | 30 request, 107 assertion, 0 lỗi; nhóm 01 và 05 |
| Chrome development | 11 nhóm kiểm tra PASS, 0 runtime exception trong lần chạy cuối |
| Chrome production preview | 2 kiểm tra PASS: khóa demo login và không nhận demo profile cũ |
| Frontend build | TypeScript + Vite PASS, cảnh báo bundle >500 kB |
| Lint | Không có script/config được thiết lập, không chạy |

Lệnh thực thi chính:

```text
frontend: npm.cmd ci --no-audit --no-fund
frontend: npm.cmd test
frontend: npm.cmd run build
backend: npm.cmd test
backend (env NODE_ENV=test, DB_NAME=web_spa_test_qlda12):
node --test --test-concurrency=1 --experimental-test-coverage --test-coverage-include=src/**/*.js tests/unit/*.test.js tests/http/*.test.js tests/integration/*.test.js
root: npm.cmd exec --yes --cache .local-test/npm-cache --package=newman -- newman run tests/postman/Account_API.postman_collection.json --environment tests/postman/Local.postman_environment.json --env-var base_url=http://127.0.0.1:5006 --folder "01 Main flow" --folder "05 QLDA-12 Registration validation" --reporters cli,json --reporter-json-export .local-test/postman-results.json
root: node .local-test/browser-check.mjs
root: node .local-test/production-check.mjs
```

Integration được chạy qua harness .local-test/run-integration.mjs, đọc thông tin kết nối local trong bộ nhớ rồi truyền riêng NODE_ENV=test/DB_NAME test/JWT secret ngẫu nhiên cho process con; không sửa .env. Cách tái lập không cần harness là điền .env.test và dùng script hiện có, xem hướng dẫn. Browser harness dùng Chrome profile riêng và CDP vì phiên này không có công cụ thực thi Browser tích hợp; không cài thêm framework E2E vào dự án.

11 nhóm browser gồm: render desktop; required/focus/no request; invalid email/phone/password/confirm; đăng ký thực/+84/Unicode/submit nhiều lần/success/redirect; SELECT + bcrypt; đăng ký qua website với đúng 72 byte ASCII và tiếng Việt; duplicate thật 409/focus/giữ dữ liệu/xóa mật khẩu; tablet/mobile không tràn ngang; 400/429/500 có kiểm soát; lỗi mạng/timeout có kiểm soát; hồi quy hồ sơ và xác nhận đặt lịch demo.

Ảnh desktop/mobile đã mở xem, không chỉ đo DOM. Viewport 1440×1000, 768×1024, 390×844. Ảnh và JSON thô lưu .local-test, không tự stage. Báo cáo JSON được commit chỉ chứa số liệu/nhãn kiểm tra, không chứa token/hash/password. Các fixture account integration được suite dọn; 5 tài khoản Newman và tài khoản của browser đã được dọn trong DB test. Seed DEMO29 còn trong DB test theo thiết kế suite catalog.

Lỗi phát hiện trong quá trình làm: Button Astryx dùng isDisabled/aria-disabled thay cho prop disabled; đã sửa theo type/library và xác minh trên browser. Khi hiển thị lỗi API, focus được đợi animation frame để input đã được bật lại. Các lần harness đầu có lỗi selector/mocking của công cụ kiểm thử, đã sửa harness; không dùng các lần dở làm PASS.

## F. Thực hành

Làm theo [hướng dẫn 15 bước](QLDA-12-huong-dan-setup-va-kiem-thu.md): kiểm tra thư mục/branch, MySQL, chạy backend 5000, frontend localhost:5173, đăng ký email thử, xem Network, SELECT an toàn trong Workbench, Postman, unit/integration/build, xử lý lỗi và chuẩn bị ảnh. Không setup lại database chính.

## G. GitHub/Jira

Người dùng tự tạo branch từ QLDA-29 sau khi kiểm thử. Chưa có lệnh Jira chính thức nên không tự đặt tên branch/commit. Guide liệt kê đúng 27 file cần stage và nhắc kiểm tra cached diff. Khi chỉ push QLDA-12, nhánh mới kế thừa lịch sử QLDA-28/29/UI, các nhánh remote cũ không thay đổi. PR review có thể base QLDA-29, compare QLDA-12 sau khi kiểm tra diff; nếu chọn develop chưa chứa task nền, sẽ thấy cả phần nền. Không merge PR. Có nội dung PR và comment Jira mẫu trong guide, chưa gửi đi.

## H. Giới hạn

- Chưa tạo/push QLDA-12 hoặc PR/Jira theo chủ ý người dùng.
- Chưa thao tác GUI Postman của người dùng; đã chạy cùng collection bằng Newman. Chưa chạy nhóm Postman optional 02/03/04; nghiệp vụ SMTP/reset/RBAC có kiểm thử tự động riêng.
- Đăng ký thật được kiểm tra qua browser → Express → MySQL local trên schema test; chưa tạo tài khoản vào DB chính bằng website trong lần này.
- Lỗi 400/429/500/network/timeout trên browser được tạo bằng controlled fetch; không tuyên bố đã tắt MySQL hay phá kết nối production. Các test HTTP khác cũng kiểm tra error handler/limiter thật.
- Mobile/tablet kiểm tra bằng viewport emulation, chưa dùng điện thoại vật lý. Không truy cập Jira/Figma live, không đánh giá thiết kế khác ngoài UI hiện có.
- Coverage là của backend và các file được nạp trong suite; không phải coverage toàn frontend/E2E hay chứng minh an toàn tuyệt đối.
- Login/hồ sơ thật, auth state/JWT frontend/phân quyền/booking API vẫn chờ task riêng. Production khóa demo, chưa cung cấp login thật.
- Chưa tối ưu bundle cảnh báo 500 kB; không mở rộng phạm vi.

## I. Definition of Done thực tế

- [x] Xác minh đúng folder và nền QLDA-29 đã chứa QLDA-28/UI develop.
- [x] Tái sử dụng UI và API, nối đăng ký thật với MySQL test.
- [x] Validation FE/BE thống nhất cho đăng ký; điện thoại bắt buộc/+84, Unicode/72 byte/whitespace/confirm.
- [x] Pending, guard, lỗi, thông báo thật và redirect; không tự đăng nhập.
- [x] Xác minh role/status/bcrypt bằng integration và browser/DB.
- [x] Giữ validateProfile và hồi quy hồ sơ/booking/catalog.
- [x] Khóa demo tài khoản trong production.
- [x] Frontend/backend/integration/Newman/browser/build đã chạy, ghi rõ công cụ và giới hạn.
- [x] Test cases/report/setup/Network/SQL/Postman/Git/Jira hướng dẫn đã có.
- [x] Giữ nguyên schema V3/ERD; không triển khai QLDA-13/30.
- [ ] Người dùng kiểm thử thủ công trên máy/DB chính và Postman GUI.
- [ ] Người dùng cung cấp lệnh Jira, tự tạo QLDA-12/commit/push và bàn giao.
- [ ] Nhóm review/nghiệm thu trước khi chuyển trạng thái.
