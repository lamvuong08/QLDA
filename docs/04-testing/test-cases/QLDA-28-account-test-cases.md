# Test case tài khoản QLDA-28

Ngày lập 11/12/2026 (Asia/Bangkok). Phạm vi auth WBS1.5.3.2/1.5.3.3, YC01. Dùng dữ liệu giả, không gọi DB chính trong integration test.

Điều kiện chung: Backend đã cài dependencies. Unit dùng mock repository/email; HTTP dùng app thật + repository bộ nhớ; integration dùng MySQL8.0.16+ và SMTP loopback trong tiến trình test. Mỗi bài integration tạo email `qlda28-it-<run>-<n>@example.test`, mật khẩu thử nghiệm >=8 ký tự. Postman bắt đầu từ request Register để tạo email mới, giữ Environment xuyên suốt.
Mỗi dòng là một tình huống nghiệp vụ; một bài Node có thể assert nhiều dòng. Không cộng số dòng bảng thành số lượng bài test Node.

Ký hiệu U=backend/tests/unit/account.test.js, H=backend/tests/http/account.test.js, I=backend/tests/integration/account.test.js, P=Collection Main flow, M=thủ công chưa chạy UI. Kết quả tự động thực tế xem Test Report; M không được đánh dấu đã chạy.

| ID | Tiền điều kiện / dữ liệu | Bước thực hiện | Mong đợi | Bộ kiểm tra |
|---|---|---|---|---|
| A01 | Email mới, tên, password hợp lệ | POST register | 201, CUSTOMER, status1 | U,H,I,P |
| A02 | Email A01 đã tồn tại | POST register cùng email | 409, không thêm bản ghi | U,H,P |
| A03 | Email `bad` | POST register | 400 | U |
| A04 | Body thiếu email/password/tên | POST register | 400 | U,H,P |
| A05 | Password ngắn hoặc >72byte Unicode | POST register | 400, không cắt ngầm | U,H |
| A06 | Body role ADMIN | POST register | 400, không nâng quyền | U,H,P |
| A07 | Body role STAFF | POST register | 400 | U,H,P |
| A08 | Body trang_thai/password_hash | POST register | 400 | U |
| A09 | Hai request cùng email mới | Gửi đồng thời POST register | Chính xác 201+409, một user | U,I |
| A10 | Tài khoản vừa tạo | Đọc DB và compare bcrypt | Không lưu plain password, compare đúng | U,I |
| A11 | Response tài khoản | Kiểm tra khóa JSON | Không password_hash/reset hash/hạn reset | U,H,P |
| A12 | Email viết hoa/có khoảng trắng | POST register | Lưu lowercase đã trim | U,H |
| A13 | Phone sai/tên rỗng | POST register | 400 | U |
| L01 | Tài khoản hoạt động, mật khẩu đúng | POST login | 200, access_token verify đúng | U,H,I,P |
| L02 | Password sai | POST login | 401 | U,H,I,P |
| L03 | Email không tồn tại | POST login | 401 cùng lỗi L02 | U,I |
| L04 | trang_thai=0 trong test DB | POST login | 401, không cấp JWT | U,I |
| L05 | Thiếu dữ liệu | POST login | 400 | H |
| L06 | Vượt limit IP cấu hình test | Gọi login/register/forgot/reset/change lặp | 429 | H |
| J01 | Không Authorization | GET me | 401 | U,H,P |
| J02 | Bearer invalid | GET me | 401 | H,P |
| J03 | JWT hết hạn | Verify/gọi GET me | 401 | U,H |
| J04 | JWT sửa chữ ký | Verify JWT | Bị từ chối | U |
| J05 | JWT thuật toán/audience/sub sai | Verify JWT | Bị từ chối | U |
| J06 | CUSTOMER + token hợp lệ | Gọi admin route trong app test | 403 | U,H,I |
| J07 | STAFF + token hợp lệ | Gọi admin route trong app test | 403 | H,I |
| J08 | ADMIN trong DB | Gọi admin route trong app test | 200 | H,I |
| J09 | Khóa tài khoản sau login | GET me bằng JWT cũ | 401 | U,H,I |
| J10 | Đổi role sau login | Gọi admin route bằng JWT cũ | Dùng role DB hiện tại | U,H,I |
| J11 | Xóa user trong mock sau login | GET qua authenticate | 401 | U |
| U01 | User chưa có hoso | GET me | 200, hoso=null | U,H,I,P |
| U02 | Body có tên và ngày sinh/giới tính | PATCH me | Hai bảng cập nhật đúng | U,H,I,P |
| U03 | User chưa có hoso | PATCH trường hoso hai lần | Một hoso duy nhất | I |
| U04 | Ngày 2024-02-30/tương lai/ENUM sai | PATCH me | 400 | U,P |
| U05 | Body role/status/user_id/reset hash | PATCH me | 400 | U,H,I,P |
| U06 | UserA gửi id của userB | PATCH/GET me | Không sửa/đọc userB | I |
| U07 | Profile SQL lỗi giữa transaction | Gọi repository với enum sai | Rollback cả tên và hoso | I |
| U08 | Trường nullable đang có dữ liệu | PATCH null | Dữ liệu được xóa đúng | U,I |
| U09 | Avatar javascript hoặc ghi chú quá dài | PATCH me | 400 | U |
| R01 | Email tồn tại và email không tồn tại | POST forgot hai lần | Response công khai giống nhau | H,I |
| R02 | Email tồn tại, SMTP test hoạt động | POST forgot, đọc thư test | Token random trong thư, DB chỉ hash | U,I |
| R03 | Token không hợp lệ | POST reset | 400 | I |
| R04 | Token quá hạn trong DB test | POST reset | 400 | U,I |
| R05 | Token hợp lệ | POST reset, login password mới/cũ | 200, password mới đúng, cũ401 | U,H,I |
| R06 | Token vừa dùng | POST reset lần hai | 400 | U,H,I |
| R07 | Hai request cùng reset token | POST reset đồng thời | Một200, một400 | U,I |
| R08 | User bị khóa sau forgot | POST reset | 400 | U,I |
| R09 | SMTP lỗi hoặc disabled | Gọi forgot | Lỗi gửi dọn token, response trung tính; disabled503 | U |
| C01 | Mật khẩu hiện tại đúng | PATCH password, login mới | 200, login mới thành công | U,H,I,P |
| C02 | Mật khẩu hiện tại sai | PATCH password | 401, không đổi password | U,H,I,P |
| C03 | Có reset token chưa dùng | Đổi password rồi dùng token cũ | Reset400 | U,I |
| S01 | Email chứa SQL injection | POST login/register | 400 | H,P |
| S02 | Họ tên có chuỗi giống SQL | PATCH me | Lưu literal, không đổi role | I |
| S03 | Lỗi nội bộ chứa secret trong test | Gọi route lỗi của app test | 500 không lộ chi tiết | H |
| S04 | JSON sai hoặc body>32KB | POST endpoint | 400/413 | H |
| S05 | NODE_ENV/test DB sai | Chạy guard setup/cleanup | Từ chối DB chính | U |
| S06 | App production | Gọi /test/admin | 404 | H |
| S07 | Khởi tạo schema test từ V3 | SHOW TABLES test schema | Đủ14 bảng, không chuyển schema chính | I |
| M01 | Postman Desktop cài trên máy | Import, chọn Environment, Run Main flow | Tương đương 18 request/59assert của Newman | M |
| M02 | Mailpit hoặc SMTP của nhóm | Forgot, đọc thư, copy token và reset trên Postman | Reset200, replay400 | M |
| M03 | Browser/UI được nhóm tích hợp sau | Đăng ký/login/hồ sơ trên giao diện | FE xử lý response đúng | Ngoài task, M |

Phân quyền 403 dùng route chỉ gắn trong bộ test; không hướng dẫn gọi route debug trên server thật. Các test case M chưa chạy không làm sai kết quả automated đã ghi, nhưng vẫn cần khi nghiệm thu thực hành.
