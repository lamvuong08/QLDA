# QLDA-29 — Public Service Catalog API

Base URL mặc định http://localhost:5000. Sáu endpoint GET công khai, không JWT. OpenAPI: [service-catalog.openapi.json](service-catalog.openapi.json).

| Endpoint | Kết quả |
|---|---|
| /api/categories | Danh sách danh mục active, sort danhmuc_id ASC |
| /api/categories/:id | Danh mục active theo ID |
| /api/services | Dịch vụ active + danh mục cha active |
| /api/services/:id | Chi tiết dịch vụ, tên danh mục, mô tả/lợi ích/quy trình/lưu ý |
| /api/packages | Gói active + dịch vụ/danh mục cha active |
| /api/packages/:id | Chi tiết gói, tên dịch vụ/danh mục, số buổi, hạn và thời lượng mỗi buổi |

Response list `{success:true,message:"Thành công",data:[],pagination:{page,limit,total,total_pages}}`; detail dùng data object. Lỗi theo error handler QLDA-28 `{success:false,data:null,code,message}`.
200: thành công kể cả list rỗng; 400: VALIDATION_ERROR; 404: NOT_FOUND với ID không tồn tại/ẩn/cha ẩn; 500: INTERNAL_ERROR ẩn SQL. Catalog dùng quota chung 120 lượt/phút/IP. Khi vượt ngưỡng, API trả 429 RATE_LIMITED và header Retry-After.

## Query contract

| Query | Categories | Services | Packages | Quy tắc |
|---|---|---|---|---|
| search | tên danh mục | tên/mô tả ngắn | tên/mô tả gói hoặc tên dịch vụ | trim, gom khoảng trắng, tối đa100 ký tự |
| category_id | — | có | có | số nguyên dương <=2147483647 |
| service_id | — | — | có | số nguyên dương <=2147483647 |
| min_price/max_price | — | giá một buổi | giá toàn gói | >=0, tối đa13 chữ số nguyên và2 số thập phân |
| min_duration/max_duration | — | phút/buổi | phút/buổi từ dichvu | số nguyên0..1440 |
| min_sessions/max_sessions | — | — | số buổi gói | số nguyên0..2147483647 |
| sort_by | cố định ID | name,price,duration,newest | thêm sessions | mặc định newest |
| sort_order | cố định asc | asc/desc | asc/desc | mặc định desc |
| page | có | có | có | mặc định1, 1..1000000 |
| limit | có | có | có | mặc định12, 1..100 |

Tất cả bộ lọc kết hợp AND; search các cột kết hợp OR. min<=max, cận bao gồm. Tham số lặp/dạng mảng, unknown keys, NaN/Infinity, số âm/sai kiểu bị400. Khoảng trắng trong số không được chấp nhận.
Khóa chính ASC làm sort phụ ổn định, kể cả khi cùng tên/giá/ngày tạo. total COUNT và list dùng cùng WHERE. Trang vượt cuối trảdata=[], total vẫn là tổng số match, total_pages=ceil(total/limit); không match total_pages=0.
COUNT/list hiện là hai truy vấn riêng, không phải snapshot transaction; có thể lệch tạm thời khi quản trị sửa catalog giữa hai truy vấn. MVP chưa thêm index/transaction đọc dài.

## Dữ liệu công khai và tiền

- Category: danhmuc_id,ten_danh_muc,mo_ta,hinh_anh.
- Service: dichvu_id,danhmuc_id,ten_danh_muc,ten_dich_vu,mo_ta_ngan,mo_ta_chi_tiet,loi_ich,quy_trinh,luu_y,don_gia,thoi_luong,hinh_anh.
- Package: goi_id,ten_goi,mo_ta,so_buoi,don_gia,thoi_han_ngay,chinh_sach,hinh_anh,dichvu_id,ten_dich_vu,thoi_luong,danhmuc_id,ten_danh_muc.

DECIMAL được mysql2 trả dưới dạng chuỗi, ví dụ "450000.00", không chuyển FLOAT, không tính khuyến mãi tự đặt. Query price cũng giữ decimal string, so sánh min/max bằng BigInt cents. so_buoi là số buổi sản phẩm, không phải số buổi còn lại của khách.
Không đọc user/hoso/ct_donhang trong repository catalog. Không tạo đơn, không kích hoạt gói, không sửa lịch hoặc thanh toán. Luồng đã chốt: đặt trên website, đến Spa thu đủ một lần trước thực hiện; QLDA-29 chỉ cung cấp thông tin sản phẩm.

## Tìm kiếm, bảo mật, Frontend

SQL dùng tham số bind cho mọi giá trị. sort column/direction và tên bảng là mapping cố định, không lấy thẳng từ request. LIKE dùng ESCAPE '!', coi %, _ và ! là ký tự literal; tìm "%" không có nghĩa khớp toàn bộ.
Tìm kiếm theo collation utf8mb4_unicode_520_ci của V3, đã test 'cham soc' khớp 'Chăm sóc'. Không bổ sung thuật toán bỏ dấu JS hoặc tự đổi collation; không cam kết mọi biến thể chính tả/đ↔d ngoài hành vi collation.
Các trường trả về được chọn cụ thể, không SELECT *. Error handler chung ẩn lỗi SQL và config.

Ví dụ `GET /api/services?category_id=1&min_price=200000&max_price=500000&sort_by=price&sort_order=asc&page=1&limit=12`.
Frontend hiện dùng mock SpaService/TreatmentPackage với id dạng slug. Cần adapter ở task tích hợp: dichvu_id→id, ten_dich_vu→title, mo_ta_ngan→description, thoi_luong→duration; gói ten_goi→name, so_buoi→sessions, thoi_luong→minutesPerSession, thoi_han_ngay→validityDays. Sử dụng ID Database khi gọi detail, không truyền slug cũ. Các category_id là số thay cho category string hiện tại.
Thay bộ lọc thì reset page=1, dựng query bằng URLSearchParams, hiển thị loading/empty/error. Format chuỗi tiền để hiển thị; không dùng tính giá trên FE để xác nhận tiền đơn hàng. Chưa chỉnh Frontend trong task này.
