// 대화 끝에 까치가 알림을 묻는지 걸어 본다(12-02). node scripts/walk-noti.mjs [stop]
//   인자 없으면 '이제 됐어' 까지, stop 이면 첫 질문에서 '오늘은 그만할래'. 끝에 '응, 알려 줘' 를 누른다.
import { chromium } from 'playwright-core';
const stopMode = process.argv[2] === 'stop';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await page.route(/script\.google\.com/, (r) => r.abort());
const sleep = (ms) => page.waitForTimeout(ms);
const text = async () => (await page.evaluate(() => document.querySelector('.kc')?.innerText ?? '')).replace(/\n{2,}/g, '\n');
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click();
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await page.locator('.concern-row').nth(1).click(); await sleep(500);
await page.locator('.opt-row').first().click(); await sleep(1000);
await page.locator('.note-grid > *').first().click({ force: true });
await page.locator('.kc-note__q').waitFor({ timeout: 20000 });
for (let n = 0; n < 40; n++) {
  await sleep(1500);
  if (stopMode && await page.locator('.kc-stop').count()) { await page.locator('.kc-stop').first().click(); stopMode && (await sleep(500)); }
  const l = (await page.locator('.kc-pick').allInnerTexts()).map((x) => x.trim());
  if (l.includes('응, 알려 줘')) break;
  if (!l.length) continue;
  const c = l.includes('이제 됐어') && /아래에서 골라 보세요/.test(await text()) ? '이제 됐어' : l[l.length - 1];
  await page.locator('.kc-pick').filter({ hasText: c }).first().click();
}
const t = await text();
console.log(t.slice(-500));
await page.locator('.kc-pick', { hasText: '응, 알려 줘' }).click(); await sleep(3500);
const t2 = await text();
console.log('--- 누른 뒤\n' + t2.slice(-200));
console.log('알림 버튼 남음:', await page.locator('.tmr__btn').count());
await page.screenshot({ path: process.env.SHOT ?? 'walk-noti.png', fullPage: false });
await b.close();
