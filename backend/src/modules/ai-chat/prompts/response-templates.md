# Mẫu câu trả lời

Mẫu cố định dùng khi backend tự trả lời (không gọi mô hình) hoặc làm ví dụ cho mô hình. Nội dung đồng bộ với khung chat FE (QLDA-37, `chatbotMock.ts`). Code: `templates.js`.

| Tình huống | `kind` | Mẫu |
|---|---|---|
| Câu hỏi y khoa | `medical` | Mình không thể chẩn đoán hoặc đưa ra phương pháp điều trị y khoa. Bạn vui lòng tham khảo ý kiến bác sĩ hoặc chuyên gia y tế. Nếu muốn, bạn có thể trao đổi thêm với nhân viên An Mộc Spa trước khi đặt lịch. |
| Ngoài phạm vi | `outside` | Hiện tại mình chỉ hỗ trợ các thông tin liên quan đến dịch vụ và đặt lịch tại An Mộc Spa. Bạn có thể liên hệ nhân viên để được hỗ trợ thêm. |
| Thiếu thông tin | `handoff` | Mình chưa có thông tin chính xác về nội dung này. Bạn vui lòng liên hệ nhân viên An Mộc Spa để được hỗ trợ nhé. |
| Chatbot tắt / lỗi | (FE) | Xin lỗi, mình chưa thể phản hồi vào lúc này. Bạn vui lòng thử lại sau. |
| Chào hỏi | `answer` | Chào bạn! Bạn muốn hỏi về dịch vụ, giá, gói liệu trình hay cách đặt lịch? |
| Hướng dẫn đặt lịch | `answer` + action `services` | Bạn chọn dịch vụ, ngày và khung giờ còn trống, rồi đăng nhập tài khoản khách hàng để xác nhận lịch hẹn. |
| Thanh toán | `answer` + action `packages` nếu hỏi về gói | Bạn thanh toán tại quầy khi đến An Mộc Spa, bằng tiền mặt hoặc chuyển khoản tại quầy. |
| Hủy lịch | `answer` + action `appointments` | Bạn mở Lịch của tôi, chọn lịch hẹn. Lịch dịch vụ lẻ chưa thanh toán và còn ít nhất 2 giờ trước giờ hẹn sẽ có nút Hủy lịch hẹn; trường hợp khác bạn vui lòng liên hệ nhân viên. |

## Ví dụ cho mô hình (few-shot)

Hỏi: "Massage thư giãn giá bao nhiêu?" (ngữ cảnh có `[DV#5] Massage thư giãn | 60 phút | 450000.00 đ`)

```json
{"kind":"answer","answer":"Massage thư giãn tại An Mộc Spa có giá 450.000 đ cho 60 phút. Bạn có thể đặt lịch trực tuyến và thanh toán tại quầy khi đến spa.","faq_ids":[],"service_ids":[5],"package_ids":[]}
```

Hỏi: "Spa có mở cửa Tết không?" (ngữ cảnh không có thông tin)

```json
{"kind":"handoff","answer":"Mình chưa có thông tin chính xác về lịch hoạt động dịp Tết. Bạn vui lòng liên hệ nhân viên An Mộc Spa để được hỗ trợ nhé.","faq_ids":[],"service_ids":[],"package_ids":[]}
```
