#!/usr/bin/env node
// 화면 캡처 — 홈, 쪽지 속 대화(처음·중간·끝), 결과 아래, 까치랑 이야기 방.
//   node kkachi/shots.mjs <까치.html> <저장 폴더> [접두어]
// 디자인을 고친 뒤 전후를 눈으로 비교하려고 쓴다.
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';

const require = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)));
const { chromium } = require('playwright-core');
const [, , file, dir, pre = ''] = process.argv;
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.clock.install({ time: new Date('2026-11-29T10:30:00+09:00') });
await ctx.addInitScript(() => {
  if (!localStorage.getItem('tomorrowNoteBirth')) localStorage.setItem('tomorrowNoteBirth', JSON.stringify({ date: '1994-12-30', time: '11:30', name: '홍길동', gender: 'female', calendar: 'solar' }));
});
const p = await ctx.newPage();
await p.route('**/todaynote-ai.vercel.app/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ a: '연애운 86점은 어제 88점보다는 2점 떨어졌지만 충분히 좋은 편이에요. 여럿이 모인 곳에서 예의 바르고 단정한 인상을 남기기 쉬운 날이라, 타고난 적극성을 살린다면 더 만족스러운 결과를 얻을 수 있어요.', next: ['내일은 어때?', '이번 주는 어때?'] }) }));
await p.route('**/script.google.com/**', (r) => r.fulfill({ status: 200, body: '' }));
const run = async (ms) => {
  for (let t = 0; t < ms; t += 300) {
    await p.clock.runFor(300);
    await p.waitForTimeout(10);
  }
};
const tap = (t) => p.locator('button', { hasText: t }).first().click({ force: true });
const shot = async (name, full = false) => {
  await run(400);
  await p.screenshot({ path: `${dir}/${pre}${name}.png`, fullPage: full });
};
const toBottom = () => p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
const scrollToText = (t) => p.evaluate((x) => {
  const el = [...document.querySelectorAll('.kc-bub, .kc-note, .kc-picks, section, p')].find((e) => e.innerText.includes(x));
  el?.scrollIntoView({ block: 'start' });
  window.scrollBy(0, -60);
}, t);

await p.goto(pathToFileURL(file).href);
await run(2500);
await shot('1-home');
await tap('오늘 쪽지 열기'); await run(600);
await tap('정보로 볼게요'); await run(700);
await tap('연애'); await run(700);
await tap('썸을'); await run(900);
await shot('2-pick');
await p.locator('button.note').first().click({ force: true });
await run(2200);
await shot('3-reveal');
await run(3000);
await shot('4-note-top');
await run(12000);
await toBottom();
await shot('5-talk-first');
await tap('맞아'); await run(9000); await toBottom();
await shot('6-talk-mid');
await tap('먼저 연락할래'); await run(12000); await toBottom();
await shot('7-talk-ask');
await p.locator('section.kc .kc-picks button').first().click({ force: true }); await run(9000); await toBottom();
await shot('8-talk-ai');
await p.waitForTimeout(800); await run(3000);
await tap((await p.locator('button', { hasText: '이제 됐어' }).count()) ? '이제 됐어' : '오늘은 그만할래'); await run(9000);
await scrollToText('까치랑 더 이야기하기');
await shot('9-result-card');
await toBottom();
await shot('10-result-bottom');
await tap('까치한테 더 물어보기'); await run(8000);
await shot('11-room');
await tap('나에 대해'); await run(500); await tap('나는 어떤 사람이야?'); await run(9000); await toBottom();
await shot('12-room-answer');
await b.close();
console.log('ok');
