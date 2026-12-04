// AI 답 말투만 빨리 본다: 고민 하나로 대화를 끝까지 가서 AI 질문 N번을 누르고 답을 찍는다.
//   CI=고민순번 N=질문수 node scripts/ask3.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
const text = () => page.evaluate(() => document.querySelector('.kc')?.innerText ?? '');
const labels = async () => (await page.locator('.kc-pick').allInnerTexts()).map((x) => x.trim());
await page.route(/script\.google\.com/, (r) => r.abort());
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click();
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await page.locator('.concern-row').nth(Number(process.env.CI ?? 2)).click(); await sleep(500);
await page.locator('.opt-row').first().click(); await sleep(1000);
await page.locator('.note-grid > *').first().click({ force: true });
await page.locator('.kc-note__q').waitFor({ timeout: 20000 });
for (let n = 0; n < 30 && !/아래에서 골라 보세요/.test(await text()); n++) {
  await sleep(1500);
  const l = await labels();
  if (l.length && !/아래에서 골라 보세요/.test(await text())) await page.locator('.kc-pick').nth(process.env.LAST ? l.length - 1 : 0).click();
}
for (let i = 0; i < Number(process.env.N ?? 3); i++) {
  await sleep(1500);
  const c = (await labels()).find((x) => !/이제 됐어|광고|내일은 어때/.test(x));
  if (!c) break;
  await page.locator('.kc-pick', { hasText: c }).first().click();
  await page.locator('.kc-pick').first().waitFor({ timeout: 30000 }); await sleep(800);
  const t = await text();
  console.log(`\nQ ${c}\nA ${t.slice(t.lastIndexOf(c) + c.length).split('남은 질문')[0].trim()}`);
}
await b.close();
