# API thống kê lịch hẹn, đơn gói và doanh thu gói (QLDA-24, YC07)

`GET /api/admin/reports/summary?from=2026-12-01&to=2026-12-31` phục vụ màn hình Báo cáo cơ bản (A13). Chỉ ADMIN. Response có `Cache-Control: no-store`. Code: `backend/src/modules/reports/`.

`from` và `to` bắt buộc, dạng `YYYY-MM-DD`, tính cả hai đầu theo giờ Việt Nam, tối đa 366 ngày.

```json
{ "success": true, "message": "Thành công", "data": {
  "from": "2026-12-01", "to": "2026-12-31",
  "totals": {
    "appointments": { "total": 24, "completed": 16, "cancelled": 4, "noShow": 1, "open": 3 },
    "packageOrders": { "total": 12, "confirmed": 10, "pending": 1, "cancelled": 1 },
    "packageRevenue": { "amount": "18600000.00", "payments": 10 }
  },
  "weeks": [ { "index": 1, "from": "2026-12-01", "to": "2026-12-06", "appointments": {}, "packageOrders": {}, "packageRevenue": {} } ]
} }
```

Mỗi phần tử `weeks` có đủ ba khối số liệu như `totals`. Tuần không có dữ liệu trả số 0.

## Cách tính

| Số liệu | Tính theo ngày | Ghi chú |
|---|---|---|
| `appointments` | Ngày hẹn (`ngay_gio_bat_dau`) | Mọi lịch, gồm dịch vụ lẻ. `open` = `BOOKED` + `CHECKED_IN` + `IN_SERVICE`. `noShow` không gộp vào `cancelled` |
| `packageOrders` | Ngày lập đơn (`ngay_tao`) | Chỉ đơn có gói; trạng thái là trạng thái hiện tại của đơn |
| `packageRevenue` | Ngày thu tiền (`ngay_thanh_toan`) | Tiền đã ghi nhận của đơn gói, không gồm dịch vụ lẻ. `amount` là chuỗi thập phân VND |

- `packageRevenue.payments` có thể khác `packageOrders.confirmed`: đơn lập tháng 12 nhưng thu tiền tháng 1 thì đơn thuộc tháng 12, doanh thu thuộc tháng 1.
- Tuần từ thứ Hai đến Chủ nhật; tuần đầu và tuần cuối cắt theo khoảng đã chọn. Tổng các tuần luôn bằng `totals`.
- `completed` chỉ tăng khi có lịch `COMPLETED`. Hiện backend chưa có API hoàn tất lịch.

## Lỗi

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Thiếu ngày, ngày không tồn tại, từ ngày sau đến ngày, quá 366 ngày, tham số lạ |
| 401 / 403 | `UNAUTHORIZED` / `FORBIDDEN` | Chưa đăng nhập / không phải ADMIN |

## Ghép với giao diện A13

Lịch đặt ← `appointments.total`; Đơn mua gói ← `packageOrders.total`, dòng phụ ← `confirmed`; Giá trị đơn ← `packageRevenue.amount`. Nhãn "Mô phỏng" trên thiết kế nên đổi thành "Doanh thu gói" vì tiền được thu thật tại quầy.
