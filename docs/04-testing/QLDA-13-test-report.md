# QLDA-13 — báo cáo triển khai và kiểm thử

Ngày 12/12/2026 (Asia/Bangkok). Số liệu: [QLDA-13-results.json](reports/QLDA-13-results.json). [Hướng dẫn thực hành](QLDA-13-huong-dan-setup-va-kiem-thu.md), [test cases](QLDA-13-test-cases.md). Không ghi PASS cho thao tác chưa chạy.

## A. Repository, Git và phạm vi

- Đúng repo `C:/Users/nguye/OneDrive/Máy tính/New folder (2)/QLDA`, origin https://github.com/lamvuong08/QLDA.git. Không làm trong API test hoặc repo khác.
- Đầu phiên develop tại `1df92b0`, working tree sạch; `907674c` là ancestor, xác minh QLDA-12 đã merge. Do đó nền develop phù hợp, không cần dependent branch từ QLDA-12 chưa merge.
- Theo chỉ dẫn cuối người dùng: chỉ làm code/test/docs chưa commit trên develop, chưa tạo branch/stage/commit/push/merge/rebase/PR hay cập nhật Jira. Lệnh Jira chưa được cung cấp, không tự đặt tên/message.
- Chỉ QLDA-13. Không đổi DB V3/ERD, thuật toán bcrypt, schema role hay làm dashboard/quản trị user/booking API. Không ghi estimate/worklog hoặc tính lại giờ API QLDA-28/UI QLDA-42.

## B. Kết quả chức năng

Tái sử dụng POST login, JWT signer/verifier, bcrypt, repository và middleware role của QLDA-28. Website chuyển từ demo sang JWT cookie HttpOnly, login/restore/logout thật; không nhận access_token/token_type trong JSON cookie login và không lưu JWT ở Web Storage. Backend vẫn trả JWT cho non-browser Bearer login tương thích; browser Origin dùng cookie, cố yêu cầu Bearer JSON bị 400.

Cookie và CSRF được xử lý tập trung ở cookie-session.js: cookie access hết hạn cùng JWT, không kéo dài bằng Remember Me. Cấu hình JWT_EXPIRES_IN thật đang là 1d, giữ nguyên. Production dùng __Host- prefix/Secure/HttpOnly/Strict/Path=/, không Domain; dev/test bỏ Secure cho HTTP local. CSRF cookie cũng HttpOnly; token cho header lấy qua GET auth/csrf có Origin chính xác.

CSRF signed double-submit: random nonce, expiry 15 phút, HMAC dùng khóa tách mục đích từ secret server, ràng buộc với hash JWT (hoặc prelogin anonymous), timing-safe signature/pair checks. Login xoay CSRF sang JWT mới. Mọi unsafe cookie-mode request, gồm register/login/logout/update, yêu cầu exact Origin, không chấp nhận Sec-Fetch-Site cross-site, JSON và header token hợp lệ. SameSite không phải cơ chế bảo vệ duy nhất. Không auto replay POST khi lỗi.

Cookie access cộng Authorization, cookie access cộng mode bearer hoặc Authorization cộng mode cookie trả 400 AMBIGUOUS_AUTH, không chọn/fallback giữa hai danh tính. Chỉ Bearer hợp lệ vẫn hoạt động theo contract cũ, không cần CSRF cookie. JWT/role/status còn do backend xác minh; role/status đọc lại DB mỗi request có auth.

Ma trận: public home/catalog/register/login; /ho-so cho mọi tài khoản đã xác thực; /nhan-vien chỉ STAFF; /quan-tri chỉ ADMIN. Hai API workspace trả danh tính thật của chính mình và thực sự chạy authorize theo role, không phải debug endpoint hay API quản trị user. ADMIN không kế thừa STAFF. Frontend guard chỉ là lớp điều hướng; API mới kiểm quyền quyết định.

AuthProvider có loading/authenticated/anonymous/error, đợi GET me trước khi mở route; không coi lỗi mạng là phiên demo. Refresh/native navigation giữ phiên cookie; pageshow/focus xác minh lại. Async response cũ không được khôi phục phiên sau login/logout mới. Login có guard submit, pending/errors, password giữ nguyên bytes, role redirect/next có allowlist. 401 xóa danh tính frontend; 403 workspace không tự logout.

DemoSessionContext/demoSession đã xóa, key demo cũ chỉ bị loại bỏ chứ không được đọc làm auth. Header dùng user thật; profile chỉ đọc, không còn lưu giả; contact booking prefill từ CUSTOMER thật nhưng giữ draft/edits và nghiệp vụ mock ngoài scope. Account layout bỏ thông báo login demo. Không đổi file CSS, font, ảnh, logo hoặc breakpoints; các trang mới tái sử dụng components/styles hiện có.

## C. Danh sách file

Tổng 51 đường dẫn thay đổi, kể cả hai file demo bị xóa.

| Loại | Đường dẫn |
|---|---|
| Chỉnh sửa | `backend/.env.example` |
| Chỉnh sửa | `backend/.env.test.example` |
| Chỉnh sửa | `backend/README.md` |
| Chỉnh sửa | `backend/package.json` |
| Chỉnh sửa | `backend/scripts/build-account-artifacts.js` |
| Chỉnh sửa | `backend/scripts/test-fixtures.js` |
| Chỉnh sửa | `backend/src/app.js` |
| Chỉnh sửa | `backend/src/config/env.js` |
| Chỉnh sửa | `backend/src/middlewares/authenticate.js` |
| Chỉnh sửa | `backend/src/modules/auth/auth.controller.js` |
| Chỉnh sửa | `backend/src/modules/auth/auth.routes.js` |
| Chỉnh sửa | `docs/03-design/api/QLDA-28-account-api.md` |
| Chỉnh sửa | `docs/03-design/api/account.openapi.json` |
| Chỉnh sửa | `frontend/README.md` |
| Chỉnh sửa | `frontend/package.json` |
| Chỉnh sửa | `frontend/src/App.tsx` |
| Chỉnh sửa | `frontend/src/components/CustomerHeader.tsx` |
| Xóa | `frontend/src/context/DemoSessionContext.tsx` |
| Chỉnh sửa | `frontend/src/features/auth/ProfileGate.tsx` |
| Chỉnh sửa | `frontend/src/features/auth/auth.api.ts` |
| Xóa | `frontend/src/features/auth/demoSession.ts` |
| Chỉnh sửa | `frontend/src/features/auth/registration.ts` |
| Chỉnh sửa | `frontend/src/features/auth/validation.ts` |
| Chỉnh sửa | `frontend/src/layouts/AccountLayout.tsx` |
| Chỉnh sửa | `frontend/src/main.tsx` |
| Chỉnh sửa | `frontend/src/pages/BookingConfirmationPage.tsx` |
| Chỉnh sửa | `frontend/src/pages/LoginPage.tsx` |
| Chỉnh sửa | `frontend/src/pages/ProfilePage.tsx` |
| Chỉnh sửa | `frontend/src/pages/RegisterPage.tsx` |
| Chỉnh sửa | `frontend/src/services/apiClient.ts` |
| Chỉnh sửa | `frontend/tests/account.test.mjs` |
| Chỉnh sửa | `frontend/tests/api-client.test.mjs` |
| Chỉnh sửa | `frontend/tests/registration.test.mjs` |
| Chỉnh sửa | `tests/postman/Account_API.postman_collection.json` |
| Tạo mới | `backend/scripts/start-test-server.js` |
| Tạo mới | `backend/src/services/cookie-session.js` |
| Tạo mới | `backend/tests/http/cookie-auth.test.js` |
| Tạo mới | `backend/tests/integration/cookie-auth.test.js` |
| Tạo mới | `backend/tests/unit/cookie-session.test.js` |
| Tạo mới | `backend/tests/unit/test-server.test.js` |
| Tạo mới | `docs/04-testing/QLDA-13-huong-dan-setup-va-kiem-thu.md` |
| Tạo mới | `docs/04-testing/QLDA-13-test-cases.md` |
| Tạo mới | `docs/04-testing/QLDA-13-test-report.md` |
| Tạo mới | `docs/04-testing/reports/QLDA-13-results.json` |
| Tạo mới | `frontend/src/context/AuthContext.tsx` |
| Tạo mới | `frontend/src/features/auth/LogoutButton.tsx` |
| Tạo mới | `frontend/src/features/auth/ProtectedRoute.tsx` |
| Tạo mới | `frontend/src/features/auth/auth.session.ts` |
| Tạo mới | `frontend/src/features/auth/authorization.ts` |
| Tạo mới | `frontend/src/pages/RoleHomePage.tsx` |
| Tạo mới | `frontend/tests/authentication.test.mjs` |

Vai trò chính: cookie-session.js là security transport/CSRF; auth.api.ts mapping API và allowlist user; auth.session.ts quản lý lifecycle/race; AuthContext.tsx nối React; ProtectedRoute/authorization kiểm route/role/next; RoleHomePage chỉ danh tính và link; LogoutButton xử lý logout thật. Generator tái sử dụng collection/OpenAPI hiện có và giữ environment. start-test-server.js chỉ phục vụ test có guard DB chính.

## D. Luồng thực tế

GET me khôi phục cookie → nếu guest thì form login → GET auth/csrf → POST auth/login với cookie mode/CSRF → kiểm Origin/signature/credentials/DB → Set-Cookie JWT và CSRF mới, JSON chỉ user → GET me xác nhận → CUSTOMER /ho-so, STAFF /nhan-vien, ADMIN /quan-tri. Vào workspace còn gọi endpoint được backend bảo vệ. Logout bootstrap token hiện tại → POST logout {} → clear hai cookie → frontend về login.

Endpoint mới: GET /api/auth/csrf; POST /api/auth/logout; GET /api/auth/workspaces/staff; GET /api/auth/workspaces/admin. Login/register/profile endpoint cũ giữ đường dẫn. Website dùng cookie mode với credentials include, Bearer Postman vẫn có thể sử dụng riêng. Không có auto-login từ đăng ký, refresh/token blacklist/session table mới.

## E. Kết quả kiểm thử thật

Môi trường Windows, Node 24.21.0, MySQL 8.0.46, Chrome headless 158.0.8127.108; dependencies theo lockfile, không cài thêm app/test framework. DB riêng web_spa_test_qlda13. Không ghi dữ liệu chính web_spa_v3; real .env giữ nguyên.

| Bộ kiểm tra | Kết quả |
|---|---|
| Frontend npm.cmd test | 78/78 PASS, gồm baseline 58 được cập nhật đúng contract và 20 test auth mới |
| Backend baseline unit/HTTP ban đầu | 37/37 vẫn chạy nguyên vẹn |
| Backend unit/HTTP cuối | 58/58 PASS, thêm 21 test security/CLI |
| MySQL/SMTP integration | 34/34 PASS: 16 account + 10 catalog cũ + 8 cookie auth/RBAC mới |
| Toàn backend + coverage | 92/92 PASS, 0 fail; không cộng trùng 58 lần nữa |
| Backend coverage src | Line 99.83%, branch 93.64%, functions 96.55% |
| Postman collection qua Newman | 66 request / 276 assertion PASS, groups 01/05/06/07 |
| Chrome development | 16 nhóm PASS |
| Chrome production preview | Cùng 16 nhóm PASS, với API test HTTP; không phải TLS production |
| Build bình thường và build preview test | TypeScript/Vite PASS; cảnh báo bundle >500 kB |
| Guard start:test | Sai DB/main hoặc mode bị chặn trước kết nối; startup/health/CSRF đúng DB đã chạy thật |
| Lint | Chưa có script/config lint, không chạy/không ghi PASS |

Các lệnh chính đã thực thi:

```text
frontend: npm.cmd test
frontend: npm.cmd run build
root: node .local-test/qlda13-integration.mjs
  -> node --test --test-concurrency=1 --experimental-test-coverage --test-coverage-include=src/**/*.js tests/unit/*.test.js tests/http/*.test.js tests/integration/*.test.js
  -> env riêng NODE_ENV=test, DB_NAME=web_spa_test_qlda13, JWT secret test ngẫu nhiên
root: npm.cmd exec --yes --cache .local-test/npm-cache --package=newman -- newman run tests/postman/Account_API.postman_collection.json --environment .local-test/qlda13-environment.json --folder "01 Main flow" --folder "05 QLDA-12 Registration validation" --folder "06 QLDA-13 Cookie roles - test fixtures" --folder "07 QLDA-13 Cookie CSRF defenses - test fixtures" --reporters cli,json --reporter-json-export .local-test/QLDA-13-postman-results.json
root: node .local-test/qlda13-browser.mjs
frontend (env test API only): npm.cmd run build -- --outDir ../.local-test/qlda13-dist
frontend: npm.cmd run preview -- --host localhost --port 5175 --strictPort --outDir ../.local-test/qlda13-dist
```

Hướng dẫn tái lập không phụ thuộc harness local: .env.test + npm scripts thực có, xem guide. Browser skill đã được đọc nhưng phiên này không có công cụ js runtime cho Browser tích hợp; dùng Chrome headless profile riêng/CDP, không cài framework E2E vào repo. Test frontend là Node unit/service/state tests; DOM/action được Chrome kiểm tra riêng, không gọi đó là React DOM component framework test.

16 nhóm Chrome phủ: anonymous protected route; demo cũ không cấp quyền; đăng ký thật có CSRF; sai password; CUSTOMER submit một request và profile thật; metadata cookie/no JWT JSON/storage; F5/header; role denial 403 không logout; missing CSRF logout; nguồn khác port/CORS và POST form không logout được; booking prefill; logout và reload; STAFF workspace; ADMIN không có STAFF; responsive; API offline không fallback. Ảnh desktop/mobile/admin đã mở xem, không chỉ đếm DOM. Production preview dùng cùng origin localhost:5175, API test localhost:5007.

### Giải thích thay đổi baseline 58 frontend tests

- Hai demo-storage tests thay bằng hai test parse identity allowlist và từ chối user/role/status sai, vì code demo đã bị xóa theo yêu cầu. Không giữ code cấp phiên demo chỉ để giữ assertion cũ.
- Login validation test vẫn kiểm credentials bắt buộc nhưng password dùng length, không trim; một password toàn khoảng trắng có thể là credential cũ theo backend QLDA-28, đăng ký mới vẫn từ chối. Login kiểm max UTF-8 bytes/email cùng backend, không áp minimum đăng ký.
- API-client test đổi credentials omit thành include theo cookie contract. Các mock test raw transport tắt riêng bước bootstrap CSRF; bộ test auth mới kiểm bootstrap thật bằng client.
- Registration error mapping bổ sung CSRF 403. Các quy tắc đăng ký/confirm/password/phone cũ giữ nguyên; validateProfile/booking validation không thay đổi.
- 37 backend tests cũ không xóa hay sửa để lách contract; Bearer compatibility giữ chúng hoạt động, cùng các test cookie mới.

Các fixture integration dùng prefix ngẫu nhiên và được dọn sau suite; Newman/browser test accounts phát sinh đã dọn ở schema test. Ba role fixture chuẩn giữ lại ở DB test để tái lập, password test riêng không in ra/commit và có thể reset bằng fixtures:test. Báo cáo JSON chỉ chứa số liệu, nhãn checks và giới hạn; raw Newman/cookie profile chứa credential test ở .local-test bị ignore.

## F. Thực hành và bàn giao

Guide tách hai chế độ: dự án thật 5000/web_spa_v3 với tài khoản CUSTOMER vừa đăng ký, và start:test 5001/web_spa_test_qlda13 với ba role fixture. Frontend localhost:5173 dùng đúng API base URL. Không tạo fixture trong DB test rồi login vào backend DB chính. Có hướng dẫn Network/Cookie/CSRF, Workbench SELECT allowlist, Postman cookie/Bearer riêng, bộ test/build và chụp ảnh đã che dữ liệu.

## G. Giới hạn và phần chưa làm

- Logout xóa cookie nhưng token sao chép vẫn có thể dùng đến exp; integration test xác nhận giới hạn này. Không refresh, blacklist hoặc session table. Role/status DB vẫn được kiểm trên mỗi request.
- Profile tạm chỉ đọc, UI quên/đổi mật khẩu chưa nối, booking/catalog UI nghiệp vụ mock chưa thuộc tích hợp task này. Không dựng dashboard hay thống kê giả.
- Chưa thao tác GUI Postman của người dùng; đã chạy cùng collection bằng Newman. Chưa chạy optional Postman 02/03/04 trong lần Newman này; account SMTP/reset/RBAC có integration/HTTP suite tương ứng.
- Browser test viewport emulation, không thiết bị vật lý. Production preview là JS build với test API HTTP, chưa deploy TLS/production infra; Secure/__Host- flags được unit kiểm tra.
- Không truy cập Jira/Figma live, không thay estimate/worklog. Không tuyên bố coverage là bằng chứng an toàn tuyệt đối hay coverage frontend/production.
- Có cảnh báo bundle >500 kB, chưa tối ưu ngoài scope; không có lint script.
- Chưa tạo branch/commit/push/PR/QlDA-13 Jira vì người dùng yêu cầu tự làm sau khi nghiệm thu.

## H. Definition of Done

- [x] Đúng repo/nền develop đã chứa QLDA-12; không ghi Git ngoài working files.
- [x] Login thật dùng API QLDA-28, JWT cookie HttpOnly; cookie JSON không chứa JWT.
- [x] Không JWT Web Storage, không auth demo/fallback/hardcode tài khoản cấp quyền.
- [x] Signed CSRF thật cho login/logout và mọi cookie write; Origin/CORS chính xác.
- [x] Cookie/Bearer conflict fail rõ; Bearer client cũ hoạt động.
- [x] Restore/logout, pending/error, next allowlist, ba role độc lập được kiểm thử.
- [x] Header/profile/contact source dùng user thật; profile chỉ đọc, booking ngoài scope giữ mock.
- [x] DB V3/ERD, bcrypt và UI styles được giữ; không lấn QLDA-30/43.
- [x] Unit/HTTP/integration/Newman/Chrome/build đã chạy và báo cáo thật; guide/cases/DoD có đủ.
- [x] start:test chặn DB chính và fixture scripts chỉ dùng DB test.
- [ ] Người dùng tự chạy thử GUI/DB chính và nghiệm thu.
- [ ] Người dùng cung cấp lệnh Jira, tự tạo branch/commit/push/PR.
- [ ] Nhóm review và chuyển trạng thái theo quy trình, không tự Done.

## I. Tài liệu kỹ thuật tham khảo

Thiết kế signed double-submit và Origin theo [OWASP CSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html); thuộc tính cookie và tránh lưu credentials trong Web Storage theo [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). Các nguồn này giải thích lựa chọn thiết kế, không thay thế các kết quả test thực tế nêu trên.

## Bổ sung menu theo vai trò

Header trên máy tính và điện thoại hiển thị Khu vực nhân viên cho STAFF, Khu vực quản trị cho ADMIN, cùng Hồ sơ của tôi cho tài khoản đã xác thực. CUSTOMER chỉ có Hồ sơ của tôi; khách chưa đăng nhập có Đăng nhập. Các route và API kiểm tra quyền hiện có được giữ nguyên; chưa bổ sung chức năng quản trị hoặc nghiệp vụ nhân viên.

Thay đổi bổ sung: frontend/src/components/CustomerHeader.tsx, frontend/src/features/auth/authorization.ts, frontend/tests/authentication.test.mjs. Kiểm thử sau thay đổi: npm.cmd test tại frontend PASS 79/79; npm.cmd run build PASS (cảnh báo bundle lớn hơn 500 kB vẫn còn). Chưa chạy lại kiểm thử trình duyệt và Backend cho thay đổi menu này; số liệu 78 frontend test ở báo cáo ban đầu là kết quả trước lần bổ sung này.
