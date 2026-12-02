// 홈 화면 세 가지 상태를 찍는다(12-02): 처음 온 날 / 오늘 대화 끝낸 뒤 / 다음 날 들어왔을 때
//   node scripts/shot-home.mjs <저장 폴더>
import { chromium } from 'playwright-core';
const dir = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await page.route(/script\.google\.com/, (r) => r.abort());
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1500);
await page.screenshot({ path: `${dir}/home-first.png`, fullPage: true });
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click();
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await page.screenshot({ path: `${dir}/concern.png`, fullPage: true });
await page.locator('.concern-row').nth(1).click(); await sleep(500);
await page.locator('.opt-row').first().click(); await sleep(1000);
await page.screenshot({ path: `${dir}/notes.png`, fullPage: true });
await page.locator('.note-grid > *').first().click({ force: true });
await page.locator('.kc-note__q').waitFor({ timeout: 20000 });
for (let n = 0; n < 40; n++) {
  await sleep(1500);
  // 할 일까지 정하고 끝낸다(다음 날 홈에서 까치가 그 일을 묻는지 보려고)
  const l = (await page.locator('.kc-pick').allInnerTexts()).map((x) => x.trim());
  if (l.includes('괜찮아')) { await page.locator('.kc-pick', { hasText: '괜찮아' }).click(); await sleep(3000); break; }
  if (!l.length) continue;
  const c = l.includes('이제 됐어') ? '이제 됐어' : l[l.length - 1];
  await page.locator('.kc-pick').filter({ hasText: c }).first().click();
}
await page.screenshot({ path: `${dir}/result.png`, fullPage: true });
await page.goto('http://localhost:5173/'); await sleep(1500);
await page.screenshot({ path: `${dir}/home-done.png`, fullPage: true });
await page.evaluate(() => {
  const back = (k) => { const d = new Date(`${k}T12:00:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fix = (x) => x.replace(/\d{4}-\d{2}-\d{2}/g, back);
  const rows = Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]);
  for (const [k] of rows) localStorage.removeItem(k);
  for (const [k, v] of rows) localStorage.setItem(fix(k), fix(v));
});
await page.goto('http://localhost:5173/'); await sleep(1500);
await page.screenshot({ path: `${dir}/home-next.png`, fullPage: true });
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(800);
if (await page.getByRole('button', { name: /정보로 볼게요/ }).count()) { await page.getByRole('button', { name: /정보로 볼게요/ }).first().click(); await sleep(800); }
await page.screenshot({ path: `${dir}/concern-next.png`, fullPage: true });
await b.close();
