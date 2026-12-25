# Prompt chatbot An Mộc Spa

**Kỹ thuật:** TV4 Trần Nhựt Tiến. TV1 chuẩn hóa FAQ/duyệt nội dung với Spa; TV2 quản lý FAQ/log, tích hợp backend.

Sprint 6: **Excel 1.12.2.1**, tương ứng Word 1.6.1.1. File dự kiến:

- system-prompt.md: trợ lý thông tin Spa, giới hạn phạm vi, từ chối tư vấn y khoa (1.12.2.1.3).
- grounding-rules.md: chỉ dựa FAQ/dịch vụ/giá/chính sách đã duyệt; thiếu thông tin thì chuyển liên hệ nhân viên (1.12.2.1.2, 1.12.2.2.2, 1.12.2.2.6).
- response-templates.md: mẫu FAQ, hướng dẫn sang luồng đặt lịch (1.3.3.7, 1.12.2.3.2).

Tối ưu qua log (1.12.2.1.1), PR review kỹ thuật TV4/TV2, nội dung TV1. Bộ 30 câu ở docs/04-testing/ai-chatbot/. Chưa có prompt thực thi/nhà cung cấp LLM đã chốt.

## Trạng thái (QLDA-25)

Phiên bản hiện tại `PROMPT_VERSION = 2026-12-25.1` (lịch sử: `docs/04-testing/ai-chatbot/prompt-evaluation.md`):

- `system-prompt.md`, `grounding-rules.md`, `response-templates.md` (file này cùng thư mục).
- Code dùng chung cho QLDA-33: `../prompt.js` (`buildChatPrompt`, `REPLY_SCHEMA`, `parseModelReply`), `../guard.js` (chuẩn hóa câu hỏi, chặn câu y khoa trước khi gọi mô hình), `../templates.js` (mẫu cố định).
- Đánh giá/tối ưu: `docs/04-testing/ai-chatbot/prompt-evaluation.md`. Test: `backend/tests/unit/ai-chat-prompt.test.js`.

Đổi prompt: sửa file `.md` hoặc `prompt.js`, tăng `PROMPT_VERSION`, chạy lại bộ thử, ghi nhật ký phiên bản.
