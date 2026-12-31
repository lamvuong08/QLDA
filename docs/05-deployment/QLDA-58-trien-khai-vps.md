# QLDA-58 · Triển khai An Mộc Spa lên VPS thử nghiệm

WBS 1.14.4.1 · PF05 · Phụ trách TV4

```text
Trình duyệt ──HTTPS──> Nginx (VPS) ──┬── /       giao diện React trong /var/www/anmocspa
                                     └── /api/   Node.js 127.0.0.1:5000 ──> MySQL 127.0.0.1:3306
```

Website và API dùng chung một tên miền vì cookie đăng nhập đặt `SameSite=Strict`.

## 1. Chuẩn bị

| Cần có | Ghi chú |
|---|---|
| VPS | Ubuntu **24.04** LTS, từ 2 GB RAM, ổ đĩa từ 25 GB, có quyền root và IP công khai |
| Tên miền | DuckDNS (miễn phí): vào https://www.duckdns.org, đăng nhập, tạo tên, điền **IP của VPS** vào ô `current ip`, bấm `update ip` |
| Gmail gửi thư | Bật xác minh 2 bước rồi tạo **mật khẩu ứng dụng** 16 ký tự |
| Khóa Gemini | Không bắt buộc. Để trống thì chatbot tắt |

Nếu nhà cung cấp có tường lửa riêng trên trang quản lý, mở cổng 22, 80, 443. Hỏi nhà cung cấp xem VPS có gửi được thư qua cổng 587 không.

Các lệnh dưới đây dùng `anmocspa.duckdns.org` làm ví dụ, thay bằng tên miền thật.

## 2. Cài lần đầu

Kiểm tra tên miền đã trỏ đúng IP của VPS (chạy trên máy cá nhân):

```bash
nslookup anmocspa.duckdns.org
```

Đăng nhập VPS bằng `ssh root@<IP>`, rồi chạy lần lượt:

```bash
# 1. Tải mã nguồn
apt-get update && apt-get install -y git
git clone -b develop https://github.com/lamvuong08/QLDA.git /opt/anmocspa

# 2. Cài Nginx, MySQL, Node.js, tường lửa; tạo database và file .env
bash /opt/anmocspa/scripts/deploy/setup-vps.sh anmocspa.duckdns.org

# 3. Điền SMTP_USER, SMTP_PASSWORD, MAIL_FROM, LLM_API_KEY
nano /opt/anmocspa/backend/.env

# 4. Build và chạy website
bash /opt/anmocspa/scripts/deploy/deploy.sh

# 5. Bật HTTPS (Let's Encrypt, tự gia hạn)
certbot --nginx -d anmocspa.duckdns.org --redirect
```

Trong `nano`: `Ctrl+O`, `Enter` để lưu, `Ctrl+X` để thoát. Giá trị có dấu cách phải đặt trong ngoặc kép, ví dụ `MAIL_FROM="An Mộc Spa <dia-chi@gmail.com>"`.

Phải làm xong bước 5 mới đăng nhập được: cookie ở production chỉ gửi qua HTTPS.

## 3. Dữ liệu ban đầu

Database mới chưa có dịch vụ và tài khoản. Các lệnh seed `npm` của nhóm chủ động từ chối chạy ở production, nên nạp trực tiếp bằng file SQL.

```bash
cd /opt/anmocspa
# Danh mục, dịch vụ, gói mẫu. Chỉ chạy một lần.
mysql --default-character-set=utf8mb4 < database/seeds/02_service_catalog_seed.sql
```

Tạo tài khoản quản trị: đăng ký tài khoản trên website, rồi nâng quyền đúng email đó.

```bash
mysql web_spa_v3 -e "UPDATE user SET role='ADMIN' WHERE email='email-da-dang-ky@gmail.com'; SELECT user_id, email, role FROM user;"
```

Có ADMIN rồi mới nạp được FAQ cho chatbot:

```bash
mysql --default-character-set=utf8mb4 < database/seeds/03_faq_seed.sql
```

Tài khoản nhân viên và ca làm việc: ADMIN tạo trên trang quản trị. Chưa có ca làm việc thì khách không thấy giờ trống để đặt.

## 4. Cập nhật phiên bản mới

```bash
sudo bash /opt/anmocspa/scripts/deploy/deploy.sh
```

Script lấy code mới của nhánh đang dùng, build, sao lưu database, migrate, khởi động lại và kiểm tra `/api/health`. Muốn chuyển nhánh thì thêm tên nhánh, ví dụ `deploy.sh main`. Lúc khởi động lại, API ngắt vài giây.

## 5. Sao lưu và khôi phục

```bash
# Sao lưu vào /var/backups/anmocspa (giữ 14 bản mới nhất)
sudo bash /opt/anmocspa/scripts/backup/backup-db.sh
sudo ls -lh /var/backups/anmocspa

# Diễn tập khôi phục vào database tạm, không đụng dữ liệu thật
sudo bash /opt/anmocspa/scripts/backup/restore-db.sh /var/backups/anmocspa/<file>.sql.gz --drill

# Khôi phục thật: thay TOÀN BỘ dữ liệu hiện tại
sudo bash /opt/anmocspa/scripts/backup/restore-db.sh /var/backups/anmocspa/<file>.sql.gz
```

Khôi phục thật sẽ hỏi xác nhận, dừng backend và tự sao lưu dữ liệu hiện tại trước khi thay. Bản sao lưu nằm cùng VPS sẽ mất nếu mất VPS, nên tải về máy cá nhân trước buổi demo:

```bash
scp root@<IP>:/var/backups/anmocspa/<file>.sql.gz .
```

File sao lưu chứa dữ liệu cá nhân của khách. Không commit, không gửi vào nhóm chat. Lịch sao lưu tự động thuộc Sprint 8.

## 6. Xử lý sự cố

| Hiện tượng | Cách kiểm tra |
|---|---|
| Trang trắng hoặc 502 | `systemctl status anmocspa`, `journalctl -u anmocspa -n 50 --no-pager` |
| Certbot báo lỗi | Tên miền chưa trỏ đúng IP, hoặc cổng 80 bị tường lửa của nhà cung cấp chặn |
| Đăng nhập không giữ phiên | Đang mở bằng `http://` hoặc bằng IP. `CORS_ORIGIN` phải trùng địa chỉ trên trình duyệt |
| Không nhận được email | `nc -vz smtp.gmail.com 587`. Không kết nối được là nhà cung cấp chặn cổng |
| Đổi `backend/.env` | `systemctl restart anmocspa`. Đổi tên miền thì chạy lại `deploy.sh`, sửa `server_name` trong `/etc/nginx/sites-available/anmocspa` và chạy lại Certbot |

## 7. Nghiệm thu

- [ ] `https://<tên miền>` mở được, có ổ khóa, `http://` tự chuyển sang `https://`
- [ ] Tải lại trang `/dang-nhap` không bị 404
- [ ] Đăng ký, đăng nhập được với cả ba vai trò
- [ ] Đặt lịch xong nhận được email xác nhận
- [ ] Chatbot trả lời (nếu đã điền khóa)
- [ ] `reboot` VPS, sau khoảng 1 phút website tự chạy lại
- [ ] Sao lưu và diễn tập khôi phục đạt
