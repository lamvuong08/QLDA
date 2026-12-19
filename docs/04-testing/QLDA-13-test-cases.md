# QLDA-13 — test case đăng nhập và phân quyền

Điều kiện chung: frontend/backend đã chạy cùng hostname localhost, backend dùng DB kiểm thử riêng khi chạy bộ ca tự động. Ba tài khoản fixture CUSTOMER/STAFF/ADMIN có password riêng được chuẩn bị bằng fixtures:test; không dùng dữ liệu thật. Reset phiên/cookie giữa các vai trò. Kết quả thực thi xem test report, không suy ra PASS chỉ từ bảng case.

| ID | Chức năng / điều kiện | Dữ liệu và bước | Kết quả mong đợi |
|---|---|---|---|
| AUTH01 | Public routes / chưa login | Mở home, dịch vụ, gói, register, login | Các trang công khai vẫn truy cập được |
| AUTH02 | Trang bảo vệ / chưa login | Mở /ho-so | Chờ kiểm tra phiên, rồi login với next nội bộ |
| AUTH03 | Validation login | Email sai/rỗng, password rỗng hoặc >72 byte | Không gửi login; không trim password, không áp minimum đăng ký |
| AUTH04 | Login CUSTOMER | Nhập tài khoản vừa đăng ký thật, submit | 200 cookie login, GET me xác nhận, về /ho-so |
| AUTH05 | Sai mật khẩu / tài khoản khóa | Login với password sai hoặc trạng thái 0 | 401 chung, không cấp cookie, không lộ tài khoản có tồn tại |
| AUTH06 | Submit nhiều lần | Click/Enter liên tiếp khi request đang gửi | Một POST login, nút/input có trạng thái pending |
| AUTH07 | Cookie response | Xem JSON login và Set-Cookie | Cookie mode chỉ data.user, không access_token/token_type |
| AUTH08 | HttpOnly | Kiểm tra cookie metadata và document.cookie | Access/CSRF HttpOnly; JS không đọc cookie; không JWT trong Web Storage |
| AUTH09 | Thời hạn | So sánh JWT exp và maxAge cookie trong test | Cookie không gia hạn JWT; giữ JWT_EXPIRES_IN, không Remember Me |
| AUTH10 | Production attributes | Cấu hình NODE_ENV=production trong test cookie helper | __Host- prefix, Secure/HttpOnly/Strict/Path=/, không Domain |
| AUTH11 | Restore | Login rồi F5/chuyển trang bằng link | GET me nhận đúng người dùng; không nháy mở trang trái quyền lúc loading |
| AUTH12 | JWT không hợp lệ | Cookie/Bearer forged, expired, sai issuer/audience/algorithm | 401; không fallback credential khác |
| AUTH13 | Cookie + Bearer | Gửi cả hai, kể cả cùng người hoặc một token sai | 400 AMBIGUOUS_AUTH |
| AUTH14 | Bearer compatibility | Login không Origin/cookie; GET me bằng Authorization | Giữ response JWT cũ và API hoạt động không cần CSRF cookie |
| AUTH15 | Browser cố lấy Bearer JSON | Login có Origin và mode bearer | 400 COOKIE_MODE_REQUIRED, không JWT |
| AUTH16 | CSRF bootstrap | GET /auth/csrf với đúng Origin | Signed CSRF, cookie HttpOnly, no-store |
| AUTH17 | Login CSRF | POST cookie login thiếu/sai header/cookie token | 403 trước khi login được thực hiện |
| AUTH18 | Logout CSRF | Đã login, POST logout thiếu CSRF | 403, phiên vẫn tồn tại |
| AUTH19 | CSRF HMAC | Sửa token, đồng thời dùng cùng giá trị ở cookie/header | Chữ ký sai bị từ chối |
| AUTH20 | CSRF ràng buộc phiên | Dùng token anonymous/phiên khác sau login | 403; login đã xoay token gắn JWT mới |
| AUTH21 | CSRF hết hạn | Tiến đồng hồ test >15 phút | Token cũ sai; bootstrap lấy lại, không gia hạn JWT |
| AUTH22 | CSRF mọi cookie write | PATCH profile/register/POST logout không token | 403; không thay row hoặc xóa phiên |
| AUTH23 | Origin giả/sai | Origin gần giống tên, port khác, null/thiếu | Cookie write/CSRF bootstrap bị từ chối |
| AUTH24 | CORS thật trên browser | Nguồn localhost port khác gọi API credentialed hoặc gửi POST form | Không đọc phản hồi được, không logout trái phép, phiên gốc còn |
| AUTH25 | JSON requirement | Cookie write có CSRF nhưng form content type | 415 JSON_REQUIRED |
| AUTH26 | CUSTOMER giới hạn | Mở /nhan-vien, /quan-tri và hai API workspace | Trang từ chối quyền; API 403; GET me vẫn 200 |
| AUTH27 | STAFF | Login fixture STAFF, F5, mở admin | Về /nhan-vien; staff API 200, admin API 403 |
| AUTH28 | ADMIN | Login fixture ADMIN, mở staff | Về /quan-tri; admin API 200, staff API 403 |
| AUTH29 | Role DB đổi | Đổi role fixture STAFF thành ADMIN sau khi cấp JWT, khôi phục sau test | Backend dùng role DB hiện tại, không dùng claim cũ |
| AUTH30 | Khóa/xóa DB | Khóa hoặc xóa fixture sau login | Mọi API cần auth trả 401 |
| AUTH31 | Logout đúng | Bootstrap CSRF hiện tại, POST logout {} | Xóa cả cookie đúng Path/attributes; me 401, login lại được |
| AUTH32 | Logout hết hạn | JWT hết hạn nhưng bootstrap/CSRF hợp lệ | Có thể xóa cookie, không kẹt phiên hỏng |
| AUTH33 | Stateless limit | Sao chép token chỉ trong test, logout rồi dùng Bearer copy | Token còn hiệu lực tới exp; report không tuyên bố thu hồi server |
| AUTH34 | Lỗi backend/mạng | Mất API lúc restore/login/logout | Không fallback demo; restore có retry; logout không báo thành công giả |
| AUTH35 | Next redirect | URL ngoài, //host, backslash/control, đường dẫn sai quyền | Chỉ điều hướng nội bộ allowlist và hợp role |
| AUTH36 | Profile thật | Login rồi mở /ho-so | Hiển thị đúng DB, chỉ đọc, không nút lưu giả |
| AUTH37 | Header/menu | Đăng nhập/đăng xuất/đổi vai trò test | Liên kết tài khoản theo danh tính thật |
| AUTH38 | Booking regression | CUSTOMER vào xác nhận, có/không có draft và sửa form | Prefill thông tin thật khi có, giữ draft/edits; nghiệp vụ booking mock giữ nguyên |
| AUTH39 | Không tin demo cũ | Tạo dữ liệu demo/storage role giả, mở trang bảo vệ | Không được cấp quyền; key demo cũ bị loại bỏ |
| AUTH40 | Rate limit | Hạ limiter trong HTTP test, login lặp | 429, không tiếp tục cấp phiên |
| AUTH41 | Hồ sơ nhạy cảm | Xem mọi response cookie/Bearer/profile | Không hash/reset token/SQL message |
| AUTH42 | Responsive | Login ở 1440×1000, 768×1024, 390×844 | Không cuộn ngang, form/bố cục cùng phong cách |
| AUTH43 | Hồi quy | Chạy 58 test FE cũ sau cập nhật contract, 37 BE cũ và catalog/integration | Hành vi còn thuộc phạm vi vẫn đạt; test demo được thay rõ ràng |
| AUTH44 | Guard test server | start:test với web_spa_v3 hoặc NODE_ENV khác test | Từ chối trước khi kết nối DB |
| AUTH45 | Build/static | Build và chạy preview cùng API test | Login/role/logout thật vẫn hoạt động ngoài development |

Không dùng HTTP 403 của API để kết luận HTML frontend trả HTTP 403: SPA hiển thị trang từ chối quyền, còn status API được kiểm tra riêng. Ca clock/HMAC/expiry dùng unit/HTTP test; browser kiểm tra phiên thực và CORS, không tuyên bố đã thử thiết bị vật lý hay HTTPS production.
