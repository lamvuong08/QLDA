# Database MySQL · An Mộc Spa

QLDA-27 cung cấp [schema V3](schema/01_web_spa_v3_erd.sql) và [ERD](../docs/03-design/erd/erd_webSpa.mwb). QLDA-85 bổ sung lệnh triển khai, lịch sử phiên bản, seed và kiểm tra cấu trúc. MySQL cần từ 8.0.16 để thực thi CHECK. Bộ kiểm thử thực tế dùng MySQL 8.0.46.

| Thành phần | Mục đích |
|---|---|
| `schema/01_web_spa_v3_erd.sql` | Cấu trúc gốc gồm 14 bảng nghiệp vụ |
| `migrations/v3-structure.json` | Kết quả SHOW CREATE TABLE từ schema sạch, dùng để đối chiếu cột, PK, FK, UNIQUE, CHECK, ENUM, engine và collation |
| Bảng `schema_migrations` | Phiên bản, SHA-256 của SQL baseline và thời điểm áp dụng |
| `seeds/02_service_catalog_seed.sql` | Dữ liệu mẫu DEMO29 gồm 3 danh mục, 9 dịch vụ, 6 gói |

Mỗi schema có 14 bảng nghiệp vụ và 3 bảng hệ thống: `schema_migrations`, `chatbot_settings`, `chatbot_usage`. Trước đây 3 bảng này nằm ở schema `<schema>_meta`. `db:migrate` tự chép dữ liệu cũ sang schema chính, không sửa hay xóa schema cũ.

Runner hiện có một phiên bản `001-v3-baseline`. Nó tạo bảng nếu schema đích chưa có bảng, hoặc kiểm tra đủ 14 bảng đã có trước khi ghi baseline. Chạy lại trả `applied:false`. So sánh cấu trúc bỏ qua bộ đếm AUTO_INCREMENT vì giá trị đó phụ thuộc dữ liệu. Nếu MySQL phiên bản khác xuất DDL khác hoặc schema chỉ có một phần bảng, runner dừng để kiểm tra. Không có migration nâng cấp schema nghiệp vụ trong QLDA-85. Khi cần migration tiếp theo, thêm bước phiên bản mới vào runner qua PR và kiểm thử trên DB riêng. DDL MySQL có thể tự commit, nên không sửa lịch sử hay chạy lệnh phá cấu trúc để phục hồi.

## Chạy trên Windows

1. Mở đúng repo trong VS Code và kiểm tra MySQL đang chạy.

   ```powershell
   cd "C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA\backend"
   Get-Service MySQL80
   npm.cmd ci
   if (-not (Test-Path .env.test)) { Copy-Item .env.test.example .env.test }
   code .env.test
   ```

2. Trong `.env.test`, đặt `NODE_ENV=test`, `DB_NAME=web_spa_test_qlda85_manual`, `PORT=5001`, `CORS_ORIGIN=http://localhost:5173`, thông tin kết nối MySQL local, JWT secret riêng và `TEST_ACCOUNT_PASSWORD` riêng. Mật khẩu fixture ít nhất 8 ký tự, không chỉ có khoảng trắng, tối đa 72 byte UTF-8. Tài khoản MySQL dùng để setup cần quyền tạo schema đích và schema metadata. Giữ file cấu hình ở local.

3. Chạy lần lượt. Dừng và đọc lỗi nếu bước trước thất bại.

   ```powershell
   npm.cmd run db:status -- --test
   npm.cmd run db:migrate -- --test
   npm.cmd run db:migrate -- --test
   npm.cmd run db:seed -- --test --accounts
   npm.cmd run db:seed -- --test --accounts
   npm.cmd run db:status -- --test
   ```

   Lần đầu trên schema mới trả `applied:true`, lần hai trả `applied:false`. Bỏ `--accounts` nếu chỉ cần catalog. Seed có khóa chạy đồng thời trong runner và dùng một transaction. Nếu đã có fixture, password, role và trạng thái cũ được giữ. Lệnh `fixtures:test` cũ có chủ đích reset fixture, tránh dùng khi muốn giữ mật khẩu hiện có.

4. Trong Workbench, refresh Schemas rồi chạy các truy vấn sau. Đổi hậu tố nếu bạn đặt tên schema khác. Chụp kết quả số bảng, phiên bản, vai trò và số lượng. Các truy vấn không chọn hash hay token.

   ```sql
   USE web_spa_test_qlda85_manual;
   SELECT DATABASE() AS schema_name;
   SHOW FULL TABLES;
   SELECT version, applied_at FROM web_spa_test_qlda85_manual.schema_migrations;
   SELECT role, COUNT(*) AS total FROM `user` GROUP BY role;
   SELECT 'danhmuc' AS resource, COUNT(*) AS total FROM danhmuc
   UNION ALL SELECT 'dichvu', COUNT(*) FROM dichvu
   UNION ALL SELECT 'goilieutrinh', COUNT(*) FROM goilieutrinh;
   SELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE
   FROM information_schema.TABLE_CONSTRAINTS
   WHERE CONSTRAINT_SCHEMA = DATABASE()
     AND TABLE_NAME IN ('user', 'hoso', 'danhmuc', 'dichvu', 'goilieutrinh')
   ORDER BY TABLE_NAME, CONSTRAINT_TYPE, CONSTRAINT_NAME;
   ```

   Với schema test sạch, mỗi role có một tài khoản, catalog có 3/9/6 dòng. Dùng `SHOW CREATE TABLE user;` để xem ENUM và CHECK. Khi kiểm tra schema test, không execute trực tiếp file SQL gốc trong Workbench vì file đó có `USE web_spa_v3`. Runner loại bỏ câu `USE` gốc trước khi chạy và kiểm tra DB đang chọn.

5. Trong terminal Backend, chạy `npm.cmd run start:test` và xác nhận log ghi đúng schema test và port 5001. Dùng Postman Desktop import hai collection dưới `tests/postman` và Local environment. Đặt `base_url=http://localhost:5001`, `frontend_origin=http://localhost:5173`, `fixture_password` bằng giá trị bạn đặt khi seed lần đầu. Không xuất environment đã điền mật khẩu.

   - Account API: chạy nhóm 01 và 05, rồi 06 và 07. Xóa cookie localhost khi chuyển qua bài test Bearer hoặc dùng cookie jar riêng. Nhóm SMTP/token thủ công cần cấu hình riêng.
   - Catalog API: chạy nhóm 01–09. Lấy ID từ dữ liệu trả về hoặc Workbench nếu schema đã có dữ liệu. Nhóm 10 cần fixture ẩn riêng.
   - CORS: tạo `OPTIONS /api/services` với `Origin`, `Access-Control-Request-Method: GET` và tùy chọn `Access-Control-Request-Headers: x-auth-mode`. Origin cấu hình nhận 204 với `Access-Control-Allow-Origin` và credentials. Origin sai nhận 204 không có hai header đó. Postman vẫn có thể gửi HTTP vì CORS là quy tắc trình duyệt.
   - Validation: thử `GET /api/services?limit=101`, mong đợi 400. Limiter dùng chung danh mục, dịch vụ, gói và giới hạn 120 lượt/phút/IP. Test HTTP bên dưới dùng ngưỡng 2 để chứng minh 429 bằng vài request. Nếu cần ảnh Postman 429, dùng Collection Runner gửi 121 lượt GET catalog trong một phút trên server test local, không chạy trên server chung.
   - Chụp Test Results, status 429/Retry-After hoặc header CORS. Che cookie, token và mật khẩu.

6. Chạy test tự động trong terminal Backend khác.

   ```powershell
   npm.cmd test
   npm.cmd run test:integration
   cd ../frontend
   npm.cmd test
   ```

   Integration dùng `.env.test` và tạo schema ngẫu nhiên riêng để xác minh DB trống, DB có dữ liệu và phát hiện sai cấu trúc. Các schema test được giữ để xem kết quả. Chỉ chạy trên MySQL local dành cho test.

## QLDA-92 · Ca làm mẫu và nghiệm thu đặt lịch

Khung giờ trống được tính động theo ca và lịch của STAFF. Trong V3, `lichlamviec` lưu ca theo ngày và nhân viên, `lichhen` lưu khoảng thời gian đã đặt, `nhaclich` lưu công việc xác nhận và nhắc lịch kèm thời điểm dự kiến, trạng thái. Kiểm tra cấu trúc bằng `db:status`. Việc gửi thông báo do luồng nhắc lịch xử lý.

Trong `backend/.env.test`, đặt `DB_NAME=web_spa_test_qlda92_manual`, `NODE_ENV=test`, `PORT=5001`, `MAIL_MODE=disabled` và một `TEST_ACCOUNT_PASSWORD` riêng. Từ thư mục `backend` chạy:

```powershell
npm.cmd run db:migrate -- --test
npm.cmd run db:seed -- --test --booking
npm.cmd run db:status -- --test
npm.cmd run start:test
```

Seed dùng catalog DEMO29, thêm hai khách, hai STAFF và một ADMIN trong schema test. Mật khẩu dùng giá trị trong `.env.test`. Trên schema mới, kết quả `scenarios` theo giờ Việt Nam gồm ngày mai có **1 STAFF**, ngày kế tiếp có **2 STAFF** (ca 09:00–12:00) và ngày thứ ba **không có ca**. Xem `active_staff` để biết số STAFF thực tế nếu đã có dữ liệu. Chạy lại trong cùng ngày giữ nguyên tài khoản, mật khẩu và mọi ca đã có. Các ngày mẫu dịch theo ngày chạy lệnh. Seed chuẩn bị ca, không tạo trước lịch hoặc bản ghi nhắc.

Dùng `booking_service_id`, ngày trong `scenarios` và hai email khách trong kết quả. Với collection Appointment API, đặt `base_url=http://localhost:5001`, `booking_customer_email` và `fixture_password` theo tài khoản mẫu. Kiểm tra GET giờ trống cho cả ba ngày. Trên ngày có một STAFF, nếu hai khách cùng đặt một giờ còn trống thì một yêu cầu trả `201` và yêu cầu kia trả `409 SLOT_UNAVAILABLE`. Sau khi hủy hợp lệ, giờ có thể xuất hiện lại. Ngày có hai STAFF cho phép hai khách đặt cùng giờ nếu cả hai nhân viên còn khả dụng.

Trong MySQL Workbench, chọn schema test và đối chiếu dữ liệu trước/sau đặt hoặc hủy:

```sql
USE web_spa_test_qlda92_manual;
SELECT DATABASE();
SELECT nhanvien_id, ngay, gio_bat_dau, gio_ket_thuc, trang_thai
FROM lichlamviec ORDER BY ngay, nhanvien_id;
SELECT l.lichhen_id, l.nhanvien_id, l.ngay_gio_bat_dau, l.ngay_gio_ket_thuc,
       l.trang_thai AS lich, o.trang_thai AS don
FROM lichhen l
JOIN ct_donhang c ON c.ctdh_id = l.ctdh_id
JOIN donhang o ON o.donhang_id = c.donhang_id
ORDER BY l.lichhen_id DESC LIMIT 10;
SELECT lichhen_id, JSON_UNQUOTE(JSON_EXTRACT(noi_dung, '$.kind')) AS loai,
       thoi_gian_du_kien, trang_thai
FROM nhaclich ORDER BY nhaclich_id DESC LIMIT 20;
```

Chạy unit/HTTP không cần MySQL bằng `npm.cmd test`. Chạy hồi quy đặt lịch và seed bằng:

```powershell
node --test --test-concurrency=1 tests/integration/appointments.test.js tests/integration/booking-fixtures.test.js tests/integration/database-version.test.js
```

Các test tích hợp tạo schema test riêng. Để nghiệm thu, ghi lại đầu ra seed, kết quả giờ trống ở ba ngày, trạng thái lịch/đơn/nhắc trước và sau hủy, cùng tổng số test đạt.

## Setup website trên máy mới

### Có sẵn dữ liệu demo trên MySQL local

Ở thư mục `backend`, cài dependency bằng `npm.cmd ci`. Tạo `.env` từ `.env.example` nếu chưa có. Giữ `NODE_ENV=development`, `DB_NAME=web_spa_v3`, `DB_HOST=127.0.0.1`, `PORT=5000` và điền thông tin MySQL cùng JWT secret riêng. Bật `ALLOW_LOCAL_ACCOUNT_SEED=true` và giữ `MAIL_MODE=disabled`. Với tài khoản mẫu mới, `.env.example` đặt `LOCAL_ACCOUNT_SEED_PASSWORD=12345678`; có thể thay nếu muốn mật khẩu demo riêng.

```powershell
npm.cmd run setup:local
npm.cmd run dev
```

`setup:local` kiểm tra hoặc tạo baseline V3, thêm catalog DEMO29, hai CUSTOMER mẫu (`custom@gmail.com`, `custom2@gmail.com`), một STAFF, một ADMIN và ca STAFF 09:00–12:00 ngày mai theo giờ Việt Nam. Lệnh chỉ chạy trên MySQL development trực tiếp trên máy cá nhân. Chạy lại trong cùng ngày giữ mật khẩu, vai trò, giá và ca làm đã có. Nếu tài khoản mẫu đã có, mật khẩu hiện tại tiếp tục được dùng. Mỗi lần chạy vào ngày khác chuẩn bị ca cho ngày mai của ngày đó.

Kết quả in `booking_date`, `booking_service_id`, `customer_email` và `second_customer_email` để nhóm nhập vào Postman. Khi thử hai khách tranh chỗ, dùng `race_email_b=custom2@gmail.com` và `race_password_b` bằng mật khẩu mẫu local. Dùng `base_url=http://localhost:5000`, `booking_customer_email=custom@gmail.com` và đặt `fixture_password` theo mật khẩu tài khoản CUSTOMER local. Giữ các biến này trong environment local riêng. Nếu chạy collection trên schema này, các lượt đặt/hủy sẽ lưu lịch sử trong `web_spa_v3` local. Dùng schema test riêng ở phần trên khi cần tách dữ liệu nghiệm thu khỏi dữ liệu dev.

### Setup từng phần


1. Clone hoặc pull nhánh đã tích hợp QLDA-85. Chuẩn bị Node.js 22 trở lên và bật MySQL local. Mở PowerShell tại thư mục gốc của repo.

   ```powershell
   cd backend
   npm.cmd ci
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   code .env
   ```

2. Trong `.env`, giữ `NODE_ENV=development`, `DB_NAME=web_spa_v3`, `PORT=5000` và `CORS_ORIGIN=http://localhost:5173` nếu dùng cổng mặc định. Điền `DB_USER`, `DB_PASSWORD` theo MySQL trên máy và tự tạo `JWT_SECRET` riêng có ít nhất 32 ký tự. Ví dụ tạo secret bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Tài khoản chạy migration cần quyền tạo `web_spa_v3` và `web_spa_v3_meta` cùng các bảng tương ứng.

3. Chỉ chạy migration dưới đây trên MySQL local của thành viên. Nếu đang trỏ tới DB dùng chung, cần thống nhất với nhóm trước.

   ```powershell
   npm.cmd run db:status
   npm.cmd run db:migrate -- --allow-main
   npm.cmd run db:status
   ```

   DB mới được tạo đủ 14 bảng. DB đã có được đối chiếu cấu trúc trước khi ghi baseline vào bảng `schema_migrations`, giữ dữ liệu cũ. Nếu cấu trúc không khớp, runner dừng.

   Để tạo tài khoản mẫu trên MySQL local, thêm hai biến sau vào `backend/.env` và thay giá trị mật khẩu bằng mật khẩu riêng của bạn, ít nhất 8 ký tự, tối đa 72 byte UTF-8.

   ```env
   ALLOW_LOCAL_ACCOUNT_SEED=true
   LOCAL_ACCOUNT_SEED_PASSWORD=12345678
   ```

   Sau khi migration thành công, chạy ở thư mục `backend`.

   ```powershell
   npm.cmd run db:seed -- --local-accounts
   npm.cmd run dev
   ```

   Nếu không cần tài khoản mẫu, chỉ chạy `npm.cmd run dev`.

   Chế độ này chỉ nhận `NODE_ENV=development`, `DB_NAME=web_spa_v3` và địa chỉ MySQL loopback. MySQL phải chạy trực tiếp trên cùng máy và báo hostname trùng với máy đang chạy lệnh. Seed yêu cầu `MAIL_MODE=disabled`. Không bật cờ trên staging hoặc production. Có thể đặt lại `ALLOW_LOCAL_ACCOUNT_SEED=false` sau khi tạo tài khoản.

   Lệnh chỉ thêm tài khoản còn thiếu, băm mật khẩu bằng bcrypt và giữ nguyên mọi bản ghi trùng email. Nếu tài khoản mẫu đã có, dùng mật khẩu và vai trò hiện tại của tài khoản đó. Catalog DEMO29 vẫn dùng quy trình schema test ở trên.

4. Mở terminal thứ hai tại thư mục gốc của repo.

   ```powershell
   cd frontend
   npm.cmd ci
   npm.cmd run dev
   ```

   Mở `http://localhost:5173`. Frontend mặc định gọi `http://localhost:5000/api`. Nếu cần đổi URL, sao chép `frontend/.env.example` thành `frontend/.env.local` và chỉnh `VITE_API_BASE_URL`.

   Mở `http://localhost:5173/dang-nhap` và dùng `LOCAL_ACCOUNT_SEED_PASSWORD` đã đặt lúc tạo lần đầu.

   | Vai trò | Email mẫu | Trang sau đăng nhập |
   |---|---|---|
   | CUSTOMER | `custom@gmail.com` | `/ho-so` |
   | STAFF | `staff@gmail.com` | `/nhan-vien` |
   | ADMIN | `admin@gmail.com` | `/quan-tri` |


**Lưu ý cấu hình test.** `--test` chọn file `backend/.env.test` và yêu cầu `NODE_ENV=test` cùng tên schema `web_spa_test[_suffix]`. Biến môi trường đã có trong terminal vẫn ưu tiên hơn file, kể cả host và port MySQL. Dùng terminal mới với môi trường sạch và kiểm tra `db:status -- --test` trước khi ghi. File cấu hình thật giữ ở local. Các file `.env.example` và `.env.test.example` chỉ chứa mẫu, giá trị bí mật để trống.

## Đối chiếu QLDA-85

| WBS | Hoàn thành | Bằng chứng |
|---|---|---|
| 1.5.2.1 · 3h | Setup mới, tiếp nhận V3, ghi baseline, seed lặp an toàn | Hai lần CLI migrate, integration fresh/adopt/drift, seed hai lần |
| 1.5.2.2 · 2h | CORS origin chính xác, quota catalog 429, giữ validation và xác thực | 59/59 Backend unit/HTTP, 88 request và 348 assertion Newman |
| 1.5.2.3 · 4h | Xác minh 14 bảng, ràng buộc và seed ba role/cơ cấu catalog | 35/35 MySQL integration, status DB chính chỉ đọc, 79/79 Frontend regression |

Newman chạy Account nhóm 01/05/06/07 (66 request, 276 assertion) và Catalog nhóm 01–09 (22 request, 72 assertion). Postman Desktop GUI, nhóm tùy chọn và triển khai production chưa chạy. Kiểm thử dùng code nền QLDA-13 local cùng thay đổi QLDA-85.
