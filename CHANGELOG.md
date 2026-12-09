# Changelog

PM cập nhật theo bản phát hành khi gắn tag.

## [Unreleased]

- Thanh toán chuyển sang **tại chi nhánh** (nhóm chốt): khách đặt lịch/mua gói trên website, trả tiền mặt hoặc chuyển khoản tại quầy, nhân viên ghi nhận; không có thanh toán online. Thêm API chỉ đọc `/api/payments`: biên nhận, lịch sử thanh toán của khách, danh sách giao dịch và đối soát CASH/TRANSFER cho nhân viên (WBS 1.10.3.4).

- API mua gói liệu trình `POST /api/orders/packages`: khách chọn gói (chỉ gửi `goi_id`), tạo đơn PENDING với snapshot giá/số buổi/thời hạn của gói.

- Dựng khung backend (Express 5, mysql2, zod, JWT) và API đơn hàng `/api/orders`: tạo đơn dịch vụ lẻ/gói, xem chi tiết, lịch sử, hủy đơn chờ thanh toán, nhân viên xác nhận thanh toán tại quầy (WBS 1.10.3.1, 1.10.3.3).

- Cập nhật TV3 Đỗ Đặng Lâm Vương thành Tech Lead kiêm Frontend/UI/UX; đồng bộ trách nhiệm điều phối kỹ thuật, review và tích hợp FE/BE trong tài liệu.

- Khởi tạo cấu trúc dự án (project skeleton).
- Đồng bộ sang Mộc An Spa theo Word/Excel: phạm vi, thành viên, Sprint, mốc, ngân sách.
- Thay module kế hoạch cưới bằng danh mục Spa, khung giờ, lịch hẹn, đơn, thanh toán mô phỏng, số buổi, nhắc lịch, báo cáo, FAQ.
- Cấu hình mẫu MySQL, LLM chưa chọn nhà cung cấp, Email/SMS thử nghiệm; cập nhật ba vai trò, tiêu chí chatbot.
- Ghi rõ khác biệt hệ mã WBS Word/Excel, dùng mã Excel trong repo; giữ nguyên hai tài liệu nguồn.
