# API tài khoản QLDA-28

Đặc tả máy đọc: [account.openapi.json](account.openapi.json), OpenAPI 3.0.3. Có thể import vào Swagger Editor/Postman, không có Swagger UI endpoint trong server.
Base URL local `http://localhost:5000`. JSON request/response, Bearer JWT cho `/api/users/*`.

| Method | Endpoint | Quyền | Kết quả |
|---|---|---|---|
| POST | /api/auth/register | Công khai | 201, data=user an toàn |
| POST | /api/auth/login | Công khai | 200, data={access_token,token_type,user} |
| POST | /api/auth/forgot-password | Công khai, giới hạn IP | 200 trung tính; 503 khi mail disabled |
| POST | /api/auth/reset-password | Có reset token từ email | 200, data=null |
| GET | /api/users/me | CUSTOMER/STAFF/ADMIN đang hoạt động | 200, data=user+hoso |
| PATCH | /api/users/me | Chính tài khoản đang đăng nhập | 200, data=user+hoso |
| PATCH | /api/users/me/password | Chính tài khoản, biết mật khẩu hiện tại | 200, data=null |
| GET | /api/health | Công khai | 200, data.status=ok |

Response thành công `{success:true,data:...,message:"..."}`; lỗi `{success:false,data:null,code:"...",message:"..."}`.
400 validation/JSON/reset token; 401 xác thực; 403 thiếu quyền khi module dùng authorize; 404 route; 409 email trùng; 413 body quá 32KB; 429 rate limit; 500 lỗi nội bộ; 503 mail disabled.
Không endpoint quản trị user, chưa refresh-token và không API module khác.

## Dữ liệu và quy tắc

- Register `{email,password,ho_ten,sdt}` (đồng bộ QLDA-12): email trim/lowercase, max254; họ tên trim 1–100; điện thoại bắt buộc. Bỏ khoảng trắng, `().-`, đổi đầu `+84` thành `0`, rồi kiểm tra `^0[35789][0-9]{8}$`. Lưu 10 chữ số đã chuẩn hóa, không UNIQUE điện thoại, không OTP. Không nhận role/trang_thai/password_hash/confirmPassword. Validation điện thoại của PATCH hồ sơ giữ nguyên.
- Password >=8 ký tự Unicode, <=72 byte UTF-8; không trim/normalize password. Riêng đăng ký từ chối mật khẩu toàn khoảng trắng; không thay cách xác thực tài khoản cũ. bcryptjs cost12. Chính sách này là lựa chọn triển khai cần nhóm duyệt trước release.
- Login `{email,password}`. Tài khoản không tồn tại, sai mật khẩu, bị khóa cùng mã/thông báo 401. Không trả reset hash hoặc password hash.
- Forgot `{email}`. Token crypto32bytes, hash SHA256, thời hạn mặc định15 phút theo NOW MySQL +07:00. URL từ FRONTEND_URL cấu hình, không từ Host header. Không trả/log token. Lỗi SMTP dọn đúng token tương ứng và giữ response trung tính.
- Reset `{token,password}`. UPDATE có điều kiện hạn dùng, trạng thái và hash, tiêu thụ token nguyên tử một lần. Không dùng SELECT rồi UPDATE không có điều kiện.
- Get me lấy id từ JWT đã verify; hoso=null hợp lệ. user và hoso là cấu trúc lồng, không trả user_id khác theo query.
- Profile patch nhận subset không rỗng của ho_ten,sdt,avatar,ngay_sinh,gioi_tinh,dia_chi,loai_da,ghi_chu_suc_khoe. Không đổi email. Trường không nhận bị từ chối 400.
- Các trường nullable cho phép null để xóa. Ngày sinh ISO YYYY-MM-DD hợp lệ, không tương lai theo giờ VN. Gioi_tinh NAM/NU/KHAC/KHONG_TIET_LO. Avatar URL http/https max500, không upload file. Ghi chú tối đa2000 ký tự. Không chuyển dữ liệu sức khỏe sang chatbot/log.
- Change `{current_password,new_password}`. UPDATE có điều kiện password_hash hiện tại, hủy reset token chưa dùng.
- Một user tối đa một hoso; chỉ tạo hoso khi có trường hồ sơ cần lưu. Transaction khóa user khi cập nhật hai bảng, rollback và release connection khi lỗi.

## JWT, RBAC và giới hạn bảo mật

JWT HS256, issuer moc-an-spa, audience moc-an-spa-client, sub là user_id dạng chuỗi, role là vai trò lúc cấp; mặc định1h.
authenticate đọc lại tài khoản trong DB để chặn bị khóa/xóa và lấy role hiện tại. req.user={id,role}, dùng authorize('ADMIN') hoặc authorize('STAFF','ADMIN') cho module sau.
Đổi/reset password chưa thu hồi access token đã cấp: V3 không có token_version/password_changed_at. JWT còn dùng được đến khi hết hạn nếu tài khoản vẫn hoạt động. Không dùng ngay_cap_nhat để suy ra đổi password vì profile/reset-request cũng cập nhật cột đó.
QLDA-13 thêm logout xóa cookie; không có refresh token, denylist hoặc session store. Đề xuất token version nếu nhóm chấp thuận migration riêng, không thay V3 trong task này.
Rate limit theo IP, cửa sổ15 phút: register20/login10/forgot5/reset10/change10. In-memory store phù hợp một tiến trình; nhiều instance cần shared store trong công việc triển khai sau. Chưa bật trust proxy tự động; khi deploy phải chốt reverse proxy tin cậy.
CORS chỉ cho origin cấu hình; CORS không thay thế authentication và không chặn client như Postman. Helmet bật, x-powered-by tắt. HTTPS triển khai qua hạ tầng ngoài task.
Response forgot giống nhau nhưng thời gian xử lý SMTP/DB có thể khác; chưa có hàng đợi/email side-channel hardening. SMTP acceptance không chứng minh thư đã đến inbox.

## Tích hợp và nguồn thiết kế

- Source develop gốc 6471651 có UI catalog/home, Backend chưa có package.json. README gốc mô tả tình trạng cũ.
- SQL/ERD lấy nguyên bản từ origin/QLDA-27-thiết-kế-database; 14 bảng, lowercase, V3 ưu tiên hơn SQL11 bảng đã gửi trước.
- Nhánh QLDA-32 có bộ khung ESM riêng chưa merge. Đã đối chiếu cấu trúc và req.user={id,role}; cần thống nhất cách tiêm repository/config và wiring middleware khi tích hợp, không tự merge code đơn hàng.
- Dùng Node built-in test runner thay Jest để tránh dependency trùng; Supertest vẫn gọi HTTP app. Node>=22 để có lệnh coverage/glob đã dùng.
- UI đăng ký có confirm password: FE tự đối chiếu, không gửi confirm_password vì body API strict. Trang reset password và tích hợp giao diện thuộc task khác.
- Jira không có connector/phiên đăng nhập được cấp trong phiên; scope dựa yêu cầu người dùng và ảnh Jira đã cung cấp, không tuyên bố đã đọc live Jira.

Tài liệu tham khảo chính thức: [Express async errors](https://expressjs.com/en/guide/error-handling/), [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken), [bcryptjs](https://github.com/dcodeIO/bcrypt.js), [Nodemailer SMTP](https://nodemailer.com/smtp).

## Bổ sung QLDA-13: website cookie và tương thích Bearer

OpenAPI hiện tại v2.0.0. Endpoint login giữ POST /api/auth/login và body {email,password}. Non-browser client không Origin/cookie giữ response {access_token,token_type,user}. Website dùng X-Auth-Mode: cookie, response chỉ {user}; không trả JWT. Mọi browser Origin đều chọn cookie mode; cố yêu cầu Bearer login với Origin bị từ chối 400 COOKIE_MODE_REQUIRED.

Cookie spa_access/spa_csrf trong dev/test, __Host-spa_access/__Host-spa_csrf trong production: HttpOnly, SameSite Strict, Path=/, không Domain; Secure chỉ production. Production yêu cầu FRONTEND_URL và CORS_ORIGIN HTTPS. FE/API phải cùng site, local cùng hostname localhost. Cookie access hết hạn theo exp JWT; không đổi JWT_EXPIRES_IN đang có. CSRF 15 phút, bootstrap không gia hạn JWT.

| Method | Endpoint | Quy tắc |
|---|---|---|
| GET | /api/auth/csrf | Origin đúng cấu hình; trả data.csrf_token và cookie nếu cần; no-store |
| POST | /api/auth/logout | JSON {}; cookie mode cần Origin và CSRF, kể cả khi JWT hết hạn; xóa hai cookie |
| GET | /api/auth/workspaces/staff | authenticate + authorize STAFF; trả tài khoản thật của chính mình |
| GET | /api/auth/workspaces/admin | authenticate + authorize ADMIN; ADMIN không có quyền STAFF |

CSRF dùng signed double-submit: cookie/header phải khớp, HMAC kiểm tra bằng timing-safe comparison, ràng buộc với hash JWT đang dùng (hoặc nonce prelogin khi chưa có JWT). Login thay token CSRF anonymous bằng token gắn JWT mới. Cookie-mode unsafe methods kể cả đăng ký/login/logout/update đều cần exact Origin, không nhận Sec-Fetch-Site cross-site, header X-CSRF-Token hợp lệ và Content-Type JSON. GET csrf không mở cho Origin khác. CSRF_INVALID/CSRF_ORIGIN trả 403; JSON_REQUIRED trả 415. Frontend bootstrap trước mỗi write, không tự replay POST khi lỗi.

Cookie access cộng bất kỳ Authorization trả 400 AMBIGUOUS_AUTH, kể cả token giống nhau hoặc một token không hợp lệ; không ưu tiên/fallback. Bearer-only APIs vẫn verify JWT và role/status DB như cũ, không yêu cầu CSRF vì không dùng credential cookie tự động. Cookie mode logout có thể xóa phiên hết hạn nhưng chưa thu hồi JWT bị sao chép.

CORS chỉ exact CORS_ORIGIN với credentials true. Website không lưu JWT trong Web Storage; HttpOnly không thay thế việc chống XSS hoặc kiểm quyền server. Profile GET được tích hợp; UI sửa hồ sơ, quên/đổi mật khẩu và API đặt lịch chưa thuộc QLDA-13.

Thiết kế tham khảo [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) và [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
