# QLDA-29 — Báo cáo kiểm thử tại repo hiện tại

Ngày 11/12/2026, Asia/Bangkok. Tất cả code và lần chạy dưới đây thuộc repo New folder (2)/QLDA hiện tại. Không cần thư mục khác để chạy API hoặc import Postman.

## Hiện trạng Git và phạm vi

Nền là commit01dfe1b của QLDA-28. Các file QLDA-29 đang chưa commit trong chính repo này, trên nhánh hiện tại của người dùng. Không tự tạo nhánh, commit, push, merge, PR hoặc thay Jira. QLDA-28 chưa chứa trong develop khi kiểm tra; người dùng tự xử lý nhánh/phụ thuộc trước bàn giao.
Sáu GET công khai categories/services/packages và detail, tìm kiếm/lọc/sắp xếp/phân trang. Tái sử dụng app/pool/error handler. Không thêm dependency. Không thay schema, ERD, Frontend, mã tài khoản hay .env.

## Kết quả chạy lại tại đây

| Bộ | Tổng | PASS | FAIL |
|---|---:|---:|---:|
| Catalog unit |6|6|0|
| Catalog HTTP |4|4|0|
| Catalog MySQL integration |10|10|0|
| QLDA-28 hồi quy |37|37|0|
| Tổng Backend |57|57|0|
| Catalog Postman/Newman nhóm01–09 |22request/72assertions|22/72|0|
| Frontend tests có sẵn |15|15|0|

Coverage: Lines99.78%, Branches92.65%, Functions95.79%. Chỉ tính src đã nạp, không gồm server.js. Node report không có Statements riêng hoặc HTML. Không tuyên bố phủ mọi tình huống vận hành.

## Cách thực thi và môi trường

Windows, Node24.21.0, MySQL8.0.46. Cấu hình kết nối được đọc cục bộ từ .env hiện tại, không hiển thị/lưu mật khẩu trong báo cáo. Khi chạy integration, tiến trình con ghi đè NODE_ENV=test, DB_NAME=web_spa_test_qlda29_current20261211 và JWT_SECRET thử nghiệm ngẫu nhiên; giữ riêng schema phát triển web_spa_v3.
Không ghi dữ liệu catalog vào web_spa_v3 tự động. Seed/demo và hidden fixture chỉ tạo trong schema test; hidden fixture được dọn sau test. Schema test còn dữ liệu DEMO29 để có thể kiểm thử lại; không DROP dữ liệu.

Đã chạy npm.cmd test trong backend:33bài đạt. Sau đó chạy chính Node test runner với đủ unit/http/integration và coverage từ repo hiện tại, tương đương script test:coverage nhưng cấu hình test được truyền bằng environment riêng để không ghi đè .env/.env.test của người dùng. Các cờ: --test --test-concurrency=1 --experimental-test-coverage --test-coverage-include=src/**/*.js tests/unit/*.test.js tests/http/*.test.js tests/integration/*.test.js.
Newman6.2.3 được tải vào cache .local-test của repo, không thêm vào package.json. Chạy Collection Service_Catalog_API.postman_collection.json, Environment Local.postman_environment.json, base_url=http://127.0.0.1:5006, folder01–09, exit0. Server5006 chỉ dành cho kiểm thử, dùng cùng code app của repo và DB test.
Frontend: node --experimental-strip-types --test frontend/tests/*.test.mjs,15pass. git diff --check đạt; git diff xác nhận schema/ERD/Frontend/auth không đổi.

## Những gì đã kiểm tra

Active và hidden theo cả cây category/service/package; detail404;6GET không JWT; phân trang COUNT và thứ tự phụ ID; min/max và giao bộ lọc; search tiếng Việt không dấu; %_! literal; SQL-looking input không thành SQL; tham số duplicate/array/unknown sai400; tiền DECIMAL string; package price là toàn gói, duration mỗi buổi;500không lộSQL; GETkhông tạo đơn/lịch/thanh toán. Seed chạy2lần không nhân bản dịch vụ demo.

## Giới hạn và chưa chạy

Postman Desktop GUI và minh chứng tay chưa chạy trong lượt này. Collection đã chạy thật bằng Newman. Nhóm10hidden chưa chạy bằng Newman vì cần ID fixture tay riêng; các quy tắc hidden đã test trong MySQL.
Chưa tích hợp UI hoặc test production/load. COUNT/list là2query có thể lệch tạm khi catalog đổi đồng thời. Seed chỉ demo, không phải bảng giá thật; chỉ chạy tuần tự, không bảo đảm đồng thời do schema không có UNIQUE tên service/package. Không sửa schema để giải quyết ngoài phạm vi.
Giới hạn JWT cũ của QLDA-28 giữ nguyên, không thay logic tài khoản. Chính sách thanh toán: đặt trên website, thu đủ một lần tại Spa trước thực hiện; task này không triển khai thu tiền.
Không truy cập live Jira. Người dùng tự branch/commit/push; không xác nhận task Done thay nhóm.
