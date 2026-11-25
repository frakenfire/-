// 쪽지를 연 뒤 말풍선이 어떤 속도로 올라오는지 본다. 0.5초마다 보이는 말풍선 수를 찍는다.
//   node scripts/shot-pace.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await page.locator('.concern-row').nth(2).click(); await sleep(500);
await page.locator('.opt-row').nth(1).click(); await sleep(1000);
await page.locator('.note-grid > *').first().click({ force: true });
const t0 = Date.now();
for (let i = 0; i < 24; i++) {
  await sleep(500);
  const n = await page.evaluate(() => document.querySelectorAll('.kc > div').length);
  const picks = await page.locator('.kc-pick').count();
  const y = await page.evaluate(() => Math.round(window.scrollY));
  console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', '칸', n, '버튼', picks, '스크롤', y);
  if (picks) break;
}
await page.locator('.kc-pick').first().click();
const t1 = Date.now();
for (let i = 0; i < 12; i++) {
  await sleep(500);
  const n = await page.evaluate(() => document.querySelectorAll('.kc > div').length);
  console.log('누른 뒤', ((Date.now() - t1) / 1000).toFixed(1) + 's', '칸', n, '버튼', await page.locator('.kc-pick').count());
}
await b.close();
