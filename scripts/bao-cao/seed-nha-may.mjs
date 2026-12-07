/**
 * Dựng shop mẫu "Nhà Mây Shop" để CHỤP ẢNH BÁO CÁO — CHỈ DEV. Chạy qua
 * scripts/bao-cao/seed-nha-may.sh SAU KHI đã đăng ký shop slug `nhamay` qua luồng thật.
 *
 * Phần vẽ ảnh (SHAPES/productTile/bannerTile) chép từ scripts/seed-demo.mjs — đây là
 * script dev dựng hiện trường, không phải mã sản phẩm, nên chép chấp nhận được.
 * Mọi tên, SĐT, email, địa chỉ dưới đây đều là dữ liệu GIẢ.
 *
 * (Ghi chú gốc của seed-demo.mjs:)
 *
 * Vì sao cần: bốn preset ngành chia CHUNG một bố cục 12 khối (phương án A), nên
 * thứ duy nhất làm shop "ra ngành của nó" là palette + ảnh + chữ. Lưới rỗng thì
 * bốn preset trông y hệt nhau và không đánh giá được gì.
 *
 * Ảnh: sinh tại chỗ bằng sharp (SVG → webp) rồi đẩy MinIO. KHÔNG dùng URL ngoài —
 * CSP của storefront là same-origin cho img, ảnh ngoài sẽ bị chặn sạch.
 *
 * Chạy lại được nhiều lần: xoá sạch nội dung cũ của đúng 4 shop rồi dựng lại.
 */
import pg from 'pg';
import * as Minio from 'minio';
import sharp from 'sharp';
import { randomUUID, createHash } from 'node:crypto';
// Chép sang bởi seed-demo.sh (image seller không có thư mục packages/).
// './' chứ không '../': file này chạy ở /app/seed-demo.mjs, không nằm trong src/
// như worker (worker dùng '../fetch-image.js' vì nguồn nó ở /app/src/).

const db = new pg.Client({ connectionString: process.env.SEED_DATABASE_URL });
const minio = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT,
  port: Number(process.env.MINIO_PORT),
  useSSL: false,
  accessKey: process.env.MINIO_ACCESS_KEY,
  secretKey: process.env.MINIO_SECRET_KEY,
});
const BUCKET = process.env.MEDIA_BUCKET_PUBLIC ?? 'media-public';

// ── Hình khối ngành ────────────────────────────────────────────────────────
// Nét vẽ tối giản trên viewBox 0 0 100 100. Chủ ý KHÔNG dùng ảnh chụp: mục tiêu
// là chấm bố cục + màu, mà khối phẳng đúng tỉ lệ đọc rõ hơn ảnh stock lệch tông.
const SHAPES = {
  ao: 'M30 18 L18 28 L26 40 L30 35 L30 84 L70 84 L70 35 L74 40 L82 28 L70 18 L61 18 A11 8 0 0 1 39 18 Z',
  vay: 'M36 18 L30 32 L36 36 L26 84 L74 84 L64 36 L70 32 L64 18 L57 18 A8 6 0 0 1 43 18 Z',
  quan: 'M32 18 L68 18 L71 84 L56 84 L50 46 L44 84 L29 84 Z',
  khoac: 'M32 18 L16 30 L25 43 L28 38 L28 84 L47 84 L47 28 L53 28 L53 84 L72 84 L72 38 L75 43 L84 30 L68 18 Z',
  la: 'M50 14 C22 28 20 64 50 88 C80 64 78 28 50 14 Z M50 22 L50 84',
  thit: 'M26 42 C26 22 74 20 78 44 C82 66 62 84 44 81 C28 78 26 60 26 42 Z M44 46 A9 9 0 1 0 44 64 A9 9 0 1 0 44 46',
  ca: 'M14 50 C30 28 62 28 78 50 C62 72 30 72 14 50 Z M78 50 L92 34 L89 50 L92 66 Z M34 44 A3 3 0 1 0 34 50 A3 3 0 1 0 34 44',
  qua: 'M50 26 A26 26 0 1 0 50 82 A26 26 0 1 0 50 26 M50 26 C50 18 56 12 66 12 C66 22 60 26 50 26',
  sofa: 'M14 48 C14 40 26 40 26 48 L26 42 L74 42 L74 48 C74 40 86 40 86 48 L86 70 L14 70 Z M22 70 L22 80 M78 70 L78 80 M26 42 L26 34 L74 34 L74 42',
  ban: 'M12 40 L88 40 L88 50 L12 50 Z M20 50 L20 82 M80 50 L80 82 M50 50 L50 66',
  giuong: 'M12 40 L12 76 L22 76 L22 68 L78 68 L78 76 L88 76 L88 52 L34 52 L34 40 Z M34 52 L34 40 L12 40',
  den: 'M34 18 L66 18 L76 46 L24 46 Z M50 46 L50 76 M32 76 L68 76 L68 82 L32 82 Z',
  son: 'M40 36 L60 36 L60 82 L40 82 Z M42 36 L42 14 L58 20 L58 36 Z',
  serum: 'M42 30 L58 30 L58 42 C68 48 68 80 58 84 L42 84 C32 80 32 48 42 42 Z M44 14 L56 14 L56 30 L44 30 Z',
  tuyp: 'M36 26 L64 26 L60 84 L40 84 Z M42 14 L58 14 L58 26 L42 26 Z M40 40 L60 40',
  phan: 'M50 24 A28 28 0 1 0 50 80 A28 28 0 1 0 50 24 M50 36 A16 16 0 1 0 50 68 A16 16 0 1 0 50 36 M22 52 L14 52',
};

/** Ô ảnh sản phẩm: nền chuyển sắc theo palette shop + khối nét trắng ở giữa. */
async function productTile(shape, c1, c2, ink) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 100 100">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
    </linearGradient></defs>
    <rect width="100" height="100" fill="url(#g)"/>
    <circle cx="78" cy="22" r="26" fill="${ink}" opacity=".07"/>
    <path d="${SHAPES[shape]}" fill="none" stroke="${ink}" stroke-width="2.4"
          stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 82 }).toBuffer();
}

/**
 * Banner ngang: THUẦN ĐỒ HOẠ, KHÔNG chữ.
 *
 * Hai lý do. (1) theme.js đã tự phủ headline/sub/CTA bằng HTML lên trên ảnh
 * (.hbanner-overlay, .hs-cap, .promo-cap) — nướng chữ vào ảnh là chữ đúp.
 * (2) image seller không có fontconfig nên <text> ra ô vuông tofu.
 *
 * Bố cục cố ý lệch: trái để trống cho lớp chữ HTML, khối màu dồn sang phải.
 */
async function bannerTile(w, h, c1, c2, accent, shape) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
      </linearGradient>
      <linearGradient id="a" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${accent}" stop-opacity=".95"/>
        <stop offset="1" stop-color="${accent}" stop-opacity=".55"/>
      </linearGradient>
      <clipPath id="c"><rect width="${w}" height="${h}"/></clipPath>
    </defs>
    <g clip-path="url(#c)">
      <rect width="${w}" height="${h}" fill="url(#g)"/>
      <circle cx="${w * 0.82}" cy="${h * 0.5}" r="${h * 0.62}" fill="url(#a)"/>
      <circle cx="${w * 0.97}" cy="${h * 0.08}" r="${h * 0.34}" fill="${accent}" opacity=".28"/>
      <circle cx="${w * 0.66}" cy="${h * 1.02}" r="${h * 0.3}" fill="${accent}" opacity=".2"/>
      <g transform="translate(${w * 0.82 - h * 0.45} ${h * 0.5 - h * 0.45}) scale(${h * 0.009})">
        <path d="${SHAPES[shape]}" fill="none" stroke="#fff" stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>
      </g>
    </g>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 84 }).toBuffer();
}

async function put(key, buf) {
  await minio.putObject(BUCKET, key, buf, buf.length, { 'Content-Type': 'image/webp' });
}

// Mây (logo): một đám mây nét trắng trên nền đỏ đô của mẫu Thời trang. Không chữ — image
// seller không có fontconfig, <text> sẽ ra ô vuông.
SHAPES.may = 'M30 66 C18 66 14 52 24 47 C22 36 36 30 44 37 C48 26 66 26 70 39 C82 38 88 50 80 58 C82 64 76 68 70 66 Z';
SHAPES.tui = 'M28 38 L72 38 L76 84 L24 84 Z M38 38 C38 24 62 24 62 38';

const C = { c1: '#faf4f1', c2: '#efdcd5', ink: '#3d2f2b', accent: '#b3243b' };
const SLUG = 'nhamay';

// [tên, hình, giá, giá gạch, danh mục, đã bán, sao, mô tả]
const PRODUCTS = [
  ['Áo sơ mi lụa cổ nơ', 'ao', 349000, 429000, 'ao', 186, 4.8, 'Lụa mềm rủ, cổ nơ thắt mảnh, hợp đi làm lẫn đi chơi. Giặt tay nước lạnh.'],
  ['Áo thun cotton cổ tròn', 'ao', 199000, null, 'ao', 412, 4.7, 'Cotton 100% dày vừa, thấm hút tốt, form suông dễ mặc. Có 4 màu cơ bản.'],
  ['Áo croptop tay phồng', 'ao', 229000, 279000, 'ao', 143, 4.5, 'Tay phồng nhẹ, vạt ngang eo, phối cùng chân váy hoặc quần cạp cao.'],
  ['Áo len mỏng dệt kim', 'ao', 389000, null, 'ao', 77, 4.9, 'Len dệt kim mỏng, không xù, mặc được từ thu sang đông.'],
  ['Đầm suông linen tay lỡ', 'vay', 459000, 559000, 'dam', 98, 4.8, 'Linen pha bột thoáng mát, dáng suông che khuyết điểm, có túi hai bên.'],
  ['Váy hoa nhí dáng xoè', 'vay', 399000, null, 'dam', 164, 4.6, 'Họa tiết hoa nhí nhẹ nhàng, chun lưng sau co giãn, dài qua gối.'],
  ['Đầm hai dây satin', 'vay', 529000, 650000, 'dam', 61, 4.7, 'Satin bóng nhẹ, dây mảnh điều chỉnh được, hợp tiệc tối.'],
  ['Chân váy xếp ly midi', 'vay', 329000, null, 'chan-vay', 207, 4.6, 'Xếp ly đều, cạp chun êm, dài ngang bắp chân.'],
  ['Quần ống rộng cạp cao', 'quan', 379000, 449000, 'quan', 133, 4.5, 'Vải tuyết mưa đứng phom, cạp cao tôn dáng, ống suông thẳng.'],
  ['Quần jeans ống đứng', 'quan', 449000, null, 'quan', 95, 4.4, 'Denim co giãn nhẹ, màu xanh nhạt wash cổ điển.'],
  ['Áo khoác blazer dáng lửng', 'khoac', 690000, 850000, 'khoac', 52, 4.8, 'Blazer lửng có đệm vai mỏng, lót trong mát, khoác ngoài váy hay quần đều hợp.'],
  ['Túi tote vải canvas', 'tui', 199000, 249000, 'phu-kien', 238, 4.7, 'Canvas dày, quai đeo vai chắc, vừa máy tính 14 inch.'],
];
const CATS = [
  ['Áo', 'ao'], ['Đầm & váy', 'dam'], ['Chân váy', 'chan-vay'], ['Quần', 'quan'],
  ['Áo khoác', 'khoac'], ['Phụ kiện', 'phu-kien'],
];
// Khách GIẢ: tên ghép ngẫu nhiên, SĐT đầu 0900 (dải không cấp cho thuê bao), email @vidu.vn.
const KHACH = [
  ['Trần Thu Hà', '0900 111 201', 'Ngõ 12 Phố Hoa Ban, phường Mây Trắng', 'Hà Nội'],
  ['Lê Ngọc Lan', '0900 111 202', '45 Đường Cánh Diều, phường Gió Nam', 'TP. Hồ Chí Minh'],
  ['Phạm Minh Thư', '0900 111 203', '8 Đường Sen Hồng, phường Bến Nghé Mới', 'Đà Nẵng'],
  ['Nguyễn Thảo Vy', '0900 111 204', '102 Đường Lúa Vàng, phường Đồng Xanh', 'Cần Thơ'],
  ['Hoàng Mai Anh', '0900 111 205', '27 Phố Trúc Xanh, phường Hồ Tây Mới', 'Hà Nội'],
  ['Vũ Khánh Linh', '0900 111 206', '3 Đường Mặt Trời, phường An Vui', 'Hải Phòng'],
  ['Đỗ Phương Chi', '0900 111 207', '66 Đường Hoa Sữa, phường Thu Vàng', 'TP. Hồ Chí Minh'],
  ['Bùi Gia Hân', '0900 111 208', '19 Đường Biển Xanh, phường Sóng Nhỏ', 'Khánh Hòa'],
];
const khongDau = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Trạng thái + tuổi đơn (ngày) — đơn mới còn đang chạy, đơn cũ đã giao. 18 đơn.
const DON = [
  ['pending', 0, 'cod'], ['pending', 0, 'qr'], ['pending', 0, 'cod'], ['pending', 1, 'cod'],
  ['confirmed', 1, 'cod'], ['confirmed', 2, 'qr'], ['confirmed', 2, 'cod'],
  ['shipped', 3, 'cod'], ['shipped', 4, 'qr'], ['shipped', 5, 'cod'],
  ['delivered', 6, 'cod'], ['delivered', 8, 'qr'], ['delivered', 10, 'cod'], ['delivered', 13, 'cod'],
  ['delivered', 17, 'qr'], ['delivered', 21, 'cod'], ['cancelled', 9, 'cod'], ['cancelled', 15, 'qr'],
].sort((a, b) => b[1] - a[1]); // đơn cũ nhất mang số #1 — như shop thật đánh số theo thời gian

await db.connect();
const shop = (await db.query('SELECT id FROM shops WHERE slug=$1', [SLUG])).rows[0];
if (!shop) throw new Error('chưa có shop nhamay — đăng ký qua /signup trước');
const shopId = shop.id;
const nOrders = (await db.query('SELECT count(*)::int n FROM orders WHERE shop_id=$1', [shopId])).rows[0].n;
if (nOrders > 0) throw new Error(`shop đã có ${nOrders} đơn — script này chỉ chạy một lần trên shop mới`);
// Một giao dịch: hỏng giữa chừng thì không để lại shop nửa vời (ảnh MinIO thì có thể sót, vô hại).
await db.query('BEGIN');

// Logo
const logoKey = `${shopId}/logo-${randomUUID()}.webp`;
await put(logoKey, await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="22" fill="${C.accent}"/>
  <path d="${SHAPES.may}" fill="#fff" opacity=".95"/></svg>`)).webp({ quality: 90 }).toBuffer());
await db.query(`UPDATE shops SET logo_key=$2, status='active', contact_phone='0900 123 456',
    contact_email='lienhe@nhamay.vidu.vn', business_address='Tầng 2, 18 Phố Mây, phường Hoa Sen, Hà Nội',
    created_at = now() - interval '40 days', first_product_at = now() - interval '39 days',
    went_live_at = now() - interval '38 days', ship_fee_vnd = 30000, free_ship_threshold_vnd = 500000
  WHERE id=$1`, [shopId, logoKey]);

// Danh mục
const catId = {};
let pos = 0;
for (const [name, slug] of CATS) {
  catId[slug] = (await db.query(`INSERT INTO categories (shop_id, slug, name, position) VALUES ($1,$2,$3,$4) RETURNING id`,
    [shopId, slug, name, pos++])).rows[0].id;
}

// Sản phẩm + ảnh + tồn
const variants = [];
let i = 0;
for (const [title, shape, price, compareAt, cat, sold, rating, desc] of PRODUCTS) {
  const pid = (await db.query(
    `INSERT INTO products (shop_id, slug, title, price_vnd, status, description, sold_count, rating_avg, rating_count, created_at)
     VALUES ($1,$2,$3,$4,'active',$5,$6,$7,$8, now() - interval '39 days' + ($9 || ' hours')::interval) RETURNING id`,
    [shopId, khongDau(title), title, price, desc, sold, rating, Math.max(3, Math.round(sold / 12)), String(i)])).rows[0].id;
  const sku = `NM-${String(++i).padStart(3, '0')}`;
  const vid = (await db.query(
    `INSERT INTO variants (shop_id, product_id, sku, price_vnd, title, position, weight_gram, compare_at_vnd)
     VALUES ($1,$2,$3,$4,'Mặc định',0,400,$5) RETURNING id`, [shopId, pid, sku, price, compareAt])).rows[0].id;
  const onHand = [24, 38, 6, 15, 20, 31, 5, 27, 18, 12, 9, 45][i - 1];
  await db.query(`INSERT INTO inventory_levels (shop_id, variant_id, on_hand) VALUES ($1,$2,$3)`, [shopId, vid, onHand]);
  await db.query(`INSERT INTO inventory_ledger (shop_id, variant_id, delta, kind, reason) VALUES ($1,$2,$3,'receive','nhập lô đầu')`, [shopId, vid, onHand]);
  await db.query(`INSERT INTO variant_costs (shop_id, variant_id, cost_vnd) VALUES ($1,$2,$3)`, [shopId, vid, Math.round(price * 0.52 / 1000) * 1000]).catch(() => {});
  await db.query(`INSERT INTO product_categories (shop_id, product_id, category_id) VALUES ($1,$2,$3)`, [shopId, pid, catId[cat]]);
  for (const n of [0, 1]) {
    const key = `${shopId}/${randomUUID()}.webp`;
    await put(key, n === 0 ? await productTile(shape, C.c1, C.c2, C.ink) : await productTile(shape, C.accent, C.c2, '#ffffff'));
    await db.query(`INSERT INTO media (shop_id, product_id, status, original_key, public_key, content_type, width, height, position)
       VALUES ($1,$2,'ready',$3,$4,'image/webp',900,900,$5)`, [shopId, pid, `orig/${key}`, key, n]);
  }
  variants.push({ id: vid, pid, title, sku, price, cost: Math.round(price * 0.52 / 1000) * 1000 });
}

// Banner trang chủ
const mk = async (list, w, h) => {
  const out = [];
  for (const [headline, sub, shape] of list) {
    const key = `${shopId}/banner-${randomUUID()}.webp`;
    await put(key, await bannerTile(w, h, C.c1, C.c2, C.accent, shape));
    out.push({ image_key: key, headline, sub, button_label: 'Xem ngay', button_link: '/products' });
  }
  return out;
};
const hero = await mk([['Bộ sưu tập Đông 2026', 'Chất liệu mềm, phom dáng nhẹ nhàng cho nàng công sở', 'khoac'],
  ['Đầm & váy mới về', 'Mỗi thứ Sáu một mẫu mới, số lượng có hạn', 'vay'],
  ['Miễn phí giao hàng đơn từ 500K', 'Áp dụng toàn quốc', 'ao']], 1680, 640);
const side = await mk([['Áo sơ mi từ 199K', '', 'ao'], ['Blazer giảm 20%', '', 'khoac']], 820, 304);
const promo = await mk([['Đồng giá 199K', '', 'ao'], ['Mua 2 giảm 10%', '', 'vay'], ['Phụ kiện xinh', '', 'tui']], 800, 500);
const layout = (await db.query('SELECT layout FROM themes WHERE shop_id=$1', [shopId])).rows[0]?.layout;
if (Array.isArray(layout)) {
  for (const s of layout) {
    if (s?.section === 'hero') s.props = { ...s.props, slides: hero };
    if (s?.section === 'hero_side') s.props = { ...s.props, slides: side };
    if (s?.section === 'promo_banners') s.props = { ...s.props, slides: promo };
  }
  await db.query('UPDATE themes SET layout=$2 WHERE shop_id=$1', [shopId, JSON.stringify(layout)]);
}
const promoId = (await db.query(`INSERT INTO promotions (shop_id, title, kind, value, scope, starts_at, ends_at, active)
   VALUES ($1,'Giờ vàng cuối tuần','percent',15,'products', now() - interval '1 hour', now() + interval '2 days', true) RETURNING id`, [shopId])).rows[0].id;
for (const v of variants.slice(0, 4)) await db.query(`INSERT INTO promotion_products (shop_id, promotion_id, product_id) VALUES ($1,$2,$3)`, [shopId, promoId, v.pid]);

// Khách hàng
const khachId = [];
for (const [ten, sdt] of KHACH) {
  khachId.push((await db.query(`INSERT INTO customers (shop_id, email, full_name, phone, email_verified_at, created_at)
    VALUES ($1,$2,$3,$4, now() - interval '30 days', now() - interval '30 days') RETURNING id`,
    [shopId, `${khongDau(ten).replace(/-/g, '.')}@vidu.vn`, ten, sdt.replace(/ /g, '')])).rows[0].id);
}

// Đơn hàng — cùng bất biến với seed-day60.mjs: tổng = Σ dòng + ship − giảm; mốc thời gian thuận
// chiều; đơn QR đã trả có payment_transactions; đơn đã xuất có dòng sổ cái 'ship'.
let seed = 7;
const rnd = (n) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor(seed / 233280 * n); };
let n = 0;
for (const [status, tuoi, pm] of DON) {
  n++;
  const k = (n * 3) % KHACH.length;
  const [ten, sdt, dc, tinh] = KHACH[k];
  const taoLuc = `now() - interval '${tuoi} days' - interval '${1 + rnd(9)} hours'`;
  const dong = [];
  for (let j = 0; j <= rnd(2); j++) {
    const v = variants[(n * 5 + j * 7) % variants.length];
    if (!dong.some((d) => d.v.id === v.id)) dong.push({ v, qty: 1 + (rnd(4) === 0 ? 1 : 0) });
  }
  const subtotal = dong.reduce((s, d) => s + d.v.price * d.qty, 0);
  const ship = subtotal >= 500000 ? 0 : 30000;
  const total = subtotal + ship;
  const daTra = status === 'delivered' || (pm === 'qr' && ['shipped', 'confirmed'].includes(status));
  const daXuat = ['shipped', 'delivered'].includes(status);
  const o = await db.query(
    `INSERT INTO orders (shop_id, order_number, status, payment_status, subtotal_vnd, shipping_vnd, discount_vnd,
        total_vnd, amount_paid_vnd, payment_method, customer_name, customer_phone, customer_email, customer_id,
        shipping_address, source, created_at, paid_at, shipped_at, delivered_at, cancelled_at, cancel_reason,
        lookup_token_hash, payment_ref, fulfillment_status, note)
     VALUES ($1,$2,$3,$4,$5,$6,0,$7,$8,$9,$10,$11,$12,$13,$14,'web', ${taoLuc},
       ${daTra ? `${taoLuc} + interval '${1 + rnd(5)} hours'` : 'NULL'},
       ${daXuat ? `${taoLuc} + interval '20 hours'` : 'NULL'},
       ${status === 'delivered' ? `${taoLuc} + interval '3 days'` : 'NULL'},
       ${status === 'cancelled' ? `${taoLuc} + interval '5 hours'` : 'NULL'}, $15, $16, $17, $18, $19) RETURNING id`,
    [shopId, n, status, daTra ? 'paid' : 'unpaid', subtotal, ship, total, daTra ? total : 0, pm,
      ten, sdt.replace(/ /g, ''), `${khongDau(ten).replace(/-/g, '.')}@vidu.vn`, khachId[k],
      { line: dc, province: tinh }, status === 'cancelled' ? 'Khách đổi ý, đặt nhầm size' : null,
      createHash('sha256').update(`nhamay-${shopId}-${n}`).digest('hex'),
      pm === 'qr' && daTra ? `NM${String(n).padStart(4, '0')}` : null,
      daXuat ? 'fulfilled' : 'unfulfilled', n % 4 === 1 ? 'Gọi trước khi giao giúp mình nhé' : null]);
  const orderId = o.rows[0].id;
  for (const d of dong) {
    await db.query(`INSERT INTO order_lines (shop_id, order_id, variant_id, title_snapshot, sku_snapshot, unit_price_vnd, qty, shipped_qty, unit_cost_vnd)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [shopId, orderId, d.v.id, d.v.title, d.v.sku, d.v.price, d.qty, daXuat ? d.qty : 0, d.v.cost]);
    if (daXuat) {
      await db.query(`UPDATE inventory_levels SET on_hand = greatest(0, on_hand - $2) WHERE variant_id=$1`, [d.v.id, d.qty]);
      await db.query(`INSERT INTO inventory_ledger (shop_id, variant_id, delta, kind, reason) VALUES ($1,$2,$3,'ship','giao đơn')`, [shopId, d.v.id, -d.qty]);
    } else if (['pending', 'confirmed'].includes(status)) {
      await db.query(`UPDATE inventory_levels SET reserved = least(on_hand, reserved + $2) WHERE variant_id=$1`, [d.v.id, d.qty]);
    }
  }
  if (daTra && pm === 'qr') await db.query(
    `INSERT INTO payment_transactions (shop_id, order_id, provider, provider_event_id, amount_vnd, status, created_at)
     VALUES ($1,$2,'sepay',$3,$4,'received', ${taoLuc} + interval '1 hours')`, [shopId, orderId, `nhamay-${shopId.slice(0, 8)}-${n}`, total]);
}
await db.query(`INSERT INTO shop_counters (shop_id, name, value) VALUES ($1,'order_number',$2)
  ON CONFLICT (shop_id, name) DO UPDATE SET value = EXCLUDED.value`, [shopId, DON.length]);

// Đánh giá
const DG = ['Vải đẹp, mặc lên đúng dáng như ảnh.', 'Giao nhanh, gói hàng cẩn thận.', 'Màu ngoài đẹp hơn trên ảnh, sẽ ủng hộ tiếp.',
  'Shop tư vấn size rất kỹ, mặc vừa in.', 'Chất vải mát, giá hợp lý.'];
for (let j = 0; j < 14; j++) {
  await db.query(`INSERT INTO product_reviews (shop_id, product_id, rating, content, author_name, status, verified, created_at)
     VALUES ($1,$2,$3,$4,$5,'approved',true, now() - ($6 || ' days')::interval)`,
    [shopId, variants[j % variants.length].pid, j % 5 === 3 ? 4 : 5, DG[j % DG.length], KHACH[j % KHACH.length][0], String(2 + j)]);
}

await db.query('COMMIT');
console.log(`Nhà Mây Shop ${shopId}: ${PRODUCTS.length} SP · ${CATS.length} danh mục · ${DON.length} đơn · ${KHACH.length} khách`);
await db.end();
