// 처음 온 사람과 다시 온 사람의 여정을 화면마다 통째로(풀 페이지) 찍는다. 여정 점검용.
//   node scripts/shot-journey.mjs <폴더>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'shots-journey';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
const shot = (name, full = true) => page.screenshot({ path: `${out}/${name}.png`, fullPage: full });
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
await shot('01-home-new');
await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(700);
await shot('02-birth');
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.getByLabel('생년월일', { exact: true }).fill('19950101'); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(800);
await shot('03-concern');
await page.locator('.concern-row').nth(2).click(); await sleep(600);
await shot('04-option');
await page.locator('.opt-row').nth(1).click(); await sleep(1200);
await shot('05-pick');
await page.locator('.note-grid > *').first().click({ force: true }); await sleep(1500);
await shot('06-reveal', false);
await page.locator('.kc-pick').first().waitFor({ timeout: 20000 });
await shot('07-result-start');
for (let n = 0; n < 40; n++) {
  await sleep(700);
  if (await page.getByText('오늘의 운세는 어땠나요?').count()) break;
  const p = page.locator('.kc-pick').filter({ hasNotText: /오늘은 여기까지 할게요|직접 물어볼래|2번 더 물어보기/ });
  if (await p.count()) await p.first().click(); else if (await page.locator('.kc-pick', { hasText: '오늘은 여기까지 할게요' }).count()) await page.locator('.kc-pick', { hasText: '오늘은 여기까지 할게요' }).first().click();
}
await sleep(2500);
await shot('08-result-end');
await page.goto('http://localhost:5173/'); await sleep(1500);
await shot('09-home-returning');
await page.getByRole('button', { name: /다른 고민도 보기/ }).first().click(); await sleep(800);
await shot('10-new-note-sheet', false);
await b.close();
