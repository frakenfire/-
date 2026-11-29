#!/usr/bin/env node
// 실제 AI 서버로 쪽지 속 대화를 한 번 지나가며 까치가 다시 쓴 답을 뽑아 본다(AI 를 몇 번 부른다).
//   node kkachi/try-vary.mjs <까치.html> [사람 수=2]
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const require = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)));
const { chromium } = require('playwright-core');
const [, , file, nArg = '2'] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
for (let k = 0; k < Number(nArg); k += 1) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => localStorage.setItem('tomorrowNoteBirth', JSON.stringify({ date: '1994-12-30', time: '11:30', name: '홍길동', gender: 'female', calendar: 'solar' })));
  const p = await ctx.newPage();
  const calls = [];
  p.on('request', (r) => {
    if (r.url().includes('todaynote-ai')) calls.push(JSON.parse(r.postData() || '{}').q?.slice(0, 20));
  });
  await p.route('**/script.google.com/**', (r) => r.fulfill({ status: 200, body: '' }));
  await p.goto(pathToFileURL(file).href);
  await p.waitForTimeout(2500);
  const tap = async (t) => p.locator('button', { hasText: t }).last().click({ force: true });
  await tap('오늘 쪽지 열기'); await p.waitForTimeout(800);
  await tap('정보로 볼게요'); await p.waitForTimeout(900);
  await tap('연애'); await p.waitForTimeout(900);
  await tap('썸을'); await p.waitForTimeout(1000);
  await p.locator('button.note').first().click({ force: true });
  // 광고·카드 펼침·첫 말까지
  for (let i = 0; i < 40 && !(await p.locator('section.kc .kc-picks .kc-pick').count()); i += 1) await p.waitForTimeout(1000);
  for (let step = 0; step < 4; step += 1) {
    const picks = await p.locator('section.kc .kc-picks .kc-pick:not(:has(.ad-notice))').allInnerTexts();
    if (!picks.length || picks.some((x) => /\?\s*$/.test(x))) break;
    await p.locator('section.kc .kc-picks .kc-pick', { hasText: picks[0] }).first().click({ force: true });
    for (let i = 0; i < 25; i += 1) {
      await p.waitForTimeout(1000);
      if (!(await p.locator('section.kc .kc-typing').count()) && (await p.locator('section.kc .kc-picks').count())) break;
    }
  }
  const rows = await p.evaluate(() => [...document.querySelectorAll('section.kc .kc-bub')].map((x) => (x.classList.contains('kc-bub--me') ? '나: ' : (x.querySelector('.kk-varied') ? '까치(AI 다시씀): ' : '까치: ')) + x.innerText.replace(/[\s\u00a0]+/g, ' ').trim()));
  console.log(`\n=== ${k + 1}번째 ===`);
  console.log(rows.slice(-8).join('\n'));
  console.log('AI 호출:', calls.length, calls.join(' | '));
  await ctx.close();
}
await b.close();
