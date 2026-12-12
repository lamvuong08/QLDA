# Database – MySQL / Mộc An Spa

**Thiết kế:** TV2 Nguyễn Tiến Thịnh. **Dữ liệu mẫu/kiểm tra:** TV5 Nguyễn Văn Thái.

MySQL theo WBS Excel 1.1.3.3; ERD **ít nhất 8 bảng** và từ điển dữ liệu theo 1.3.3.3. Tên/số bảng cuối theo thiết kế được duyệt. Hiện chưa có SQL hoặc thay đổi schema thực tế.

| Thư mục | Nội dung dự kiến | WBS Excel |
|---|---|---|
| schema/ | Tạo schema theo ERD | 1.5.2.1, 1.5.2.3 |
| migrations/ | Thay đổi schema có thứ tự, nêu tác động | 1.5.2.1 |
| seeds/ | Dịch vụ/gói/bảng giá, khung giờ/tài nguyên, dữ liệu thử | 1.3.5.2, 1.5.2.5, 1.7.2.2 |

Nhóm dữ liệu: người dùng/vai trò/quyền; dịch vụ/gói/danh mục; khung giờ/tài nguyên/lịch hẹn/nhật ký nhắc lịch (1.7.2.3); đơn/chi tiết/thanh toán mô phỏng (1.10.2.1); FAQ/log chatbot và số buổi theo thiết kế.

Không sửa DB chung bằng tay: tạo migration, ghi tác động, PR để TV2 review. Seed không chứa thông tin cá nhân thật hoặc mật khẩu rõ; mật khẩu phải băm. Bảo đảm chống trùng lịch đồng thời, số buổi không âm, trạng thái đơn nhất quán khi triển khai. FAQ/bảng giá cho chatbot cần Spa duyệt.

## Schema V3 sử dụng bởi QLDA-28

`schema/01_web_spa_v3_erd.sql` (14 bảng, schema web_spa_v3) và `docs/03-design/erd/erd_webSpa.mwb` lấy nguyên bản từ QLDA-27. Mô tả chưa có SQL bên trên là trạng thái khởi tạo cũ. Task này không sửa schema/ERD. Test đổi CREATE/USE sang web_spa_test[_suffix] trong bản sao ở bộ nhớ. Xem hướng dẫn thực hành.
