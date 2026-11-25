// 까치 AI 질문 단계: 칩 질문, 직접 묻기, 하루 한도, 광고 버튼, 서버 실패 시 미리 쓴 답.
//   node scripts/test-ai.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
let fails = 0;
const check = (ok, msg) => { console.log(ok ? '  통과' : '  실패', msg); if (!ok) fails++; };
const text = () => page.evaluate(() => document.querySelector('.kc')?.innerText ?? '');
const labels = () => page.locator('.kc-pick').allInnerTexts();
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(500);
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]').click(); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click(); await sleep(700);
await page.locator('.concern-row').nth(2).click(); await sleep(500);
await page.locator('.opt-row').nth(1).click(); await sleep(1000);
await page.locator('.note-grid > *').first().click({ force: true });
await page.locator('.kc-note__q').waitFor({ timeout: 20000 });
// 질문 칩이 나올 때까지 앞 단계를 넘긴다
let qa = false;
for (let n = 0; n < 60 && !qa; n++) {
  await sleep(700);
  const l = await labels();
  if (l.includes('직접 물어볼래')) { qa = true; break; }
  if (l.length) await page.locator('.kc-pick').first().click();
}
check(qa, "질문 단계에 '직접 물어볼래'가 있다");
// 1) 칩 질문
const chip = (await labels()).find((x) => !/직접 물어볼래|이제 됐어/.test(x));
await page.locator('.kc-pick', { hasText: chip }).first().click();
await page.locator('.kc-pick', { hasText: '직접 물어볼래' }).waitFor({ timeout: 25000 });
let t = await text();
const after = t.slice(t.lastIndexOf(chip) + chip.length, t.lastIndexOf('직접 물어볼래')).trim();
check(after.length > 20, `칩 질문에 답이 온다: ${chip} → ${after.split('\n')[0].slice(0, 60)}`);
// 2) 직접 묻기
await page.locator('.kc-pick', { hasText: '직접 물어볼래' }).click();
await page.locator('.kc-ask__in').waitFor({ timeout: 5000 });
check(await page.locator('.kc-pick', { hasText: '보내기' }).isDisabled(), '빈 칸이면 보내기가 꺼져 있다');
await page.locator('.kc-ask__in').fill('그 사람이 먼저 연락할 가능성은 있어?');
await page.locator('.kc-pick', { hasText: '보내기' }).click();
await page.locator('.kc-pick').first().waitFor({ timeout: 25000 });
t = await text();
check(t.includes('그 사람이 먼저 연락할 가능성은 있어?'), '내가 쓴 질문이 말풍선으로 남는다');
// 3) 세 번째 질문 → 한도
// 답을 못 받은 직접 질문은 횟수에 안 들어가므로, 한도가 뜰 때까지 칩을 누른다
for (let n = 0; n < 4 && !(await labels()).some((x) => /광고 보고/.test(x)); n++) {
  const c3 = (await labels()).find((x) => !/직접 물어볼래|이제 됐어/.test(x));
  await page.locator('.kc-pick', { hasText: c3 }).first().click();
  await page.locator('.kc-pick', { hasText: /광고 보고|직접 물어볼래/ }).first().waitFor({ timeout: 25000 });
}
t = await text();
check(/질문은 오늘 3번을 다 썼어요/.test(t), '세 번 묻고 나면 한도 안내가 나온다');
check((await labels()).join('|') === '광고 보고 2번 더 물어보기|이제 됐어', `한도 뒤 버튼: ${(await labels()).join(' / ')}`);
// 4) 광고(브라우저에선 미지원 → 무료로 통과) → 2번 더
await page.locator('.kc-pick', { hasText: /광고 보고/ }).click();
await page.locator('.kc-pick', { hasText: '직접 물어볼래' }).waitFor({ timeout: 10000 }).catch(() => {});
check((await labels()).includes('직접 물어볼래'), '광고를 보면 다시 물을 수 있다');
// 5) 다시 들어와도 답이 그대로
const before = await text();
await page.goto('http://localhost:5173/'); await sleep(1500); await page.getByRole('button', { name: /오늘 쪽지 (이어|다시) 보기/ }).first().click(); await page.locator('.kc-note__q').waitFor({ timeout: 20000 }); await sleep(1500);
const back = await text();
check(back.includes('그 사람이 먼저 연락할 가능성은 있어?') && back.includes(chip), '다시 열어도 물은 것과 답이 남는다');
check(!/쪽지에서 더 궁금한 게 있으면[\s\S]*쪽지에서 더 궁금한 게 있으면/.test(back), '안내 말이 두 번 나오지 않는다');
void before;
check(errs.length === 0, `페이지 오류 ${errs.length}개 ${errs.join(' ')}`);
console.log(fails ? `실패 ${fails}개` : '모두 통과');
await b.close();
process.exit(fails ? 1 : 0);
