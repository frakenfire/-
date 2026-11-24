// 결과 화면 390x844: 첫 화면, 전체 한 장, 높이. 쪽지 고르기 화면도 한 장.
//   node scripts/shot-result390.mjs <폴더>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'shots';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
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
await page.screenshot({ path: `${out}/pick.png` });
await page.locator('.note-grid > *').first().click({ force: true }); await sleep(8000);
await page.screenshot({ path: `${out}/result-first.png` });
const h = await page.evaluate(() => document.documentElement.scrollHeight);
await page.screenshot({ path: `${out}/result-full.png`, fullPage: true });
console.log('결과 화면 높이(접힌 상태)', h);
await b.close();
