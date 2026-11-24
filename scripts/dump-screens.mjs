// 고민 6개 x 상황별로 결과 화면 끝까지(까치 대화 답하고, 접힌 것 다 펼쳐서) 보이는 글을 전부 뽑는다.
//   node scripts/dump-screens.mjs <출력.txt> [all]   all 이면 상황 전부, 아니면 고민마다 첫 상황만
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const out = process.argv[2] || 'screens.txt';
const every = process.argv[3] === 'all';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
const text = () => page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n'));
const log = [];
const dump = async (name) => log.push(`\n===== ${name}\n` + (await text()));
async function finishChat() {
  for (let n = 0; n < 40; n++) {
    await sleep(800);
    if (await page.locator('.kk-more').count()) break;
    const picks = page.locator('.kc-pick');
    if (await picks.count()) { await picks.first().click(); await sleep(300); }
  }
  await sleep(800);
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  for (const t of await page.locator('button[aria-expanded="false"]').all()) await t.click().catch(() => {});
  await sleep(500);
}
async function enter(tag) {
  await page.goto('http://localhost:5173/');
  await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
  if (tag) await dump('home-new');
  await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(600);
  if (tag) await dump('birth');
  await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
  await page.getByRole('button', { name: '여자' }).first().click();
  await page.locator('button.btn--primary').click(); await sleep(800);
  if (tag) await dump('concern');
}
const concerns = [];
for (let ci = 0; ci < 6; ci++) {
  const nOpt = every ? 4 : 1;
  for (let oi = 0; oi < nOpt; oi++) {
    await enter(ci === 0 && oi === 0);
    const c = page.locator('.concern-row').nth(ci);
    const cn = (await c.innerText()).split(/\n/)[0];
    await c.click(); await sleep(600);
    if (oi === 0) await dump(`ask-${cn}`);
    const o = page.locator('.opt-row').nth(oi);
    if (!(await o.count())) continue;
    const label = (await o.innerText()).split(/\n/)[0];
    await o.click(); await sleep(1200);
    if (ci === 0 && oi === 0) await dump('pick');
    await page.locator('.note-grid > *').first().click({ force: true }); await sleep(6000);
    await finishChat();
    await dump(`result-${cn}-${label}`);
  }
}
await page.goto('http://localhost:5173/'); await sleep(1500);
await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
await dump('home-returning');
writeFileSync(out, log.join('\n'));
console.log('done', log.length, concerns.length);
await b.close();
