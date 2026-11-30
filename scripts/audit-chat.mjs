// 고민 6개 x 상황 4개, 24가지 쪽지와 까치 대화를 끝까지 눌러 보고 대화 글만 모은다(전체 점검용).
//   node scripts/audit-chat.mjs <출력.txt>   (PICK=last 면 버튼마다 마지막 것을 눌러 '아니' 쪽 답도 본다)
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const out = process.argv[2] || 'audit.txt';
// 다른 사람으로도 보려면 태어난 해를 준다(예: 1988). 날의 성격과 점수 구간이 달라진다
const year = process.argv[3];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const sleep = (ms) => page.waitForTimeout(ms);
const log = [];
for (let ci = 0; ci < 6; ci++) {
  for (let oi = 0; oi < 4; oi++) {
    await page.goto('http://localhost:5173/');
    await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1000);
    await page.getByRole('button', { name: /쪽지 열기|운세 보기/ }).first().click(); await sleep(500);
    await page.getByPlaceholder('한글 이름').fill('김토스'); await (year ? page.locator('[role=listbox][aria-label="태어난 해"] [role=option]', { hasText: year }).first() : page.locator('[role=listbox][aria-label="태어난 해"] [role=option][aria-selected=true]')).click({ force: true }); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
    await page.getByRole('button', { name: '여자' }).first().click();
    await page.locator('button.btn--primary').click(); await sleep(700);
    const c = page.locator('.concern-row').nth(ci);
    const cn = (await c.innerText()).split(/\n/)[0];
    await c.click(); await sleep(500);
    const o = page.locator('.opt-row').nth(oi);
    const on = (await o.innerText()).split(/\n/)[0];
    await o.click(); await sleep(1000);
    await page.locator('.note-grid > *').first().click({ force: true }); await sleep(5500);
    // 질문마다 '이제 됐어' 가 아닌 첫 버튼을 누른다. 대화가 끝나면(아래 내용이 열리면) 멈춘다
    for (let n = 0; n < 40; n++) {
      await sleep(700);
      if (await page.locator('.kk-more').count()) break;
      const picks = page.locator('.kc-pick').filter({ hasNotText: /이제 됐어|직접 물어볼래|2번 더 물어보기/ });
      if (await picks.count()) await (process.env.PICK === 'last' ? picks.last() : picks.first()).click(); else if (await page.locator('.kc-pick', { hasText: '이제 됐어' }).count()) await page.locator('.kc-pick', { hasText: '이제 됐어' }).first().click();
    }
    await sleep(800);
    log.push(`\n===== ${cn} / ${on}\n` + (await page.evaluate(() => document.querySelector('.kc')?.innerText.replace(/\n{2,}/g, '\n') ?? '(대화 없음)')));
    console.log('끝', cn, on);
  }
}
writeFileSync(out, log.join('\n'));
await b.close();
