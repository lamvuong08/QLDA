# API chatbot AI và truy xuất FAQ (QLDA-33, WBS 1.12.2.2.1 + 1.12.2.2.2)

Backend gọi **Google Gemini** (chỉ phía server, khóa ở `backend/.env`). Prompt và quy tắc trả lời: QLDA-25 (`backend/src/modules/ai-chat/prompts/`).

## `POST /api/chat`

Công khai, dùng được cho khách vãng lai hoặc khách đã đăng nhập. Website gửi qua `apiClient`, tự kèm cookie và CSRF ẩn danh như QLDA-13. Giới hạn `CHAT_RATE_LIMIT_PER_MINUTE` lượt mỗi phút cho mỗi IP (mặc định 20). Response có `Cache-Control: no-store`.

```json
{ "message": "Massage thư giãn giá bao nhiêu?", "history": [{ "role": "user", "text": "xin chào" }, { "role": "model", "text": "Chào bạn!" }] }
```

- `message`: bắt buộc, tối đa 2000 ký tự. Server bỏ ký tự điều khiển rồi cắt còn 500 ký tự.
- `history`: tùy chọn, tối đa 8 lượt `{ role: user|model, text ≤ 1000 }`. Chỉ dùng để hiểu câu hỏi nối tiếp; prompt chỉ giữ 4 lượt gần nhất.

**200**:

```json
{ "success": true, "message": "Thành công", "data": {
  "kind": "answer", "answer": "Massage thư giãn có giá 450.000 đ cho 60 phút...",
  "faq_ids": [], "service_ids": [5], "package_ids": [2],
  "services": [{ "dichvu_id": 5, "ten_dich_vu": "Massage thư giãn", "don_gia": "450000.00", "thoi_luong": 60, "ten_danh_muc": "Massage" }],
  "packages": [{ "goi_id": 2, "ten_goi": "Gói An Nhiên", "don_gia": "1250000.00", "so_buoi": 5, "thoi_han_ngay": 90, "dichvu_id": 5 }],
  "prompt_version": "2026-12-25.1", "response_ms": 1830, "source": "llm", "model": "gemini-3.5-flash-lite", "usage": { "input": 950, "output": 60 } } }
```

`kind` có 4 giá trị:

| `kind` | Ý nghĩa | Gợi ý cho FE (QLDA-37) |
|---|---|---|
| `answer` | Trả lời được từ dữ liệu | Hiện thêm nút "Xem dịch vụ" / "Đặt lịch ngay" từ `services`, "Xem chi tiết gói" từ `packages` |
| `outside` | Ngoài phạm vi spa | Như `outsideReply` hiện có |
| `medical` | Câu hỏi y khoa; backend chặn trước, không gọi Gemini (`source: "guard"`) | Như `kind: 'medical'` hiện có |
| `handoff` | Trong phạm vi nhưng chưa có thông tin, hoặc Gemini trả sai định dạng | Gợi ý liên hệ nhân viên |

`*_ids`, `services`, `packages` chỉ chứa ID có trong dữ liệu của lượt hỏi đó, Gemini không chèn được ID lạ. `prompt_version`, `response_ms` và `usage` dùng để ghi log và tối ưu prompt.

**Lỗi**

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Câu hỏi rỗng, sai kiểu, có trường lạ |
| 429 | `RATE_LIMITED` | Gửi quá nhiều câu trong 1 phút |
| 503 | `CHATBOT_DISABLED` | `CHATBOT_ENABLED` khác `true` hoặc chưa có `LLM_API_KEY` |
| 503 | `CHATBOT_BUDGET_EXCEEDED` | Đã chạm giới hạn chi tiêu tháng (`LLM_SPENDING_LIMIT_VND`) |
| 503 | `CHATBOT_UNAVAILABLE` | Gemini lỗi, quá thời gian `LLM_TIMEOUT_MS` (mặc định 8 giây) hoặc bị chặn. Log chỉ ghi mã lỗi, không ghi câu hỏi hay khóa |

## Truy xuất FAQ (RAG)

Nguồn dữ liệu:
- FAQ `trang_thai = 1`;
- dịch vụ và gói đang bán (cùng quy tắc ẩn/hiện với catalog công khai).

Dữ liệu được cache 60 giây. Cách chọn ngữ cảnh cho mỗi câu hỏi:
- Chấm điểm theo từ khóa trên dạng chữ không dấu. Trọng số cao cho câu hỏi và `tu_khoa` của FAQ, tên dịch vụ, tên gói.
- Một FAQ chỉ được chọn khi khớp **ít nhất 2 từ khác nhau** hoặc **một cụm 2 từ**, để một từ trùng ngẫu nhiên không kéo theo FAQ sai.
- "Gội đầu" không bị nhầm với "gói".
- Lấy tối đa 5 FAQ, 8 dịch vụ, 5 gói.
- Câu hỏi chung chung như "có dịch vụ gì", "bảng giá" thì liệt kê danh mục.

## Giới hạn chi tiêu

Trước mỗi lượt gọi, server ước tính chi phí xấu nhất (token đầu vào + `LLM_MAX_OUTPUT_TOKENS`) theo `LLM_PRICE_*_VND_PER_1M`. Nếu vượt `LLM_SPENDING_LIMIT_VND` của tháng (giờ Việt Nam) thì từ chối mà không gọi Gemini. Sau mỗi lượt, server cộng chi phí thật theo `usageMetadata`.

**Giới hạn hiện tại:** số đã chi lưu trong bộ nhớ của tiến trình backend, khởi động lại là mất. Phần lưu bền, bật/tắt từ trang Admin và ghi log `tin_nhan` thuộc TV2 (WBS 1.12.2.2.4, 1.12.2.2.6, 1.12.2.2.7).

## Dữ liệu FAQ

`database/seeds/03_faq_seed.sql` là **bản nháp** gồm 14 câu (đặt/hủy lịch, thanh toán tại quầy, gói, thời hạn, số buổi, email xác nhận, không tư vấn y khoa). Bản nháp không có giá, địa chỉ hay giờ mở cửa. Chạy trong Workbench sau `setup:local` (cần có tài khoản ADMIN). Chạy lại nhiều lần không bị nhân đôi. TV1 thay bằng FAQ đã duyệt; code RAG không phải sửa.

## Chạy thử

1. Lấy API key tại Google AI Studio. Trong `backend/.env` đặt `LLM_API_KEY=...`, `CHATBOT_ENABLED=true`, `LLM_MODEL=gemini-3.5-flash-lite` (`gemini-2.5-flash` không còn mở cho khóa mới). **Không commit khóa.**
2. Chạy `03_faq_seed.sql` trong Workbench, rồi `npm run dev`.
3. Thử bằng Postman Desktop: `POST http://localhost:5000/api/chat`, body `{"message":"Hủy lịch thế nào?"}`.

## Kiểm thử tự động

- `tests/unit/ai-chat.test.js` (Gemini giả lập):
  - client Gemini;
  - RAG;
  - giới hạn chi tiêu;
  - cấu hình;
  - service.
- `tests/integration/ai-chat.test.js` (MySQL + seed FAQ):
  - ngữ cảnh chỉ chứa dữ liệu đang hiển thị;
  - lọc ID;
  - câu hỏi y khoa không gọi model;
  - 400 khi dữ liệu sai, 503 khi chatbot tắt.
