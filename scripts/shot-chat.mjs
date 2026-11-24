// 까치 대화형 결과: 390x844 로 흐름을 밟고, 버튼을 눌러 본 뒤 화면을 이어 찍는다.
//   node scripts/shot-chat.mjs <폴더>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'shots';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
await page.getByRole('button', { name: /운세 보기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(800);
await page.getByRole('button', { name: /연애/ }).first().click(); await sleep(600);
await page.getByRole('button', { name: /썸을 타는/ }).first().click(); await sleep(1500);
await page.locator('.note-grid > *').first().click({ force: true }); await sleep(8000);
await page.screenshot({ path: `${out}/c1.png` });
await page.getByRole('button', { name: '맞아' }).click().catch(() => {}); await sleep(500);
const picks = page.locator('.kc-pick'); if (await picks.count()) { await picks.first().click(); await sleep(500); }
const txt = await page.evaluate(() => document.querySelector('.kc')?.innerText ?? '(대화 없음)');
console.log(txt);
const H = await page.evaluate(() => document.querySelector('.kc').getBoundingClientRect().bottom + window.scrollY);
for (let y = 600, i = 2; y < H; y += 640, i++) { await page.evaluate((v) => window.scrollTo(0, v), y); await sleep(400); await page.screenshot({ path: `${out}/c${i}.png` }); }
await b.close();
