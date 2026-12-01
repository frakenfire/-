// 결과 화면 아래 접힌 칸(할 일 더 보기, 나의 사주 풀이, 자세히 보기)을 다 펼쳐 글을 뽑는다(전체 점검용).
//   node scripts/dump-folds.mjs [고민순번] [상황순번]
import { chromium } from 'playwright-core';
const [ci = 2, oi = 1] = process.argv.slice(2).map(Number);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await page.locator('.concern-row').nth(ci).click(); await sleep(500);
await page.locator('.opt-row').nth(oi).click(); await sleep(1000);
await page.locator('.note-grid > *').first().click({ force: true });
await page.locator('.kc-note__q').waitFor({ timeout: 20000 });
await page.evaluate(() => { localStorage.setItem('x', '1'); });
// 대화는 그만하기로 끝내고 아래를 연다
await page.locator('.kc-stop').first().waitFor({ timeout: 30000 }); await page.locator('.kc-stop').first().click(); await sleep(3000);
await page.locator('.kk-more').waitFor({ timeout: 20000 });
for (const d of await page.locator('details.kk-fold').all()) await d.evaluate((e) => { e.open = true; });
await sleep(800);
console.log(await page.evaluate(() => document.querySelector('.kk-more').innerText.replace(/\n{2,}/g, '\n')));
await b.close();
