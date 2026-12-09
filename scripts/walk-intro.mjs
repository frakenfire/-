// 처음 온 사람 화면을 폰 한 화면씩 찍는다(12-08): 인트로 → 생일 → 쪽지 도착 → 전체운 → 분야
//   node scripts/walk-intro.mjs <저장 폴더>
import { chromium } from 'playwright-core';
const dir = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await page.route(/script\.google\.com/, (r) => r.abort());
const sleep = (ms) => page.waitForTimeout(ms);
let n = 0;
const snap = async (name) => { n += 1; await page.screenshot({ path: `${dir}/${String(n).padStart(2, '0')}-${name}.png` }); };
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(2500);
await snap('intro');
await page.evaluate(() => scrollTo(0, innerHeight)); await sleep(300);
await snap('intro-below');
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(800);
await snap('birth');
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.getByRole('button', { name: '여자' }).first().click();
await page.getByLabel('생년월일', { exact: true }).fill('19950101');
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.locator('button.btn--primary').click(); await sleep(1500);
await snap('arrive');
await page.locator('.kc--next .kc-pick').first().waitFor({ timeout: 40000 }); await sleep(500);
console.log(await page.evaluate(() => [...document.querySelectorAll('.kc-note')].map((e) => e.innerText).join(' / ')));
// 쪽지를 받은 뒤 궁금한 걸 하나씩 물어본다(12-08 티키타카)
// 정해 둔 답 둘, AI 답 하나(12-08: 첫 쪽지에도 AI 질문, 무료 2번), 그다음 고민 이야기
for (const q of [/어떤 날이에요/, /점이에요/, /타고난 내 성격/, /고민 이야기할래/]) {
  const b = page.locator('.kc--next .kc-pick', { hasText: q });
  if (await b.count()) { await b.first().click(); await sleep(q.source.includes("타고난") ? 9000 : 4500); }
  else console.log('버튼 없음', q);
}
await page.locator('.kc--next').screenshot({ path: `${dir}/chat-full.png` });
console.log('대화:', await page.locator('.kc--next').innerText());
// 분야는 '연애와 결혼', 상황은 결혼 생활(12-08: 연애로만 한정하지 말 것)
const marry = process.argv[3] || '결혼해서 살고 있어요';
await page.locator('.kc--next .kc-pick', { hasText: '연애와 결혼' }).first().click(); await sleep(1500);
console.log('상황:', (await page.locator('.kc--next .kc-pick').allInnerTexts()).join(' | '));
await page.locator('.kc--next .kc-pick', { hasText: marry }).first().click();
await page.locator('.kc:not(.kc--past) .kc-note').last().waitFor({ timeout: 40000 }); await sleep(6000);
console.log('결혼 쪽지:', await page.evaluate(() => [...document.querySelectorAll('.kc:not(.kc--past) .kc-note')].map((e) => e.innerText).join(' / ')));
await page.locator('.kc:not(.kc--past)').last().screenshot({ path: `${dir}/marry-full.png` });
// 홈: 오늘 대화 이어가기 → 출석체크(보호막) → 보관함·궁합
await page.goto('http://localhost:5173/'); await sleep(2000);
await page.screenshot({ path: `${dir}/home-full.png`, fullPage: true });
console.log('홈:', await page.locator('body').innerText());
// 홈: 하루 요약(점신 참고)과 까치에게 물어보기 칩(12-08)
await sleep(2500);
await page.locator('.hd').first().screenshot({ path: `${dir}/home-card.png` });
await page.locator('.hd-q').click(); await page.locator('.hq-chip', { hasText: '지난 쪽지' }).click(); await sleep(900); await page.locator('.hs-note').first().click(); await sleep(700);
await page.locator('.hq').first().screenshot({ path: `${dir}/home-notes.png` });
await page.screenshot({ path: `${dir}/home-tap.png`, fullPage: true });
console.log('홈 카드:', await page.locator('.hd').first().innerText());
// 나에 대해 물어보기 → 대화에서 바로 묻는다
await page.locator('.hq-chip', { hasText: '나에 대해' }).click(); await sleep(400); await page.locator('.hq-cta').click(); await sleep(6000);
await page.screenshot({ path: `${dir}/chat-self.png`, fullPage: true });
console.log('나에 대해:', (await page.locator('body').innerText()).split('\n').slice(-12).join(' | '));
await b.close();
