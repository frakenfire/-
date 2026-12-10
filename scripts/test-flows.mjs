// 여정 자동 점검: 첫 고민 끝까지 → 다시 보기 → 홈에서 다른 고민 → 결과에서 다른 고민(광고) → 그만하기 → 이어 보기.
// 단계마다 쪽지 질문과 대화 상태를 확인하고, 어긋나면 '실패' 로 찍는다.
//   node scripts/test-flows.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
const sleep = (ms) => page.waitForTimeout(ms);
let fails = 0;
const check = (ok, msg) => { console.log(ok ? '  통과' : '  실패', msg); if (!ok) fails++; };
const goTalk = async () => { const g = page.locator('.kc--next .kc-pick', { hasText: '고민 이야기할래' }); await g.first().waitFor({ timeout: 8000 }).catch(() => {}); if (await g.count()) { await g.first().click(); await page.waitForTimeout(900); } };
const noteQ = () => page.evaluate(() => document.querySelector('.kc:not(.kc--past) .kc-note__q')?.textContent ?? '');
const chatText = () => page.evaluate(() => document.querySelector('.kc:not(.kc--past)')?.innerText ?? '');
const pickCount = () => page.locator('.kc:not(.kc--past) .kc-pick').count();
// 끝난 대화엔 '다른 분야도 이야기해 볼까요?' 버튼만 남는다(12-07)
const onlyNext = async () => /다른 분야도 이야기해 볼까요/.test(await chatText()) && (await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: /오늘은 여기까지 할게요|물어보기|광고|괜찮아/ }).count()) === 0;
// 12-07: 홈에서 분야를 바로 고른다. 오늘 대화창 맨 밑에서 까치가 그 분야 상황을 묻는다
async function fromHome(label, optLabel) {
  // 12-08: 홈엔 분야 목록이 없다. '오늘 대화 이어가기' 로 대화 끝에 가서 까치가 묻는 분야를 고른다
  await page.getByRole('button', { name: /까치랑 이야기하기/ }).first().click(); await sleep(1500);
  const pick = page.locator('.kc-pick', { hasText: label });
  if (!(await pick.count())) { await page.locator('.kc:not(.kc--past) .kc-stop').first().click(); await sleep(2500); }
  await page.locator('.kc-pick', { hasText: label }).last().click(); await sleep(1200);
  await page.locator('.kc-pick', { hasText: optLabel }).last().click();
  await page.locator('.kc:not(.kc--past) .kc-note__q').waitFor({ timeout: 20000 }); await sleep(800);
}
async function toResultFromConcern(ci, oi) {
  // 12-07: 홈의 '다른 고민도 보기' 는 오늘 대화창을 다시 열고, 까치가 분야를 묻는다
  await page.locator('.concern-row, .kc--next .kc-pick').first().waitFor({ timeout: 30000 });
  if (await page.locator('.concern-row').count()) {
    await page.locator('.concern-row').nth(ci).click(); await sleep(600);
    if (await page.locator('.opt-row').count()) { await page.locator('.opt-row').nth(oi).click(); await sleep(1200); }
  } else {
    await goTalk();
    await page.locator('.kc--next .kc-pick').nth(ci).click(); await sleep(800);
    await page.locator('.kc--next .kc-pick').nth(oi).click();
  }
  await page.locator('.kc:not(.kc--past) .kc-note__q').waitFor({ timeout: 20000 }); await sleep(800);
}
async function finishChat() {
  for (let n = 0; n < 90; n++) {
    await sleep(700);
    if (await page.getByRole('button', { name: '친구한테 보내기' }).count()) return; // 평가 카드는 하루 한 번만 떠서(12-10) 끝 표시로 공유 버튼을 본다
    // AI 질문은 무료 5번에 제안 질문이 계속 붙어서(12-04) 오늘은 여기까지 할게요가 보이면 바로 누른다
    const done = page.locator('.kc:not(.kc--past) .kc-pick', { hasText: '오늘은 여기까지 할게요' });
    const p = page.locator('.kc:not(.kc--past) .kc-pick').filter({ hasNotText: /오늘은 여기까지 할게요|광고|물어보기/ });
    if (await done.count()) await done.first().click(); else if (await p.count()) await p.first().click();
  }
}
async function goHome() { await page.goto('http://localhost:5173/'); await sleep(1500); }

console.log('1) 처음 온 사람: 연애/썸 쪽지를 끝까지');
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.getByLabel('생년월일', { exact: true }).fill('19950101'); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(800);
// 12-07 새 입구: 쪽지는 고르지 않는다. 까치가 대화창에서 물어 오고, 오늘 전체를 말한 뒤 분야와 상황을 묻는다
check(await page.locator('.note-grid > *').count() === 0, '쪽지 고르기 화면이 없다');
await page.locator('.kc--next .kc-pick').first().waitFor({ timeout: 40000 });
check(await page.locator('.kc--next .kc-note').count() === 1, '까치가 물어 온 쪽지가 대화창에 있다');
{ const t = await page.locator('.kc--next').innerText(); check(/궁금한 걸 고르면 제가 바로 풀어 드릴게요/.test(t) && !/무료예요|광고를 보면/.test(t), '쪽지를 준 다음 까치가 궁금한 걸 고르라고 한다(횟수·광고 얘기 없이)'); }
// 12-09: '어떤 날·왜 이 점수' 는 대화 질문이 아니라 쪽지의 '오늘은 이런 날이에요' 칸에 있다
{ const t = await page.locator('.kc--next .kc-note').innerText(); check(/오늘은 이런 날이에요/.test(t) && /가장 높고/.test(t), '쪽지가 오늘은 왜 이런 날인지와 점수 이유를 말한다'); }
await goTalk();
await page.locator('.kc--next .kc-pick', { hasText: '연애' }).first().click(); await sleep(1200);
await page.locator('.kc--next .kc-pick').nth(1).click();
await page.locator('.kc:not(.kc--past) .kc-note__q').waitFor({ timeout: 30000 }); await sleep(800);
check(await page.locator('.kc--past').count() === 1, '분야 대화 위에 오늘 전체 대화가 붙어 있다');
check(/풀이/.test(await page.locator('.kc:not(.kc--past) .kc-note__top').innerText()) && !/오늘 쪽지는/.test(await chatText()), '분야를 골라도 쪽지를 또 물어 오지 않는다');
const q1 = await noteQ();
check(/다가가도/.test(q1), `첫 쪽지 질문: ${q1}`);
await finishChat();
console.log('   대화 끝:', (await chatText()).split('\n').slice(-8).join(' | '));
check(await page.getByText('오늘의 운세는 어땠나요?').count() > 0, '대화를 끝내면 아래 내용이 열린다');

console.log('2) 홈 → 오늘 쪽지 다시 보기');
await goHome();
check(await page.getByRole('button', { name: /까치랑 이야기하기/ }).count() > 0, '홈 버튼은 "까치랑 이야기하기"');
check(!/다른 고민도/.test(await page.locator('main, body').first().innerText()), '홈에 다른 고민 목록이 없다');
await page.getByRole('button', { name: /까치랑 이야기하기/ }).first().click(); await sleep(1500);
check((await noteQ()) === q1, '다시 보기는 같은 쪽지');
check((await onlyNext()) && /여기까지/.test(await chatText()), '다시 보기는 끝난 대화 그대로');
check(await page.evaluate(() => window.scrollY) > 200, '이어가기는 쪽지가 아니라 대화 끝으로 내려 준다');

console.log('3) 홈에서 분야(돈) 바로 고르기 → 모으고 싶어요');
await goHome();
// 12-08: 홈은 까치랑 이야기하기 하나. 대화 끝에서 분야를 고르면 그 분야 상황부터 묻는다
await page.getByRole('button', { name: /까치랑 이야기하기/ }).first().click(); await sleep(1500); await page.locator('.kc-pick', { hasText: /^돈$/ }).last().click(); await page.locator('.kc-pick', { hasText: '모으고 싶어요' }).first().waitFor({ timeout: 15000 }).catch(() => {});
// 12-07 사장님: 쪽지를 또 물어 오지 않는다. 오늘 대화는 위에 그대로, 맨 밑에서 그 분야 상황만 묻는다
check(await page.locator('.kc-pick', { hasText: '모으고 싶어요' }).count() > 0, '이어간 대화 끝에서 고른 분야는 쪽지를 또 물어 오지 않고 상황만 묻는다');
check(await page.locator('.kc--past').count() >= 1, '위에 오늘 나눈 대화가 그대로 있다');
await sleep(1200); // 대화가 다 그려진 뒤 부드럽게 내려간다
check(await page.evaluate(() => window.scrollY) > 200, '맨 밑(고를 버튼)으로 내려 준다');
await page.locator('.kc-pick', { hasText: '모으고 싶어요' }).last().click();
await page.waitForFunction((q) => (document.querySelector('.kc:not(.kc--past) .kc-note__q')?.textContent ?? q) !== q, q1, { timeout: 30000 }).catch(() => {}); await sleep(800);
const q2 = await noteQ();
check(q2 !== q1 && /아껴야|써도/.test(q2), `다른 고민은 다른 쪽지: ${q2}`);
await page.locator('.kc:not(.kc--past) .kc-pick').first().waitFor({ timeout: 20000 }).catch(() => {});
const t2 = await chatText();
check(!/여기까지/.test(t2) && (await pickCount()) > 0, '다른 고민의 대화는 처음부터 새로');
check(!/애정운/.test(t2), '앞 고민(연애)의 말이 섞이지 않는다');
check((await page.locator('.kc:not(.kc--past) .kc-bub--me').count()) === 0, '다른 고민에서 아무것도 누르기 전에 미리 눌린 답이 없다');

console.log('4) 대화 끝 → 다른 분야(일과 이직)는 페이지 없이 대화에서');
await finishChat();
// 12-09 사장님: 대화 기반이다. 결과 화면의 '다른 고민 보기' 목록이나 '뭐가 고민돼요?' 페이지로 넘어가지 않는다
check(await page.locator('.more__row').count() === 0, '대화 화면에 다른 고민 보기 목록이 없다');
await page.locator('.kc:not(.kc--past) .kc-pick', { hasText: '일과 이직' }).last().click(); await sleep(1500);
check(await page.locator('.concern-row, .opt-row').count() === 0, '분야를 골라도 고민 고르기 페이지로 넘어가지 않는다');
await page.locator('.kc:not(.kc--past) .kc-pick').first().click();
await page.waitForFunction((q) => (document.querySelector('.kc:not(.kc--past) .kc-note__q')?.textContent ?? q) !== q, q2, { timeout: 30000 }).catch(() => {}); await sleep(1500);
const q3 = await noteQ();
check(q3 !== q2 && /이직|지원|사업|회사|일/.test(q3), `대화에서 고른 다른 고민 쪽지: ${q3}`);
await sleep(3000);
check(!/여기까지/.test(await chatText()), '대화에서 고른 다른 고민도 대화가 새로');

console.log('5) 그만하기');
await sleep(2000);
const stopBtn = page.locator('.kc-stop').first();
if (await stopBtn.count()) {
  await stopBtn.click(); await sleep(9000);
  console.log('   그만한 뒤:', (await chatText()).split('\n').slice(-3).join(' | '), '버튼', await pickCount());
  check(/이 이야기는 여기까지/.test(await chatText()) && (await onlyNext()), '다른 고민 이야기할래를 누르면 바로 다른 분야를 묻는다');
} else check(false, '그만하기 버튼이 없다');

console.log('6) 이어 보기: 새 고민(마음) 중간에 나갔다 오기');
await goHome();
await fromHome('마음', '불안해요');
await page.locator('.kc:not(.kc--past) .kc-pick').first().waitFor({ timeout: 20000 }); await page.locator('.kc:not(.kc--past) .kc-pick').first().click(); await sleep(3000);
const before = (await chatText()).length;
await goHome();
await page.getByRole('button', { name: /까치랑 이야기하기/ }).first().click(); await sleep(1200);
check((await chatText()).length >= before - 5 && (await pickCount()) > 0, '이어 보기는 본 데까지 펼치고 멈춘 질문부터');
check(await page.evaluate(() => window.scrollY) > 200, '이어 보기는 대화 끝으로 내려 준다');

console.log('7) 또 다른 고민(사람 관계) 같은 날');
await goHome();
await fromHome('사람 관계', '회사 사람이에요');
await page.locator('.kc:not(.kc--past) .kc-pick').first().waitFor({ timeout: 20000 });
check((await page.locator('.kc:not(.kc--past) .kc-bub--me').count()) === 0, '새 고민에 미리 눌린 답이 없다');
for (let n = 0; n < 90; n++) {
  await sleep(700);
  if (await page.getByRole('button', { name: '친구한테 보내기' }).count()) break;
  const before = await page.locator('.kc:not(.kc--past) .kc-bub--me').count();
  const done = page.locator('.kc:not(.kc--past) .kc-pick', { hasText: '오늘은 여기까지 할게요' });
  const p = (await done.count()) ? done : page.locator('.kc:not(.kc--past) .kc-pick').filter({ hasNotText: /오늘은 여기까지 할게요|광고|물어보기/ });
  if (await p.count()) { await p.first().click(); await sleep(300); const after = await page.locator('.kc:not(.kc--past) .kc-bub--me').count(); if (after - before > 1) check(false, '한 번 눌렀는데 답이 두 개 생겼다'); }
}
const t7 = await chatText();
check(!/맞혀 볼 수 있을 것 같아요/.test(t7), '과거 맞히기는 하루에 한 번만(다른 대화에서 이미 물었으면 안 물음)');

check(errors.length === 0, `페이지 오류 ${errors.length}개 ${errors.slice(0, 2).join(' / ')}`);
console.log(fails ? `\n실패 ${fails}개` : '\n모두 통과');
await b.close();
process.exit(fails ? 1 : 0);
