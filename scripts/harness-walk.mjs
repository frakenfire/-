// 전체 점검 하네스(12-09 사장님: 전체적으로 다 누르면서 이상한 거, 과거 잔재, 어색한 작동, 지금까지 정한 게 안 들어간 곳을 다 봐라).
// 처음 온 사람으로 홈 → 첫 쪽지 대화 → 여섯 분야 대화 → 홈 칩 넷(궁합 대화 포함) → 나의 기록 → 뒤로 가기 → 다음 날까지 눌러 보고,
// 화면마다 글을 떠서 규칙 위반(옛 말, 금지 말, 빈 값, 같은 말 되풀이, 반응 없는 버튼, 콘솔 오류)을 찾는다.
//   node scripts/harness-walk.mjs <출력폴더>   → walk.txt(화면 글 전부), flags.txt(걸린 것), 단계별 png
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2] || 'harness-out';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const sleep = (ms) => page.waitForTimeout(ms);
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 160)}`));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_|Failed to load resource/.test(m.text())) errors.push(`console: ${m.text().slice(0, 160)}`); });

// 지금까지 정한 규칙(사장님 지적)으로 거르는 말들
const RULES = [
  [/쪽지 보관함|보관함/, '옛 이름 보관함(지금은 나의 기록)'],
  [/이제 됐어/, "옛 버튼 '이제 됐어'(지금은 오늘은 여기까지 할게요)"],
  [/더 자세히 보기/, "지운 '더 자세히 보기'"],
  [/쪽지를 골라|쪽지 고르기|한 장 골라/, '쪽지 고르기(까치가 물어 온다)'],
  [/펼칠게요|섞고 있어요|섞는 중/, '까치는 물어 온다(펼치기·섞기 금지)'],
  [/어떤 고민이 있나요|뭐가 고민돼요/, '고민 고르기 페이지 잔재'],
  [/광고[^\n]{0,12}받기|받기[^\n]{0,6}광고/, '광고 버튼에 받기'],
  [/undefined|NaN|\bnull\b|\[object|\{\w+\}/, '빈 값이 화면에 나옴'],
  [/·|—|…/, '가운뎃점·줄표·말줄임표'],
  [/남은 질문 0번/, '남은 질문 0번'],
  [/합니다\.|습니다\./, '합니다체'],
  [/메모장/, '메모장 틀(AI 답에서 금지)'],
  // 아래는 메모리에 남은 사장님 반복 지적(feedback_*)을 그대로 옮긴 것
  [/(요|다|죠)[.?!] +[가-힣A-Za-z]/, '한 줄에 두 문장(문장마다 줄바꿈)'],
  [/이 답은|계산해요|숨기지 않을게요|지어내지 않|잘하고 있어요|반은 지나왔/, 'AI 설명·인사 문구'],
  [/이어서 볼까요|새로 볼까요/, '이어보기 관문(매일 새 쪽지)'],
  [/지 않기$/, "하지 말 일에 이중부정 '~지 않기'"],
  [/광고 보면[^\n]{0,10}포인트|포인트[^\n]{0,10}광고/, '광고와 포인트 연결'],
];
// 화면 모양 규칙: 글자 크기 6단계, 주 버튼 토스 파랑, 글 없는 버튼 이름표(Vercel 웹 인터페이스 지침)
const SIZES = new Set(['13px', '15px', '17px', '20px', '24px', '32px', '56px', '220px']); // check-typography.mjs 의 SCALE 과 같게
async function shapeFlags() {
  return page.evaluate((sizes) => {
    const out = [];
    const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim();
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const cs = getComputedStyle(el);
      if (own && !sizes.includes(cs.fontSize) && !el.closest('[aria-hidden="true"], svg, .ait-devtools')) out.push(`글자 크기 ${cs.fontSize}: ${el.className || el.tagName} "${el.textContent.trim().slice(0, 30)}"`);
      if (el.matches('.btn--primary') && brand) {
        const probe = document.createElement('i'); probe.style.color = brand; document.body.append(probe);
        const want = getComputedStyle(probe).color; probe.remove();
        if (cs.backgroundColor !== want && !el.disabled) out.push(`주 버튼 색이 토스 파랑 아님(${cs.backgroundColor}): "${el.textContent.trim().slice(0, 20)}"`);
      }
      if (el.matches('button') && !el.textContent.trim() && !el.getAttribute('aria-label')) out.push(`글 없는 버튼에 이름표 없음: ${el.className}`);
    }
    // 76 반려(12-14): 떠 있는 동그란 버튼이 쪽지 글을 덮었다. 글 위에 올라탄 것, 글끼리 겹친 것, 잘린 글을 찾는다
    const texts = [...document.querySelectorAll('body *')].filter((el) => {
      if (el.closest('[aria-hidden="true"], svg, .ait-devtools, .ait-panel-root')) return false;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
      const r = el.getBoundingClientRect();
      return r.width && r.height && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden' && +getComputedStyle(el).opacity > 0;
    });
    const boxOf = (el) => { const g = document.createRange(); g.selectNodeContents(el); return [...g.getClientRects()].filter((q) => q.width && q.height); };
    const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const modal = (el) => el.closest('[role="dialog"], .who-sheet, .sheet, .toast');
    const stuck = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) if (/sticky|fixed/.test(getComputedStyle(e).position)) return true; return false; };
    const seen = (a, c, q, w) => { const x = (Math.max(q.left, w.left) + Math.min(q.right, w.right)) / 2, y = (Math.max(q.top, w.top) + Math.min(q.bottom, w.bottom)) / 2; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false; const at = document.elementsFromPoint(x, y); return at.some((e) => a.contains(e) || e === a) && at.some((e) => c.contains(e) || e === c); };
    for (const fl of document.querySelectorAll('body *')) {
      const pos = getComputedStyle(fl).position;
      if (pos !== 'fixed' && pos !== 'absolute') continue;
      if (modal(fl) || fl.closest('[aria-hidden="true"], .ait-devtools, .ait-panel-root')) continue;
      const fr = fl.getBoundingClientRect();
      if (!fr.width || !fr.height || fr.bottom < 0 || fr.top > innerHeight) continue;
      for (const t of texts) {
        if (fl.contains(t) || t.contains(fl) || modal(t)) continue;
        if (!boxOf(t).some((q) => hit(q, fr))) continue;
        // 겹친 자리에서 맨 위에 있는 게 글 쪽이면 가린 게 아니다
        const q = boxOf(t).find((q2) => hit(q2, fr));
        const x = (Math.max(q.left, fr.left) + Math.min(q.right, fr.right)) / 2, y = (Math.max(q.top, fr.top) + Math.min(q.bottom, fr.bottom)) / 2; // 겹친 칸 가운데(둥근 버튼 모서리는 비어 있다)
        const top = document.elementFromPoint(Math.min(x, innerWidth - 1), Math.min(y, innerHeight - 1));
        if (top && (t.contains(top) || top.contains(t))) continue;
        out.push(`글을 가림: ${fl.className || fl.tagName} 이(가) "${t.textContent.trim().slice(0, 30)}" 위에 있음`);
      }
    }
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], c = texts[j];
      if (a.contains(c) || c.contains(a) || stuck(a) || stuck(c)) continue;
      if (boxOf(a).some((q) => boxOf(c).some((w) => hit(q, w) && seen(a, c, q, w)))) out.push(`글끼리 겹침: "${a.textContent.trim().slice(0, 20)}" / "${c.textContent.trim().slice(0, 20)}"`);
    }
    for (const t of texts) {
      const cs = getComputedStyle(t);
      if (cs.textOverflow === 'ellipsis' || /hidden|clip/.test(cs.overflow + cs.overflowY + cs.overflowX)) {
        if (t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1) out.push(`글이 잘림: ${t.className || t.tagName} "${t.textContent.trim().slice(0, 30)}"`);
      }
      // 부모가 잘라 먹는 경우
      for (let pEl = t.parentElement; pEl && pEl !== document.body; pEl = pEl.parentElement) {
        const ps = getComputedStyle(pEl);
        if (!/hidden|clip/.test(ps.overflow + ps.overflowY)) continue;
        const pr = pEl.getBoundingClientRect(), tr = t.getBoundingClientRect();
        if (tr.bottom > pr.bottom + 1 || tr.top < pr.top - 1) out.push(`글이 잘림(부모 ${pEl.className}): "${t.textContent.trim().slice(0, 30)}"`);
        break;
      }
    }
    return out;
  }, [...SIZES]);
}
const noteNames = [];
const log = [];
const flags = [];
let step = 0;
async function snap(label) {
  step++;
  await sleep(600);
  const t = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n'));
  log.push(`\n########## ${step}. ${label}\n${t}`);
  await page.screenshot({ path: `${out}/${String(step).padStart(2, '0')}.png`, fullPage: false });
  for (const [re, why] of RULES) {
    for (const line of t.split('\n')) if (re.test(line)) flags.push(`[${step}. ${label}] ${why}: ${line.trim().slice(0, 120)}`);
  }
  // 같은 줄이 바로 붙어 두 번 나오면 되풀이
  const lines = t.split('\n').map((x) => x.trim()).filter((x) => x.length > 12);
  for (let i = 1; i < lines.length; i++) if (lines[i] === lines[i - 1]) flags.push(`[${step}. ${label}] 같은 줄 연속: ${lines[i].slice(0, 100)}`);
  for (const f of await shapeFlags()) flags.push(`[${step}. ${label}] ${f}`);
  const nn = t.match(/(\S+) 쪽지\n\d+월 \d+일/);
  if (nn) noteNames.push(`${label}:${nn[1]}`);
  writeFileSync(`${out}/walk.txt`, log.join('\n'));
  writeFileSync(`${out}/flags.txt`, [...new Set(flags), ...errors].join('\n'));
  console.log(`${step}. ${label}`);
  return t;
}
// 눌렀는데 화면이 하나도 안 바뀌면 죽은 버튼
async function press(loc, label) {
  if (!(await loc.count())) { flags.push(`[${label}] 누를 버튼이 없음`); return false; }
  const before = await page.evaluate(() => document.body.innerText + location.hash);
  await loc.first().click({ timeout: 8000 }).catch((e) => flags.push(`[${label}] 누르기 실패: ${e.message.slice(0, 80)}`));
  await sleep(1500);
  // 글자 수만 보면 칩끼리 문구 길이가 같을 때 '안 바뀜'으로 잘못 잡았다(12-15)
  const after = await page.evaluate(() => document.body.innerText + location.hash);
  if (before === after) flags.push(`[${label}] 눌러도 화면 변화 없음`);
  return true;
}
// 1) 처음 온 사람
await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(1200);
await snap('홈(처음 온 사람)');
await press(page.getByRole('button', { name: /쪽지 열기/ }), '쪽지 열기');
await snap('생년월일 입력');
await page.getByPlaceholder('한글 이름').fill('김토스'); await page.getByLabel('생년월일', { exact: true }).fill('19950101'); await page.getByRole('button', { name: /태어난 시각을 몰라요/ }).click();
await page.getByRole('button', { name: '여자' }).first().click();
await page.locator('button.btn--primary').click();
await page.locator('.kc--next .kc-pick').first().waitFor({ timeout: 40000 });
await snap('첫 쪽지 대화');
for (let n = 0; n < 3; n++) {
  const p = page.locator('.kc--next .kc-pick').filter({ hasNotText: /고민 이야기할래|더 볼래|다른 분야 볼래|광고|오늘은 여기까지/ });
  if (!(await p.count())) break;
  await p.first().click(); await sleep(10000);
}
await snap('첫 쪽지 질문 누른 뒤');

// 2) 여섯 분야를 대화에서 차례로. 끝인사 뒤 '다른 분야도' 고르기 → 상황 하나 → 새 쪽지
const FIELDS = ['연애와 결혼', '돈', '일과 이직', '사람 관계', '건강과 컨디션', '마음'];
const countText = (t) => page.evaluate((x) => document.body.innerText.split(x).length - 1, t);
await press(page.locator('.kc--next .kc-pick', { hasText: '다른 분야 볼래' }), '다른 분야 볼래');
for (const f of FIELDS) {
  const notes0 = await page.locator('.kc-note__q').count();
  const fp = page.locator('.kc-pick', { hasText: new RegExp(`^${f}$`) }).last();
  if (!(await fp.waitFor({ timeout: 60000 }).then(() => true, () => false))) { flags.push(`[${f}] 분야 고르기 버튼이 안 나옴`); break; }
  await fp.click(); await sleep(5000);
  await page.locator('.kc-pick').last().click().catch(() => flags.push(`[${f}] 상황 버튼이 안 나옴`));
  const ok = await page.waitForFunction((n) => document.querySelectorAll('.kc-note__q').length > n, notes0, { timeout: 60000 }).then(() => true, () => false);
  if (!ok) flags.push(`[${f}] 상황을 골라도 새 쪽지가 안 옴`);
  await sleep(6000);
  await snap(`${f} 쪽지`);
  const ends0 = await countText('다른 분야도 이야기해 볼까요?');
  for (let n = 0; n < 18 && (await countText('다른 분야도 이야기해 볼까요?')) <= ends0; n++) {
    const p = page.locator('.kc-pick').filter({ hasNotText: /오늘은 여기까지 할게요|다른 고민 이야기할래|고민 이야기할래/ });
    const done = page.locator('.kc-pick', { hasText: '오늘은 여기까지 할게요' });
    if (n >= 3 && (await done.count())) { await done.last().click(); await sleep(5000); continue; }
    if (await p.count()) { await p.last().click().catch(() => {}); await sleep(7000); continue; }
    if (await done.count()) { await done.last().click(); await sleep(5000); continue; }
    await sleep(3000);
  }
  if ((await countText('다른 분야도 이야기해 볼까요?')) <= ends0) flags.push(`[${f}] 대화가 안 끝남`);
  await snap(`${f} 대화 끝`);
  if (await page.locator('.concern-row, .opt-row').count()) flags.push(`[${f}] 고민 고르기 페이지로 넘어감`);
}

// 3) 홈 칩 넷
// 처음 고른 칩이 '오늘과 이번 주'라 홈을 한 번만 열고 차례로 누른다(다시 열면 '오늘과 이번 주'는 이미 골라져 있어 변화가 없다)
await page.goto('http://localhost:5173/'); await sleep(1500);
for (const chip of ['나에 대해', '우리 궁합', '나의 기록', '오늘과 이번 주']) {
  await press(page.getByRole('button', { name: chip }), `홈 칩 ${chip}`);
  await snap(`홈 칩 ${chip}`);
}
// 궁합 대화
await page.goto('http://localhost:5173/'); await sleep(1500);
await page.getByRole('button', { name: '우리 궁합' }).click(); await sleep(800);
await press(page.getByRole('button', { name: '궁합 보러 가기' }), '궁합 보러 가기');
await snap('궁합 첫 화면');
await press(page.locator('.kc-pick', { hasText: /^썸$/ }), '궁합 관계 썸');
await page.getByPlaceholder('이름이나 애칭').fill('민지'); await page.getByPlaceholder('이름이나 애칭').press('Enter'); await sleep(1200);
await page.getByPlaceholder('생년월일 8자리').fill('19960302'); await page.getByPlaceholder('생년월일 8자리').press('Enter'); await sleep(2500);
await snap('궁합 광고 전');
await press(page.locator('.kc-pick', { hasText: '궁합 쪽지 펼치기' }), '궁합 쪽지 펼치기');
await sleep(2500);
await snap('궁합 쪽지');
await page.goBack(); await sleep(1500);
await snap('궁합에서 뒤로 가기');

// 4) 나의 기록
await page.goto('http://localhost:5173/'); await sleep(1500);
await page.getByRole('button', { name: '나의 기록' }).click(); await sleep(800);
await press(page.getByRole('button', { name: '나의 기록 보기' }), '나의 기록 보기');
for (const d of await page.locator('.ar-talk > summary').all()) await d.click().catch(() => {});
await snap('나의 기록');
await page.goBack(); await sleep(1500);
await snap('나의 기록에서 뒤로 가기');

// 5) 다음 날: 어제 정한 일을 묻는지
await ctx.addInitScript(() => { const D = Date; const off = 86400000; globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])); } static now() { return D.now() + off; } }; });
await page.goto('http://localhost:5173/'); await sleep(1500);
await snap('다음 날 홈');
await press(page.getByRole('button', { name: /까치랑 이야기하기|쪽지 열기/ }), '다음 날 쪽지');
await page.getByRole('button', { name: /정보로 볼게요/ }).click().catch(() => {});
await sleep(3000);
for (let n = 0; n < 4; n++) { const p = page.locator('.kc-pick').first(); await p.waitFor({ timeout: 15000 }).catch(() => {}); if (await p.count()) { await snap(`다음 날 대화 ${n + 1}`); await p.click().catch(() => {}); await sleep(6000); } }
await page.locator('.kc-pick').first().waitFor({ timeout: 40000 }).catch(() => {});
await sleep(4000);
await snap('다음 날 첫 대화');

// 까치는 매일 새 쪽지를 물어 온다: 어제 첫 쪽지와 오늘 첫 쪽지 이름이 같으면 안 된다
const day1 = noteNames.find((x) => x.startsWith('첫 쪽지'))?.split(':')[1];
const day2 = noteNames.find((x) => x.startsWith('다음 날 대화'))?.split(':')[1];
if (day1 && day1 === day2) flags.push(`[다음 날] 어제와 같은 쪽지: ${day1}`);
writeFileSync(`${out}/walk.txt`, log.join('\n'));
writeFileSync(`${out}/flags.txt`, [...new Set(flags), ...errors].join('\n') || '(걸린 것 없음)');
// 퍼널 점수(12-09 사장님: 퍼널별로 점수 내서 총합 통과할 때까지). 단계마다 100점에서 걸린 것 하나에 10점, 못 간 단계는 0점
const FUNNEL = [
  ['1 첫 홈', /홈\(처음|^쪽지 열기$/],
  ['2 생일 입력', /생년월일/],
  ['3 첫 쪽지 대화', /첫 쪽지|다른 분야 볼래/],
  ['4 분야 대화', /연애|돈|일과|사람 관계|건강|마음|분야/],
  ['5 홈 칩', /홈 칩/],
  ['6 궁합', /궁합/],
  ['7 나의 기록', /나의 기록/],
  ['8 다음 날', /다음 날/],
];
const all = [...new Set(flags), ...errors];
const reached = log.map((x) => x.match(/########## \d+\. (.+)/)?.[1] ?? '');
const rows = FUNNEL.map(([name, re]) => {
  const got = reached.some((l) => re.test(l));
  const bad = all.filter((f) => re.test(f.match(/^\[(?:\d+\. )?([^\]]+)\]/)?.[1] ?? ''));
  return { name, score: got ? Math.max(0, 100 - bad.length * 10) : 0, bad: bad.length, got };
});
const total = Math.round(rows.reduce((s, r) => s + r.score, 0) / rows.length);
const pass = rows.every((r) => r.score === 100) && !errors.length;
writeFileSync(`${out}/score.txt`, [...rows.map((r) => `${r.name}: ${r.score}점${r.got ? '' : ' (못 감)'}${r.bad ? ` 걸린 것 ${r.bad}` : ''}`), `총점 ${total}점 ${pass ? '통과' : '미통과'}`].join('\n'));
console.log(`단계 ${step}, 걸린 것 ${new Set(flags).size}, 오류 ${errors.length}, 총점 ${total} ${pass ? '통과' : '미통과'}`);
await b.close();
process.exit(pass ? 0 : 1);
