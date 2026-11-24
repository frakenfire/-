#!/usr/bin/env node
// 결과 화면 카드를 하나씩 찍는다(375 폰 크기, 2배). 카드 문구를 사장님께 보여 줄 때 쓴다.
//   node scripts/shots-cards.mjs <출력폴더>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/'); await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click(); await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(800);
await page.getByRole('button', { name: /연애/ }).first().click(); await sleep(600);
await page.getByRole('button', { name: /썸을 타는/ }).first().click(); await sleep(1200);
await page.locator('.note-grid > *').first().click({ force: true }); await sleep(8000);
// 위에 붙는 탭이 카드를 가리지 않게 sticky 를 풀고 찍는다
await page.addStyleTag({ content: '.rn-tabs{position:static!important}' });
for (const [sel, name] of [['.rn-hero', 'hero'], ['.rn-note', 'note'], ['#rn-sec-today', 'today'], ['#rn-sec-do', 'do'], ['#rn-sec-me', 'me'], ['#rn-sec-luck', 'compat'], ['#rn-sec-tmr', 'tmr'], ['.rn-fb', 'feedback']]) {
  const el = page.locator(sel).first();
  if (!(await el.count())) continue;
  await el.scrollIntoViewIfNeeded(); await sleep(300);
  await el.screenshot({ path: `${out}/card-${name}.png` });
}
await b.close();
console.log('done');
