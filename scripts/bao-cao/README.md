# Chụp ảnh giao diện cho báo cáo đề án

Dựng shop mẫu "Nhà Mây Shop" (thời trang nữ, dữ liệu giả hoàn toàn) rồi chụp bộ ảnh desktop
1440×900, độ nét ×2. Kết quả + chú thích: `screenshots/bao-cao/`. CHỈ DÙNG Ở MÁY DEV.

## Vì sao cần một tệp compose riêng khi chụp

`compose.dev.yml` map Caddy ra cổng 8443, nên mọi địa chỉ app in ra màn hình đều kèm `:8443`
("nhamay.nentang.vn:8443"). Ảnh báo cáo không được lộ cổng dev, nên khi chụp dựng một bản
compose map thẳng cổng 443 và bỏ `:8443` khỏi các biến URL. Tệp đó sinh ra rồi bỏ, không commit:

```bash
sed 's/:8443//g' infra/compose.dev.yml | sed 's#"${CADDY_HTTPS_PORT:-8443}:443"#"443:443"#' > infra/compose.shot.yml
docker compose -p nentang-dev -f infra/compose.shot.yml up -d --build
docker compose -p nentang-dev -f infra/compose.shot.yml run --rm migrate
```

## Các bước

Playwright có sẵn trong môi trường (`require('playwright')`); nếu script không tìm thấy gói,
tạo `node_modules/playwright` trỏ tới bản cài chung.

```bash
# 1. Đăng ký shop qua luồng thật (form → email Mailpit → đăng nhập → wizard)
OUT=/tmp/anh ST=/tmp/state.json node scripts/bao-cao/dang-ky.mjs     # in ra SHOP <id>
# 2. Sản phẩm, ảnh, logo, banner, 18 đơn, 8 khách, đánh giá (chạy MỘT lần trên shop mới)
COMPOSE_FILE_PATH=infra/compose.shot.yml bash scripts/bao-cao/seed-nha-may.sh
# 3. Chụp
OUT=screenshots/bao-cao SC=2 SHOP=<id> ST=/tmp/state.json node scripts/bao-cao/chup-anh.mjs
```

## Đã vấp, để lần sau khỏi vấp lại

- Chromium của Playwright đi qua proxy môi trường kể cả với 127.0.0.1 → `trinh-duyet.mjs` gỡ
  biến proxy và ép `--proxy-server=direct://`.
- Form đăng ký gửi trong dưới vài giây bị nuốt im lặng (chốt chống bot) — trang vẫn báo "Còn
  một bước xác thực email" nhưng không có email nào. Phải chờ trước khi bấm.
- Đơn QR "chờ xử lý" bị worker tự huỷ khi quá hạn thanh toán, nên trong ảnh có 3 đơn huỷ dù
  seed chỉ tạo 2. Đó là hành vi thật của hệ thống, không phải lỗi seed.
- Thanh CTA nổi "Miễn phí tạo shop" che bảng giá → script gỡ `.lp-dock` trước khi chụp.
