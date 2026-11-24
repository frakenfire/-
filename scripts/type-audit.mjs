// 결과 화면 글자 크기 점검: 클래스마다 크기, 굵기, 색을 뽑아 크기 순으로 보여 준다.
//   node scripts/type-audit.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear());
await page.reload(); await sleep(1200);
await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(800);
await page.getByRole('button', { name: /연애/ }).first().click(); await sleep(600);
await page.getByRole('button', { name: /썸을 타는/ }).first().click(); await sleep(1200);
await page.locator('.note-grid > *').first().click({ force: true }); await sleep(8000);
const rows = await page.evaluate(() => {
  const out = {};
  for (const el of document.querySelectorAll('.app__body *')) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const cs = getComputedStyle(el);
    const key = `${cs.fontSize}/${cs.lineHeight} ${cs.fontWeight}`;
    const cls = (el.className && typeof el.className === 'string' ? el.className.split(' ')[0] : el.tagName.toLowerCase());
    (out[key] ??= new Set()).add(cls);
  }
  return Object.entries(out).map(([k, v]) => [k, [...v].join(' ')]);
});
rows.sort((a, b) => parseFloat(b[0]) - parseFloat(a[0]));
for (const [k, v] of rows) console.log(k.padEnd(18), v);
await b.close();
