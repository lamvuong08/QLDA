# API quản trị dịch vụ và gói liệu trình (QLDA-22, WBS 1.10.3.7)

ADMIN thêm, sửa, ẩn/hiện dịch vụ và gói liệu trình. Code nằm ở `backend/src/modules/catalog/catalog.admin.*.js`, cùng module với catalog công khai (QLDA-29).

## Phạm vi

- **Không xóa cứng.** Muốn "xóa" thì ẩn bằng `trang_thai = 0`. Đơn hàng và lịch hẹn cũ vẫn tham chiếu được, vì khóa ngoại V3 là RESTRICT.
- **Catalog công khai và đặt lịch chỉ thấy dữ liệu đang hiển thị.** Ẩn dịch vụ thì dịch vụ đó và các gói của nó biến mất khỏi `/api/services`, `/api/packages` và khỏi danh sách giờ trống. Lịch đã đặt không bị ảnh hưởng.
- **Đổi giá, thời lượng hay số buổi chỉ áp dụng cho đơn mới.** Đơn đã có giữ nguyên bản chụp trong `ct_donhang`.
- **Không thuộc phạm vi:** thêm/sửa loại dịch vụ (`danhmuc`, chỉ có API đọc), giao diện (QLDA-46 sẽ nối API này), đơn hàng và thanh toán.

## Quyền truy cập

Mọi route cần đăng nhập với vai trò **ADMIN**. Vai trò được đọc lại từ DB ở mỗi request.

| Trường hợp | Kết quả |
|---|---|
| Chưa đăng nhập hoặc tài khoản đã khóa | `401` |
| CUSTOMER hoặc STAFF | `403 FORBIDDEN` |

Xác thực:
- **Website:** dùng cookie như QLDA-13. `POST`/`PATCH` cần header `Origin` và `X-CSRF-Token`; `apiClient` của FE tự xử lý.
- **Postman:** dùng `Authorization: Bearer <token>`.

Mọi response có `Cache-Control: no-store`.

## Endpoint

| Method & path | Mô tả |
|---|---|
| `GET /api/admin/categories` | Mọi loại dịch vụ, gồm cả loại đã ẩn: `danhmuc_id`, `ten_danh_muc`, `trang_thai`, `so_dich_vu`. Dùng cho ô "Loại dịch vụ". |
| `GET /api/admin/services` | Danh sách dịch vụ, gồm cả dịch vụ đã ẩn. Query: `search`, `trang_thai=0\|1`, `category_id`, `page`, `limit` (1–100, mặc định 20). Sắp theo ID tăng dần. |
| `GET /api/admin/services/:id` | Chi tiết một dịch vụ |
| `POST /api/admin/services` | Thêm dịch vụ, trả `201` + `Location` |
| `PATCH /api/admin/services/:id` | Sửa một phần, hoặc ẩn/hiện bằng `{ "trang_thai": 0 }` hay `{ "trang_thai": 1 }` |
| `GET /api/admin/packages` | Danh sách gói, gồm cả gói đã ẩn. Query: `search`, `trang_thai`, `service_id`, `page`, `limit` |
| `GET /api/admin/packages/:id` | Chi tiết một gói |
| `POST /api/admin/packages` | Thêm gói, trả `201` + `Location` |
| `PATCH /api/admin/packages/:id` | Sửa một phần, hoặc ẩn/hiện |

Response dùng chuẩn chung: `{ success, data, message }`. Danh sách có thêm `pagination: { page, limit, total, total_pages }`, giống catalog công khai.

- Mỗi **dịch vụ** trả về có thêm `ten_danh_muc` và `danh_muc_trang_thai`.
- Mỗi **gói** trả về có thêm `ten_dich_vu` và `dich_vu_trang_thai`. Nhờ đó FE biết gói nào đang nằm dưới một dịch vụ đã ẩn.
- `don_gia` luôn là chuỗi DECIMAL, ví dụ `"450000.00"`.

## Dữ liệu gửi lên

Tên trường trùng tên cột V3. `POST` cần đủ các trường bắt buộc; `PATCH` gửi ít nhất một trường. Gửi trường lạ (ví dụ `dichvu_id` trong body tạo dịch vụ, hoặc `ngay_tao`) sẽ bị `400`.

**Dịch vụ**

| Trường | Quy tắc |
|---|---|
| `danhmuc_id` | Bắt buộc. Số nguyên, phải là loại dịch vụ đã có (loại đã ẩn vẫn được). |
| `ten_dich_vu` | Bắt buộc, 1–150 ký tự. Không được trùng tên với dịch vụ khác trong cùng loại. |
| `don_gia` | Bắt buộc, > 0. Số nguyên VNĐ (`450000`) hoặc chuỗi có tối đa 2 chữ số thập phân (`"450000.50"`). |
| `thoi_luong` | Bắt buộc, số phút mỗi buổi, 1–1440. |
| `mo_ta_ngan` | Tùy chọn, ≤ 500 ký tự. |
| `mo_ta_chi_tiet`, `loi_ich`, `quy_trinh`, `luu_y` | Tùy chọn, ≤ 5000 ký tự. |
| `hinh_anh` | Tùy chọn, URL `http(s)`, ≤ 500 ký tự. |
| `trang_thai` | Tùy chọn, `1` (mặc định) hoặc `0`. |

Với các trường text tùy chọn, gửi chuỗi rỗng sẽ được lưu là `NULL`.

**Gói liệu trình**

| Trường | Quy tắc |
|---|---|
| `dichvu_id` | Bắt buộc. Một gói gồm nhiều buổi của **một** dịch vụ. |
| `ten_goi` | Bắt buộc, 1–150 ký tự. Không được trùng tên với gói khác của cùng dịch vụ. |
| `so_buoi` | Bắt buộc, 2–1000. |
| `don_gia` | Bắt buộc. Là giá cả gói, theo cùng quy tắc tiền như dịch vụ. |
| `thoi_han_ngay` | Bắt buộc, 1–3650 ngày. |
| `mo_ta`, `chinh_sach` | Tùy chọn, ≤ 5000 ký tự. |
| `hinh_anh`, `trang_thai` | Như dịch vụ. |

## Mã lỗi

| HTTP | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Dữ liệu, query hoặc ID sai quy tắc |
| 400 | `CATEGORY_NOT_FOUND` | `danhmuc_id` không tồn tại |
| 400 | `SERVICE_NOT_FOUND` | `dichvu_id` của gói không tồn tại |
| 404 | `NOT_FOUND` | Không có dịch vụ hoặc gói với ID trong URL |
| 409 | `DUPLICATE_NAME` | Trùng tên trong cùng loại dịch vụ, hoặc cùng dịch vụ (với gói). So sánh không phân biệt hoa/thường và dấu, theo collation của DB. |
| 409 | `PACKAGE_IN_USE` | Gói đã có đơn hàng mà vẫn đổi `dichvu_id`. Cách làm đúng: ẩn gói cũ rồi tạo gói mới. |

## Ghép với giao diện QLDA-46

| FE (`features/admin-catalog`) | API |
|---|---|
| `name` | `ten_dich_vu` / `ten_goi` |
| `price` | `don_gia` |
| `minutes` | `thoi_luong` |
| `description` | `mo_ta_ngan` |
| `sessions` | `so_buoi` |
| `serviceId` | `dichvu_id` |
| `visible` | `trang_thai === 1` |

Cần chỉnh FE khi tích hợp:
- **`category`:** FE đang dùng danh sách chữ cứng; phải chuyển sang lấy từ `GET /api/admin/categories` và gửi `danhmuc_id`.
- **`policy`:** FE đang gộp "chính sách / thời hạn" vào một ô. API tách thành `chinh_sach` (chữ) và `thoi_han_ngay` (số ngày, bắt buộc).
- **Mã hiển thị** `DV01` / `GL01` có thể sinh từ ID thật.

## Kiểm thử

- `npm.cmd test`: `tests/unit/catalog-admin.test.js` và `tests/http/catalog-admin.test.js`.
- `npm.cmd run test:integration`: `tests/integration/catalog-admin.test.js` chạy trên schema MySQL ngẫu nhiên riêng. Test kiểm tra:
  - lưu DECIMAL và `NULL` đúng;
  - ẩn dịch vụ thì catalog công khai trả 404;
  - gói đã có đơn không đổi được dịch vụ liên kết (`PACKAGE_IN_USE`);
  - đổi giá gói không làm thay đổi đơn cũ;
  - tìm kiếm không phân biệt dấu;
  - phân trang.
