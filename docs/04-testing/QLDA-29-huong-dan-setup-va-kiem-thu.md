# QLDA-29 — Thực hành và bàn giao

## 1. Vị trí code và Git

Dùng duy nhất repo hiện tại: C:\Users\nguye\OneDrive\Máy tính\New folder (2)\QLDA. Code QLDA-29 nằm ngay trong backend/src/modules/catalog của repo này. Không mở repo hoặc worktree khác để chạy.

Người dùng tự tạo nhánh/commit/push. Các thay đổi QLDA-29 đang chưa commit trên nhánh QLDA-28 hiện tại; chưa tạo nhánh mới hoặc merge/cherry-pick. QLDA-28 chưa vào develop tại thời điểm rà soát. Trước bàn giao, người dùng xử lý nhánh/phụ thuộc theo quy trình nhóm; không commit task29 vào commit task28 đã push.

Chạy git status, git branch --show-current và git diff để review. Không có dependency mới, không cần npm install lại.

## 2. Kiểm tra MySQL hiện có

Mở Workbench → Local instance MySQL80 → schema web_spa_v3, chạy:

```sql
SELECT COUNT(*) AS so_danh_muc FROM web_spa_v3.danhmuc;
SELECT COUNT(*) AS so_dich_vu FROM web_spa_v3.dichvu;
SELECT COUNT(*) AS so_goi FROM web_spa_v3.goilieutrinh;
```

Không tạo lại Database hoặc chạy schema cũ. Không cần xóa dữ liệu để test GET.

## 3. Seed demo khi cần

Seed là dữ liệu mẫu; schema là cấu trúc bảng. Nếu dữ liệu thật đã đủ cho thao tác tay, không cần nhập seed. Collection tự động nhóm01–09 cần dữ liệu DEMO29 để kiểm tra kết quả dương không rỗng.
Trong Workbench chọn File → Open SQL Script → `database/seeds/02_service_catalog_seed.sql`, kiểm tra USE web_spa_v3, nhấn tia sét chạy toàn bộ một lần, xem Action Output không có lỗi, Refresh Schemas.
Seed thêm 3 danh mục/9 dịch vụ/6 gói DEMO29, giá minh họa. Không UPDATE/DELETE, chạy lại tuần tự không tạo trùng các tên chưa bị sửa. Không chạy hai lần import đồng thời.

```sql
SELECT danhmuc_id,ten_danh_muc,trang_thai FROM web_spa_v3.danhmuc WHERE ten_danh_muc LIKE 'DEMO29%';
SELECT dichvu_id,ten_dich_vu,don_gia,thoi_luong FROM web_spa_v3.dichvu WHERE ten_dich_vu LIKE 'DEMO29%';
SELECT goi_id,ten_goi,so_buoi,don_gia,thoi_han_ngay FROM web_spa_v3.goilieutrinh WHERE ten_goi LIKE 'DEMO29%';
```

## 4. Chạy Backend

Mở đúng thư mục QLDA hiện tại trong VS Code. Giữ nguyên backend/.env đã cấu hình ở QLDA-28, không copy đè. Terminal từ gốc repo:

```powershell
cd backend
npm.cmd run db:check
npm.cmd run dev
```

Giữ DB_USER/DB_PASSWORD/JWT_SECRET, không gửi chúng vào chat. Không có dependency mới nên không cần cài lại. Nếu mới clone ở máy khác, npm.cmd ci trước.
Nếu server đang chạy đang chiếm5000, Ctrl+C trong đúng Terminal cũ rồi chạy Backend hiện tại; hoặc đổi PORT của Backend hiện tại và base_url tương ứng. Thay routes thì watch tự restart, có thể Ctrl+C/chạy lại để chắc chắn. Giữ Terminal chạy khi dùng Postman.
Output mong đợi minh họa: `Backend: http://localhost:5000 | MySQL đã kết nối`. Kiểm tra GET /api/health trước khi thử catalog.

## 5. Import Postman Desktop

Dùng Postman Desktop đã cài ở QLDA-28, không cần Cloud Agent. Mở Workspace dự án → Import → `tests/postman/Service_Catalog_API.postman_collection.json`.
Giữ Environment QLDA28 Local có sẵn, base_url=http://localhost:5000. Không phải import bản Local lần nữa nếu bạn đã có: scripts có thể tự tạo category_id/service_id/package_id/first_page_ids vào Environment đang chọn.
File Local.postman_environment.json trong repo đã bổ sung biến, giữ các biến Account API cũ với giá trị mẫu trống, không chứa token/password thật.
Collection/request catalog là No Auth, không kế thừa token Account. Ai chưa login vẫn xem được sản phẩm, nhưng không có quyền tạo đơn hay quản trị qua các GET này.

## 6. Categories

Mở nhóm01 → Get Categories → GET `{{base_url}}/api/categories?search=DEMO29` → Send. Mong đợi200, data array có 3 danh mục demo. Test Results kiểm tra envelope/pagination và nonempty. Script lưu category_id từ hàng đầu.
Mở Category detail → Send, kiểm tra ID và tên khớp. Không hardcode ID1 vì Database của bạn có thể đã có dữ liệu trước.

## 7. Services

Nhóm02 → Get Services → Send, kiểm tra tên, giá dạng chuỗi DECIMAL, thời lượng phút/buổi và tên danh mục. Script lưu service_id.
pagination.page là trang hiện tại; limit là kích thước tối đa; total là tổng kết quả khớp mọi bộ lọc; total_pages là số trang, không phải số bản ghi đang trả.
Đối chiếu SELECT dichvu_id,ten_dich_vu,don_gia,thoi_luong trong Workbench. Nếu không có DEMO29 thì nonempty assertion FAIL đúng mục đích: nhập seed hoặc dùng request riêng để kiểm tra dữ liệu thật.

## 8. Search và filter bằng Params

Chọn request dịch vụ → Params. Thêm search=massage, category_id lấy từ Environment, min_price=200000,max_price=500000,min_duration=30,max_duration=90.
Bật checkbox tham số để dùng, tắt để bỏ; Send lại sau mỗi thay đổi để quan sát. Mọi bộ lọc kết hợp AND, search có thể match tên hoặc mô tả ngắn.
Giá dịch vụ là giá một buổi. Với gói, giá lọc là giá cả gói và duration vẫn là phút/buổi.
Search `cham soc` trên seed khớp `Chăm sóc`. `%`/`_` là ký tự literal, không phải wildcard bạn điều khiển. Không có kết quả vẫn200,data=[],total=0.

## 9. Sort và pagination

Nhóm05 chạy Price ASC page1, sau đó Page2. Dữ liệu demo cần >=3 hàng. Kiểm tra page1 có2 hàng, page2 không lặp ID trang trước. Thử sort_order=desc trong Params.
Frontend dùng total để vẽ số trang, reset page=1 khi đổi bộ lọc; không lấy hết bảng về tự phân trang.

## 10. Chi tiết dịch vụ

Nhóm02 Service detail dùng service_id đã lưu. Response có mô tả ngắn/chi tiết, lợi ích, quy trình, lưu ý, giá, thời lượng. Một số dữ liệu thật có thể NULL theo schema.
Thử ID2147483647 không tồn tại →404; abc hoặc0 →400. Endpoint chỉ đọc, không có đặt lịch ngầm.

## 11. Gói liệu trình

Nhóm06 Get Packages lưu package_id, rồi Package detail. Đọc so_buoi,don_gia,thoi_han_ngay,thoi_luong và tên dịch vụ/danh mục.
Nhóm07 lọc số buổi3..8, giá500000..2000000 và sort sessions asc; assertions xác nhận không rỗng và từng hàng đúng khoảng.
Thử thêm service_id/category_id trong Params. so_buoi là số buổi giới thiệu của gói, không phải số buổi còn lại khách đã mua. Gói này chưa kích hoạt và GET không tạo đơn.

## 12. Dữ liệu sai và hidden

Nhóm08/09 có ID sai, page0,limit101,min>max, sort injection, tham số lặp và SQL-looking search.
400 nghĩa input không hợp lệ;404 là tài nguyên không tồn tại/không được công khai;500 là lỗi hệ thống đã ẩn chi tiết, không phải lỗi cú pháp query của client thông thường.
Nhóm10 là tùy chọn, cần hidden_category_id/hidden_service_id/hidden_package_id từ fixture DB test. Không sửa dữ liệu thật để chụp ảnh404.
Integration tự tạo hidden fixture, test cả cha ẩn và dọn sau chạy nên ID đó không còn dùng được sau khi test kết thúc. Muốn demo tay, dùng schema test riêng và fixture tạm của nhóm, tra ID rồi đặt biến local. Nếu chưa chuẩn bị, bỏ chọn nhóm10; không báo nó đã chạy.

## 13. Collection Runner

Nhấn Run trên Collection, chọn đúng Environment, chọn nhóm01–09 theo thứ tự, bỏ nhóm10, Iterations=1 → Run. Kết quả tham chiếu của Newman:22request/72assertions đạt.
Test Results không chỉ kiểm tra status mà còn nonempty, ID, khoảng lọc, sort và page không lặp. Nếu FAIL xem request, body và điều kiện assertion; không sửa expected để che lỗi.
Chỉ chạy lại nhóm detail có thể thiếu ID nếu chưa chạy list. Lưu/export kết quả nếu phiên bản hỗ trợ; không chia sẻ giá trị token từ Environment Account.

## 14. Unit/HTTP test

```powershell
npm.cmd run test:catalog
node --test tests/unit/catalog.test.js
node --test tests/http/catalog.test.js
npm.cmd test
```

Unit kiểm tra validation/BigInt giá/bind SQL/service; HTTP kiểm tra app thật nhưng repository mock. Chỉ integration mới dùng MySQL thật.
Đọc tên bài PASS/FAIL, số tests/suites; khi lỗi xem stack chỉ đến file test/source. Không cài Jest vì Node test runner đã có sẵn.

## 15. Integration MySQL

Tái sử dụng .env.test nếu đã có; nếu chưa, copy .env.test.example và điền tài khoản MySQL của môi trường test, JWT_SECRET riêng. DB_NAME bắt buộc web_spa_test hoặc web_spa_test_suffix; NODE_ENV=test. Không dùng web_spa_v3.

```powershell
npm.cmd run db:test:setup
npm.cmd run test:catalog:integration
npm.cmd run test:integration
```

Setup tạo cấu trúc V3 ở test schema bằng bản sao đổi CREATE/USE, không sửa SQL nguồn. Catalog test nhập seed demo hai lần để kiểm tra không nhân bản, giữ các DEMO29 để có thể dùng Newman; hidden fixture được xóa theo đúng ID trong DB test. Auth test vẫn dọn namespace riêng và đóng pool/SMTP.
Lượt kiểm thử lại tại repo này dùng MySQL Server local hiện có với schema test riêng web_spa_test_qlda29_current20261211. Không đổi dữ liệu web_spa_v3. Bạn cấu hình DB test riêng trong .env.test của mình, không cần khởi tạo lại Database phát triển.

## 16. Coverage và hồi quy

```powershell
npm.cmd run test:coverage
```

Chạy đủ unit/HTTP/MySQL của cả hai module. Kết quả phiên này57bài đạt, trong đó37QLDA-28 và20QLDA-29. Coverage đo file src đã được nạp, không gồm server.js.
Lines=dòng, Branches=nhánh điều kiện, Functions=hàm. Statements=câu lệnh; Node report hiện không có cột Statements, không xuất HTML. Không tự tạo đường dẫn HTML chưa tồn tại.
Coverage cao không thay thế kiểm tra ẩn theo cây quan hệ, số tiền chính xác và nghiệp vụ. Các nhánh lỗi cấu hình/SMTP chưa phủ hết đã ghi trong báo cáo QLDA-28.

## 17. Xử lý lỗi

| Lỗi | Cách kiểm tra/xử lý |
|---|---|
| Backend không chạy / Cannot find module | Đúng thư mục QLDA/backend chưa? npm.cmd ci khi mới lấy repo; giữ .env |
| Port in use | Dừng đúng server đang chạy hoặc đổi PORT/base_url, không tắt MySQL |
| ECONNREFUSED / Could not send request | Backend/Server MySQL đã chạy? đúng host/cổng? dùng Postman Desktop cho localhost |
| Access denied | DB_USER/password/quyền schema; không gửi password vào chat |
| Unknown database/table/column | db:check và SHOW CREATE TABLE, dùng V3; không chạy script11bảng cũ |
| List rỗng | Kiểm tra dữ liệu và bộ lọc; nhập seed nếu chỉ mới có bảng; thử bỏ Params |
| Không thấy dịch vụ/gói ẩn | Hành vi đúng; phải active cả tài nguyên và các cha |
|400| Kiểm tra min<=max,page>=1,limit<=100,sort allowlist, không tham số lặp/unknown |
|404| ID sai/ẩn/cha ẩn; lấy ID từ list cùng môi trường |
|500| Chạy db:check, kiểm tra schema; không bật trả SQL/stack cho client |
| No Environment/base_url sai | Chọn QLDA28 Local, chỉnh base_url theo PORT, không Cloud Agent |
| category_id/service_id chưa có | Chạy request list của nhóm01/02 trước detail/filter |
| DB test thiếu fixture | db:test:setup rồi test:catalog:integration; tuyệt đối không đổi DB_NAME sang DB chính |
| Test treo | Xem after đã pool.end chưa, có server bị giữ ngoài test không; Ctrl+C phiên test khi cần |

## 18. Minh chứng và bàn giao

Chụp dữ liệu ba bảng demo, Backend chạy, list/detail categories/services/packages, search không dấu, filtergiá, sort/page,400/404, Runner, terminal unit/integration/coverage. Đề xuất thư mục docs/04-testing/evidence/QLDA-29/. Không dựng ảnh giả hoặc lộ .env/token/password/dữ liệu cá nhân.
Demo theo thứ tự: count/seed → chạyserver → categories → services/filter/page/detail → packages → invalid → Runner → automated regression.

Danh sách file task: backend/src/modules/catalog/{catalog.validation,catalog.repository,catalog.service,catalog.routes}.js; backend/src/app.js; backend/package.json; backend/scripts/build-catalog-artifacts.js; backend/tests/{unit,http,integration}/catalog.test.js; database/seeds/{README.md,02_service_catalog_seed.sql}; tests/postman/{Service_Catalog_API.postman_collection.json,Local.postman_environment.json}; docs/03-design/api/{service-catalog-api.md,service-catalog.openapi.json}; docs/04-testing/QLDA-29-{test-cases,test-report,huong-dan-setup-va-kiem-thu}.md; backend/README.md.

Trước khi bạn tự tạo nhánh/commit, kiểm tra git status/diff, tên lệnh Jira chính xác và phụ thuộc QLDA-28. Tài liệu không tự đặt tên thay bạn. Đừng git add .; chỉ stage các file trong danh sách khi đã áp dụng sang nhánh task đúng. Xem git diff --cached và --check trước khi commit. Không stage .env/.env.test/node_modules/.local-test. Người dùng tự quyết định push/PR, không có thao tác xuất bản tự động.
PR đề xuất (chưa tạo): “QLDA-29 Tạo API dịch vụ, gói”; body ghi6GET công khai, reusable QLDA-28, seed demo,20testcatalog+37regression, Postman22request/72assertions, không schema/Frontend/đặt lịch/thanh toán. Base develop chỉ khi nền auth đã có hoặc nhóm chấp thuận cách xử lý phụ thuộc.
Comment Jira đề xuất: “Đã triển khai catalog công khai và test trong repo hiện tại; kết quả và hướng dẫn tại docs/04-testing/QLDA-29-test-report.md. Chưa tạo nhánh/commit/push; người phụ trách tự bàn giao. Giá seed chỉ minh họa; cần nghiệm thu tích hợp UI.” Không tự chuyển Done.
