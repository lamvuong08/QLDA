#!/usr/bin/env bash
# QLDA-58: khôi phục database từ file do backup-db.sh tạo.
#   Diễn tập (không đụng dữ liệu thật): sudo bash scripts/backup/restore-db.sh <file.sql.gz> --drill
#   Khôi phục thật:                     sudo bash scripts/backup/restore-db.sh <file.sql.gz>
set -euo pipefail

DB_NAME=web_spa_v3
DRILL_DB=web_spa_restore_drill
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
file="${1:-}"
mode="${2:-}"

die() { echo "LỖI: $*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || die 'Cần chạy bằng root (sudo).'
[[ -f $file && ( -z $mode || $mode == --drill ) ]] || die 'Cú pháp: restore-db.sh <file.sql.gz> [--drill]'
gzip -t "$file" || die 'File sao lưu bị hỏng.'
[[ $(zcat "$file" | tail -n1) == '-- Dump completed'* ]] || die 'File sao lưu không hoàn chỉnh.'

# mysqldump ghi rõ bảng mã ở từng cột, MySQL khi nạp lại sẽ hiển thị khác v3-structure.json và db:migrate từ chối.
# Bỏ phần này để cột thừa hưởng bảng mã của bảng (cùng utf8mb4_unicode_520_ci) như schema gốc. Chỉ sửa dòng khai báo cột (bắt đầu bằng 2 dấu cách và `), không đụng dữ liệu.
load_into() {
  mysql -e "DROP DATABASE IF EXISTS \`$1\`; CREATE DATABASE \`$1\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci" &&
    zcat <&3 | sed -E '/^  `/s/( CHARACTER SET utf8mb4)? COLLATE utf8mb4_unicode_520_ci//' | mysql --default-character-set=utf8mb4 "$1"
}
row_counts() {
  local table
  mysql -NBe "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='$1' ORDER BY TABLE_NAME" |
    while read -r table; do printf '%-20s %s\n' "$table" "$(mysql -NBe "SELECT COUNT(*) FROM \`$1\`.\`$table\`" </dev/null)"; done
}
# Mở sẵn file: bước sao lưu bên dưới có thể xóa tên của chính file này nếu nó là bản cũ nhất.
exec 3< "$file"

if [[ $mode == --drill ]]; then
  trap 'mysql -e "DROP DATABASE IF EXISTS $DRILL_DB"' EXIT
  load_into "$DRILL_DB" || die 'Diễn tập thất bại. Dữ liệu thật không thay đổi.'
  echo 'Số dòng từng bảng trong bản sao lưu:'
  row_counts "$DRILL_DB"
  echo 'Diễn tập đạt: file khôi phục được. Dữ liệu thật không thay đổi.'
  exit 0
fi

echo "Toàn bộ dữ liệu hiện tại của $DB_NAME sẽ được thay bằng: $file"
read -r -p "Gõ $DB_NAME để xác nhận: " answer
[[ $answer == "$DB_NAME" ]] || die 'Đã hủy, chưa thay đổi gì.'

systemctl stop anmocspa
echo 'Sao lưu dữ liệu hiện tại trước khi thay:'
if ! bash "$HERE/backup-db.sh"; then
  systemctl start anmocspa
  die 'Không sao lưu được dữ liệu hiện tại nên không khôi phục.'
fi
load_into "$DB_NAME" || die 'Khôi phục thất bại, website đang dừng. Chạy lại lệnh này với bản sao lưu vừa tạo ở trên.'
systemctl start anmocspa
row_counts "$DB_NAME"
(cd "$HERE/../../backend" && sudo -H -u anmoc npm run --silent db:status) || die 'Dữ liệu đã khôi phục và website đang chạy, nhưng cấu trúc database khác bản chuẩn. Kiểm tra trước khi deploy.'
echo 'Đã khôi phục và khởi động lại website.'
