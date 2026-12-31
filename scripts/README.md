# Scripts tiện ích An Mộc Spa

Chạy trên VPS Ubuntu bằng quyền root. Hướng dẫn từng bước: [QLDA-58 Triển khai VPS](../docs/05-deployment/QLDA-58-trien-khai-vps.md). Không lưu bí mật vào repo.

| Script | Mục đích |
|---|---|
| `deploy/setup-vps.sh <ten-mien>` | Cài đặt VPS lần đầu: Nginx, MySQL, Node.js, tường lửa, dịch vụ systemd, file `.env` |
| `deploy/deploy.sh [nhanh]` | Lấy code mới, build, migrate, khởi động lại và kiểm tra |
| `backup/backup-db.sh` | Sao lưu database, giữ 14 bản mới nhất |
| `backup/restore-db.sh <file> [--drill]` | Khôi phục database, hoặc diễn tập trên database tạm |

Lệnh migration và seed MySQL nằm trong `backend/package.json`, xem [database/README.md](../database/README.md).
