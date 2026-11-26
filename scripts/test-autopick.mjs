// 까치 질문에 답이 저절로 눌리는지 본다: 돈 고민 첫날 끝까지 → 하루 앞으로 → 둘째 날은 사람처럼 버튼을 하나씩 천천히 누르며
// 내가 누르지 않은 '나' 말풍선이 생기는지 센다.
//   node scripts/test-autopick.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
const meCount = () => page.locator('.kc-bub--me').count();
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await page.locator('.concern-row').nth(1).click(); await sleep(500);
await page.locator('.opt-row').nth(0).click(); await sleep(1000);
await page.locator('.note-grid > *').first().click({ force: true });
for (let n = 0; n < 60; n++) {
  await sleep(800);
  if (await page.locator('.kk-more').count()) break;
  const p = page.locator('.kc-pick').filter({ hasNotText: /이제 됐어|직접 물어볼래|2번 더 물어보기/ });
  if (await p.count()) await p.first().tap(); else if (await page.locator('.kc-pick', { hasText: '이제 됐어' }).count()) await page.locator('.kc-pick', { hasText: '이제 됐어' }).first().tap();
}
// 하루 앞으로
await page.evaluate(() => {
  const back = (k) => { const d = new Date(`${k}T12:00:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fix = (x) => x.replace(/\d{4}-\d{2}-\d{2}/g, back);
  const rows = Object.keys(localStorage).filter((k) => k.startsWith('tomorrowNoteTalk:')).map((k) => [k, localStorage.getItem(k)]);
  for (const [k] of rows) localStorage.removeItem(k);
  for (const [k, v] of rows) localStorage.setItem(fix(k), fix(v));
});
await page.goto('http://localhost:5173/'); await sleep(1500);
await page.getByRole('button', { name: /이어 보기|다시 보기/ }).first().click();
let taps = 0;
for (let n = 0; n < 60; n++) {
  await sleep(1200);
  if (await page.locator('.kk-more').count()) break;
  const picks = page.locator('.kc-pick');
  if (!(await picks.count())) continue;
  const labels = await picks.allInnerTexts();
  const target = labels.includes('이제 됐어') ? picks.filter({ hasText: '이제 됐어' }).first() : picks.first();
  const before = await meCount();
  await target.tap(); taps++;
  await sleep(4000);
  const after = await meCount();
  console.log(`누름 ${taps}: [${labels.join(' / ')}] → 나 말풍선 ${before}→${after}`, after - before > 1 ? '  ← 저절로 눌림!' : '');
}
console.log('\n대화 끝:\n' + (await page.evaluate(() => document.querySelector('.kc')?.innerText.split('\n').slice(-30).join('\n'))));
await b.close();
