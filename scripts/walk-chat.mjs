// 까치 대화를 실제로 눌러 가며 이틀치를 걷는다. 고민 6개 x (첫 버튼 / 마지막 버튼) 두 길.
//   node scripts/walk-chat.mjs <출력.txt>
//   첫날: 쪽지 → 맞히기/질문 → 오늘 정하기 → 이제 됐어 / 다음 날(날짜를 하루 당겨): 어제 어땠어 → 하나만 여쭤볼게요 → 오늘 정하기 → 이제 됐어
//   AI 질문은 묻지 않는다(따로 test-ai.mjs). 나온 대화 글을 그대로 모아 사람이 읽는다.
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const out = process.argv[2] || 'walk.txt';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
// AI 원가 재기(12-03): 서버가 돌려주는 토큰 수를 모은다
const tok = { calls: 0, in: 0, cached: 0, out: 0, req: 0 };
page.on('response', async (r) => { if (!/todaynote-ai/.test(r.url()) || r.request().method() !== 'POST') return; try { const j = await r.json(); if (j.u) { if (j.u.why) console.log('다시 쓴 이유:', j.u.why); tok.req++; tok.calls += j.u.calls; tok.in += j.u.in; tok.cached += j.u.cached ?? 0; tok.out += j.u.out; } } catch { /* 무시 */ } });
const text = async () => (await page.evaluate(() => document.querySelector('.kc')?.innerText ?? '')).replace(/\n{2,}/g, '\n');
const labels = () => page.locator('.kc-pick').allInnerTexts();
const log = [];

async function talk(pickLast) {
  for (let n = 0; n < 40; n++) {
    await sleep(1500);
    const l = (await labels()).map((x) => x.trim());
    if (!l.length) { if (await page.locator('.kk-more').count()) break; continue; }
    if (/아래 질문을 누르면 까치가 답해요/.test(await text()) && l.includes('이제 됐어')) { await page.locator('.kc-pick', { hasText: '이제 됐어' }).first().click(); await sleep(1500); break; }
    const c = pickLast ? l[l.length - 1] : l[0];
    await page.locator('.kc-pick').filter({ hasText: c }).first().click();
  }
  const t = await text();
  return t.slice(t.indexOf('행운의 아이템'));
}
async function open(ci, oi) {
  await page.locator('.concern-row').nth(ci).click(); await sleep(500);
  const o = page.locator('.opt-row').nth(oi < 0 ? (await page.locator('.opt-row').count()) - 1 : oi);
  const on = (await o.innerText()).split('\n')[0];
  await o.click(); await sleep(1000);
  await page.locator('.note-grid > *').first().click({ force: true });
  await page.locator('.kc-note__q').waitFor({ timeout: 20000 });
  return on;
}

// PAIRS="2:2,2:3" 처럼 주면 그 고민:상황만 걷는다(상황 순번은 0부터). 없으면 고민마다 첫·마지막 상황
const PAIRS = process.env.PAIRS ? process.env.PAIRS.split(',').map((x) => x.split(':').map(Number)) : null;
for (const pickLast of PAIRS ? [!process.env.FIRST] : [true, false]) {
  for (let ci = 0; ci < 6; ci++) {
   for (const forced of PAIRS ? PAIRS.filter(([c]) => c === ci).map(([, o]) => o) : [null]) {
    await page.goto('http://localhost:5173/');
    await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
    await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
    await page.getByPlaceholder('한글 이름').fill('김토스');
    await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click();
    await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
    await page.getByRole('button', { name: '여자' }).first().click();
    await page.locator('button.btn--primary').click(); await sleep(700);
    const cn = (await page.locator('.concern-row').nth(ci).innerText()).split('\n')[0];
    const oi = forced ?? (pickLast ? -1 : 0);
    const on = await open(ci, oi);
    const d1 = await talk(pickLast);
    // 하루 당기기
    await page.evaluate(() => {
      const back = (k) => { const d = new Date(`${k}T12:00:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      const fix = (x) => x.replace(/\d{4}-\d{2}-\d{2}/g, back);
      const rows = Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]);
      for (const [k] of rows) localStorage.removeItem(k);
      for (const [k, v] of rows) localStorage.setItem(fix(k), fix(v));
    });
    await page.goto('http://localhost:5173/'); await sleep(1500);
    await page.getByRole('button', { name: /쪽지 열기|다른 고민도 보기/ }).first().click(); await sleep(800);
    if (await page.getByRole('button', { name: /정보로 볼게요/ }).count()) { await page.getByRole('button', { name: /정보로 볼게요/ }).first().click(); await sleep(800); }
    await open(ci, oi);
    const d2 = await talk(pickLast);
    log.push(`\n===== ${cn} / ${on} / ${pickLast ? '마지막 버튼' : '첫 버튼'}\n--- 첫날\n${d1}\n--- 다음 날\n${d2}`);
    console.log('끝', cn, on, pickLast ? 'last' : 'first');
   }
  }
}
writeFileSync(out, log.join('\n'));
console.log('AI 원가', JSON.stringify(tok));
await b.close();
