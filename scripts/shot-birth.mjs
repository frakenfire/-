// 생년월일 입력 칸을 실제로 한 글자씩 쳐 보며 찍는다(12-07)
//   node scripts/shot-birth.mjs <저장 폴더>
import { chromium } from 'playwright-core';
const dir = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await page.route(/script\.google\.com/, (r) => r.abort());
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
const sleep = (ms) => page.waitForTimeout(ms);
const box = page.getByLabel('생년월일', { exact: true });
const val = () => box.inputValue();
const hint = () => page.locator('#birth-date-hint').innerText();
const ok = (c, m, d = '') => console.log(`  ${c ? '통과' : '실패'} ${m} ${d}`);

await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
await page.getByRole('button', { name: /쪽지 열기/ }).first().click(); await sleep(600);
await page.getByPlaceholder('한글 이름').fill('김토스');
await page.getByRole('button', { name: '여자' }).first().click();
await page.screenshot({ path: `${dir}/birth-empty.png` });

await box.click();
await box.pressSequentially('19950', { delay: 40 });
ok((await val()) === '1995.0', '치는 중에 점이 찍힌다', await val());
await page.keyboard.press('Backspace');
ok((await val()) === '1995', '지우면 점도 같이 빠진다', await val());
await box.pressSequentially('0315', { delay: 40 });
ok((await val()) === '1995.03.15', '8자리면 1995.03.15', await val());
ok(!(await box.evaluate((el) => el === document.activeElement)), '다 치면 키패드가 내려간다');
await page.screenshot({ path: `${dir}/birth-filled.png` });

await box.fill('19950231');
ok((await hint()).includes('없는 날짜'), '없는 날짜를 알려준다', await hint());
await page.screenshot({ path: `${dir}/birth-bad.png` });

await box.fill('20991231');
ok((await hint()).includes('오늘 이후'), '미래 날짜를 막는다', await hint());

await box.fill('19950315');
await page.getByRole('button', { name: '음력' }).first().click(); await sleep(300);
ok((await val()) !== '1995.03.15' && (await hint()).includes('양력으로는 1995년 3월 15일'), '음력으로 바꾸면 같은 날을 음력으로 다시 적는다', `${await val()} / ${await hint()}`);
await page.screenshot({ path: `${dir}/birth-lunar.png` });
await page.getByRole('button', { name: '양력' }).first().click(); await sleep(300);
ok((await val()) === '1995.03.15', '양력으로 되돌리면 같은 날', await val());

await box.fill('1995');
await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.locator('button.btn--primary').click(); await sleep(500);
ok((await hint()).includes('8자리'), '덜 치고 누르면 8자리를 알려준다', await hint());
ok(await box.evaluate((el) => el === document.activeElement), '덜 친 칸으로 커서를 넣는다');
await page.screenshot({ path: `${dir}/birth-short.png` });

ok(errs.length === 0, '페이지 오류 0개', errs.join(' | '));
await b.close();
