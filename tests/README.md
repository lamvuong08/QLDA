# Kiểm thử Mộc An Spa

**Phụ trách:** TV5 Nguyễn Văn Thái; TV2/TV4 viết unit/integration test tương ứng.

- postman/: dự kiến collection/environment API, không chứa token/khóa thật.
- docs/04-testing/: kế hoạch ≥40 test case, báo cáo và [30 câu chatbot](../docs/04-testing/ai-chatbot/README.md).
- Trọng tâm: ba vai trò, danh mục, đặt/hủy và chống trùng đồng thời, nhắc lịch, mua gói/thanh toán mô phỏng, số buổi không âm, quản trị/báo cáo.
- UAT S7: ≥5 người dùng, ≥20 lịch đặt, ≥10 đơn gói; chatbot đúng ≥80%, phản hồi ≤8 giây.

Chưa có ứng dụng, test tự động hoặc cấu hình build/test. Khi có kiểm thử phải ghi kết quả/môi trường, không ghi mục tiêu kế hoạch thành kết quả đã đạt.

## QLDA-28

Collection/Environment trong postman/. Unit/HTTP/MySQL test ở backend/tests/. [Hướng dẫn](../docs/04-testing/QLDA-28-practice-guide.md) và [báo cáo](../docs/04-testing/reports/QLDA-28-test-report.md). Mô tả chưa có test bên trên là trạng thái khởi tạo cũ. Không commit token hoặc mật khẩu thật.
