/**
 * Đăng ký "Nhà Mây Shop" qua ĐÚNG luồng thật: form /signup → email kích hoạt (đọc từ Mailpit)
 * → đăng nhập → wizard thiết lập (áp mẫu Thời trang). Lưu phiên đăng nhập vào ST để
 * chup-anh.mjs dùng lại. Email/mật khẩu là dữ liệu giả. CHỈ DEV.
 * Form có chốt chống bot "gửi quá nhanh" nên phải chờ vài giây trước khi bấm gửi.
 */
import { browser, ctx } from './trinh-duyet.mjs';
const OUT = process.env.OUT; const SC = Number(process.env.SC ?? 1);
const EMAIL = 'chu.nhamay@vidu.vn', PASS = 'NhaMay@2026demo';
const b = await browser(); const c = await ctx(b, SC); const p = await c.newPage();
const shot = async (n) => { await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${n}.png` }); console.log('shot', n); };
await p.goto('https://nentang.vn/signup');
await p.fill('#name', 'Nhà Mây Shop'); await p.fill('#slug', 'nhamay'); await p.fill('#email', EMAIL); await p.fill('#password', PASS);
await p.selectOption('#industry', 'fashion');
await shot('03a-dang-ky'); await p.waitForTimeout(6000);
await p.click('form button[type=submit], form .btn >> nth=0');
await p.waitForLoadState('load'); console.log((await p.locator('body').innerText()).slice(0, 300));
let m; for (let i = 0; i < 40 && !m; i++) { await new Promise((r) => setTimeout(r, 1000)); const l = await (await fetch('http://localhost:8025/api/v1/messages')).json(); m = l.messages.find((x) => x.To.some((t) => t.Address === EMAIL)); }
const msg = await (await fetch(`http://localhost:8025/api/v1/message/${m.ID}`)).json();
const link = /https:\/\/nentang\.vn\/signup\/verify\?token=[\w-]+/.exec(msg.Text)[0];
await p.goto(link); await p.click('button[type=submit]'); await p.waitForLoadState('load');
console.log((await p.locator('body').innerText()).slice(0, 300));
await p.goto(`https://admin.localtest/login?email=${encodeURIComponent(EMAIL)}`);
await p.fill('input[name=password]', PASS);
await shot('03b-dang-nhap');
await p.click('form button[type=submit]'); await p.waitForLoadState('load');
console.log('after login', p.url());
const shopId = /shops\/([0-9a-f-]{36})/.exec(p.url())?.[1] ?? /shops\/([0-9a-f-]{36})/.exec(await p.content())[1];
console.log('SHOP', shopId);
await p.goto(`https://admin.localtest/shops/${shopId}/onboarding`);
await shot('04a-thiet-lap-buoc1');
await p.click('form button[type=submit]'); await p.waitForLoadState('load');
console.log('step2', p.url());
await shot('04b-thiet-lap-buoc2');
await p.check('input[type=radio][value=fashion]');
await p.click('form button[type=submit] >> nth=0'); await p.waitForLoadState('load');
await c.storageState({ path: process.env.ST ?? 'state.json' });
await b.close();
