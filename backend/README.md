# Backend – Mộc An Spa API

**Phụ trách:** TV2 Nguyễn Tiến Thịnh phụ trách chuyên môn backend/CSDL; TV4 Trần Nhựt Tiến phụ trách AI, nhắc lịch, báo cáo và hỗ trợ tích hợp. TV3 Đỗ Đặng Lâm Vương (Tech Lead) điều phối kỹ thuật chung, phối hợp thống nhất kiến trúc/hợp đồng API và review thay đổi liên phân hệ.

Node.js + MySQL theo WBS Excel 1.1.3.3. Framework/thư viện cần chốt ở 1.3.3.5. Hiện mới có module `reminders` (dịch vụ gửi Email/SMS thử nghiệm); `package.json` tạm chỉ khai báo `nodemailer`, TV4/TV3 bổ sung khi chốt khung dự án.

Chạy kiểm thử (Node ≥ 20): `npm install` rồi `npm test`.

## Module reminders – dịch vụ nhắc lịch

Mã trong `src/modules/reminders/`, test trong `tests/reminders/`. Phân hệ gồm dịch vụ gửi (`sendReminder`) và tác vụ tự động quét lịch hẹn để nhắc (dispatcher). Chưa có route, truy vấn/lưu log MySQL hay email xác nhận (WBS 1.7.3.5, 1.7.3.6 làm riêng).

```js
const { createReminderServiceFromEnv } = require('./src/modules/reminders');
const reminders = createReminderServiceFromEnv(); // đọc REMINDERS_ENABLED, SMTP_*, EMAIL_FROM

const { appointmentId, results } = await reminders.sendReminder({
  appointmentId: 15,
  customerName: 'Nguyễn Thị Lan',
  serviceName: 'Massage thư giãn',
  startTime: '2026-12-11T09:30:00+07:00', // Date hoặc ISO 8601 có múi giờ, phải ở tương lai
  email: 'lan@example.com',
  phone: '0912345678',
  // channels: ['email', 'sms'], // tùy chọn, mặc định dùng mọi kênh có thông tin liên hệ
});
// results: [{ channel, status: 'sent' | 'failed' | 'skipped', providerMessageId?, error?, reason?, attemptedAt }]
```

**Tác vụ tự động:** mỗi `REMINDER_POLL_INTERVAL_SECONDS` giây (mặc định 60), dispatcher lấy các lịch hẹn bắt đầu trong `REMINDER_LEAD_MINUTES` phút tới (mặc định 1440 = 24 giờ) và gửi nhắc. Kênh đã gửi thành công không bị gửi lại; kênh lỗi được thử lại ở lượt quét sau. Nguồn lịch hẹn và nơi lưu kết quả do module appointments/log nhắc lịch cung cấp qua `repository`:

```js
const dispatcher = createReminderDispatcherFromEnv({
  repository: {
    // Lịch hẹn đã xác nhận, bắt đầu trong (from, to]; sentChannels = kênh đã gửi thành công, vd. ['email'].
    findDueAppointments: async ({ from, to }) => [/* { appointmentId, customerName, serviceName, startTime, email?, phone?, sentChannels } */],
    recordResults: async (appointmentId, results) => {/* lưu các kết quả sent/failed */},
  },
});
dispatcher.start(); // khi khởi động server; dispatcher.stop() khi tắt
```

- Dữ liệu sai ném `ReminderValidationError` (`statusCode` 400, `details`); lỗi gửi của từng kênh không ném mà trả về trong `results` để nơi gọi lưu log.
- Email gửi qua SMTP thử nghiệm (nodemailer). SMS hiện là nhà cung cấp **mô phỏng** chỉ ghi log; khi chốt nhà cung cấp thật, thêm provider cùng giao diện `send({ to, text })` trong `reminders.channels.js`.
- `REMINDERS_ENABLED` khác `true` thì mọi kênh trả `skipped`. Email/số điện thoại được che trong log (PF02).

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
