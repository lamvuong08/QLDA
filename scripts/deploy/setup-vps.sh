#!/usr/bin/env bash
# QLDA-58: chuẩn bị VPS Ubuntu 24.04 cho An Mộc Spa. Chạy lại được, không ghi đè .env hay cấu hình Nginx đã có.
# Dùng: sudo bash scripts/deploy/setup-vps.sh <ten-mien>     ví dụ: anmocspa.duckdns.org
set -euo pipefail

DOMAIN="${1:-}"
APP_DIR=/opt/anmocspa
APP_USER=anmoc
WEB_DIR=/var/www/anmocspa
CONF_DIR=/etc/anmocspa
DB_NAME=web_spa_v3
DB_USER=anmoc_app

die() { echo "LỖI: $*" >&2; exit 1; }
step() { echo; echo "==> $*"; }

[[ $EUID -eq 0 ]] || die 'Cần chạy bằng root (sudo).'
[[ $DOMAIN =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || die 'Thiếu tên miền hợp lệ. Ví dụ: sudo bash scripts/deploy/setup-vps.sh anmocspa.duckdns.org'
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[[ $HERE == "$APP_DIR/scripts/deploy" ]] || die "Mã nguồn phải nằm ở $APP_DIR (git clone ... $APP_DIR)."
# shellcheck disable=SC1091
. /etc/os-release
[[ ${ID:-} == ubuntu ]] || die 'Script này viết cho Ubuntu.'

step 'Cài Nginx, MySQL, Certbot'
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq nginx mysql-server certbot python3-certbot-nginx git curl ca-certificates gnupg openssl ufw sudo

if ! command -v node >/dev/null || [[ $(node -p 'process.versions.node.split(".")[0]') -lt 22 ]]; then
  step 'Cài Node.js 22 (NodeSource)'
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -yq nodejs
fi

if [[ $(free -m | awk '/^Mem:/{m=$2} /^Swap:/{s=$2} END{print m+s}') -lt 3000 && ! -e /swapfile ]]; then
  step 'Tạo swap 2 GB (build giao diện cần nhiều RAM)'
  if fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile; then
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  else
    echo 'Không bật được swap trên VPS này, bỏ qua.'
  fi
fi

step 'Tường lửa: chỉ mở SSH, 80, 443'
SSH_PORTS="$( (sshd -T 2>/dev/null || true) | awk '$1=="port"{print $2}')"
for port in ${SSH_PORTS:-22}; do ufw allow "$port/tcp" >/dev/null; done
# Phòng khi SSH đang dùng cổng khác với cấu hình đọc được.
[[ -z ${SSH_CONNECTION:-} ]] || ufw allow "$(awk '{print $4}' <<<"$SSH_CONNECTION")/tcp" >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable

step 'Tài khoản hệ thống và thư mục'
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin "$APP_USER"
chown -R "$APP_USER:$APP_USER" "$APP_DIR"
install -d -m 755 "$WEB_DIR" "$CONF_DIR"
systemctl enable --now mysql nginx >/dev/null 2>&1

step 'Database'
# Backend kết nối MySQL qua TCP không TLS nên cần khóa công khai RSA để đăng nhập lại sau khi MySQL khởi động lại.
install -m 644 "$(mysql -NBe 'SELECT @@datadir')public_key.pem" "$CONF_DIR/mysql_public_key.pem"
ENV_FILE="$APP_DIR/backend/.env"
if [[ -e $ENV_FILE ]]; then
  echo "Giữ nguyên $ENV_FILE và mật khẩu database hiện có."
else
  DB_PASSWORD="$(openssl rand -hex 24)"
  mysql <<SQL
CREATE USER IF NOT EXISTS '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASSWORD';
ALTER USER '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASSWORD';
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON \`${DB_NAME//_/\\_}\`.* TO '$DB_USER'@'127.0.0.1', '$DB_USER'@'localhost';
SQL
  umask 077
  sed -e "s|__DOMAIN__|$DOMAIN|g" -e "s|__DB_PASSWORD__|$DB_PASSWORD|" -e "s|__JWT_SECRET__|$(openssl rand -hex 32)|" \
    "$HERE/env.production.template" > "$ENV_FILE"
  umask 022
  chown "$APP_USER:$APP_USER" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  echo "Đã tạo $ENV_FILE (mật khẩu database và JWT_SECRET sinh ngẫu nhiên)."
fi

step 'Dịch vụ backend và Nginx'
install -m 644 "$HERE/anmocspa.service" /etc/systemd/system/anmocspa.service
systemctl daemon-reload
systemctl enable anmocspa >/dev/null 2>&1
SITE=/etc/nginx/sites-available/anmocspa
if [[ -e $SITE ]]; then
  echo "Giữ nguyên $SITE (có thể đã được Certbot thêm HTTPS)."
else
  sed "s|__DOMAIN__|$DOMAIN|g" "$HERE/nginx.conf.template" > "$SITE"
fi
ln -sfn "$SITE" /etc/nginx/sites-enabled/anmocspa
nginx -t
systemctl reload nginx

cat <<MSG

Xong phần chuẩn bị. Làm tiếp:
  1. sudo nano $ENV_FILE                 (điền SMTP_*, MAIL_FROM, LLM_API_KEY)
  2. sudo bash $APP_DIR/scripts/deploy/deploy.sh
  3. sudo certbot --nginx -d $DOMAIN --redirect
MSG
