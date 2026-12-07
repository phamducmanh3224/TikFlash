#!/usr/bin/env bash
# Dựng dữ liệu mẫu "Nhà Mây Shop" để chụp ảnh báo cáo (CHỈ DEV). Chạy SAU KHI shop slug
# `nhamay` đã được đăng ký qua /signup (xem scripts/bao-cao/README.md).
set -euo pipefail
cd "$(dirname "$0")/../.."
DC=(docker compose -f "${COMPOSE_FILE_PATH:-infra/compose.dev.yml}")
"${DC[@]}" cp scripts/bao-cao/seed-nha-may.mjs seller:/app/seed-nha-may.mjs
"${DC[@]}" exec -T -e SEED_DATABASE_URL="postgres://app_owner:devpassword@postgres:5432/app" \
  seller node /app/seed-nha-may.mjs
