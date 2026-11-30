// 스토어 미리보기용 화면 캡처(11-26 새 화면) — 개발 서버(localhost:5173)를 폰 크기로 열어 흐름대로 찍는다.
//   node scripts/store-shots.mjs <출력폴더>   (4번은 실제 AI 답을 받는다)
// 합성(문구 얹기)은 scripts/store-compose.py
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'store-shots';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
// 개발 도구 'AIT' 떠 있는 버튼은 #root 밖에 붙으니 찍기 전에 숨긴다
const shot = async (n) => {
  await page.evaluate(() => document.querySelectorAll('body > :not(#root):not(script)').forEach((e) => { e.style.display = 'none'; }));
  await page.screenshot({ path: `${out}/${n}.png` });
};
const labels = () => page.locator('.kc-pick').allInnerTexts();

await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(3000);
await shot('1-home');

await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click();
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(1200);
await shot('2-concern');

await page.locator('.concern-row').nth(2).click(); await sleep(600);
await page.locator('.opt-row').nth(1).click(); await sleep(1200);
await page.locator('.note-grid > *').first().click({ force: true });
await page.locator('.kc-note__q').waitFor({ timeout: 20000 }); await sleep(2500);
await page.evaluate(() => window.scrollTo(0, 0)); await sleep(400);
await shot('3-note');

// 질문 단계까지 가서 까치가 제안한 질문 하나를 실제 AI 로 묻는다
for (let n = 0; n < 40; n++) {
  await sleep(700);
  const l = await labels();
  if (l.length && /아래 질문을 누르면 까치가 답해요/.test(await page.evaluate(() => document.querySelector('.kc')?.innerText ?? ''))) break;
  if (l.length) await page.locator('.kc-pick').first().click();
}
const c = (await labels()).find((x) => !/이제 됐어|2번 더/.test(x));
await page.locator('.kc-pick', { hasText: c }).first().click();
await page.locator('.kc-pick', { hasText: /이제 됐어/ }).first().waitFor({ timeout: 30000 });
await sleep(1500);
// 까치의 '궁금한 거 있어요?' 말풍선부터 보이게(위에 잘린 말풍선이 안 걸리게)
await page.locator('.kc-row', { hasText: '궁금한' }).last().evaluate((e) => {
  document.querySelectorAll('.kc-row, .kc-note, .kc-picks').forEach((p) => {
    if (p.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) p.style.visibility = 'hidden';
  });
  e.scrollIntoView({ block: 'start' });
});
await page.evaluate(() => window.scrollBy(0, -40)); await sleep(500);
await shot('4-ai');

for (let n = 0; n < 40; n++) {
  await sleep(700);
  if (await page.locator('.kk-more').count()) break;
  const l = await labels();
  if (l.includes('이제 됐어')) await page.locator('.kc-pick', { hasText: '이제 됐어' }).first().click();
  else if (l.length) await page.locator('.kc-pick').filter({ hasNotText: /직접 물어볼래|2번 더 물어보기/ }).first().click();
}
await sleep(1500);
await page.goto('http://localhost:5173/'); await sleep(3000);
await shot('5-home-done');
await b.close();
console.log('done');
