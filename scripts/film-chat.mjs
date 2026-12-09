// 대화창 들어갈 때 움직임을 프레임으로 찍는다(12-09: 쪽지 도착·다시 들어가기가 뚝뚝 끊긴다)
//   node scripts/film-chat.mjs <저장 폴더>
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
await film('open', 24, 400);
await page.locator('.kc--next .kc-pick').first().waitFor({ timeout: 40000 }); await sleep(800);
// 홈으로 나갔다가 다시 들어가기
await page.goto('http://localhost:5173/'); await sleep(2000);
await page.getByRole('button', { name: /까치랑 이야기하기/ }).first().click();
await film('back', 10, 150);
// 나에 대해
await page.goto('http://localhost:5173/'); await sleep(2000);
await page.locator('.hq-chip', { hasText: '나에 대해' }).click(); await sleep(300);
await page.locator('.hq-cta').click();
await film('self', 12, 700);
console.log('마지막 말:', (await page.locator('.kc--next').innerText()).split('\n').slice(-6).join(' | '));
await b.close();
