// 까치 AI 질문 단계(12-03): 누르는 질문만(직접 입력 없음), 무료 5번 → 광고 한 번에 3번씩 두 번까지 → 오늘은 끝.
//   node scripts/test-ai.mjs   (실제 AI 서버로 11번 묻는다)
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
const goTalk = async () => { const g = page.locator('.kc--next .kc-pick', { hasText: '고민 이야기할래' }); await g.first().waitFor({ timeout: 8000 }).catch(() => {}); if (await g.count()) { await g.first().click(); await page.waitForTimeout(900); } };
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
let fails = 0;
const check = (ok, msg) => { console.log(ok ? '  통과' : '  실패', msg); if (!ok) fails++; };
const text = () => page.evaluate(() => document.querySelector('.kc')?.innerText ?? '');
const labels = () => page.locator('.kc-pick').allInnerTexts();
const AD = /3번 더 물어보기/;
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.getByLabel('생년월일', { exact: true }).fill('19950101'); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
// 12-07: 까치가 쪽지를 물어 오고 대화에서 분야(연애)와 상황을 고른다
await page.locator('.kc--next .kc-pick').first().waitFor({ timeout: 40000 });
await goTalk();
await page.locator('.kc--next .kc-pick').nth(2).click(); await sleep(1200);
await page.locator('.kc--next .kc-pick').nth(1).click();
await page.locator('.kc:not(.kc--past) .kc-note__q').waitFor({ timeout: 30000 });
// 질문 단계(안내 말풍선)가 나올 때까지 앞 단계를 넘긴다
let qa = false;
for (let n = 0; n < 60; n++) {
  await sleep(700);
  if (/아래에서 골라 보세요/.test(await text()) && (await labels()).length) { qa = true; break; }
  const l = await labels();
  if (l.length) await page.locator('.kc-pick').first().click();
}
check(qa, '질문 단계 안내가 나온다');
const t0 = await text();
check(!(await labels()).includes('직접 물어볼래') && (await page.locator('.kc input').count()) === 0, '직접 써서 묻는 칸·버튼이 없다');
check(/5번까지는 무료예요\.\s*그다음엔 광고를 보면 3번씩 더/.test(t0), '무료 5번·광고 한 번에 3번을 처음에 알려 준다');
check(/질문에는 AI가 답해요/.test(t0), "안내 말풍선에 'AI 답변' 대신 '질문에는 AI가 답해요'");

const asked = [];
// 질문 하나를 누르고 답(또는 다음 버튼)이 올 때까지 기다린다
async function askOne() {
  const c = (await labels()).find((x) => !/오늘은 여기까지 할게요|내일은 어때/.test(x) && !AD.test(x));
  if (!c) return false;
  asked.push(c);
  await page.locator('.kc-pick', { hasText: c }).first().click();
  await page.locator('.kc-pick').first().waitFor({ timeout: 30000 });
  await sleep(600);
  return true;
}
await askOne();
let t = await text();
const after = t.slice(t.lastIndexOf(asked[0]) + asked[0].length).trim();
check(after.length > 30 && !/답을 가져오지 못했어요/.test(after), `질문에 AI 답이 온다: ${asked[0]} → ${after.split('\n')[0].slice(0, 60)}`);
for (let i = 0; i < 4; i++) await askOne();
t = await text();
check(/무료 질문 5번을 다 썼어요/.test(t), '다섯 번 묻고 나면 광고 안내');
check(/^▷\s*광고\s*3번 더 물어보기\|오늘은 여기까지 할게요$/.test((await labels()).join('|')), `한도 뒤 버튼(광고 표시): ${(await labels()).join(' / ')}`);
check((await page.locator('.kc-stop').count()) === 0, "질문 단계엔 '다른 고민 이야기할래'가 겹쳐 나오지 않는다");
// 광고 두 번(브라우저에선 미지원 → 무료로 통과), 매번 3번씩
for (let ad = 1; ad <= 2; ad++) {
  await page.locator('.kc-pick', { hasText: AD }).click();
  await sleep(800);
  check(/남은 질문 3번/.test(await text()), `광고 ${ad}번째 뒤 남은 질문 3번`);
  await askOne(); await askOne(); await askOne();
  if (ad < 2) check(new RegExp(`광고는 ${2 - ad}번 더 볼 수 있어요`).test(await text()), `광고 ${ad}번째를 쓰면 남은 광고 수(${2 - ad}번)를 알려 준다`);
}
t = await text();
check(/오늘 .+ 질문은 여기까지예요/.test(t) && /내일 새 쪽지가 오면 다시 5번/.test(t), '광고 두 번까지 쓰면 오늘은 끝, 내일 다시');
check((await labels()).join('|') === '오늘은 여기까지 할게요', `끝난 뒤엔 광고 버튼이 다시 안 나온다: ${(await labels()).join(' / ')}`);
const meN = await page.evaluate(() => document.querySelectorAll('.kc-row--me').length);
check(asked.length === 11 && meN >= 11, `물은 질문 11개(무료 5 + 광고 2번 x 3)가 말풍선으로 남는다: ${asked.length}개, 말풍선 ${meN}개`);
const fails0 = (t.match(/답을 가져오지 못했어요/g) ?? []).length;
check(fails0 === 0, `AI 답을 못 받은 질문 ${fails0}개`);
// 다시 들어와도 답이 그대로
await page.goto('http://localhost:5173/'); await sleep(1500); await page.getByRole('button', { name: /오늘 쪽지 (이어|다시) 보기/ }).first().click(); await page.locator('.kc-note__q').waitFor({ timeout: 20000 }); await sleep(1500);
const back = await text();
check(asked.every((q) => back.includes(q)), '다시 열어도 물은 것과 답이 남는다');
check(!/더 궁금한 거 있어요[\s\S]*더 궁금한 거 있어요/.test(back), '안내 말이 두 번 나오지 않는다');
check(!/kc-s--late/.test(await page.evaluate(() => document.querySelector('.kc')?.innerHTML ?? '')), '다시 열면 답이 한 문장씩 늦게 나오지 않고 바로 보인다');
check(errs.length === 0, `페이지 오류 ${errs.length}개 ${errs.join(' ')}`);
console.log(fails ? `실패 ${fails}개` : '모두 통과');
console.log('\n#### 물은 것과 답\n' + back.slice(back.indexOf('아래에서 골라 보세요')));
await b.close();
process.exit(fails ? 1 : 0);
