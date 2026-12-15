// 다시 들어오기 점검(12-15 사장님: 다시 들어오면 한 개로 초기화).
// 오늘 대화에서 질문 하나 → 분야로 넘어감 → 홈 → '나에 대해' 와 오늘 대화를 다시 열어도 질문 칸이 남고, 저절로 분야로 튕기지 않는다.
// 무료를 다 쓰면 광고는 대가가 아니라 '질문 3번마다 짧은 광고' 안내로 나온다.
//   node scripts/test-reenter.mjs   (개발 서버 5173 필요, AI 질문 6번 정도 부른다)
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
let fails = 0;
const check = (ok, msg) => { console.log(ok ? '  통과' : '  실패', msg); if (!ok) fails++; };
const chat = () => page.evaluate(() => document.querySelector('.kc:not(.kc--past)')?.innerText ?? '');
const picks = () => page.locator('.kc:not(.kc--past) .kc-pick').allInnerTexts();
const home = async () => { await page.goto('http://localhost:5173/'); await sleep(1500); };
const chip = async (name) => { await page.locator('.hq-chip', { hasText: name }).click(); await sleep(300); await page.locator('.hq-cta').click(); await sleep(2500); };
const waitPick = async () => { await page.locator('.kc:not(.kc--past) .kc-pick').first().waitFor({ timeout: 40000 }); await sleep(300); const n = page.locator('.kc:not(.kc--past) .kc-pick', { hasText: '괜찮아' }); if (await n.count()) { await n.click(); await sleep(1200); } };

await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.getByLabel('생년월일', { exact: true }).fill('19950101'); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click();
await waitPick(); await sleep(1500);

console.log('1) 나에 대해: 성격 → 왜 → 오늘의 나 → 분야');
await home(); await chip('나에 대해'); await waitPick();
for (const q of ['왜 그런 성격이에요?', '그래서 오늘의 나는 어때요?']) {
  await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: q }).click(); await sleep(1500); await waitPick();
}
check(/이제 분야별로 나를 볼까요/.test(await chat()), '성격 두 단계 뒤에 분야로 넘어간다');
const field = (await picks()).find((x) => /더 볼래$/.test(x));
await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: field }).click(); await sleep(1500);
await page.locator('.kc:not(.kc--past) .kc-pick').first().click();
await page.locator('.kc:not(.kc--past) .kc-note__q').waitFor({ timeout: 30000 }); await sleep(1000);

console.log('2) 분야 다녀와서 나에 대해 다시 열기');
await home(); await page.locator('.hq-chip', { hasText: '나에 대해' }).click(); await sleep(2000);
const hq = await page.evaluate(() => document.body.innerText);
check(/오늘 나눈 성격 이야기가 그대로 있어요/.test(hq) && /나에 대해 이어서 이야기하기/.test(hq), '홈 칩이 이어 보기라고 알린다');
await page.locator('.hq-cta').click(); await sleep(3000);
let t = await chat();
check(/아까 나눈 성격 이야기예요/.test(t) && /이어서 더 물어볼 수 있어요/.test(t), '다시 열면 까치가 이어 보기라고 먼저 말한다');
check(/왜 그런 성격이에요/.test(t) && /그래서 오늘의 나는 어때요/.test(t), `앞서 물은 성격 질문이 그대로 남는다`);
check(!(await page.locator('.kc:not(.kc--past) .kc-note__q').count()), '저절로 분야 대화로 튕기지 않는다');
check((await picks()).length > 0, `질문 버튼이 남아 있다: ${(await picks()).join(' / ')}`);

console.log('3) 무료 질문을 다 쓰면 중간 광고 안내');
for (let n = 0; n < 8; n++) {
  const p = (await picks()).find((x) => !/더 볼래$|다른 분야 볼래|계속 물어보기/.test(x));
  if (!p || /질문 3번마다/.test(await chat())) break;
  await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: p }).first().click(); await sleep(1500); await waitPick();
}
t = await chat();
check(/질문 3번마다 짧은 광고가 한 번 나와요/.test(t) && !/광고 하나 보면|번 더 물어볼 수/.test(t), '광고는 대가가 아니라 질문 사이 안내로');
check((await picks()).some((x) => /계속 물어보기/.test(x)), `계속 물어보기 버튼: ${(await picks()).join(' / ')}`);
await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: '계속 물어보기' }).click(); await sleep(1500);
check(/남은 질문/.test(await chat()) || (await picks()).some((x) => !/계속 물어보기/.test(x)), '광고 뒤(브라우저는 광고 없음) 질문이 이어진다');
console.log((await chat()).split('\n').slice(-14).join(' | '));

await b.close();
console.log(fails ? `\n실패 ${fails}개` : '\n모두 통과');
process.exit(fails ? 1 : 0);
