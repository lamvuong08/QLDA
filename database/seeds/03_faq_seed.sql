-- QLDA-33 DRAFT FAQ for the chatbot (RAG). NOT the Spa-approved FAQ: TV1 replaces the content (WBS 1.12.2.1.2).
-- Based on the admin FAQ demo (QLDA-37) and policies implemented in the backend. No prices, address or opening hours:
-- prices come from the catalog; unknown facts must make the chatbot hand over to staff.
-- Requires one active ADMIN account (e.g. after `npm run setup:local`); otherwise nothing is inserted.
-- Re-runnable: skips questions that already exist, never updates/deletes rows.
USE `web_spa_v3`;
START TRANSACTION;
SET @admin := (SELECT user_id FROM `user` WHERE role = 'ADMIN' AND trang_thai = 1 ORDER BY user_id LIMIT 1);

INSERT INTO faq (cau_hoi, cau_tra_loi, chu_de, tu_khoa, trang_thai, nguoi_cap_nhat_id)
SELECT q.cau_hoi, q.cau_tra_loi, q.chu_de, q.tu_khoa, 1, @admin
FROM (
  SELECT 'Spa cung cấp những dịch vụ nào?' AS cau_hoi, 'Bạn mở mục Dịch vụ trên website để xem các dịch vụ hiện có cùng giá và thời lượng của từng dịch vụ.' AS cau_tra_loi, 'Dịch vụ' AS chu_de, 'dịch vụ, danh mục, có những gì, massage, chăm sóc da, gội đầu' AS tu_khoa
  UNION ALL SELECT 'Giá dịch vụ là bao nhiêu?', 'Giá và thời lượng của từng dịch vụ được niêm yết trong mục Dịch vụ trên website. Giá đã bao gồm một buổi theo thời lượng ghi trên dịch vụ.', 'Dịch vụ', 'giá, bảng giá, bao nhiêu tiền, chi phí'
  UNION ALL SELECT 'Làm thế nào để đặt lịch?', 'Bạn chọn dịch vụ, ngày và khung giờ còn trống trên trang Đặt lịch, sau đó đăng nhập tài khoản khách hàng để xác nhận. Spa sẽ tự sắp xếp kỹ thuật viên.', 'Đặt lịch', 'đặt lịch, đặt hẹn, book, hẹn giờ'
  UNION ALL SELECT 'Có cần tài khoản để đặt lịch không?', 'Có. Bạn cần đăng nhập tài khoản khách hàng để xác nhận lịch hẹn. Nếu chưa có, bạn có thể đăng ký nhanh trên website.', 'Đặt lịch', 'tài khoản, đăng ký, đăng nhập'
  UNION ALL SELECT 'Tôi có thể thay đổi lịch hẹn không?', 'Website chưa hỗ trợ tự đổi giờ hẹn. Bạn có thể hủy lịch (nếu còn đủ điều kiện) rồi đặt lịch mới, hoặc nhờ nhân viên hỗ trợ.', 'Đặt lịch', 'đổi lịch, dời lịch, thay đổi giờ'
  UNION ALL SELECT 'Làm thế nào để hủy lịch?', 'Bạn mở Lịch của tôi và chọn lịch hẹn. Lịch dịch vụ lẻ chưa thanh toán và còn ít nhất 2 giờ trước giờ hẹn sẽ có nút Hủy lịch hẹn. Trường hợp khác, bạn vui lòng liên hệ nhân viên.', 'Chính sách', 'hủy lịch, hủy hẹn, chính sách hủy'
  UNION ALL SELECT 'Tôi có nhận được xác nhận sau khi đặt lịch không?', 'Có. Spa gửi email xác nhận sau khi bạn đặt lịch và email nhắc lịch trước giờ hẹn tới email tài khoản của bạn.', 'Đặt lịch', 'xác nhận, email, nhắc lịch, thông báo'
  UNION ALL SELECT 'Tôi có thể thanh toán bằng hình thức nào?', 'Bạn thanh toán trực tiếp tại quầy khi đến spa, bằng tiền mặt hoặc chuyển khoản tại quầy. Website không thu tiền trực tuyến.', 'Thanh toán', 'thanh toán, trả tiền, chuyển khoản, tiền mặt, online'
  UNION ALL SELECT 'Gói liệu trình là gì?', 'Gói liệu trình gồm nhiều buổi của cùng một dịch vụ với giá trọn gói và thời hạn sử dụng. Bạn xem chi tiết các gói trong mục Gói liệu trình.', 'Gói liệu trình', 'gói, liệu trình, nhiều buổi, combo'
  UNION ALL SELECT 'Tôi có thể mua gói liệu trình ở đâu?', 'Bạn xem thông tin gói trên website. Nhân viên tại quầy sẽ tư vấn, lập đơn và hỗ trợ thanh toán khi bạn đến spa.', 'Gói liệu trình', 'mua gói, đăng ký gói, mua liệu trình'
  UNION ALL SELECT 'Thời hạn sử dụng gói tính từ khi nào?', 'Thời hạn sử dụng của gói được tính từ lúc bạn thanh toán gói tại quầy. Số ngày cụ thể ghi trên từng gói.', 'Gói liệu trình', 'thời hạn, hết hạn, hạn sử dụng gói'
  UNION ALL SELECT 'Làm thế nào để xem số buổi còn lại?', 'Bạn đăng nhập và mở mục Gói và đơn hàng của tôi để xem các gói đã mua, số buổi đã dùng, đã đặt và còn lại.', 'Gói liệu trình', 'số buổi, còn lại, đã dùng, theo dõi'
  UNION ALL SELECT 'Spa có tư vấn sức khỏe hoặc điều trị bệnh không?', 'Spa cung cấp dịch vụ thư giãn và chăm sóc, không chẩn đoán hay điều trị bệnh. Nếu bạn có vấn đề sức khỏe, vui lòng hỏi ý kiến bác sĩ trước khi sử dụng dịch vụ.', 'Chính sách', 'sức khỏe, điều trị, bệnh, y tế'
  UNION ALL SELECT 'Tôi có thể liên hệ nhân viên bằng cách nào?', 'Bạn xem mục Liên hệ trên website An Mộc Spa hoặc hỏi trực tiếp nhân viên tại quầy.', 'Chung', 'liên hệ, nhân viên, hotline, hỗ trợ'
) AS q
WHERE @admin IS NOT NULL AND NOT EXISTS (SELECT 1 FROM faq f WHERE f.cau_hoi = q.cau_hoi);

SELECT IF(@admin IS NULL, 'Chưa có tài khoản ADMIN: chưa thêm FAQ nào', CONCAT('Số FAQ đang hiển thị: ', (SELECT COUNT(*) FROM faq WHERE trang_thai = 1))) AS ket_qua;
COMMIT;
