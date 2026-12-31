#!/usr/bin/env bash
# QLDA-58: cập nhật và khởi động lại website trên VPS.
# Dùng: sudo bash scripts/deploy/deploy.sh [nhanh]     không ghi nhánh thì dùng nhánh đang checkout
set -euo pipefail

APP_DIR=/opt/anmocspa
APP_USER=anmoc
WEB_DIR=/var/www/anmocspa
ENV_FILE="$APP_DIR/backend/.env"

die() { echo "LỖI: $*" >&2; exit 1; }
step() { echo; echo "==> $*"; }
as_app() { sudo -H -u "$APP_USER" "$@"; }
env_value() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -n1 | tr -d "\"'\r"; }

wait_healthy() {
  local port="$1"
  for _ in $(seq 30); do
    curl -fsS --max-time 2 "http://127.0.0.1:$port/api/health" >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}

# Bọc trong hàm: git pull có thể thay chính file này trong lúc đang chạy.
main() {
  [[ $EUID -eq 0 ]] || die 'Cần chạy bằng root (sudo).'
  [[ -f $ENV_FILE ]] || die "Chưa có $ENV_FILE. Chạy setup-vps.sh trước."
  cd "$APP_DIR"
  local key branch origin port
  for key in SMTP_HOST SMTP_USER SMTP_PASSWORD MAIL_FROM CORS_ORIGIN FRONTEND_URL; do
    [[ -n $(env_value "$key") ]] || die "$key trong $ENV_FILE còn trống."
  done
  origin="$(env_value CORS_ORIGIN)"
  port="$(env_value PORT)"; port="${port:-5000}"

  step 'Lấy mã nguồn mới'
  branch="${1:-$(as_app git rev-parse --abbrev-ref HEAD)}"
  as_app git fetch --prune origin
  as_app git checkout "$branch"
  as_app git pull --ff-only origin "$branch"

  step 'Cài thư viện và build giao diện'
  as_app npm --prefix backend ci --omit=dev --no-audit --no-fund
  as_app npm --prefix frontend ci --no-audit --no-fund
  as_app env VITE_API_BASE_URL="$origin/api" npm --prefix frontend run build

  if [[ $(mysql -NBe "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='web_spa_v3'") -gt 0 ]]; then
    step 'Sao lưu database trước khi migrate'
    bash scripts/backup/backup-db.sh
  fi
  step 'Migrate database'
  (cd backend && as_app npm run --silent db:migrate -- --allow-main)

  step 'Đưa bản mới lên'
  install -d -m 755 "$WEB_DIR/assets"
  # Chép assets trước, index.html sau: khách mở trang giữa chừng không gặp file thiếu. Assets bản cũ được giữ lại.
  cp -r frontend/dist/assets/. "$WEB_DIR/assets/"
  cp -r frontend/dist/. "$WEB_DIR/"
  chmod -R a+rX "$WEB_DIR"
  systemctl restart anmocspa
  if ! wait_healthy "$port"; then
    journalctl -u anmocspa -n 30 --no-pager >&2 || true
    die 'Backend không khởi động được. Xem log ở trên.'
  fi
  echo
  echo "Triển khai xong: $(as_app git log -1 --format='%h %s')"
  echo "Website: $origin"
}

main "$@"; exit
