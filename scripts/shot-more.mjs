// 보관함, 궁합 링크, 기억 칩을 찍는다(12-03). node scripts/shot-more.mjs <폴더>
//   shot-home.mjs 로 하루 대화를 끝내고 하루 당긴 상태를 이어받지 않고, 처음부터 돈 고민 하루를 걷는다
import { chromium } from 'playwright-core';
const dir = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await page.route(/script\.google\.com/, (r) => r.abort());
const sleep = (ms) => page.waitForTimeout(ms);
const back = () => page.evaluate(() => {
  const bk = (k) => { const d = new Date(`${k}T12:00:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fix = (x) => x.replace(/\d{4}-\d{2}-\d{2}/g, bk);
  const rows = Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]);
  for (const [k] of rows) localStorage.removeItem(k);
  for (const [k, v] of rows) localStorage.setItem(fix(k), fix(v));
});
async function day(first) {
  if (first) {
    await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
    await page.getByPlaceholder('한글 이름').fill('김토스');
    await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click();
    await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
    await page.getByRole('button', { name: '여자' }).first().click();
    await page.locator('button.btn--primary').click(); await sleep(700);
  } else {
    await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(800);
    if (await page.getByRole('button', { name: /정보로 볼게요/ }).count()) { await page.getByRole('button', { name: /정보로 볼게요/ }).first().click(); await sleep(800); }
  }
  await page.locator('.concern-row').nth(1).click(); await sleep(500);
  await page.locator('.opt-row').first().click(); await sleep(1000);
  await page.locator('.note-grid > *').first().click({ force: true });
  await page.locator('.kc-note__q').waitFor({ timeout: 20000 });
  for (let n = 0; n < 40; n++) {
    await sleep(1500);
    const l = (await page.locator('.kc-pick').allInnerTexts()).map((x) => x.trim());
    if (l.includes('괜찮아')) { await page.locator('.kc-pick', { hasText: '괜찮아' }).click(); await sleep(2500); break; }
    if (!l.length) continue;
    const c = l.includes('이제 됐어') ? '이제 됐어' : l.includes('이어서 할래') ? '이어서 할래' : l[0];
    await page.locator('.kc-pick').filter({ hasText: c }).first().click();
  }
}
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
await day(true); await back();
await page.goto('http://localhost:5173/'); await sleep(1200);
await day(false); await back();
await page.goto('http://localhost:5173/'); await sleep(1200);
await page.screenshot({ path: `${dir}/m-home.png`, fullPage: true });
await page.getByRole('button', { name: /쪽지 보관함/ }).click(); await sleep(800);
await page.screenshot({ path: `${dir}/m-archive.png`, fullPage: true });
await page.goto('http://localhost:5173/'); await sleep(1200);
await day(false);
await page.locator('.kc-mem__h').click(); await sleep(300);
await page.screenshot({ path: `${dir}/m-chat.png` });
await page.goto('http://localhost:5173/?go=compat&with=tiger'); await sleep(1500);
await page.screenshot({ path: `${dir}/m-compat.png`, fullPage: true });
await b.close();
