# Cải thiện UI/UX Lịch hẹn của tôi

## Vấn đề và kết quả

Trước thay đổi, lịch chỉ có mã/tên dịch vụ, ngày giờ và badge trong một khung rộng; nút xem/hủy gộp nằm ngoài danh sách. Tab nhỏ, tiêu đề thiếu thao tác đặt lịch mới; chiều cao trang bị cố định và footer bị ẩn trên mobile.

Hiện tại, mỗi AppointmentCard có khối ngày, tên dịch vụ nổi bật, mã lịch và metadata có icon, giá nếu nguồn có cung cấp, badge và hai thao tác riêng. Không điền thêm giá/nhân viên/thời lượng cho các ví dụ thiếu dữ liệu. Bộ lọc có số lượng và vùng chạm tối thiểu 44px; active của header được giới hạn trong trang lịch hẹn, menu vẫn lấy vai trò từ AuthContext hiện có.

Loading dùng Skeleton, empty state theo từng tab có CTA đặt lịch khi phù hợp, error state không lộ thông tin kỹ thuật và có Thử lại. Không tạo độ trễ hoặc lỗi giả trong nguồn mock. Footer dùng flex/min-height theo viewport; nội dung, màu và component footer hiện có được giữ lại, không fixed và không che nội dung.

## Component và file

| File trong frontend | Trách nhiệm |
|---|---|
| `src/pages/AppointmentsPage.tsx` | Điều phối tab, nguồn dữ liệu, trạng thái và lịch được chọn để hủy |
| `src/pages/AppointmentDetailPage.tsx` | Giữ trang chi tiết đang có, dùng chung dữ liệu/badge/hộp thoại |
| `src/layouts/AppointmentsLayout.tsx` | Tiêu đề, mô tả, CTA đặt lịch mới; bỏ ghi chú mock trên UI |
| `src/features/appointments/AppointmentCard.tsx` | Thẻ lịch hẹn và thao tác của đúng lịch |
| `src/features/appointments/AppointmentTabs.tsx` | Bộ lọc, số lượng, aria-pressed, kích thước chạm |
| `src/features/appointments/AppointmentStatusBadge.tsx` | Badge thống nhất nhãn và màu |
| `src/features/appointments/AppointmentListState.tsx` | Loading, empty, error và danh sách |
| `src/features/appointments/CancelAppointmentDialog.tsx` | Xác nhận hủy, Escape, focus và thông báo chưa thể hủy trực tuyến |
| `src/features/appointments/model.ts` | Type, lọc/sắp xếp, đếm số lượng, điều kiện hiển thị nút hủy |
| `src/features/appointments/data.ts` | Nguồn mock độc lập, ngày tương đối theo múi giờ Việt Nam |
| `src/features/appointments/useAppointments.ts` | Tải dữ liệu, bỏ qua phản hồi khi unmount, retry |
| `src/styles/appointments.css` | Responsive, footer, trạng thái tương tác; CSS trong phạm vi trang |
| `src/components/CustomerHeader.tsx` | Active của Lịch của tôi trên mobile; giữ menu theo quyền |
| `tests/appointments.test.mjs` | Lọc, thứ tự thời gian, số lượng, eligibility, ngày và abort |
| `README.md` | Hướng dẫn và giới hạn hiện tại |

Tái sử dụng CustomerHeader, CustomerLayout, CustomerFooter; các component Stack, Text, Heading, Button, Badge, Icon, Skeleton của Astryx; icon từ lucide-react. Không thêm thư viện, không thay đổi Backend/Database/API, không commit/push/merge.

## API và các điểm cần BE phối hợp

- `backend/src/app.js` hiện chỉ ghép route auth và catalog, chưa có API lịch hẹn cho khách. Nguồn hiển thị vẫn là mock; các trường hiện có lấy từ những ví dụ Figma đã dùng trước đó. Trang vẫn là giao diện công khai với dữ liệu mẫu, không tự nhận đó là lịch cá nhân đã xác thực.
- Cần hợp đồng đọc danh sách theo người dùng, đọc chi tiết và hủy đúng chủ sở hữu; FE không tự tạo tên endpoint hoặc payload rồi gọi thử.
- Schema `lichhen` hiện có `BOOKED`, `CHECKED_IN`, `IN_SERVICE`, `COMPLETED`, `CANCELLED`, `NO_SHOW`. Ba tab hiện chỉ có dữ liệu cho `BOOKED`/`COMPLETED`/`CANCELLED`. Các trạng thái vận hành khác cần BE/SRS xác định cách đưa vào lịch sử; FE chưa giả định `NO_SHOW` là hoàn thành hoặc đã hủy.
- `CONFIRMED` ở schema là trạng thái đơn hàng, không dùng làm enum lịch hẹn. Nhãn `BOOKED` trên UI được đổi thành “Đã đặt lịch”.
- Chưa tìm thấy SRS hoặc chính sách thời hạn hủy chi tiết trong tài liệu nguồn hiện có. Không áp quy định 2 giờ/24 giờ mới. Nguồn mock khai báo eligibility cho ví dụ có nút hủy từ thiết kế cũ; adapter thật phải nhận điều kiện này từ BE. Lịch hoàn thành/đã hủy luôn bị chặn ở UI.
- Khi xác nhận hủy, hiện chỉ có thông báo chưa thể hủy trực tuyến, không đổi badge, không xóa bản ghi, không ghi localStorage/sessionStorage và không báo thành công. Khi nối API thật cần kiểm tra lại quyền/trạng thái ở BE và chỉ cập nhật sau phản hồi thành công.
- BE cần thống nhất ngày giờ Việt Nam, trường thời lượng, nhân viên/phòng, giá và eligibility trả về. Không suy ra dữ liệu còn thiếu hoặc tự ghép lịch mock với biên nhận `LH-DEMO`.

## Kiểm tra và giới hạn

- Unit test lịch hẹn: lọc chính xác, sắp lịch sắp tới tăng dần, lịch sử giảm dần, không mutate đầu vào, đếm theo trạng thái, chặn hủy trạng thái cuối, ngày qua năm/tháng/năm nhuận, nguồn mock độc lập và abort.
- Kiểm thử trình duyệt Chrome ở chiều rộng 320, 390, 768, 1024, 1280, 1440: không tràn ngang, tab cao tối thiểu 44px, footer chạm đáy nội dung/viewport, CTA và link chi tiết đúng lịch, không có khu vực nhân viên trong menu khách hàng.
- Hộp thoại: mở xác nhận trước thao tác; focus mặc định Giữ lịch hẹn; Escape đóng và trả focus; xác nhận không giả lập hủy thành công; không có nút hủy ở lịch hoàn thành/đã hủy.
- Empty/loading/error được kiểm tra bằng dữ liệu tiêm vào component, không thêm query điều khiển hoặc công cụ mô phỏng vào giao diện khách hàng. Error chỉ hiện thông báo an toàn và callback Thử lại hoạt động.
- Build bao gồm kiểm tra TypeScript; dự án không có script lint. Vite có cảnh báo bundle chính trên 500 kB đã xuất hiện trước thay đổi, không phải lỗi build.
- Chưa thể kiểm thử hủy hoặc lịch cá nhân với MySQL thật khi BE chưa cung cấp API. Mock không phản ánh lịch vừa đặt hoặc trạng thái tài khoản thực tế; loading/error mặc định có thể không nhìn thấy vì nguồn mock trả về ngay.
