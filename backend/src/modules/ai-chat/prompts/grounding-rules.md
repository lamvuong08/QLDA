# Quy tắc chèn ngữ cảnh (RAG)

File này mô tả cách backend dựng khối **NGỮ CẢNH** cho mỗi lượt hỏi (`prompt.js` → `buildChatPrompt`). Task QLDA-33 lấy dữ liệu (truy xuất FAQ, danh mục) rồi truyền vào hàm này.

## Nguồn dữ liệu và thứ tự ưu tiên

1. **Chính sách cố định**: nằm trong `system-prompt.md`, đã đối chiếu với code backend (đặt lịch QLDA-30, thanh toán tại quầy QLDA-21/51, nhắc lịch QLDA-31).
2. **Danh mục**: dịch vụ và gói đang bán (`trang_thai = 1`) lấy từ API/CSDL lúc hỏi. Giá lấy từ cột DECIMAL và được viết sẵn theo kiểu Việt Nam (`200000.00` → `200.000 đ`), đúng giá trị đã lưu.
3. **FAQ**: chỉ các dòng `faq.trang_thai = 1` (đã được Spa duyệt, TV1/TV2 quản lý).

## Giới hạn để giữ chi phí và độ chính xác

- Tối đa **5 FAQ** liên quan nhất, **8 dịch vụ**, **5 gói** mỗi lượt. Mỗi mục được rút gọn, FAQ tối đa 600 ký tự.
- Câu hỏi khách tối đa **500 ký tự** (giống khung chat FE `maxChatLength`); ký tự điều khiển bị loại bỏ.
- Lịch sử hội thoại: tối đa **4 lượt gần nhất**, chỉ để hiểu câu hỏi nối tiếp; không dùng làm nguồn thông tin về giá/chính sách.

## Định dạng từng mục trong ngữ cảnh

```
[FAQ#12] (Chủ đề: Đặt lịch)
Hỏi: ...
Đáp: ...

[DV#5] Massage thư giãn | 60 phút | 450.000 đ | Loại: Massage | Mô tả ngắn: ...
[GOI#2] Gói An Nhiên 5 buổi | Dịch vụ: Massage thư giãn | 5 buổi | 1.250.000 đ | Hạn 90 ngày
```

Mã `FAQ#`, `DV#`, `GOI#` giúp mô hình trả về `faq_ids`, `service_ids`, `package_ids` để:
- FE tạo nút "Xem dịch vụ", "Đặt lịch ngay", "Xem chi tiết gói" bằng ID thật;
- log `tin_nhan.dichvu_id` / `goi_id` cho thống kê và tối ưu prompt.

Backend **chỉ giữ ID có trong ngữ cảnh của lượt đó** (mô hình không thể chèn ID lạ).

## Khi không đủ thông tin

- Không có FAQ/danh mục liên quan → vẫn gọi mô hình với ngữ cảnh rỗng; mô hình phải trả `handoff` hoặc `outside`, không đoán.
- Câu hỏi y khoa được **chặn trước** ở backend (`guard.js`) bằng câu trả lời mẫu, không tốn lượt gọi mô hình.

## Ghi log để tối ưu (1.12.2.1.1)

Mỗi lượt nên ghi `PROMPT_VERSION`, `kind`, ID trả về, thời gian phản hồi và lỗi (bảng `tin_nhan`, TV2 làm phần log). Quy trình đánh giá: `docs/04-testing/ai-chatbot/prompt-evaluation.md`.
