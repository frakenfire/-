// 대화 중간에 나갔다가 '다시 보기' 로 돌아오면 본 데까지 바로 보이고 멈춘 질문 버튼이 곧 뜨는지 본다.
//   node scripts/shot-resume.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await page.locator('.concern-row').nth(2).click(); await sleep(500);
await page.locator('.opt-row').nth(1).click(); await sleep(1000);
await page.locator('.note-grid > *').first().click({ force: true });
await page.locator('.kc-pick').first().waitFor({ timeout: 20000 }); await page.locator('.kc-pick').first().click();
await page.locator('.kc-pick').first().waitFor({ timeout: 20000 });
const before = await page.evaluate(() => document.querySelector('.kc')?.innerText.length);
console.log('나가기 전 대화 글자 수', before);
await page.goto('http://localhost:5173/'); await sleep(1500);
await page.getByRole('button', { name: /이어 보기|다시 보기/ }).first().click();
for (let i = 0; i < 6; i++) {
  await sleep(500);
  const n = await page.evaluate(() => document.querySelector('.kc')?.innerText.length ?? 0);
  console.log(`다시 보기 ${(i + 1) * 0.5}s 글자 수`, n, '버튼', await page.locator('.kc-pick').count());
}
console.log('scrollY', await page.evaluate(() => Math.round(window.scrollY)), '/', await page.evaluate(() => document.body.scrollHeight));
await page.screenshot({ path: 'shots-journey2/resume.png' });
await b.close();
