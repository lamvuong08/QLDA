# QLDA-26 · Quản trị chatbot

## Chạy thử

Từ backend, dùng .env.test với MySQL cục bộ, DB_NAME dạng web_spa_test_..., MAIL_MODE=disabled.
Chạy npm.cmd run db:migrate -- --test rồi npm.cmd run start:test.
Dùng tài khoản ADMIN của DB test và access_token từ POST /api/auth/login.
Mở /api/docs/ và chọn Quản trị chatbot, hoặc nhập tests/postman/Chatbot_Admin.postman_collection.json.
Đặt base_url trỏ tới máy test và admin_token ở biến cục bộ. Xóa cookie cũ nếu dùng Bearer.
Collection tạo rồi ẩn một FAQ, gửi lại giá trị enabled vừa đọc và giữ lịch sử. Chạy theo thứ tự trên DB test riêng.

Chạy node --test tests/unit/chatbot-admin.test.js tests/http/chatbot-admin.test.js tests/integration/chatbot-admin.test.js.
Test MySQL dùng schema ngẫu nhiên mới, không cần tài khoản seed. Khi có QLDA-33, test tự chạy thêm POST /api/chat với provider giả.

## Dữ liệu và quyền

- Mọi đường dẫn /api/admin/faqs và /api/admin/chatbot yêu cầu ADMIN. Xem hợp đồng chatbot-admin.openapi.json.
- FAQ lưu trong faq V3. PATCH visible=false để ẩn. Trùng câu hỏi sau chuẩn hóa trả 409 kể cả bản đã ẩn.
- db:migrate và setup:local khởi tạo hai bảng phụ trong chính <DB_NAME> qua 002-chatbot-meta.sql. Không chạy file SQL trực tiếp vì tên schema được truyền vào bởi db-version.js.
- Tài khoản chạy migration cần quyền tạo bảng. Backend cần đọc và cập nhật chatbot_settings, đọc, thêm và cập nhật chatbot_usage. Không cấp quyền ghi schema_migrations cho tiến trình web.
- Mỗi lượt chat tạo một phien_chat ẩn danh đã đóng và hai tin_nhan. API công khai QLDA-33 không cung cấp định danh phiên đáng tin cậy. Không lưu history, khóa API hoặc nội dung ngoại lệ. Che email, số dài và một số mẫu thông tin nhạy cảm. Đây không phải cơ chế ẩn danh hoàn toàn.
- FAQ công khai khớp nguyên câu, không có history và không kèm thẻ dịch vụ/gói mới được cache tối đa 60 giây, 100 mục mỗi tiến trình. Thay đổi FAQ qua API hoặc cấu hình tăng revision để vô hiệu hóa cache. Sửa DB thủ công có thể làm cache cũ tồn tại đến hết hạn.

## Phụ thuộc QLDA-33

- QLDA-33 cung cấp POST /api/chat, RAG và Gemini. Khi thiếu module này, API Admin vẫn chạy và effectiveEnabled=false.
- server.js và start-test-server.js truyền runtime vào createApp. Sau khi có QLDA-33, chỉ bật thực tế nếu CHATBOT_ENABLED=true, có LLM_API_KEY và công tắc Admin bật. Không trả khóa qua API.
- limitVnd tính theo tháng Việt Nam. 0 dùng mức môi trường LLM_SPENDING_LIMIT_VND. Nếu cả hai bằng 0 thì không giới hạn. Admin không thể vượt trần môi trường.
- Kiểm tra đơn giá LLM_PRICE_INPUT_VND_PER_1M và LLM_PRICE_OUTPUT_VND_PER_1M trước khi bật. Giữ trước dựa trên số byte đầu vào và trần token đầu ra. Đối soát theo token phản hồi, khi thiếu usage ghi nhận mức giữ trước và tăng estimated. Đây là ước tính, không thay thế hạn mức của nhà cung cấp.
- Nếu tiến trình dừng giữa khi gọi mô hình và quyết toán, reservedVnd có thể còn dư. Đối soát với nhà cung cấp trước khi điều chỉnh, không tự giải phóng vì có thể đã phát sinh phí.
- FE Admin vẫn dùng adapter mẫu. Khi tích hợp, dùng effectiveEnabled để hiển thị khả năng phục vụ thực tế và enabled cho công tắc Admin.
