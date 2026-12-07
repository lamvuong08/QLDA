# Changelog

PM cập nhật theo bản phát hành khi gắn tag.

## [Unreleased]

- Thêm dịch vụ nhắc lịch (module reminders): tác vụ gửi Email (SMTP thử nghiệm) và SMS (mô phỏng), kiểm tra dữ liệu, trả kết quả gửi theo kênh, có unit test.
- Thêm tác vụ tự động nhắc lịch (dispatcher): định kỳ quét lịch hẹn sắp tới, gửi nhắc qua Email/SMS, không gửi trùng kênh đã thành công; thêm REMINDER_LEAD_MINUTES, REMINDER_POLL_INTERVAL_SECONDS vào .env.example.

- Cập nhật TV3 Đỗ Đặng Lâm Vương thành Tech Lead kiêm Frontend/UI/UX; đồng bộ trách nhiệm điều phối kỹ thuật, review và tích hợp FE/BE trong tài liệu.

- Khởi tạo cấu trúc dự án (project skeleton).
- Đồng bộ sang Mộc An Spa theo Word/Excel: phạm vi, thành viên, Sprint, mốc, ngân sách.
- Thay module kế hoạch cưới bằng danh mục Spa, khung giờ, lịch hẹn, đơn, thanh toán mô phỏng, số buổi, nhắc lịch, báo cáo, FAQ.
- Cấu hình mẫu MySQL, LLM chưa chọn nhà cung cấp, Email/SMS thử nghiệm; cập nhật ba vai trò, tiêu chí chatbot.
- Ghi rõ khác biệt hệ mã WBS Word/Excel, dùng mã Excel trong repo; giữ nguyên hai tài liệu nguồn.
