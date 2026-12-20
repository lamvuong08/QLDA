# QLDA-17 Đặt lịch hẹn

- Nghiệm thu trên develop tại commit 25b967e. Luồng đặt lịch đã được tích hợp qua QLDA-95.
- MySQL xác nhận lịch ID 5 ngày 14/12/2026, 09:30–10:00, có trạng thái BOOKED. Bốn lịch cũ vẫn còn và các lịch của cùng nhân viên không chồng giờ.
- Ca chống trùng đã kiểm tra trong QLDA-30 bằng Postman: hai khách đặt cùng giờ khi chỉ còn một nhân viên khả dụng. Một yêu cầu trả 201 Created và yêu cầu còn lại trả 409 SLOT_UNAVAILABLE.
- Trang Lịch hẹn của tôi còn dùng dữ liệu mẫu. Kết quả lưu lịch được đối chiếu bằng MySQL.
