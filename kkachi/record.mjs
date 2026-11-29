#!/usr/bin/env node
// 쪽지를 열고 까치와 몇 번 주고받는 모습을 영상(webm)으로 남긴다. 움직임 확인용.
//   node kkachi/record.mjs <까치.html> <저장 폴더>
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdirSync, renameSync } from 'node:fs';

const require = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)));
const { chromium } = require('playwright-core');
const [, , file, dir] = process.argv;
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const ctx = await b.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', recordVideo: { dir, size: { width: 390, height: 760 } } });
await ctx.addInitScript(() => {
  if (!localStorage.getItem('tomorrowNoteBirth')) localStorage.setItem('tomorrowNoteBirth', JSON.stringify({ date: '1994-12-30', time: '11:30', name: '홍길동', gender: 'female', calendar: 'solar' }));
});
const p = await ctx.newPage();
await p.route('**/todaynote-ai.vercel.app/**', async (r) => {
  await new Promise((res) => setTimeout(res, 1800));
  r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ a: '연애운 86점은 충분히 좋은 편이에요. 오늘은 가볍게 안부를 묻는 메시지로 먼저 다가가 보세요.', next: ['내일은 어때?'] }) });
});
const tap = (t) => p.locator('button', { hasText: t }).first().click();
const slowScroll = async () => {
  for (let i = 0; i < 12; i += 1) {
    await p.mouse.wheel(0, 260);
    await p.waitForTimeout(120);
  }
};
await p.goto(pathToFileURL(file).href);
await p.waitForTimeout(2500);
await tap('오늘 쪽지 열기'); await p.waitForTimeout(700);
await tap('정보로 볼게요'); await p.waitForTimeout(800);
await tap('연애'); await p.waitForTimeout(800);
await tap('썸을'); await p.waitForTimeout(1000);
await p.locator('button.note').first().click({ force: true });
await p.waitForTimeout(4200);
await p.waitForTimeout(2500);
await slowScroll();
await p.waitForTimeout(4000);
await p.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
await p.waitForTimeout(3500);
const b1 = p.locator('section.kc .kc-picks button').first();
if (await b1.count()) { await b1.click(); await p.waitForTimeout(5000); await p.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })); await p.waitForTimeout(4000); }
const b2 = p.locator('section.kc .kc-picks button').first();
if (await b2.count()) { await b2.click(); await p.waitForTimeout(6000); await p.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })); await p.waitForTimeout(4000); }
const v = p.video();
await ctx.close();
await b.close();
const path = await v.path();
renameSync(path, `${dir}/kkachi-talk.webm`);
console.log(`${dir}/kkachi-talk.webm`);
