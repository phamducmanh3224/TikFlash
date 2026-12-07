/**
 * Chụp bộ ảnh giao diện cho báo cáo đề án (1440×900, SC=2 cho ảnh nét). CHỈ DEV.
 * Chạy sau dang-ky.mjs + seed-nha-may.sh — các bước ở README.md cùng thư mục.
 *   OUT=screenshots/bao-cao SC=2 SHOP=<shop_id> ST=<state.json> node scripts/bao-cao/chup-anh.mjs
 * ONLY=05,09 để chụp lại vài màn.
 */
import { browser } from './trinh-duyet.mjs';
const OUT = process.env.OUT, SC = Number(process.env.SC ?? 1), SHOP = process.env.SHOP;
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const b = await browser();
const mk = (state) => b.newContext({ storageState: state, viewport: { width: 1440, height: 900 }, deviceScaleFactor: SC, ignoreHTTPSErrors: true, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
const admin = await mk(process.env.ST); const guest = await mk(undefined);
const A = `https://admin.localtest/shops/${SHOP}`, STORE = 'https://nhamay.nentang.vn';
const settle = async (p) => { await p.waitForLoadState('networkidle').catch(() => {}); await p.evaluate(() => document.fonts?.ready); await p.waitForTimeout(700); };
async function shot(p, name, { full = false } = {}) {
  await settle(p);
  if (full) { // cuộn hết để hiện-dần chạy rồi mới chụp
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo({ top: 0, behavior: 'instant' }); });
    await p.waitForTimeout(500);
  }
  await p.evaluate(() => document.activeElement?.blur?.());
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  console.log('✓', name, p.url());
}
const jobs = {
  async '01'() { const p = await guest.newPage(); await p.goto('https://nentang.vn/'); await shot(p, '01-landing'); },
  async '02'() { const p = await guest.newPage(); await p.goto('https://nentang.vn/'); await settle(p);
    await p.evaluate(() => { const e = document.getElementById('bang-gia'); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 70, behavior: 'instant' }); }); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelectorAll('.lp-dock').forEach((e) => e.remove())); await shot(p, '02-bang-gia'); },
  async '03'() { const p = await guest.newPage(); await p.goto('https://nentang.vn/signup'); await p.fill('#name', 'Nhà Mây Shop'); await p.fill('#slug', 'nhamay'); await p.fill('#email', 'chu.nhamay@vidu.vn'); await p.fill('#password', 'NhaMay@2026demo'); await p.selectOption('#industry', 'fashion'); await shot(p, '03a-dang-ky');
    const q = await guest.newPage(); await q.goto('https://admin.localtest/login?email=chu.nhamay%40vidu.vn'); await shot(q, '03b-dang-nhap'); },
  async '04'() { const p = await admin.newPage(); await p.goto(`${A}/onboarding`); await shot(p, '04a-thiet-lap-buoc1'); await p.goto(`${A}/onboarding?step=2`); await shot(p, '04b-thiet-lap-buoc2'); },
  async '05'() { const p = await admin.newPage(); await p.goto(`${A}/overview`); await shot(p, '05a-tong-quan');
    await p.evaluate(() => { const e = [...document.querySelectorAll('*')].find((x) => x.children.length === 0 && /DOANH THU 7 NGÀY/i.test(x.textContent)); const box = e.closest('section, .card, div'); window.scrollTo({ top: box.getBoundingClientRect().top + scrollY - 90, behavior: 'instant' }); });
    await shot(p, '05b-tong-quan-doanh-thu'); },
  async '06'() { const p = await admin.newPage(); await p.goto(`${A}/products`); await shot(p, '06-san-pham'); },
  async '07'() { const p = await admin.newPage(); await p.goto(`${A}/products`); await settle(p);
    const href = await p.locator('a[href*="/products/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')).find((h) => /products\/[0-9a-f-]{36}$/.test(h)));
    await p.goto(new URL(href, p.url()).href); await shot(p, '07-sua-san-pham'); },
  async '08'() { const p = await admin.newPage(); await p.goto(`${A}/orders`); await shot(p, '08-don-hang'); },
  async '09'() { const p = await admin.newPage(); await p.goto(`${A}/orders`); await settle(p);
    const href = await p.locator('a[href*="/orders/"]', { hasText: /^#13$/ }).first().getAttribute('href');
    await p.goto(new URL(href, p.url()).href); await shot(p, '09-chi-tiet-don'); },
  async '10'() { const p = await admin.newPage(); await p.goto(`${A}/theme`); await shot(p, '10-giao-dien'); },
  async '11'() { const p = await guest.newPage(); await p.goto(STORE + '/'); await shot(p, '11a-cua-hang'); await shot(p, '11b-cua-hang-ca-trang', { full: true }); },
  async '12'() { const p = await guest.newPage(); await p.goto(STORE + '/p/ao-so-mi-lua-co-no'); await shot(p, '12-chi-tiet-san-pham'); },
  async '13'() { const p = await guest.newPage(); await p.goto(STORE + '/p/dam-suong-linen-tay-lo'); await settle(p);
    await p.locator('form button[type=submit]:has-text("Thêm vào giỏ")').first().click(); await settle(p);
    await p.goto(STORE + '/p/tui-tote-vai-canvas'); await settle(p);
    await p.locator('form button[type=submit]:has-text("Thêm vào giỏ")').first().click(); await settle(p);
    await p.goto(STORE + '/cart'); await shot(p, '13a-gio-hang');
    await p.goto(STORE + '/checkout'); await settle(p);
    const f = async (sel, v) => { const l = p.locator(sel).first(); if (await l.count()) await l.fill(v); };
    await f('input[name=customer_name], input[name=name]', 'Trần Thu Hà'); await f('input[name=customer_phone], input[name=phone]', '0900 111 201');
    await f('input[name=customer_email], input[name=email]', 'tran.thu.ha@vidu.vn');
    await f('input[name=address], input[name=line], textarea[name=address]', 'Ngõ 12 Phố Hoa Ban, phường Mây Trắng');
    await p.locator('textarea').first().fill('Ngõ 12 Phố Hoa Ban, phường Mây Trắng');
    const sel = p.locator('select').first(); const opt = await sel.locator('option').evaluateAll((o) => o.map((x) => x.value).find((v, i) => o[i].textContent.includes('Hà Nội')));
    if (opt) await sel.selectOption(opt);
    await shot(p, '13b-thanh-toan'); },
  async '14'() { const p = await admin.newPage();
    for (const [path, n] of [['settings', '14a-cai-dat'], ['domains', '14b-ten-mien'], ['payment', '14c-thanh-toan'], ['shipping', '14d-van-chuyen']]) { await p.goto(`${A}/${path}`); await shot(p, n); } },
};
for (const [k, fn] of Object.entries(jobs)) { if (only && !only.includes(k)) continue; try { await fn(); } catch (e) { console.log('✗', k, e.message.split('\n')[0]); } }
await b.close();
