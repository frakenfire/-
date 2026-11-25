// '오늘은 그만할래' 시험: 쪽지 아래 첫 질문 하나만 묻고 그만하기를 누른다. 대화가 인사로 끝나고 아래 내용이 열리는지 본다.
//   node scripts/shot-stop.mjs <폴더>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'shots-stop';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(800);
await page.locator('.concern-row').nth(0).click(); await sleep(600);
await page.locator('.opt-row').nth(0).click(); await sleep(1200);
await page.locator('.note-grid > *').first().click({ force: true }); await sleep(6000);
await page.locator('.kc-pick').first().waitFor(); await page.locator('.kc-pick').first().click(); await sleep(3000);
await page.locator('.kc-stop').first().click(); await sleep(4000);
console.log(await page.evaluate(() => document.querySelector('.kc')?.innerText.split('\n').slice(-8).join('\n')));
console.log('남은 버튼', await page.locator('.kc-pick').count(), '아래 내용 열림', await page.locator('.kk-more').count() > 0);
await page.screenshot({ path: `${out}/stop.png` });
await b.close();
