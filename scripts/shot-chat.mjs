// 까치 대화형 결과: 390x844 로 첫날을 밟고(답 누르기), 저장된 답을 하루 앞으로 옮겨 둘째 날도 본다.
//   node scripts/shot-chat.mjs <폴더>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'shots';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
const chat = () => page.evaluate(() => document.querySelector('.kc')?.innerText ?? '(대화 없음)');
// 질문이 나올 때까지 기다렸다가 첫 번째 답을 누른다. 대화가 끝나면 멈춘다
async function answerAll(tag) {
  // 말풍선 속도가 길이에 따라 달라서, 버튼이 뜰 때까지 기다렸다 누른다. 대화가 끝나면(아래 내용이 열리면) 멈춘다
  let q = 0;
  for (let n = 0; n < 80; n++) {
    await sleep(800);
    if (await page.locator('.kk-more').count()) break;
    const picks = page.locator('.kc-pick').filter({ hasNotText: /이제 됐어|직접 물어볼래|2번 더 물어보기/ });
    if (!(await picks.count())) {
      const done = page.locator('.kc-pick', { hasText: '이제 됐어' });
      if (await done.count()) await done.first().click();
      continue;
    }
    await page.screenshot({ path: `${out}/${tag}-q${q++}.png` });
    await picks.first().click();
  }
  await sleep(1500);
}
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(800);
await page.getByRole('button', { name: /연애/ }).first().click(); await sleep(600);
await page.getByRole('button', { name: /썸을 타는/ }).first().click(); await sleep(1500);
await page.locator('.note-grid > *').first().click({ force: true }); await sleep(6000);
await answerAll('d1');
console.log('===== 첫날 =====\n' + (await chat()));
console.log('아래 내용 열림:', await page.locator('.kk-more').count() > 0);
// 하루 지난 것처럼: 대화 기록에 든 날짜를 전부 하루씩 앞으로 당긴다
const shift = () => page.evaluate(() => {
  const back = (k) => { const d = new Date(`${k}T12:00:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fix = (x) => x.replace(/\d{4}-\d{2}-\d{2}/g, back);
  const rows = Object.keys(localStorage).filter((k) => k.startsWith('tomorrowNoteTalk:')).map((k) => [k, localStorage.getItem(k)]);
  for (const [k] of rows) localStorage.removeItem(k);
  for (const [k, v] of rows) localStorage.setItem(fix(k), fix(v));
});
for (const day of [2, 3]) {
  await shift();
  await page.goto('http://localhost:5173/'); await sleep(1500);
  await page.getByRole('button', { name: /이어 보기|다시 보기/ }).first().click(); await sleep(2000);
  await answerAll(`d${day}`);
  console.log(`
===== ${day}일째 =====
` + (await chat()));
}
await b.close();
