import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('이윤섭'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '남자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await page.locator('.concern-row').nth(4).click(); await sleep(500);
if (await page.locator('.opt-row').count()) { await page.locator('.opt-row').nth(0).click(); await sleep(1000); }
await page.locator('.note-grid > *').first().click({ force: true });
await page.locator('.kc-note__q').waitFor({ timeout: 20000 }); await sleep(1500);
await page.locator('.kc-note').screenshot({ path: 'shots/bub-note.png' });
for (let n = 0; n < 30; n++) { await sleep(700); const l = await page.locator('.kc-pick').allInnerTexts(); if (l.includes('직접 물어볼래')) break; if (l.length) await page.locator('.kc-pick').first().click(); }
await sleep(1200);
const bubs = page.locator('.kc-bub');
await bubs.nth(await bubs.count() - 1).scrollIntoViewIfNeeded();
await page.screenshot({ path: 'shots/bub-chat.png' });
console.log(await page.evaluate(() => document.querySelector('.kc-note')?.innerText.split('왜 그런가요')[1]?.split('오늘 할 일')[0]));
await b.close();
