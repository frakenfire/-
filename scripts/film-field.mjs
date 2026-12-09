// 분야 대화로 넘어갈 때와 질문 버튼 답을 찍는다(12-09: 분야로 넘어가면 뚝 끊기고 답이 대충이다)
//   node scripts/film-field.mjs <저장 폴더>
import { chromium } from 'playwright-core';
const dir = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await page.route(/script\.google\.com/, (r) => r.abort());
const sleep = (ms) => page.waitForTimeout(ms);
const film = async (name, n, gap) => {
  const log = [];
  for (let i = 0; i < n; i++) {
    await page.screenshot({ path: `${dir}/${name}-${String(i).padStart(2, '0')}.png` });
    log.push(`${i}:${await page.evaluate(() => Math.round(scrollY))}`);
    await sleep(gap);
  }
  console.log(name, 'scrollY', log.join(' '));
};
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(2000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(800);
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.getByRole('button', { name: '여자' }).first().click();
await page.getByLabel('생년월일', { exact: true }).fill('19950101');
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.locator('button.btn--primary').click();
await page.locator('.kc--next .kc-pick').first().waitFor({ timeout: 40000 }); await sleep(800);
await page.locator('.kc--next .kc-pick', { hasText: '고민 이야기할래' }).click(); await sleep(1500);
await page.locator('.kc--next .kc-pick', { hasText: '일과 이직' }).click(); await sleep(1500);
await page.locator('.kc--next .kc-pick').first().click();
await film('go', 22, 400);
await page.locator('.kc:not(.kc--past) .kc-pick').first().waitFor({ timeout: 40000 }); await sleep(1500);
for (let round = 0; round < 12; round++) {
  const picks = await page.locator('.kc:not(.kc--past) .kc-pick').allInnerTexts();
  console.log(`\n[버튼${round}]`, picks.join(' | '));
  const q = picks.find((t) => /왜|괜찮|내일|이번 달|언제/.test(t)) ?? picks.find((t) => !/됐어|그만|광고/.test(t));
  if (!q) break;
  await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: q }).first().click(); await sleep(8000);
  const rows = await page.locator('.kc:not(.kc--past) .kc-row').allInnerTexts();
  const i = rows.findLastIndex((t) => t.trim() === q.trim());
  console.log(`[물음] ${q}\n[답] ${rows.slice(i + 1).join(' // ').replace(/\n/g, ' ')}`);
  await page.screenshot({ path: `${dir}/ans-${round}.png` });
  console.log('scrollY', await page.evaluate(() => Math.round(scrollY)), 'docH', await page.evaluate(() => document.documentElement.scrollHeight));
}
await b.close();
