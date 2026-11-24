// 쪽지 고르기 화면 한 장. 광고 예고가 누르기 전에 보이는지 본다.
//   node scripts/shot-pick.mjs <출력.png>
import { chromium } from 'playwright-core';
const out = process.argv[2] || 'pick.png';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear());
await page.reload(); await sleep(1200);
await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(800);
await page.getByRole('button', { name: /연애/ }).first().click(); await sleep(600);
await page.getByRole('button', { name: /썸을 타는/ }).first().click(); await sleep(1500);
console.log(await page.locator('.pick-ad').count() ? 'pick-ad 보임: ' + await page.locator('.pick-ad').innerText() : 'pick-ad 없음');
await page.screenshot({ path: out });
await b.close();
