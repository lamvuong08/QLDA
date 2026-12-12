# Bàn giao QLDA-28

Nhánh chính xác: `QLDA-28-tạo-api-tai-khoản`. Commit chính xác: `QLDA-28 Tạo API tài khoản`.
Repo được clone vào `API test/QLDA`, base develop lúc bắt đầu: 6471651. Chưa commit/push/PR/merge hoặc đổi Jira tự động.
Tên có dấu theo yêu cầu Jira của người dùng, ưu tiên hơn quy ước tên không dấu trong CONTRIBUTING. Không tự sửa quy định toàn repo.

## Danh sách file và vai trò

| Nhóm | File | Vai trò |
|---|---|---|
| Cấu hình chỉnh sửa | .gitignore, backend/.env.example | Giữ bí mật, bỏ qua tài nguyên local; biến cấu hình Backend |
| Cấu hình mới | backend/.env.test.example, backend/package.json, backend/package-lock.json | Mẫu test riêng, dependencies và lệnh có thể lặp lại |
| Khởi động | backend/src/app.js, backend/src/server.js | Ghép Express app, kiểm tra DB, listen/shutdown |
| Config | backend/src/config/env.js, database.js | Validate môi trường, pool/session +07 và transaction |
| Middleware | authenticate.js, authorize.js, validate.js, errorHandler.js trong backend/src/middlewares | JWT/current role, RBAC, input và lỗi nhất quán |
| Module | auth.routes.js, auth.controller.js, auth.service.js, auth.validation.js, user.service.js, user.repository.js trong backend/src/modules/auth | HTTP → nghiệp vụ → SQL |
| Dịch vụ | backend/src/services/mail.service.js | SMTP/disabled adapter, không log reset token |
| Tiện ích | AppError.js, jwt.js, password.js, response.js trong backend/src/utils | Lỗi, HS256, bcrypt12, response |
| Scripts | backend/scripts/check-db.js, setup-test-db.js, test-database.js, test-fixtures.js | Kiểm tra DB, setup test an toàn, fixture thủ công |
| Artifacts | backend/scripts/build-account-artifacts.js | Sinh OpenAPI và Postman từ contract |
| Test | backend/tests/unit/account.test.js, http/account.test.js, integration/account.test.js | Unit, HTTP mock repo, tích hợp MySQL thật |
| Test helper | backend/tests/helpers/memory.js, smtp.js | Mock có kiểm soát và SMTP loopback |
| Postman | tests/postman/Account_API.postman_collection.json, Local.postman_environment.json | Import vào Postman; không chứa token/secret thật |
| API docs | docs/03-design/api/QLDA-28-account-api.md, account.openapi.json | Contract, quyết định và giới hạn bảo mật |
| Testing docs | docs/04-testing/QLDA-28-practice-guide.md, QLDA-28-handover.md | Hướng dẫn người mới và bàn giao |
| Testing docs | docs/04-testing/test-cases/QLDA-28-account-test-cases.md, reports/QLDA-28-test-report.md, reports/QLDA-28-results.json | Test case, kết quả thực tế đã khử bí mật |
| README sửa | README.md, backend/README.md, database/README.md, tests/README.md | Đường dẫn thực hành mới, phân biệt mô tả khởi tạo cũ |
| Dependency nguyên bản | database/schema/01_web_spa_v3_erd.sql, docs/03-design/erd/erd_webSpa.mwb | Lấy từ QLDA-27, Git blob trùng hoàn toàn; không sửa schema/ERD |

File cần đọc đầu tiên: backend/README.md → practice-guide → API contract → auth.routes/service/repository → test report.
File .env.test, .local-test, node_modules và output thô Newman không được stage; báo cáo Newman thô có thể chứa token dù tài khoản chỉ là fixture.

## Kiểm tra trước commit

Mở Terminal ở gốc QLDA:

```powershell
git branch --show-current
git status
git diff
git diff --check
```

Nhánh phải đúng tên ở đầu tài liệu. `git diff` không hiển thị nội dung file untracked; mở các file mới trong VS Code để review.
Đọc test report, chạy lại test sau thay đổi. Xác nhận không có file Frontend hoặc module khác bị sửa. Thống nhất SQL/ERD dependency với nhóm: nên merge QLDA-27 trước; nếu mang theo ở PR này phải nói rõ đó là bản y nguyên, không chỉnh schema.

Stage theo danh sách có giới hạn, không `git add .`:

```powershell
git add .gitignore README.md backend/README.md database/README.md tests/README.md
git add backend/.env.example backend/.env.test.example backend/package.json backend/package-lock.json
git add backend/src/app.js backend/src/server.js backend/src/config backend/src/middlewares backend/src/modules/auth backend/src/services/mail.service.js backend/src/utils
git add backend/scripts backend/tests
git add tests/postman/Account_API.postman_collection.json tests/postman/Local.postman_environment.json
git add docs/03-design/api/QLDA-28-account-api.md docs/03-design/api/account.openapi.json
git add docs/04-testing/QLDA-28-practice-guide.md docs/04-testing/QLDA-28-handover.md docs/04-testing/test-cases/QLDA-28-account-test-cases.md docs/04-testing/reports/QLDA-28-test-report.md docs/04-testing/reports/QLDA-28-results.json
git add database/schema/01_web_spa_v3_erd.sql docs/03-design/erd/erd_webSpa.mwb
git diff --cached --stat
git diff --cached
git diff --cached --check
```

Các đường dẫn thư mục ở trên chỉ dùng khi không có thay đổi khác do bạn thêm sau phiên này; nếu có thì stage từng file phù hợp.
Kiểm tra danh sách staged không có .env/.env.test/node_modules/.local-test/token/mật khẩu thật.
Sau khi đồng ý nội dung, tự chạy đúng lệnh Jira:

```powershell
git commit -m "QLDA-28 Tạo API tài khoản"
git push -u origin QLDA-28-tạo-api-tai-khoản
```

Nếu develop đổi trong lúc làm: lưu code bằng commit trên nhánh task trước, fetch rồi tích hợp develop theo quy trình nhóm, giải quyết conflict và test lại. Không reset --hard, không tạo lại repo để ghi đè UI.

## Tạo Pull Request thủ công

Trên GitHub → Pull requests → New Pull Request. Base=`develop`, compare=`QLDA-28-tạo-api-tai-khoản`.
Title: **QLDA-28 Tạo API tài khoản**. Reviewer theo CONTRIBUTING, không tự approve/merge.

Nội dung đề xuất dựa kết quả phiên kiểm thử (cập nhật nếu bạn có thay đổi sau đó):

```text
QLDA-28 bổ sung Backend đăng ký, đăng nhập, quên/reset/đổi mật khẩu và hồ sơ cá nhân. Middleware JWT/RBAC dùng lại cho module sau, kiểm tra trạng thái và role hiện tại trong MySQL.

Jira: https://lamvuong.atlassian.net/browse/QLDA-28
WBS Excel: 1.5.3.2 / 1.5.3.3; YC01.

API: POST /api/auth/register, /login, /forgot-password, /reset-password;
GET/PATCH /api/users/me; PATCH /api/users/me/password.

Kỹ thuật: ESM/Express5, pool MySQL +07:00, bcrypt12, JWT HS256, Zod, rate limit, Helmet/CORS, SMTP adapter. Không sửa Frontend hoặc triển khai dịch vụ/gói.
Database: V3 14 bảng. SQL/ERD mang nguyên bản từ nhánh QLDA-27 do develop chưa chứa dependency, không sửa schema.

Validation thực tế: 17 unit +6 HTTP +14 MySQL integration đạt; Postman Main flow qua Newman18 request/59assert đạt. Frontend test15 đạt. Chi tiết coverage và các kiểm tra artifacts trong Test Report.
Hướng dẫn chạy: backend/README.md và docs/04-testing/QLDA-28-practice-guide.md.

Giới hạn: JWT cũ còn hợp lệ đến expiry sau đổi/reset password; chưa test SMTP nhà cung cấp thật hoặc Postman Desktop/UI end-to-end. RBAC403 test bằng route chỉ gắn trong automated app test, không có debug route production. Cần phối hợp khung Backend đang ở nhánh QLDA-32 khi merge, xác nhận password policy và UI reset route với nhóm.
```

## Liên kết Jira và comment

Mở QLDA-28 → Development, xem branch/commit/PR. Jira key QLDA-28 trong tên branch/commit giúp liên kết nếu tích hợp GitHub đã bật.
Nếu chưa hiện: kiểm tra đã push đúng remote repo, quyền ứng dụng GitHub–Jira và độ trễ đồng bộ; nhờ người quản lý kiểm tra kết nối. Không đổi tên nhánh/commit tùy tiện để thử chữa lỗi.
Đính kèm Test Report và ảnh đã che bí mật. Comment mẫu:

```text
Đã triển khai API tài khoản QLDA-28 (WBS1.5.3.2/1.5.3.3, YC01) trên nhánh QLDA-28-tạo-api-tai-khoản.
Chức năng: đăng ký/login, JWT/RBAC, hồ sơ, quên/reset/đổi mật khẩu; sử dụng V3 không sửa schema.
Kiểm thử tự động: 37 bài Backend đạt; Postman/Newman Main flow18 request/59assert đạt; Frontend regression15 đạt. Xem docs/04-testing/reports/QLDA-28-test-report.md.
Hướng dẫn setup/Postman/test: docs/04-testing/QLDA-28-practice-guide.md.
PR: [dán link sau khi bạn tạo]. Minh chứng: [đính kèm ảnh thật sau khi chạy].
Còn cần xác nhận: tích hợp UI, SMTP nhà cung cấp thật, cơ chế thu hồi JWT trong công việc sau, phối hợp merge QLDA-27/32. Đề nghị review theo quy trình nhóm; chưa tự xác nhận Done.
```

Đổi Review/Done chỉ khi đáp ứng quy trình/tiêu chí nhóm, không coi code đã viết là task đã được nghiệm thu.
