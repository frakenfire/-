// 처음 온 사람 화면을 폰 한 화면씩 찍는다(12-08): 인트로 → 생일 → 쪽지 도착 → 전체운 → 분야
//   node scripts/walk-intro.mjs <저장 폴더>
import { chromium } from 'playwright-core';
const dir = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await page.route(/script\.google\.com/, (r) => r.abort());
const sleep = (ms) => page.waitForTimeout(ms);
let n = 0;
const snap = async (name) => { n += 1; await page.screenshot({ path: `${dir}/${String(n).padStart(2, '0')}-${name}.png` }); };
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(2500);
await snap('intro');
await page.evaluate(() => scrollTo(0, innerHeight)); await sleep(300);
await snap('intro-below');
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(800);
await snap('birth');
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.getByRole('button', { name: '여자' }).first().click();
await page.getByLabel('생년월일', { exact: true }).fill('19950101');
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.locator('button.btn--primary').click(); await sleep(1500);
await snap('arrive');
await page.locator('.kc--next .kc-pick').first().waitFor({ timeout: 40000 }); await sleep(500);
console.log(await page.evaluate(() => [...document.querySelectorAll('.kc-note')].map((e) => e.innerText).join(' / ')));
// 쪽지를 받은 뒤 궁금한 걸 하나씩 물어본다(12-08 티키타카)
for (const q of [/어떤 날이에요/, /점이에요/, /고민 이야기할래/]) {
  const b = page.locator('.kc--next .kc-pick', { hasText: q });
  if (await b.count()) { await b.first().click(); await sleep(4500); }
}
await page.locator('.kc--next').screenshot({ path: `${dir}/chat-full.png` });
await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
for (let i = 0; i < 6; i++) {
  await snap(`chat-${i}`);
  const end = await page.evaluate(() => { const y = scrollY; scrollBy(0, innerHeight - 80); return scrollY === y; });
  if (end) break;
  await sleep(250);
}
await b.close();
