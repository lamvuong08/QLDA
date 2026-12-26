# QLDA-30 · Khung giờ, đặt và hủy lịch dịch vụ lẻ

MVP dùng STAFF và ca làm việc để tính sức chứa. Mọi STAFF đang hoạt động đều có thể phục vụ mọi dịch vụ. Hệ thống tự phân công và giả định đủ phòng, thiết bị. `BOOKED` là lịch xác nhận tự động. Các lựa chọn này khác BR-01–03 của SRS và bảng lịch theo phòng trên Figma S02. Nhóm cần cập nhật tài liệu nghiệp vụ tương ứng. Giữ cấu trúc V3 và chưa tích hợp Frontend.

## Contract

| API | Quyền | Dữ liệu |
|---|---|---|
| GET `/api/services/:id/available-slots?date=YYYY-MM-DD` | Công khai | `serviceId`, `date`, `timeZone`, `durationMinutes`, `price`, `slots[{time,startAt,endAt}]` |
| POST `/api/appointments` | CUSTOMER | Body `{serviceId,date,time}`, thời gian dạng `HH:mm`, header `Idempotency-Key` UUID. Lịch mới trả 201 và Location. Gửi lại cùng key và dữ liệu trả 200. |
| GET `/api/appointments?page=1&limit=20` | CUSTOMER | `{items,page,limit,hasMore}`, giờ hẹn mới nhất trước. |
| GET `/api/appointments/:id` | CUSTOMER sở hữu | Chi tiết một lịch, gồm `cancellationAllowed`. |
| POST `/api/appointments/:id/cancel` | CUSTOMER sở hữu | Body `{}` hoặc `{reason}` tối đa 500 ký tự. Hủy lặp trả 200 với lý do ban đầu. |

Hai API đọc lịch cung cấp dữ liệu tối thiểu cho lịch sử QLDA-93 và hủy lịch QLDA-18. Mỗi lịch có ID số, mã hiển thị, dịch vụ, tên nhân viên, giờ bắt đầu/kết thúc, thời lượng, giá dạng chuỗi DECIMAL, trạng thái lịch/đơn/thanh toán, lý do hủy và quyền tự hủy. Frontend dùng ID catalog thật thay slug mock. Giờ trả về là ISO 8601 `+07:00`. ID trong URL là ID số, khác mã lịch hiển thị.

Các ô trống có giờ bắt đầu tại phút 00 hoặc 30 và phải nằm trọn trong một ca. Kết quả có thể thay đổi trước lúc đặt. Cùng một lịch giữ tài nguyên theo khoảng nửa mở `[bắt đầu, kết thúc)`, hai lịch tiếp giáp được phép. `BOOKED`, `CHECKED_IN`, `IN_SERVICE` và `COMPLETED` được tính trong khoảng đã đặt. `CANCELLED` và `NO_SHOW` giải phóng tài nguyên.

Cookie dùng Origin frontend và CSRF như QLDA-13. Postman có thể dùng Bearer với cookie jar sạch. Lỗi dùng envelope chuẩn. 404 được trả cả cho lịch không tồn tại và lịch ngoài quyền sở hữu. 409 phân biệt hết slot, trùng lịch của khách, xung đột key, bận tranh khóa và không thể tự hủy. Giữ cùng key khi thử lại một yêu cầu đặt lịch. Dùng key mới khi khách chọn lịch khác. Quota theo IP là 120 lượt đọc và 30 lượt ghi mỗi phút cho nhóm API này.

## Giao dịch và thông báo

- Đặt lịch khóa CUSTOMER, đọc lại giá/thời lượng, khóa mọi STAFF có ca phù hợp theo ID tăng dần rồi chọn người rảnh có ít lịch nhất trong ngày. Sau khi khóa STAFF, kiểm tra lại vai trò, ca và các khoảng giao nhau của STAFF và khách bằng locking read trong cùng connection. Chỉ sau đó mới ghi đơn `PENDING`, chi tiết snapshot và lịch `BOOKED`. Lỗi ghi rollback toàn bộ. Deadlock hoặc lock timeout được thử lại có giới hạn.
- Hủy lịch khóa cùng CUSTOMER và STAFF, sau đó khóa đơn và lịch. Lịch dịch vụ lẻ `BOOKED` còn ít nhất 2 giờ và chưa thanh toán mới được tự hủy. Đổi cả lịch và đơn sang `CANCELLED`, đồng thời chuyển thông báo `PENDING` sang `CANCELLED`. Giữ nguyên lịch sử. Nếu hết hạn hoặc đã thu tiền, liên hệ Spa.
- Cùng transaction tạo hai công việc EMAIL duy nhất trong `nhaclich`. Nội dung JSON có `kind=BOOKING_CONFIRMATION` hoặc `APPOINTMENT_REMINDER`. Worker chỉ thấy sau commit. Lời nhắc đến hạn lúc `max(thời điểm đặt, giờ hẹn - 24 giờ)`. Khi hai công việc trùng cùng giây, thời điểm đến hạn của xác nhận được xếp sớm hơn một giây để phù hợp khóa UNIQUE của V3.
- QLDA-31 cần adapter đọc công việc `PENDING` đến hạn và lịch `BOOKED`, ghép dữ liệu theo contract của module gửi, claim công việc trước khi gửi và cập nhật kết quả. Xác nhận là công việc riêng với lời nhắc. Hai bản ghi không được tạo lặp khi replay. Backend QLDA-30 hiện chưa dispatch SMTP/SMS và chưa xác nhận việc giao thư.
- Thu tiền, check-in, hoàn thành, mua gói và kích hoạt gói thuộc các luồng sau. Khi tích hợp, mọi thao tác tác động lịch/ca phải tuân thủ cùng thứ tự khóa tài nguyên. Ghi nhận thu tiền dùng khóa đơn để nhất quán với thao tác hủy.

Xem [OpenAPI](appointments.openapi.json) và [Postman collection](../../../tests/postman/Appointment_API.postman_collection.json).

## Nghiệm thu trên Windows

Nếu chỉ cần demo trên MySQL cá nhân, dùng [setup local](../../../database/README.md#có-sẵn-dữ-liệu-demo-trên-mysql-local) để có sẵn tài khoản, catalog và ca làm. Dùng ngày và ID dịch vụ mà lệnh in ra. Trong environment local, đặt `base_url=http://localhost:5000`, `booking_customer_email=custom@gmail.com` và `fixture_password` bằng mật khẩu tài khoản local (mặc định `12345678` khi tạo mới). Với script tranh chỗ hai khách, đặt `race_email_b=custom2@gmail.com` và `race_password_b` bằng mật khẩu mẫu local. Các bước bên dưới dành cho schema test riêng.


1. Mở đúng repo `New folder (2)\QLDA` trong VS Code. Kiểm tra nhánh bằng `git status -sb`. Dùng cấu hình MySQL local đã có. Trong `backend/.env.test`, chọn riêng `DB_NAME=web_spa_test_qlda30_manual`, `NODE_ENV=test`, `PORT=5001`, `MAIL_MODE=disabled` và đặt `TEST_ACCOUNT_PASSWORD` của bạn. Từ terminal Backend chạy:

   ```powershell
   npm.cmd run db:migrate -- --test
   npm.cmd run db:seed -- --test --accounts
   npm.cmd run db:status -- --test
   ```

2. Trong MySQL Workbench, chỉ mở schema test đã xác nhận rồi thêm một ca cho ngày mai. Có thể bỏ bước SQL thủ công nếu dùng [seed ca kiểm thử QLDA-92](../../../database/README.md#qlda-92--ca-làm-mẫu-và-nghiệm-thu-đặt-lịch) trên schema test riêng.

   ```sql
   USE web_spa_test_qlda30_manual;
   SELECT DATABASE();
   SET @booking_day = DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR) + INTERVAL 1 DAY;
   INSERT INTO lichlamviec(nhanvien_id, ngay, gio_bat_dau, gio_ket_thuc)
   SELECT u.user_id, @booking_day, '09:00:00', '12:00:00'
   FROM `user` u
   WHERE u.email = 'qlda28-fixture-staff@example.test'
     AND NOT EXISTS (SELECT 1 FROM lichlamviec c WHERE c.nhanvien_id=u.user_id AND c.ngay=@booking_day);
   SELECT @booking_day AS booking_date;
   SELECT dichvu_id, ten_dich_vu FROM dichvu WHERE ten_dich_vu LIKE 'DEMO29%' ORDER BY dichvu_id;
   ```

3. Chạy `npm.cmd run start:test`. Mở **http://localhost:5001/api/docs** → **Khung giờ và lịch hẹn** → GET available-slots. Dùng ID dịch vụ và ngày vừa lấy. Swagger UI cho thử GET.
4. Mở Postman Desktop, import Appointment API và dùng Local environment. Đặt `base_url=http://localhost:5001`, `booking_service_id`, `booking_date` và `fixture_password`. Giữ `booking_customer_email=qlda28-fixture-customer@example.test` khi dùng schema test. Chạy collection theo thứ tự. Để chụp bằng chứng giữa luồng, tạm dừng sau request 03. Sau khi xem dữ liệu thì chạy tiếp tới request 10.
5. Trong Workbench, đối chiếu trạng thái đặt/hủy và công việc chờ gửi. Các truy vấn minh chứng không chọn email hoặc mật khẩu.

   ```sql
   SELECT l.lichhen_id, l.ma_lich_hen, l.trang_thai AS lich,
          o.trang_thai AS don, c.don_gia, c.thoi_luong, p.thanhtoan_id
   FROM lichhen l
   JOIN ct_donhang c ON c.ctdh_id=l.ctdh_id
   JOIN donhang o ON o.donhang_id=c.donhang_id
   LEFT JOIN thanhtoan p ON p.donhang_id=o.donhang_id
   ORDER BY l.lichhen_id DESC LIMIT 5;
   SELECT lichhen_id, kenh_gui, trang_thai, thoi_gian_du_kien
   FROM nhaclich ORDER BY nhaclich_id DESC LIMIT 10;
   ```

6. Chạy `node --test tests/integration/appointments.test.js` trong Backend để thử tranh chỗ thật, trùng khách, mốc đúng 2 giờ và rollback. Chạy `npm.cmd test` và `npm.cmd run test:integration` cho hồi quy. Chụp bảng giờ trước/sau hủy, kết quả tranh chỗ 409, đơn và lịch trong Workbench, Swagger và Postman Test Results. Che thông tin xác thực.

Lượt nghiệm thu trên nền QLDA-86 `5662b64` cùng thay đổi QLDA-30 đạt **104/104 Backend** gồm 7 ca Integration đặt lịch mới, và **10 request / 30 assertion Newman** cho collection mới. Swagger trả đủ 5 operation và các tham chiếu OpenAPI phân giải được qua HTTP. Postman GUI, SMTP/SMS và tích hợp Frontend chưa chạy trong lượt này.
