# QLDA-23 · Quản lý lịch và buổi liệu trình tại quầy

Dùng Bearer hoặc cookie như QLDA-30. Khi ghi bằng cookie cần Origin và X-CSRF-Token. Gửi JSON.
STAFF chỉ xem và xử lý lịch được phân công. ADMIN quản lý tất cả. CUSTOMER dùng API riêng.
Lịch ngoài phạm vi trả 404. Thiếu đăng nhập trả 401, sai vai trò trả 403, dữ liệu không hợp lệ trả 400, xung đột nghiệp vụ trả 409.

## Lịch hẹn

- GET /api/staff/appointments?from=2031-07-01&to=2031-07-07 trả data là mảng, tăng dần theo giờ và ID. Tối đa 31 ngày tính cả hai đầu theo UTC+7. Lọc thêm status, orderId, page (1), limit (20, tối đa 100).
- GET /api/staff/appointments/{id} trả thêm note, cancellationReason, completedBy và totalSessions.
- GET /api/staff/shifts và /api/admin/shifts trả thêm status cho từng lịch trong ca. Danh sách ca loại lịch hủy và vắng mặt. Dùng API lịch hẹn để xem cả hai trạng thái này.
- PATCH /api/staff/appointments/{id}/status với {"status":"CHECKED_IN"}. Gửi lại cùng trạng thái trả 200, không ghi lại thời điểm hoặc người xác nhận.

| Từ | Đến | Điều kiện |
|---|---|---|
| BOOKED | CHECKED_IN | Lịch đã tự xác nhận khi đặt. Tiếp nhận trong ngày hẹn trước giờ kết thúc |
| BOOKED | NO_SHOW | Đã đến giờ kết thúc. Hủy đơn lẻ chưa thu tiền, giữ giao dịch đã thu |
| BOOKED, CHECKED_IN | CANCELLED | Thêm reason dài 1–500 ký tự. Không áp giới hạn tự hủy 2 giờ của khách. Chặn đơn lẻ đã thu tiền. Giữ gói và giải phóng buổi |
| CHECKED_IN | IN_SERVICE | Trong khung giờ, đơn CONFIRMED, đã thu đủ, gói còn hiệu lực và còn lượt |
| IN_SERVICE | COMPLETED | Ghi người xác nhận từ phiên, thời gian hoàn tất từ máy chủ |

Hủy lịch và hủy lượt nhắc PENDING trong cùng giao dịch. Đơn lẻ chưa thu tiền chỉ bị hủy kèm khi có đúng một dòng và một lịch. Không tự hoàn tiền.

## Đơn gói

1. Dùng GET /api/orders và GET /api/orders/{id} để tra cứu. Lập đơn và thu tiền vẫn theo API STAFF QLDA-20/21.
2. POST /api/orders/{id}/cancel với {"ly_do_huy":"Khách đổi ý"} để hủy đơn gói đang chờ, chưa thu tiền, chưa có buổi được đặt hoặc sử dụng. Không cho phép dùng đường dẫn này để hủy dịch vụ lẻ.
3. Khách đã có lịch dùng quy trình trên. Khách đến trực tiếp dùng POST /api/staff/orders/{orderId}/sessions với {"lineId":1} lấy từ chi_tiet[].ctdh_id. ADMIN phải thêm staffId. STAFF chỉ được bắt đầu cho mình. Header Idempotency-Key là UUID mới mỗi buổi, giữ nguyên khi gửi lại. Tạo 201 hoặc trả lại lịch cũ 200. API bắt đầu ngay IN_SERVICE khi đủ điều kiện. Toàn bộ thời lượng phải nằm trong ca, không chồng lịch và không vượt hạn gói.
4. Khi thực sự hoàn thành, POST /api/staff/orders/{orderId}/sessions/{id}/complete với {}. id là ID lịch, không phải mã gói. Có thể dùng PATCH trạng thái tương đương. Đọc lại đơn để cập nhật tiến độ. COMPLETED tính đã dùng, BOOKED/CHECKED_IN/IN_SERVICE tính đã đặt. Không thêm bộ đếm.
5. FE cần nối các nút thao tác ghi. Refresh danh sách sau 409 để xử lý trường hợp đổi ca hoặc đồng thời thao tác.

## Kiểm thử

Trong backend dùng .env.test với MySQL local web_spa_test_... và MAIL_MODE=disabled.
Chạy node --test tests/unit/visit-actions.test.js tests/integration/staff-appointments.test.js tests/integration/shift-leave.test.js.
Import tests/postman/Staff_Appointments.postman_collection.json. Chọn từng request trên DB test, không chạy toàn bộ vì có các nhánh loại trừ nhau.
Đặt token cục bộ, from/to và các ID thực tế. Đổi session_key trước khi bắt đầu một buổi mới.
