// 하루 건너뛰고 와도 지난번에 정한 일을 묻는지, '내일은 어때?' 가 있는지 본다.
//   node scripts/test-skip.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
let fails = 0;
const check = (ok, msg) => { console.log(ok ? '  통과' : '  실패', msg); if (!ok) fails++; };
// 12-09: 다음 날 첫 대화에서 오늘 쪽지 다음에 지난번 정한 일이 어땠는지 먼저 묻는다. 그 줄을 적어 두고 답한다
let followLine = '(없음)';
const answerFollow = async () => {
  const f = page.locator('.kc--next .kc-pick', { hasText: '별로였어' });
  if (!(await f.count())) return;
  const t = await page.locator('.kc--next').first().innerText();
  followLine = t.split('\n').filter((l) => /이야기에서 .+ 했죠\.$/.test(l))[0] ?? followLine;
  await f.first().click(); await page.waitForTimeout(900);
};
const goTalk = async () => { await answerFollow(); const g = page.locator('.kc--next .kc-pick', { hasText: '고민 이야기할래' }); await g.first().waitFor({ timeout: 8000 }).catch(() => {}); if (await g.count()) { await g.first().click(); await page.waitForTimeout(900); } };
async function open(ci, oi) {
  await page.locator('.concern-row, .kc--next .kc-pick').first().waitFor({ timeout: 40000 });
  if (await page.locator('.concern-row').count()) {
    await page.locator('.concern-row').nth(ci).click(); await sleep(500);
    await page.locator('.opt-row').nth(oi).click(); await sleep(1000);
    // 오늘 이미 뽑았으면 쪽지 고르기 없이 바로 펼친다(12-07)
    if (await page.locator('.note-grid > *').count()) await page.locator('.note-grid > *').first().click({ force: true });
  } else {
    // 첫 입구(12-07): 까치가 쪽지를 물어 오고, 대화에서 분야와 상황을 고른다
    await page.locator('.kc--next .kc-pick').first().waitFor({ timeout: 40000 });
    await goTalk();
    await page.locator('.kc--next .kc-pick').nth(ci).click(); await sleep(1200);
    await page.locator('.kc--next .kc-pick').nth(oi).click();
  }
  await page.locator('.kc:not(.kc--past) .kc-note__q').waitFor({ timeout: 30000 });
}
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.getByLabel('생년월일', { exact: true }).fill('19950101'); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await open(2, 1);
let sawTomorrow = false;
for (let n = 0; n < 60; n++) {
  await sleep(800);
  if (await page.locator('.kk-more').count()) break;
  const labels = await page.locator('.kc:not(.kc--past) .kc-pick').allInnerTexts();
  if (labels.includes('내일은 어때?')) { sawTomorrow = true; await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: '내일은 어때?' }).click(); continue; }
  const p = page.locator('.kc:not(.kc--past) .kc-pick').filter({ hasNotText: /오늘은 여기까지 할게요|직접 물어볼래|2번 더 물어보기/ });
  if (await p.count()) await p.first().click(); else if (await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: '오늘은 여기까지 할게요' }).count()) await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: '오늘은 여기까지 할게요' }).first().click();
}
check(sawTomorrow, "'내일은 어때?' 질문이 나온다");
check(/내일[^\n]{0,30}\d+점/.test(await page.evaluate(() => document.querySelector('.kc:not(.kc--past)')?.innerText ?? '')), '내일 점수를 말해 준다');
// 이틀 앞으로(하루 건너뛰기)
await page.evaluate(() => {
  const back = (k) => { const d = new Date(`${k}T12:00:00`); d.setDate(d.getDate() - 2); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fix = (x) => x.replace(/\d{4}-\d{2}-\d{2}/g, back);
  for (const store of [localStorage]) {
    const rows = Object.keys(store).map((k) => [k, store.getItem(k)]);
    for (const [k] of rows) store.removeItem(k);
    for (const [k, v] of rows) store.setItem(fix(k), fix(v));
  }
});
await page.goto('http://localhost:5173/'); await sleep(1500);
await page.getByRole('button', { name: /쪽지 열기|오늘 대화 이어가기/ }).first().click(); await sleep(800);
if (await page.getByRole('button', { name: /정보로 볼게요/ }).count()) { await page.getByRole('button', { name: /정보로 볼게요/ }).first().click(); await sleep(800); }
await open(2, 1);
await page.locator('.kc:not(.kc--past) .kc-pick').first().waitFor({ timeout: 20000 });
const t = await page.evaluate(() => document.querySelector('.kc:not(.kc--past)')?.innerText ?? '');
const line = t.split('\n').find((l) => /해 보니 어땠어요/.test(l)) ?? '(없음)';
check(/^(어제|지난번|\d+월 \d+일에) .+ 한 거, 해 보니 어땠어요\?$/.test(line) || /^(어제|\d+월 \d+일에) .+ 이야기에서 .+ 했죠\.$/.test(followLine), `건너뛰고 와도 지난번 정한 일을 묻는다: ${line === '(없음)' ? followLine : line}`);
// 같은 고민인데 상황을 바꿔 골라도 지난번 정한 일을 잇는다(11-30, 주말 작업에서 찾음)
// 같은 날 같은 분야는 홈에서 그 대화를 다시 연다(12-07). 상황만 다른 경우를 보려고 오늘 뽑은 기록을 지우고 처음 입구로 간다
await page.evaluate(() => localStorage.removeItem('tomorrowNoteTodayDraw'));
await page.goto('http://localhost:5173/'); await sleep(1500);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(800);
if (await page.getByRole('button', { name: /정보로 볼게요/ }).count()) { await page.getByRole('button', { name: /정보로 볼게요/ }).first().click(); await sleep(800); }
await open(2, 2);
await page.locator('.kc:not(.kc--past) .kc-pick').first().waitFor({ timeout: 20000 });
const t2 = await page.evaluate(() => document.querySelector('.kc:not(.kc--past)')?.innerText ?? '');
const line2 = t2.split('\n').find((l) => /해 보니 어땠어요/.test(l)) ?? '(없음)';
// 12-03 사장님 결정: 지난 이야기는 같은 고민+같은 상황일 때만 잇는다
check(line2 === '(없음)', `상황이 다르면 지난번 정한 일을 잇지 않는다: ${line2}`);
console.log(fails ? `실패 ${fails}개` : '모두 통과');
await b.close();
process.exit(fails ? 1 : 0);
