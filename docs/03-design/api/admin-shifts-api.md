# API ca làm việc

Quản lý bảng `lichlamviec`. Khung giờ khách đặt được (`GET /api/services/{id}/available-slots`) tính từ các ca đang mở.

Các endpoint `/api/admin/shifts` yêu cầu vai trò `ADMIN` (Bearer hoặc cookie; ghi bằng cookie cần CSRF). Ngày và giờ theo giờ Việt Nam.

| Endpoint | Mô tả |
|---|---|
| `GET /api/admin/shifts?from=2027-01-04&to=2027-01-10&staff_id=5` | Danh sách ca, lịch hẹn trong từng ca (`appointments`) và nhân viên đang hoạt động. `staff_id` không bắt buộc; tối đa 31 ngày |
| `POST /api/admin/shifts` | Tạo ca cho nhiều nhân viên, nhiều ngày |
| `PATCH /api/admin/shifts/{id}` | Sửa `starts`, `ends` hoặc bật/tắt bằng `active` |

## Tạo ca

```json
{ "staff_ids": [5, 9], "from": "2027-01-04", "to": "2027-01-10", "weekdays": [1, 2, 3, 4, 5, 6], "starts": "09:00", "ends": "17:00" }
```

- `weekdays`: 1 là Thứ Hai, 7 là Chủ Nhật.
- Ngày nhân viên đã có ca đang mở trùng giờ được bỏ qua. Kết quả trả về `{ "created": 12, "skipped": 0 }`.
- Nếu đã có ca tắt với cùng giờ bắt đầu, ca đó được bật lại với giờ kết thúc mới.

## Cho nghỉ và chuyển lịch hẹn

1. `GET /api/admin/shifts/{id}/leave` xem trước, không thay đổi dữ liệu. Mỗi lịch hẹn có `replacement` (`id`, `name`) hoặc `reason`: `NO_STAFF` (chưa có người thay), `IN_PROGRESS` (đang phục vụ).
2. `POST /api/admin/shifts/{id}/leave` gửi lại đúng danh sách đã xem: `{ "replacements": [{ "appointment_id": 7, "staff_id": 9 }] }`. Hệ thống chuyển lịch hẹn và tắt ca trong cùng một giao dịch, trả về `{ "shift": {...}, "moved": 1 }`.

- Người thay phải có ca đang mở bao trọn giờ hẹn và chưa bận. Nhiều người cùng rảnh thì chọn người ít lịch hẹn nhất trong ngày.
- Giờ hẹn giữ nguyên. Lịch hẹn đã qua giờ vẫn thuộc nhân viên cũ.
- Không gửi email báo đổi nhân viên.

## Nhân viên xem ca của mình

`GET /api/staff/shifts?from=2027-01-04&to=2027-01-10` yêu cầu vai trò `STAFF` và chỉ đọc.

- Nhân viên được lấy từ phiên đăng nhập; gửi kèm `staff_id` sẽ nhận lỗi 400.
- Chỉ trả về ca đang mở, kèm lịch hẹn của chính nhân viên đó trong `appointments`: `{ "shifts": [...] }`. Tối đa 31 ngày.

## Mã lỗi

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Dữ liệu sai, quá 31 ngày hoặc giờ kết thúc không sau giờ bắt đầu |
| 404 | `STAFF_NOT_FOUND` | Tài khoản không phải nhân viên đang hoạt động |
| 404 | `SHIFT_NOT_FOUND` | Không có ca này |
| 409 | `SHIFT_IN_PAST` | Ngày đã qua |
| 409 | `SHIFT_OVERLAP` | Trùng ca đang mở; khi tạo, chỉ báo nếu mọi ngày đều trùng |
| 409 | `SHIFT_START_TAKEN` | Có ca khác bắt đầu cùng giờ trong ngày |
| 409 | `SHIFT_HAS_APPOINTMENTS` | Tắt hoặc thu hẹp ca làm lịch hẹn của khách nằm ngoài ca |
| 409 | `NO_REPLACEMENT` | Cho nghỉ khi còn lịch hẹn chưa có người thay |
| 409 | `LEAVE_PLAN_CHANGED` | Danh sách người thay khác với lúc xem trước |
| 409 | `SHIFT_INACTIVE` | Cho nghỉ một ca đã tắt |
| 409 | `SHIFT_BUSY` | Dữ liệu đang được cập nhật, cần thử lại |
