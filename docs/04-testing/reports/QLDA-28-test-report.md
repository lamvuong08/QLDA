# Test Report — QLDA-28 API tài khoản

Ngày kiểm thử: **11/12/2026, Asia/Bangkok**. Người thực thi tự động: Codex trong workspace được người dùng cho phép.
Version: working tree chưa commit trên `QLDA-28-tạo-api-tai-khoản`, base develop `6471651`. Không có commit mới để gắn hash thành phẩm; khi tạo PR hãy cập nhật commit cuối cùng.
Kết quả có cấu trúc, đã loại secret: [QLDA-28-results.json](QLDA-28-results.json).

## Môi trường và phạm vi

- Windows, Node v24.21.0, npm11.19.0, MySQL8.0.46.
- MySQL test là tiến trình riêng bind127.0.0.1:3307, datadir riêng trong thư mục ignored `.local-test`; không dùng dữ liệu của service MySQL80 đang có.
- Sau kiểm thử đã tắt HTTP/MySQL tạm, dọn datadir MySQL tạm và file .env.test sinh trong phiên. MySQL80 của người dùng vẫn Running. Khi chạy lại cần tạo .env/.env.test từ các file example và cấu hình Server của bạn; không mặc định dùng cổng3307.
- Schema `web_spa_test_qlda28` được tạo từ V3 nguyên bản, thay CREATE/USE trong bộ nhớ. Xác minh đủ14 bảng.
- SMTP test double loopback nhận thư qua Nodemailer thật, lưu trong bộ nhớ để assert reset link, không gửi thư ra ngoài và không log token.
- Unit mock repository/email; HTTP component mock repository; MySQL integration không mock Database.
- Postman Collection v2.1 chạy luồng chính qua Newman6.2.3 trên HTTP server loopback5002 và MySQL test thật.

## Kết quả cuối cùng

| Bộ kiểm tra | Tổng | PASS | FAIL | Chưa chạy trong bộ |
|---|---:|---:|---:|---:|
| Unit | 17 | 17 | 0 | 0 |
| HTTP component | 6 | 6 | 0 | 0 |
| MySQL integration | 14 | 14 | 0 | 0 |
| Backend cộng | 37 | 37 | 0 | 0 |
| Postman Main flow | 18 requests /59assertions | 18 /59 | 0 | 0 |
| Frontend regression có sẵn | 15 | 15 | 0 | 0 |

Không cộng request/assertion của Newman thành bài unit/integration. Nhóm Postman tùy chọn fixture/SMTP chưa chạy bằng Newman; chức năng tương ứng đã được kiểm tra bằng automated HTTP/MySQL suites.

Coverage lệnh `test:coverage` cuối cùng: **Lines99.72%, Branches89.25%, Functions94.59%**.
Phạm vi là file `src/**/*.js` được nạp trong unit+HTTP+MySQL tests; không gồm entrypoint server.js. Native Node coverage không xuất metric Statements và không tạo HTML trong cấu hình này. Đây không phải tuyên bố toàn project đạt99.72% hay mọi nhánh bảo mật đã được kiểm tra.
Các nhánh cấu hình sai, SMTP provider/auth/TLS và shutdown chưa được phủ hết. Coverage không thay thế nghiệm thu nghiệp vụ.

## Lệnh thực tế đã chạy

Từ backend, sau khi cấu hình MySQL tạm riêng:

```powershell
npm.cmd install express@5 mysql2 dotenv jsonwebtoken zod bcryptjs express-rate-limit helmet cors nodemailer --cache .local-test/npm-cache
npm.cmd install --save-dev supertest --cache .local-test/npm-cache
npm.cmd test
npm.cmd run test:integration
node scripts/build-account-artifacts.js
npm.cmd run test:coverage
node --env-file=.env.test scripts/check-db.js
npm.cmd audit --omit=dev --cache .local-test/npm-cache
npm.cmd exec --yes --cache .local-test/npm-cache --package=newman -- newman run ../tests/postman/Account_API.postman_collection.json --environment ../tests/postman/Local.postman_environment.json --env-var base_url=http://127.0.0.1:5002 --folder '01 Main flow' --reporters cli,json --reporter-json-export .local-test/postman-report.json
npm.cmd exec --yes --cache .local-test/npm-cache --package=@apidevtools/swagger-cli -- swagger-cli validate ../docs/03-design/api/account.openapi.json
```

Từ repo root:

```powershell
node --experimental-strip-types --test frontend/tests/*.test.mjs
git diff --check
```

Ngoài ra đã khởi động chính `src/server.js` với biến môi trường của DB test, PORT5003 và gọi GET /api/health thực tế:200. `db:check` xác nhận MySQL8.0.46, schema test,14 bảng, account_tables=OK.
Npm audit production dependencies:0 vulnerabilities tại thời điểm chạy. Newman/swagger-cli được tải vào cache local phục vụ kiểm thử, không thêm vào production dependencies; có cảnh báo deprecated của công cụ CLI/đồ thị dependency của chúng. Swagger-cli xác nhận OpenAPI hợp lệ; không dùng nó trong server.
Git hash-object SQL/ERD trùng blob gốc QLDA-27. Không đổi schema/ERD. Không sửa file frontend.

## Lỗi phát hiện và đã xử lý

1. Git Windows schannel không lấy được credentials hệ thống: clone bằng OpenSSL TLS cho riêng lệnh, không tắt kiểm tra SSL hoặc đổi config toàn máy.
2. npm cache mặc định nằm ngoài thư mục được ghi: chuyển cache vào `.local-test/npm-cache`, không cần nâng quyền.
3. Guard setup test nhận nhầm chữ DROP TABLE trong chú thích: bỏ chú thích dòng trước khi kiểm tra SQL, giữ nguyên file nguồn. Sau sửa,14 integration tests đạt trên MySQL.
4. Cấu hình `.env.test` thiếu lúc chạy thử đầu: khởi tạo cấu hình riêng và chạy lại; lượt lỗi/cancelled ban đầu không được coi là PASS.

Raw Newman report có thể chứa token fixture nên chỉ lưu ignored trong `.local-test`. JSON bàn giao chỉ giữ thống kê, không lưu request/response nhạy cảm.

## Chưa thực hiện và giới hạn

- Chưa thực hiện thao tác trực tiếp trên Postman Desktop, ảnh minh chứng GUI và Collection Runner GUI. Đã chạy chính Collection bằng Newman thật, không giả lập assertion.
- Chưa chạy hướng dẫn Mailpit Docker thủ công hoặc gửi thư qua SMTP của nhà cung cấp. SMTP acceptance/delivery trong test là loopback, không bảo đảm inbox thật.
- Chưa tích hợp giao diện đăng ký/login/hồ sơ/reset, chưa chạy E2E browser hoặc build Frontend (chỉ chạy15 regression tests không cần thay UI).
- Chưa kiểm thử production deployment, multi-instance rate limiter hoặc reverse proxy.
- JWT cũ chưa bị thu hồi ngay sau đổi/reset password. Có kiểm tra role/status DB hiện hành; người bị khóa bị chặn ngay. Đề xuất token version qua migration khác nếu nhóm duyệt.
- Tên policy password, reset URL Frontend và cách xử lý lỗi chuyển phát cần nhóm xác nhận trước release.
- develop ban đầu chưa có V3 hoặc nền Backend. SQL/ERD đưa sang nguyên bản QLDA-27; nhánh QLDA-32 có nền riêng cần review khi merge.
- Không có kết nối Jira đăng nhập để đọc/cập nhật live. Không tự commit, push, tạo/merge PR hoặc chuyển task Done.

## Kết luận kiểm thử

Code thuộc phạm vi QLDA-28 đã triển khai và đạt các bộ tự động ghi trên, sẵn sàng để người dùng cấu hình môi trường của mình và review. Task chưa được nghiệm thu toàn hệ thống hoặc xác nhận Done: còn kiểm tra GUI/tích hợp môi trường nhóm và review PR.
