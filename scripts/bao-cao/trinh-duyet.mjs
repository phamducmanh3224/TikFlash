/**
 * Chromium cho script chụp ảnh: mọi tên miền (nentang.vn, *.nentang.vn, *.localtest) trỏ về
 * Caddy ở 127.0.0.1:443, bỏ qua chứng chỉ CA nội bộ của Caddy dev. Gỡ biến proxy: Chromium
 * sẽ đẩy cả 127.0.0.1 qua proxy của môi trường và trả ERR_PROXY_CONNECTION_FAILED.
 */
import { chromium } from 'playwright';
for (const k of Object.keys(process.env)) if (/proxy/i.test(k)) delete process.env[k];
export const browser = () => chromium.launch({ args: ['--proxy-server=direct://', '--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost', '--ignore-certificate-errors'] });
export const ctx = (b, scale = 1) => b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale, ignoreHTTPSErrors: true, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
