# API thống kê lịch hẹn, đơn gói và doanh thu gói (QLDA-24, YC07)

`GET /api/admin/reports/summary?from=2026-12-01&to=2026-12-31` phục vụ màn hình Báo cáo cơ bản (A13). Chỉ ADMIN. Response có `Cache-Control: no-store`. Code: `backend/src/modules/reports/`.

`from` và `to` bắt buộc, dạng `YYYY-MM-DD`, tính cả hai đầu theo giờ Việt Nam, tối đa 366 ngày.

```json
{ "success": true, "message": "Thành công", "data": {
  "from": "2026-12-01", "to": "2026-12-31",
  "totals": {
    "appointments": { "total": 24, "completed": 16, "cancelled": 4, "noShow": 1, "open": 3 },
    "orders": { "total": 12, "paid": 10, "cancelled": 1, "package": { "total": 7, "paid": 6 } },
    "revenue": { "total": "18600000.00", "service": "6200000.00", "package": "12400000.00" }
  },
  "weeks": [ { "index": 1, "from": "2026-12-01", "to": "2026-12-06", "appointments": {}, "orders": {}, "revenue": {} } ],
  "topServices": [ { "name": "Gói An Nhiên", "usageCount": 6, "orderCount": 3, "revenue": "6400000.00" } ]
} }
```

Mỗi phần tử `weeks` có đủ ba khối số liệu như `totals`. Tuần không có dữ liệu trả số 0. Tiền là chuỗi thập phân VND.

## Cách tính

| Số liệu | Tính theo ngày | Ghi chú |
|---|---|---|
| `appointments` | Ngày hẹn (`ngay_gio_bat_dau`) | Mọi lịch. `open` = `BOOKED` + `CHECKED_IN` + `IN_SERVICE`. `noShow` không gộp vào `cancelled` |
| `orders` | Đã thu: ngày thu tiền. Chưa thu: ngày lập đơn | Gồm đơn gói và đơn dịch vụ lẻ. `total` gồm cả đơn đã hủy (`cancelled`). `package` là riêng đơn mua gói |
| `revenue` | Ngày thu tiền (`ngay_thanh_toan`) | Tiền đã ghi nhận tại quầy. `total` = `service` (dịch vụ lẻ) + `package` (gói) |
| `topServices` | Ngày thu tiền; `usageCount` theo ngày hẹn | Tối đa 10 dịch vụ/gói có doanh thu trong kỳ, giảm dần. `orderCount` là số đơn đã thu, `usageCount` là số lượt hoàn tất |

- Mỗi đơn thuộc đúng một ngày, nên `orders.paid` không vượt `orders.total` và `revenue.total / orders.paid` là giá trị trung bình đúng của các đơn đã thu trong kỳ. Khi một đơn cũ được thu tiền, đơn đó chuyển sang ngày thu tiền.
- Tuần từ thứ Hai đến Chủ nhật; tuần đầu và tuần cuối cắt theo khoảng đã chọn. Tổng các tuần luôn bằng `totals`.
- Hai mục trùng tên trong `topServices` được thêm mã để phân biệt, ví dụ `Thư giãn (gói #7)`.
- `completed` và `usageCount` chỉ tăng khi có lịch `COMPLETED`. Hiện backend chưa có API hoàn tất lịch.

## Lỗi

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Thiếu ngày, ngày không tồn tại, từ ngày sau đến ngày, tham số lạ |
| 400 | `REPORT_RANGE_TOO_LARGE` | Quá 366 ngày |
| 401 / 403 | `UNAUTHORIZED` / `FORBIDDEN` | Chưa đăng nhập / không phải ADMIN |

## Ghép với trang báo cáo (QLDA-38)

Response đúng contract của `frontend/src/features/admin-reports/reports.api.ts`. Để dùng dữ liệu thật, đổi `reportsSource.ts` thành `export { reportsApi as reportsSource } from './reports.api.ts';` và cập nhật kiểm thử đang yêu cầu nguồn mẫu. So sánh kỳ trước do FE gọi API lần hai với khoảng ngày liền trước; Excel/PDF do FE xuất.
