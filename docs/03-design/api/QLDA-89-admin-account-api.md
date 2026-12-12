# API quản trị tài khoản (QLDA-89, WBS 1.5.3.5)

Module `backend/src/modules/admin`. Phạm vi: Admin xem danh sách, tạo, sửa thông tin, phân quyền, khóa/mở khóa tài khoản.

**Không thuộc phạm vi**
- Đăng ký, đăng nhập, JWT, middleware `authenticate`/`authorize`, hồ sơ cá nhân: thuộc QLDA-28 ([QLDA-28-account-api.md](QLDA-28-account-api.md)). Module admin chỉ dùng lại các thành phần này, không sửa.
- Giao diện trang quản trị: thuộc QLDA-43 (FE `/quan-tri/tai-khoan`), tích hợp ở nhánh đó.
- Admin đổi email hoặc mật khẩu của người khác, và xóa cứng tài khoản: không hỗ trợ. Muốn ngừng một tài khoản thì khóa bằng `trang_thai = 0`.

## Quyền truy cập
Mọi route đều cần vai trò **ADMIN**. Vai trò được đọc lại từ DB ở mỗi request. Có 2 cách xác thực, mỗi request chỉ được dùng 1 cách (gửi cả hai sẽ bị `400 AMBIGUOUS_AUTH`):
- **Website (cookie, QLDA-13):** FE gọi `apiClient` với `credentials: 'include'`, cookie `spa_access` được gửi tự động. Với `POST`/`PATCH` phải gửi kèm header `Origin` đúng `CORS_ORIGIN` và `X-CSRF-Token` lấy từ `GET /api/auth/csrf`; thiếu thì bị `403 CSRF_*`. `GET` không cần CSRF.
- **Postman / công cụ:** header `Authorization: Bearer <access_token>`, không cần CSRF.

Mọi phản hồi có header `Cache-Control: no-store`.

| Trường hợp | Kết quả |
|---|---|
| Không có token, token sai, hết hạn hoặc tài khoản đã khóa | `401 UNAUTHORIZED` |
| Vai trò CUSTOMER hoặc STAFF | `403 FORBIDDEN` |
| Admin vừa bị hạ quyền | Mất quyền ngay ở request kế tiếp, dù token cũ vẫn còn hạn |

Phản hồi thành công: `{ success: true, data, message }`. Phản hồi lỗi: `{ success: false, data: null, code, message }`. Đối tượng tài khoản chỉ gồm `user_id, email, ho_ten, sdt, avatar, role, trang_thai, ngay_tao, ngay_cap_nhat`, không bao giờ trả `password_hash` hay reset token.

## Endpoint

### `GET /api/admin/users`
Query (đều không bắt buộc; có tham số lạ thì trả 400):

| Tham số | Quy tắc |
|---|---|
| `search` | ≤ 100 ký tự. Tìm theo họ tên, email hoặc SĐT, không phân biệt dấu (theo collation của DB). `%` và `_` được hiểu là ký tự thường. |
| `role` | `CUSTOMER` \| `STAFF` \| `ADMIN` |
| `trang_thai` | `1` (hoạt động) \| `0` (đã khóa) |
| `page` | Mặc định 1 |
| `limit` | 1–100, mặc định 20 |

Kết quả sắp xếp theo `user_id` tăng dần:
```json
{ "success": true, "message": "Thành công", "data": [ { "user_id": 1, "email": "...", "role": "ADMIN", "trang_thai": 1 } ],
  "pagination": { "page": 1, "limit": 20, "total": 1, "total_pages": 1 } }
```

### `GET /api/admin/users/:id`
Lỗi: `400 VALIDATION_ERROR` nếu ID không hợp lệ, `404 USER_NOT_FOUND` nếu không có tài khoản.

### `POST /api/admin/users` → `201`
```json
{ "email": "nv@example.com", "password": "MatKhau123!", "ho_ten": "Nhân viên A", "sdt": "0901234567", "role": "STAFF" }
```

| Trường | Quy tắc |
|---|---|
| `email` | Bắt buộc. Tự trim và chuyển chữ thường, ≤ 254 ký tự. |
| `password` | Bắt buộc. 8+ ký tự, ≤ 72 byte UTF-8, không toàn khoảng trắng (cùng chính sách QLDA-12/28). Lưu bằng bcrypt. |
| `ho_ten` | Bắt buộc, 1–100 ký tự. |
| `sdt` | Có thể bỏ trống hoặc `null`. Chuẩn hóa `+84` và dấu phân cách như khi đăng ký. |
| `role` | Bắt buộc: `CUSTOMER` \| `STAFF` \| `ADMIN`. |

Tài khoản mới luôn có `trang_thai = 1`. Lỗi: `400 VALIDATION_ERROR` (sai dữ liệu hoặc có trường lạ như `trang_thai`, `password_hash`), `409 DUPLICATE_EMAIL`.

### `PATCH /api/admin/users/:id`
Cần ít nhất một trong các trường `ho_ten`, `sdt` (được phép `null`), `role`, `trang_thai` (số `0` hoặc `1`). Gửi `email` hoặc `password` sẽ trả 400.

```json
{ "role": "STAFF", "trang_thai": 0 }
```

Quy tắc nghiệp vụ:
- **Khóa** (`trang_thai: 0`):
  - Tài khoản không đăng nhập được nữa, token cũ bị từ chối ngay.
  - Link đặt lại mật khẩu đang chờ (nếu có) bị hủy.
- **Mở khóa** (`trang_thai: 1`): tài khoản đăng nhập lại được bằng mật khẩu cũ.
- **Tự hạ quyền hoặc tự khóa** chính tài khoản đang đăng nhập: trả `409 SELF_ACCESS_CHANGE`. Admin vẫn tự sửa được `ho_ten` và `sdt` của mình.
- **Phải luôn còn ít nhất 1 ADMIN đang hoạt động**: thao tác làm mất admin cuối cùng trả `409 LAST_ADMIN`.
  - Khi hai admin cùng lúc hạ quyền lẫn nhau, transaction khóa danh sách admin trước, nên chỉ một thao tác thành công.

Các lỗi khác: `400 VALIDATION_ERROR`, `404 USER_NOT_FOUND`.

## Kiểm thử
```powershell
cd backend
npm.cmd test                    # unit + HTTP (không cần MySQL), có tests/unit|http/admin-accounts.test.js
npm.cmd run test:integration    # MySQL thật, cần .env.test với DB_NAME=web_spa_test[_suffix]
```
Bộ test tích hợp `tests/integration/admin-accounts.test.js` kiểm tra:
- tạo tài khoản với mật khẩu lưu bằng bcrypt;
- bộ lọc danh sách và việc escape LIKE;
- khóa tài khoản xóa reset token;
- thay đổi quyền;
- chặn tự hạ quyền;
- hai admin hạ quyền lẫn nhau cùng lúc: kết quả đúng một `200` và một `409 LAST_ADMIN`.

## Tích hợp với FE QLDA-43
| Thao tác trên FE (`features/admin/accounts.ts`) | API tương ứng |
|---|---|
| Danh sách và lọc | `GET /api/admin/users?search=&role=` |
| Tạo tài khoản | `POST /api/admin/users` |
| Đổi vai trò và trạng thái | `PATCH /api/admin/users/:id` với `{ role, trang_thai }` |

Ánh xạ trường: `fullName`↔`ho_ten`, `phone`↔`sdt`, `active`↔`trang_thai === 1`.
