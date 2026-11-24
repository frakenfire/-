#!/usr/bin/env node
// 결과 화면을 폰 한 화면씩(375x812) 내려가며 찍는다. 아래 고정 버튼이 카드를 가리지 않게 fullPage 대신.
//   node scripts/shots-result.mjs <출력폴더>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
const sleep = (ms) => page.waitForTimeout(ms);

await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear());
await page.reload();
await sleep(1500);
await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click();
await sleep(800);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click();
await sleep(1000);
await page.getByRole('button', { name: /연애/ }).first().click();
await sleep(800);
await page.getByRole('button', { name: /썸을 타는/ }).first().click();
await sleep(1500);
await page.locator('.note-grid > *').first().click({ force: true });
await sleep(8000);

const total = await page.evaluate(() => document.documentElement.scrollHeight);
const step = 640; // 한 화면에서 아래 고정 버튼 높이만큼 겹쳐 찍는다
for (let y = 0, i = 1; y < total; y += step, i++) {
  await page.evaluate((v) => window.scrollTo(0, v), y);
  await sleep(500);
  await page.screenshot({ path: `${out}/r${String(i).padStart(2, '0')}.png` });
}
await browser.close();
console.log('done', Math.ceil(total / step));
