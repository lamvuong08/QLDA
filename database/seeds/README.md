# Seed catalog mẫu QLDA-29

`02_service_catalog_seed.sql` thêm 3 danh mục, 9 dịch vụ, 6 gói. Tất cả giá, thời lượng, chính sách là minh họa kiểm thử, không phải bảng giá chính thức của Spa.
Không sửa schema, không UPDATE/DELETE dữ liệu cũ. Chạy tuần tự, không chạy đồng thời hai bản seed: bảng dịch vụ/gói không có UNIQUE tên, nên NOT EXISTS không bảo đảm chống race của hai lần import cùng lúc.
Dùng runner QLDA-85 theo hướng dẫn ở ../README.md để seed trên schema test riêng. Runner xử lý USE và khóa thực thi trước khi chạy. Chạy lại tuần tự không nhân đôi các hàng mẫu chưa bị sửa tên. Không dùng seed để khôi phục hoặc ghi đè dữ liệu đã được quản trị viên chỉnh.
Integration tests dùng bản sao script đổi USE sang DB test trước khi chạy; không chạy seed lên schema phát triển của bạn tự động.
Các hàng hidden trong integration là fixture riêng, được dọn theo ID sau test. Collection Postman nhóm10 yêu cầu ID hidden trong DB test; không áp dụng thay đổi trạng thái lên dữ liệu Spa thật.

## Database đã nạp bản seed cũ

Bản cũ đặt tiền tố `DEMO29 ` trước tên. Trước khi chạy seed mới trên DB đó, sao lưu rồi bỏ tiền tố, nếu không DB sẽ có hai bộ dịch vụ:

```sql
UPDATE danhmuc SET ten_danh_muc=SUBSTRING(ten_danh_muc,8) WHERE ten_danh_muc LIKE 'DEMO29 %' AND danhmuc_id>0;
UPDATE dichvu SET ten_dich_vu=SUBSTRING(ten_dich_vu,8) WHERE ten_dich_vu LIKE 'DEMO29 %' AND dichvu_id>0;
UPDATE goilieutrinh SET ten_goi=SUBSTRING(ten_goi,8) WHERE ten_goi LIKE 'DEMO29 %' AND goi_id>0;
```
