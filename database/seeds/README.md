# Seed catalog demo QLDA-29

`02_service_catalog_seed.sql` thêm 3 danh mục, 9 dịch vụ, 6 gói với tiền tố DEMO29. Tất cả giá, thời lượng, chính sách là minh họa kiểm thử, không phải bảng giá chính thức của Spa.
Không sửa schema, không UPDATE/DELETE dữ liệu cũ. Chạy tuần tự, không chạy đồng thời hai bản seed: bảng dịch vụ/gói không có UNIQUE tên, nên NOT EXISTS không bảo đảm chống race của hai lần import cùng lúc.
Dùng runner QLDA-85 theo hướng dẫn ở ../README.md để seed trên schema test riêng. Runner xử lý USE và khóa thực thi trước khi chạy. Chạy lại tuần tự không nhân đôi các hàng DEMO29 chưa bị sửa tên. Không dùng seed để khôi phục hoặc ghi đè dữ liệu đã được quản trị viên chỉnh.
Integration tests dùng bản sao script đổi USE sang DB test trước khi chạy; không chạy seed lên schema phát triển của bạn tự động.
Các hàng hidden trong integration là fixture riêng, được dọn theo ID sau test. Collection Postman nhóm10 yêu cầu ID hidden trong DB test; không áp dụng thay đổi trạng thái lên dữ liệu Spa thật.
