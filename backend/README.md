# Backend – Mộc An Spa API

**Phụ trách:** TV2 Nguyễn Tiến Thịnh phụ trách chuyên môn backend/CSDL; TV4 Trần Nhựt Tiến phụ trách AI, nhắc lịch, báo cáo và hỗ trợ tích hợp. TV3 Đỗ Đặng Lâm Vương (Tech Lead) điều phối kỹ thuật chung, phối hợp thống nhất kiến trúc/hợp đồng API và review thay đổi liên phân hệ.

Node.js (ESM, >=20) + Express 5 + MySQL (`mysql2`, SQL thuần, không ORM) + `zod` validate + `jsonwebtoken`. Schema CSDL: `web_spa_v3` (xem `database/schema/`).

## Chạy và kiểm thử

```bash
cd backend
npm install
cp .env.example .env   # điền DB_USER, DB_PASSWORD, JWT_SECRET
npm run dev            # http://localhost:5000/api
npm test               # unit test (không cần MySQL)
```

Đã có: khung ứng dụng, middleware JWT/phân quyền/validate/lỗi tập trung, module `orders` (đơn hàng, xem Swagger tại [docs/03-design/api/orders.openapi.yaml](../docs/03-design/api/orders.openapi.yaml)), module `payments` (biên nhận, lịch sử và đối soát thanh toán tại quầy, xem [docs/03-design/api/payments.openapi.yaml](../docs/03-design/api/payments.openapi.yaml)). Các module còn lại chưa có mã.

Thanh toán: khách trả 100% tại chi nhánh (tiền mặt hoặc chuyển khoản), không thanh toán qua app. Nhân viên ghi nhận bằng `POST /api/orders/:id/confirm-payment`; `/api/payments` chỉ đọc kết quả.

## Cấu trúc dự kiến

- src/config/: biến môi trường, kết nối MySQL, dịch vụ ngoài.
- src/middlewares/: JWT, phân quyền ba vai trò, validation, rate limit, xử lý lỗi.
- src/modules/: [phân hệ và WBS](src/modules/README.md), tách HTTP, nghiệp vụ, truy cập dữ liệu.
- src/routes/: tập hợp route /api/*.
- src/services/llm/: client LLM, timeout, giới hạn chi tiêu; chưa chọn nhà cung cấp.
- src/utils/, tests/: tiện ích, unit/integration test.

## Quy ước dự kiến

Giữ prefix `/api/<module>`, JSON `{ success, data, message }` của khung hiện có. JWT qua Authorization: Bearer <JWT>. Ba vai trò nghiệp vụ: khách hàng, nhân viên spa, quản trị; giá trị role trong code cần chốt ở ERD/API. Kiểm tra quyền theo thao tác và quyền sở hữu dữ liệu.

Swagger tại docs/03-design/api/ (Excel 1.3.3.4, 1.5.3.6). Khi triển khai: chống trùng lịch đồng thời, số buổi không âm, trạng thái đơn/thanh toán mô phỏng nhất quán. Chatbot dùng FAQ/RAG, log/cache, bật/tắt khi lỗi, giới hạn chi tiêu, chuyển liên hệ nhân viên.

Copy .env.example thành .env khi có ứng dụng; không commit bí mật. Biến tích hợp là đề xuất cấu hình, cần nối với code sau khi chốt công nghệ.
