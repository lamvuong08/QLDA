# QLDA-12 — test case đăng ký tài khoản

Phiên bản: code chưa commit trên QLDA-29 tại nền `242b900`, ngày 12/12/2026. Trạng thái thực thi xem test report, không suy ra PASS từ bảng này.

Điều kiện S0: backend và frontend đang chạy, MySQL có V3; website `/dang-ky`. S1: như S0 và đã có tài khoản thử nghiệm. S2: môi trường test riêng, có thể kiểm soát phản hồi fetch. Mỗi ca reset form trước khi nhập.
Dữ liệu D: họ tên `QLDA12 Test`, email `qlda12-manual-<số riêng>@example.test`, điện thoại `0901234567`, mật khẩu thử `TestPassword123!`, xác nhận giống hệt. Không dùng thông tin thật.

| ID | Chức năng / điều kiện | Dữ liệu | Các bước | Kết quả mong đợi |
|---|---|---|---|---|
| TC01 | Mở form / S0 | Không | Mở `/dang-ky` | Đủ 5 trường có nhãn, giữ layout |
| TC02 | Đăng ký / S0 | D, email mới | Nhập đủ, nhấn Đăng ký | Một POST, 201, thông báo thật, CUSTOMER, sdt chuẩn hóa |
| TC03 | Bắt buộc / S0 | Các trường rỗng | Submit | Lỗi từng trường, focus đầu tiên, không request |
| TC04 | Email / S0 | `invalid`, `.a@example.com`, `a..b@example.com` | Thay email D, submit | Từ chối phía FE; gửi trực tiếp API cũng 400 |
| TC05 | Email trùng / S1 | Email đã tạo | Đăng ký lại | 409 DUPLICATE_EMAIL, lỗi ở email, giữ tên/email/điện thoại, xóa 2 mật khẩu |
| TC06 | Thiếu điện thoại / S0 | Rỗng hoặc bỏ sdt ở API | Submit / POST | FE từ chối; API 400 VALIDATION_ERROR, không chèn row |
| TC07 | Sai điện thoại / S0 | `0201234567`, `090abc4567`, sai độ dài | Submit / POST | Từ chối |
| TC08 | +84 / S0 | `+84 (901) 234-567` | Submit rồi SELECT tài khoản | API/DB sdt `0901234567` |
| TC09 | Mật khẩu ngắn / S0 | `1234567`, 7 emoji | Điền cả hai mật khẩu, submit | Từ chối, không request |
| TC10 | Đúng 72 byte / S0 | 72 chữ a; hoặc 24 chữ ắ | Điền cả hai, email mới, submit | 201; bcrypt xác minh được mật khẩu nguyên vẹn |
| TC11 | Vượt 72 byte / S0 | 73 chữ a; hoặc 25 chữ ắ | Điền cả hai, submit | FE từ chối; API 400 nếu gửi trực tiếp |
| TC12 | Unicode và khoảng trắng / S0 | ` Mật khẩu123! ` | Nhập nguyên vẹn 2 ô, submit | 201; bcrypt khớp nguyên văn, không khớp bản trim |
| TC13 | Toàn khoảng trắng / S0 | 8 dấu cách | Submit / POST | Từ chối ở FE và BE |
| TC14 | Xác nhận / S0 | Xác nhận khác một ký tự | Submit | Lỗi xác nhận, không gửi confirmPassword lên API |
| TC15 | Gửi nhiều lần / S0 | D | Submit liên tiếp khi đang gửi | aria-busy true, input disabled, nút aria-disabled, một POST, nút phục hồi khi lỗi |
| TC16 | Lỗi kết nối / S2 | D | Ngắt API hoặc fetch báo lỗi | Thông báo kết nối, không redirect, phục hồi nút |
| TC17 | Giới hạn / S2 | D | API/fetch trả 429 | Thông báo chờ, không thành công giả |
| TC18 | Lỗi hệ thống / S2 | D | API/fetch trả 500 | Thông báo chung, không lộ SQL/config/stack |
| TC19 | Điều hướng / S0 | D hợp lệ | Sau 201 chờ khoảng 1,2 giây | Sang `/dang-nhap?registered=success`, ghi rõ login còn demo, không tự đăng nhập |
| TC20 | Desktop / S0 | 1440×1000 | Mở form, quan sát | Không cuộn ngang, đủ trường, đúng màu/font/layout |
| TC21 | Tablet / S0 | 768×1024 | Mở form, quan sát | Trường trong viewport, không cuộn ngang |
| TC22 | Mobile / S0 | 390×844 | Mở form, cuộn, nhập | Bố cục mobile giữ nguyên, không cuộn ngang |
| TC23 | Hồ sơ / development | Phiên demo thử | Login demo rồi `/ho-so` | Form demo hoạt động; validateProfile giữ hành vi cũ |
| TC24 | Xác nhận đặt lịch / development | `service=massage`, ngày tương lai, giờ khả dụng | Mở xác nhận với phiên demo | Prefill và validation liên hệ cũ vẫn hoạt động; không gọi API booking |
| TC25 | Không giả xác thực / S0 | D | Hoàn tất đăng ký | Không tạo demo session/JWT, mật khẩu không chuyển sang login/storage |
| TC26 | Timeout / S2 | D | Fetch chờ đến abort 12 giây | Thông báo chưa xác nhận kết quả, phục hồi loading, không retry POST tự động |
| TC27 | Production demo guard | Bản build preview | Mở login và hồ sơ với dữ liệu demo cũ | Login demo không hoạt động; hồ sơ chuyển về login |
| TC28 | Mass assignment / API test | D thêm role ADMIN/STAFF/trang_thai/confirmPassword | POST trực tiếp | 400; không tạo quyền cao |
| TC29 | DB / S0 | Tài khoản vừa tạo | SELECT allowlist và bcrypt compare trong integration | Một user, CUSTOMER, trạng thái 1, hash đúng; không cần tạo hoso |

Các lỗi mạng/timeout/400/429/500 đã kiểm tra trên Chrome bằng phản hồi fetch có kiểm soát; không diễn giải thành đã tắt MySQL hay gây lỗi production. Postman GUI do người dùng tự thao tác; Newman chạy cùng collection được ghi riêng.
