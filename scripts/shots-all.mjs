#!/usr/bin/env node
// 리뉴얼 전후 비교용: 개발 서버(5173)를 폰 크기(375)로 열어 모든 화면을 통째로 찍는다.
//   node scripts/shots-all.mjs <출력폴더>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
const sleep = (ms) => page.waitForTimeout(ms);
const click = (text) => page.getByRole('button', { name: text }).first().click();
const shot = (name) => page.screenshot({ path: `${out}/${name}.png`, fullPage: true });

await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear());
await page.reload();
await sleep(1500);
await shot('1-home');

await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click();
await sleep(800);
await shot('2-birth');
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await click('여자');
await page.locator('button.btn--primary').click();
await sleep(1000);
await shot('3-concern');

await page.getByRole('button', { name: /연애/ }).first().click();
await sleep(800);
await shot('4-concern-ask');
await page.getByRole('button', { name: /썸을 타는/ }).first().click();
await sleep(1500);
await shot('5-pick');

await page.locator('.note-grid > *').first().click({ force: true });
await sleep(8000);
await page.evaluate(() => window.scrollTo(0, 0));
await shot('6-result');
const checks = page.locator('.rn-check');
if (await checks.count()) { await checks.nth(0).click(); await checks.nth(2).click(); await sleep(400); await checks.nth(0).scrollIntoViewIfNeeded(); await page.screenshot({ path: out + '/6b-checked.png' }); }

await page.getByRole('button', { name: '궁합', exact: true }).click(); await sleep(1200); await page.screenshot({ path: out + '/6c-tab.png' });
await page.goto('http://localhost:5173/');
await sleep(1500);
await shot('7-home-returning');
const compat = page.getByRole('button', { name: /궁합/ }).first();
if (await compat.count()) {
  await compat.click(); await sleep(1200); await shot('8-compat');
  await page.locator('.compat-pick').nth(1).click(); await sleep(800); await shot('8b-compat-pick');
  await page.locator('.zodiac-chip', { hasText: '토끼띠' }).click(); await sleep(800); await shot('8c-compat-ready');
}

await browser.close();
console.log('done');
