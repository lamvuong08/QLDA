#!/usr/bin/env bash
# QLDA-58: sao lưu database ra /var/backups/anmocspa. Giữ 14 bản mới nhất.
# Dùng: sudo bash scripts/backup/backup-db.sh
set -euo pipefail

DB_NAME=web_spa_v3
BACKUP_DIR=/var/backups/anmocspa
KEEP=14

[[ $EUID -eq 0 ]] || { echo 'LỖI: Cần chạy bằng root (sudo).' >&2; exit 1; }
umask 077
mkdir -p "$BACKUP_DIR"
file="$BACKUP_DIR/${DB_NAME}_$(date +%Y%m%d_%H%M%S).sql.gz"
# Đuôi .partial: bản lưu dở dang không bao giờ mang tên của bản hoàn chỉnh.
partial="$file.partial"
mysqldump --single-transaction --no-tablespaces --routines --triggers --default-character-set=utf8mb4 "$DB_NAME" | gzip > "$partial"
[[ $(zcat "$partial" | tail -n1) == '-- Dump completed'* ]] || { echo "LỖI: Bản sao lưu không hoàn chỉnh: $partial" >&2; exit 1; }
mv "$partial" "$file"
find "$BACKUP_DIR" -maxdepth 1 -name "${DB_NAME}_*.sql.gz" -printf '%f\n' | sort -r | tail -n +$((KEEP + 1)) |
  while read -r old; do rm -f -- "${BACKUP_DIR:?}/${old:?}"; done
echo "Đã sao lưu: $file ($(du -h "$file" | cut -f1))"
