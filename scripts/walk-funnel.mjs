// 퍼널 점검(12-07): 사람이 보는 화면(폰 한 화면) 그대로 찍는다
//  A. 오늘 전체만 보고 나감 → 홈 → 이어 보기
//  B. 연애 고르고 첫 질문에서 나감 → 홈 → 이어 보기
//  C. 홈에서 분야(돈) 바로 고르기
//  D. 대화 중 '다른 고민 이야기할래'
//   node scripts/walk-funnel.mjs <저장 폴더>
import { chromium } from 'playwright-core';
const dir = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await page.route(/script\.google\.com/, (r) => r.abort());
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
const sleep = (ms) => page.waitForTimeout(ms);
const goTalk = async () => { const g = page.locator('.kc--next .kc-pick', { hasText: '고민 이야기할래' }); await g.first().waitFor({ timeout: 8000 }).catch(() => {}); if (await g.count()) { await g.first().click(); await page.waitForTimeout(900); } };
let n = 0;
async function snap(name) {
  n += 1;
  await page.screenshot({ path: `${dir}/${String(n).padStart(2, '0')}-${name}.png` });
  // 지금 화면에 보이는 말풍선만 뽑는다
  const vis = await page.evaluate(() => [...document.querySelectorAll('.kc-bub, .kc-pick, .kc-stop, .kc-note__q, h2, .btn')]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })
    .map((e) => e.innerText.replace(/\s+/g, ' ').slice(0, 40)).join(' / '));
  console.log(`[${n} ${name}] ${vis}`);
}
const home = async () => { await page.goto('http://localhost:5173/'); await sleep(1500); };

await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.getByRole('button', { name: '여자' }).first().click();
await page.getByLabel('생년월일', { exact: true }).fill('19950101');
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.locator('button.btn--primary').click(); await sleep(800);
await page.locator('.kc--next .kc-pick').first().waitFor({ timeout: 40000 });
await snap('A-overall-first');
await home();
await snap('A-home');
await page.getByRole('button', { name: /오늘 대화 이어가기/ }).first().click(); await sleep(1500);
await snap('A-resume');

await goTalk();
await page.locator('.kc--next .kc-pick', { hasText: '연애' }).first().click(); await sleep(1200);
await page.locator('.kc--next .kc-pick').nth(1).click();
await page.locator('.kc:not(.kc--past) .kc-pick').first().waitFor({ timeout: 30000 }); await sleep(800);
await snap('B-love-first-q');
await home();
await snap('B-home');
await page.getByRole('button', { name: /오늘 대화 이어가기/ }).first().click(); await sleep(1500);
await snap('B-resume');

await home();
await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
await snap('C-home');
await page.getByRole('button', { name: /오늘 대화 이어가기/ }).first().click(); await sleep(1500);
await page.locator('.kc--next .kc-pick', { hasText: '돈' }).first().click(); await sleep(1500);
await snap('C-other');
await page.locator('.kc--next .kc-pick').first().click();
await page.locator('.kc:not(.kc--past) .kc-pick').first().waitFor({ timeout: 30000 }); await sleep(800);
await snap('C-money');

await page.locator('.kc:not(.kc--past) .kc-stop').first().click(); await sleep(2500);
await snap('D-switch');
console.log('페이지 오류', errs.length, errs.join(' | '));
await b.close();
