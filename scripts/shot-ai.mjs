// 실제 AI 켜진 상태에서 고민마다 끝까지 가며 화면을 찍고, 까치 말을 모아 둔다.
//   node scripts/shot-ai.mjs <out폴더>
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2] ?? 'shots/ai';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
const labels = () => page.locator('.kc-pick').allInnerTexts();
const CASES = [[0, 0, '일-이직'], [1, 1, '돈-새는돈'], [2, 1, '연애-썸'], [3, 1, '사람-친구']];
const report = [];
for (const [ci, oi, name] of CASES) {
  await page.goto('http://localhost:5173/');
  await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
  await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
  await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
  await page.getByRole('button', { name: '여자' }).first().click();
  await page.locator('button.btn--primary').click(); await sleep(700);
  if (ci === 0) await page.screenshot({ path: `${out}/0-고민고르기.png` });
  await page.locator('.concern-row').nth(ci).click(); await sleep(500);
  await page.locator('.opt-row').nth(oi).click(); await sleep(1000);
  await page.locator('.note-grid > *').first().click({ force: true });
  await page.locator('.kc-note__q').waitFor({ timeout: 20000 }); await sleep(1500);
  await page.screenshot({ path: `${out}/${name}-1쪽지.png` });
  // 질문 단계까지
  for (let n = 0; n < 40; n++) {
    await sleep(700);
    const l = await labels();
    if (l.length && /아래 질문을 누르면 까치가 답해요/.test(await page.evaluate(() => document.querySelector('.kc')?.innerText ?? ''))) break;
    if (l.length) await page.locator('.kc-pick').first().click();
  }
  // 칩 두 개 + 직접 질문 하나
  for (let k = 0; k < 2; k++) {
    const c = (await labels()).find((x) => !/이제 됐어|2번 더/.test(x));
    if (!c) break;
    await page.locator('.kc-pick', { hasText: c }).first().click();
    await page.locator('.kc-pick', { hasText: /이제 됐어/ }).first().waitFor({ timeout: 30000 });
  }
  if ((await labels()).includes('직접 물어볼래')) {
    await page.locator('.kc-pick', { hasText: '직접 물어볼래' }).click();
    await page.locator('.kc-ask__in').fill('이번 주 안에 좋아질까?'); await sleep(800); await page.screenshot({ path: `${out}/${name}-2입력칸.png` });
    await page.locator('.kc-ask__in').fill('이번 주 안에 좋아질까?');
    await page.locator('.kc-pick', { hasText: '보내기' }).click();
    await page.locator('.kc-pick').first().waitFor({ timeout: 30000 });
  }
  await sleep(800);
  await page.screenshot({ path: `${out}/${name}-3한도.png` });
  // 끝까지
  for (let n = 0; n < 40; n++) {
    await sleep(800);
    if (await page.locator('.kk-more').count()) break;
    const l = await labels();
    if (l.includes('이제 됐어')) { await page.locator('.kc-pick', { hasText: '이제 됐어' }).first().click(); continue; }
    const p = page.locator('.kc-pick').filter({ hasNotText: /직접 물어볼래|2번 더 물어보기/ });
    if (await p.count()) await p.first().click();
  }
  await sleep(1000);
  await page.screenshot({ path: `${out}/${name}-4끝.png`, fullPage: true });
  const t = await page.evaluate(() => document.querySelector('.kc')?.innerText ?? '');
  report.push(`##### ${name}\n${t}`);
}
writeFileSync(`${out}/chat.txt`, report.join('\n\n'));
console.log('오류', errs.length, errs.join(' | '));
await b.close();
