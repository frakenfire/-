// 웹뷰가 애니메이션을 멈춘 상태(광고·화면 가림)에서도 화면이 보이는지: 모든 애니메이션을 첫 프레임에 세우고 흐름을 끝까지 간다.
//   node scripts/check-paused.mjs <출력폴더>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? 'shots/paused';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await page.addInitScript(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style');
    s.textContent = '*, *::before, *::after { animation-play-state: paused !important; }';
    document.head.appendChild(s);
  });
});
const sleep = (ms) => page.waitForTimeout(ms);
// 보여야 할 글자가 투명(opacity 0)인 요소 수
const hidden = () => page.evaluate(() => [...document.querySelectorAll('#root *')].filter((e) => e.childElementCount === 0 && e.textContent.trim() && getComputedStyle(e).visibility !== 'hidden' && (() => { for (let x = e; x; x = x.parentElement) if (+getComputedStyle(x).opacity === 0) return true; return false; })()).map((e) => e.textContent.trim().slice(0, 20)));
const bad = [];
const check = async (name) => { const h = await hidden(); if (h.length) bad.push(`${name}: ${h.length}개 ${h.slice(0, 3).join(' / ')}`); await page.screenshot({ path: `${out}/${name}.png` }); };

await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1500);
await check('1-home');
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click();
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(900);
await check('2-concern');
await page.locator('.concern-row').nth(2).click(); await sleep(600);
await page.locator('.opt-row').nth(1).click(); await sleep(1200);
await page.locator('.note-grid > *').first().click({ force: true });
await page.locator('.kc-note__q').waitFor({ timeout: 20000 }); await sleep(3000);
await check('3-note');
for (let n = 0; n < 40; n++) {
  await sleep(700);
  if (await page.locator('.kk-more').count()) break;
  const l = await page.locator('.kc-pick').allInnerTexts();
  if (l.includes('이제 됐어')) await page.locator('.kc-pick', { hasText: '이제 됐어' }).first().click();
  else if (l.length) await page.locator('.kc-pick').filter({ hasNotText: /직접 물어볼래|2번 더 물어보기/ }).first().click();
}
await sleep(1500);
await check('4-end');
await page.goto('http://localhost:5173/'); await sleep(1500);
await check('5-home-done');
await b.close();
console.log(bad.length ? `투명하게 갇힌 글자\n${bad.join('\n')}` : '멈춘 애니메이션에서도 다 보임');
process.exit(bad.length ? 1 : 0);
