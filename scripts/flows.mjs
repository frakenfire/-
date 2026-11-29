#!/usr/bin/env node
// 전 구간 흐름 점검 — 지금 홈(고민부터 고르기) 기준으로 쓰는 사람이 갈 수 있는
// 길을 전부 실제 브라우저로 끝까지 걷는다.
//
//   npm run build:web && npm run check:flows
//
// 잡는 것
//  - 고민 6 × 상황 4 × 생년월일 여러 명, 모든 조합에서 결과 화면이 뜨는가
//  - 토스 웹뷰처럼 애니메이션·requestAnimationFrame 이 멈춘 상태에서도 글이 보이는가
//    (opacity 0 에서 시작하는 진입 애니메이션이 멈추면 결과 화면 전체가 투명하게 갇힌다)
//  - 맨 위 점수와 '왜 N점인가요' 의 숫자가 같은가, 0점에 멈춰 있지 않은가
//  - undefined·NaN·null·[object 같은 깨진 글자, 콘솔 에러, 가로 스크롤
//  - 이름을 불러 주는가(내 사주로 본다는 느낌의 최소 조건)
//  - 결과 → 다른 고민 → 상황 → 쪽지 → 새 결과
//  - 뒤로가기 한 단계씩, 결과에서 새로고침, 같은 날 두 번 뽑기
//  - 봉투 링크(/gift/N), 궁합 딥링크(#/compat), 어제 쪽지 카드, 정보 고치기·지우기
//  - 저장소가 막힌 웹뷰
//
// 실패가 하나라도 있으면 종료 코드 1. 실패마다 화면 캡처를 release/flows/ 에 남긴다.

import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PORT = Number(process.env.FLOWS_PORT ?? 4175);
const BASE = `http://localhost:${PORT}/`;
const SHOT_DIR = fileURLToPath(new URL('../release/flows/', import.meta.url));
const QUICK = process.argv.includes('--quick');

let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch {
  console.error('❌ playwright-core 가 없어요. npm i -D playwright-core');
  process.exit(1);
}

// ── 결과 집계 ───────────────────────────────────────────────
const results = [];
const failShots = [];
function check(cond, name, detail = '') {
  results.push({ pass: !!cond, name, detail });
  if (!cond) console.error(`❌ ${name}${detail ? ` — ${detail}` : ''}`);
  return !!cond;
}

// ── 서버 ────────────────────────────────────────────────────
function startPreview() {
  return spawn(process.execPath, [fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url)), 'preview', '--port', String(PORT), '--strictPort'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    stdio: 'ignore',
  });
}
async function waitForServer(ms = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { if ((await fetch(BASE)).ok) return true; } catch { /* 아직 */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

// ── 데이터 ──────────────────────────────────────────────────
const CONCERNS = [
  { label: '일과 이직', options: ['다니는데 옮기고 싶어요', '지금은 쉬는 중이에요', '첫 직장을 구하고 있어요', '내 일을 해볼까 해요'] },
  { label: '돈', options: ['모으고 싶어요', '나가는 게 너무 많아요', '큰돈 쓸 일이 있어요', '투자를 생각 중이에요'] },
  { label: '연애', options: ['혼자예요', '썸을 타는 중이에요', '만나는 사람이 있어요', '헤어진 사람이 마음에 남아요'] },
  { label: '사람 관계', options: ['회사 사람이에요', '친구예요', '가족이에요', '새로 만난 사람이에요'] },
  { label: '몸과 컨디션', options: ['기운이 없어요', '잠을 잘 못 자요', '아픈 데가 있어요', '그냥 관리하고 싶어요'] },
  { label: '마음', options: ['불안해요', '지쳤어요', '결정을 못 하겠어요', '외로워요'] },
];

// 생년월일은 화면에서 휠로 돌리면 한 사람당 수십 초다. 저장소에 심어서 시작한다.
// 생년월일 화면 자체는 '처음 온 사람' 흐름에서 따로 손으로 넣어본다.
const PEOPLE = [
  { tag: '여·95·시각', b: { date: '1995-01-01', time: '11:30', name: '김한별', gender: 'female', calendar: 'solar' } },
  { tag: '남·88·시각모름', b: { date: '1988-07-15', time: null, name: '박준', gender: 'male', calendar: 'solar' } },
  { tag: '여·72·음력윤달', b: { date: '1972-06-10', time: '23:40', name: '이순자', gender: 'female', calendar: 'lunar', leap: false } },
  { tag: '남·05·자정근처', b: { date: '2005-02-04', time: '00:10', name: '최민', gender: 'male', calendar: 'solar' } },
  { tag: '여·61·입춘경계', b: { date: '1961-02-04', time: '05:00', name: '정말순', gender: 'female', calendar: 'solar' } },
];

// ── 브라우저 ─────────────────────────────────────────────────
// 토스 웹뷰가 광고에 덮이거나 화면이 가려졌을 때 그대로 흉내 낸다.
// 애니메이션은 '첫 프레임' 에서 멈추고(negative delay 를 주면 끝 프레임으로 가서
// 아무것도 못 잡는다), requestAnimationFrame 은 아예 안 돈다.
const FREEZE = () => {
  const css = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
  const put = () => {
    const s = document.createElement('style');
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put);
  else put();
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
};

const BLOCK_STORAGE = () => {
  const thrower = () => { throw new DOMException('blocked', 'SecurityError'); };
  Object.defineProperty(window, 'localStorage', { get: thrower, configurable: true });
  Object.defineProperty(window, 'sessionStorage', { get: thrower, configurable: true });
};

async function newPage(browser, { frozen = false, storage = 'ok', birth = null, extraStorage = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (birth || extraStorage) {
    await ctx.addInitScript(([b, extra]) => {
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      if (b) localStorage.setItem('tomorrowNoteBirth', JSON.stringify(b));
      if (extra) for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
    }, [birth, extraStorage]);
  }
  if (frozen) await ctx.addInitScript(FREEZE);
  if (storage === 'blocked') await ctx.addInitScript(BLOCK_STORAGE);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.__errs = [];
  page.on('console', (m) => { if (m.type() === 'error') page.__errs.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => page.__errs.push(`pageerror: ${e.message.slice(0, 160)}`));
  return page;
}

const wait = (p, ms) => p.waitForTimeout(ms);
const text = (p) => p.locator('body').innerText();

async function shot(page, name) {
  try {
    mkdirSync(SHOT_DIR, { recursive: true });
    const f = `${SHOT_DIR}${name.replace(/[^\w가-힣]+/g, '_').slice(0, 80)}.png`;
    await page.screenshot({ path: f, fullPage: false });
    failShots.push(f);
  } catch { /* 캡처 실패는 점검 실패가 아니다 */ }
}

// 버튼을 글자로 누른다. 애니메이션이 멈춘 상태에서도 눌려야 하므로 실제 클릭을 쓴다.
async function tap(page, label, { exact = true } = {}) {
  // 고민 고르기 화면처럼 버튼 안에 설명 한 줄이 같이 들어 있으면 정확히 맞는 이름이 없다.
  let btn = page.getByRole('button', { name: label, exact }).first();
  if (exact && !(await btn.count())) btn = page.getByRole('button', { name: label }).first();
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
}

// 화면 안에서 재는 것들 — 보이는가, 깨진 글자가 있는가
const PROBE = () => {
  const body = document.querySelector('.app__body');
  const kids = body ? [...body.children] : [];
  const faded = [];
  for (const el of document.querySelectorAll('.app__body *, .app__body')) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    if (!own) continue;
    let n = el, op = 1;
    while (n && n !== document.documentElement) { op *= parseFloat(getComputedStyle(n).opacity); n = n.parentElement; }
    const cs = getComputedStyle(el);
    if (op < 0.9 || cs.visibility === 'hidden') faded.push(`${own.slice(0, 16)}(${op.toFixed(2)})`);
  }
  const t = document.body.innerText;
  const broken = [...new Set((t.match(/[^\n]{0,12}(undefined|NaN|\bnull\b|\[object|Infinity|\{\{|\$\{)[^\n]{0,12}/g) || []))];
  return {
    text: t,
    kids: kids.length,
    faded: faded.slice(0, 6),
    fadedCount: faded.length,
    broken,
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    emptyBody: !body || body.innerText.trim().length < 20,
  };
};

async function probe(page, where, { expectName = null } = {}) {
  await wait(page, 350);
  const d = await page.evaluate(PROBE);
  let okAll = true;
  okAll &= check(!d.emptyBody, `${where} 빈 화면 아님`);
  okAll &= check(d.fadedCount === 0, `${where} 투명하게 갇힌 글 없음`, d.faded.join(' / '));
  okAll &= check(d.broken.length === 0, `${where} 깨진 글자 없음`, d.broken.join(' / '));
  okAll &= check(!d.overflowX, `${where} 가로 스크롤 없음`);
  okAll &= check(page.__errs.length === 0, `${where} 콘솔 에러 없음`, page.__errs.join(' | '));
  if (expectName) okAll &= check(d.text.includes(expectName), `${where} 이름을 불러 준다`, expectName);
  page.__errs.length = 0;
  if (!okAll) await shot(page, where);
  return d;
}

// 결과 화면 고유 검사
async function checkResult(page, where, { name, concern }) {
  // 쪽지 오픈(0.55s) + 로딩(1.4s) + 광고 자리 + 카운트업(0.9s)을 넉넉히 기다린다
  const t0 = Date.now();
  while (Date.now() - t0 < 9000) {
    if (/왜 \d+점인가요/.test(await text(page))) break;
    await wait(page, 300);
  }
  await wait(page, 1300);
  const d = await probe(page, where, { expectName: name });
  const head = d.text.match(/(\d+)점\n/);
  const why = d.text.match(/왜 (\d+)점인가요/);
  check(!!why, `${where} 결과 화면 도달`, why ? '' : d.text.slice(0, 80).replace(/\n/g, ' '));
  if (why) {
    check(head && head[1] === why[1], `${where} 맨 위 점수 = 근거 점수`, `${head?.[1]} vs ${why[1]}`);
    check(Number(why[1]) > 0, `${where} 점수가 0점이 아니다`, why[1]);
  }
  check(d.text.includes('다른 고민도 궁금하면'), `${where} '다른 고민' 이 보인다`);
  const others = CONCERNS.filter((c) => c.label !== concern).map((c) => c.label);
  const missing = others.filter((l) => !d.text.includes(l));
  check(missing.length === 0, `${where} 다른 고민 다섯 개가 다 있다`, missing.join(','));
  // 결과가 내 고민을 짚는가 — 고른 고민 이름이 점수 줄에 들어가야 한다
  check(d.text.includes(`${concern.replace('일과 이직', '일').replace('몸과 컨디션', '건강')}`) || d.text.includes(concern),
    `${where} 고른 고민을 짚는다`);
  return d;
}

// 쪽지는 계속 둥실 떠다닌다(note-float). Playwright 는 멈출 때까지 기다리다 시간 초과되므로
// 위치 확인만 하고 누른다. 사람 손가락은 멈출 때를 안 기다린다.
async function pickNote(page) {
  const note = page.locator('button.note').first();
  await note.waitFor({ state: 'visible' });
  await note.click({ force: true });
}

// 홈에서 고민 → (생년월일) → 상황 → 쪽지 → 결과
async function drawFromHome(page, { concern, option, fillBirth = null }) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await wait(page, 500);
  await tap(page, concern);
  await wait(page, 600);
  if (fillBirth) await fillBirth(page);
  await tap(page, option);
  await wait(page, 700);
  await pickNote(page);
}

// ── 점검 ────────────────────────────────────────────────────
async function matrix(browser) {
  // 모든 고민 × 상황 × 사람. 사람은 돌려가며 섞어 조합 수를 지킨다.
  // --quick 이면 고민마다 한 상황씩만.
  const jobs = [];
  CONCERNS.forEach((c, ci) => {
    c.options.forEach((o, oi) => {
      if (QUICK && oi > 0) return;
      const people = QUICK ? [PEOPLE[(ci + oi) % PEOPLE.length]] : PEOPLE;
      for (const p of people) jobs.push({ c, o, p, frozen: (ci + oi) % 2 === 0 });
    });
  });
  const LANES = 4;
  let i = 0;
  await Promise.all(Array.from({ length: LANES }, async () => {
    while (i < jobs.length) {
      const { c, o, p, frozen } = jobs[i++];
      const where = `[결과 ${c.label}/${o}/${p.tag}${frozen ? '/정지웹뷰' : ''}]`;
      const page = await newPage(browser, { frozen, birth: p.b });
      try {
        await drawFromHome(page, { concern: c.label, option: o });
        await checkResult(page, where, { name: p.b.name, concern: c.label });
      } catch (e) {
        check(false, `${where} 흐름 완주`, e.message.split('\n')[0]);
        await shot(page, where);
      }
      await page.context().close();
    }
  }));
}

async function firstVisit(browser, frozen) {
  const tag = frozen ? '/정지웹뷰' : '';
  const page = await newPage(browser, { frozen });
  try {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await probe(page, `[처음 홈${tag}]`);
    const t = await text(page);
    check(CONCERNS.every((c) => t.includes(c.label)), `[처음 홈${tag}] 고민 여섯 칸`);
    await tap(page, '돈');
    await wait(page, 600);
    check((await text(page)).includes('언제 태어났어요'), `[처음 홈${tag}] 고민 누르면 생년월일부터`);
    await probe(page, `[생년월일${tag}]`);
    // 빈 채로는 못 넘어간다
    const next = page.getByRole('button', { name: '다음', exact: true }).first();
    await next.click({ trial: false }).catch(() => {});
    await wait(page, 400);
    check((await text(page)).includes('언제 태어났어요'), `[생년월일${tag}] 이름·성별 없이 못 넘어간다`);
    await page.locator('.field__input').first().fill('한소리');
    await tap(page, '남자');
    // 휠로 해를 하나 바꿔 본다
    const year = page.locator('.wheel').filter({ has: page.getByRole('listbox', { name: '태어난 해' }) }).getByRole('option', { name: '1990', exact: true }).first();
    if (await year.count()) { await year.scrollIntoViewIfNeeded(); await year.click(); await wait(page, 300); }
    await tap(page, '다음');
    await wait(page, 700);
    const t2 = await text(page);
    check(t2.includes('모으고 싶어요'), `[생년월일${tag}] 넣고 나면 고른 고민(돈)의 상황으로`, t2.slice(0, 60).replace(/\n/g, ' '));
    await probe(page, `[상황 고르기${tag}]`);
    await tap(page, '모으고 싶어요');
    await wait(page, 700);
    await probe(page, `[쪽지 고르기${tag}]`);
    await pickNote(page);
    await checkResult(page, `[처음 온 사람 결과${tag}]`, { name: '한소리', concern: '돈' });

    // 다른 고민으로 이어 보기
    const other = page.locator('.sec-card button', { hasText: '연애' }).first();
    await other.scrollIntoViewIfNeeded();
    await other.click();
    await wait(page, 1200);
    const t3 = await text(page);
    check(t3.includes('지금 어떤 사이예요'), `[다른 고민${tag}] 누르면 연애 상황 묻기로`, t3.slice(0, 60).replace(/\n/g, ' '));
    await tap(page, '혼자예요');
    await wait(page, 700);
    await pickNote(page);
    await checkResult(page, `[다른 고민 결과${tag}]`, { name: '한소리', concern: '연애' });

    // 결과에서 새로고침 — 빈 화면이나 '불러오지 못했어요' 에 갇히지 않는다
    await page.reload({ waitUntil: 'networkidle' });
    await wait(page, 900);
    const t4 = await text(page);
    check(!t4.includes('쪽지를 불러오지 못했어요'), `[새로고침${tag}] 결과에서 새로고침해도 안 깨진다`, t4.slice(0, 60).replace(/\n/g, ' '));
    await probe(page, `[새로고침 뒤${tag}]`);

    // 다시 열면 생년월일을 다시 안 묻는다
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await wait(page, 500);
    const home2 = await text(page);
    check(home2.includes('한소리'), `[다시 온 홈${tag}] 넣은 정보를 보여준다`);
    await tap(page, '마음');
    await wait(page, 600);
    check(!(await text(page)).includes('언제 태어났어요'), `[다시 온 홈${tag}] 생년월일을 다시 안 묻는다`);
  } catch (e) {
    check(false, `[처음 온 사람${tag}] 흐름 완주`, e.message.split('\n')[0]);
    await shot(page, `처음온사람${tag}`);
  }
  await page.context().close();
}

async function backNav(browser) {
  const page = await newPage(browser, { birth: PEOPLE[0].b });
  try {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await wait(page, 400);
    await tap(page, '일과 이직');
    await wait(page, 500);
    await tap(page, '내 일을 해볼까 해요');
    await wait(page, 600);
    const back = () => page.locator('button.app__nav-back').first().click();
    await back(); await wait(page, 600);
    check((await text(page)).includes('지금 일은 어떤 상태예요'), '[뒤로] 쪽지 → 상황');
    await back(); await wait(page, 600);
    check((await text(page)).includes('요즘 뭐가'), '[뒤로] 상황 → 홈');
    // 결과에서 뒤로 — 지나간 쪽지 고르기로 떨어지면 안 된다
    await tap(page, '돈'); await wait(page, 500);
    await tap(page, '큰돈 쓸 일이 있어요'); await wait(page, 600);
    await pickNote(page);
    await checkResult(page, '[뒤로 전 결과]', { name: PEOPLE[0].b.name, concern: '돈' });
    await back(); await wait(page, 800);
    const t = await text(page);
    check(!t.includes('쪽지 한 장을 골라요'), '[뒤로] 결과에서 뒤로가 이미 고른 쪽지 화면으로 안 간다', t.slice(0, 50).replace(/\n/g, ' '));
    await probe(page, '[뒤로 뒤 화면]');
    // 브라우저(안드로이드) 뒤로가기
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await tap(page, '마음'); await wait(page, 500);
    await page.goBack(); await wait(page, 700);
    check((await text(page)).includes('요즘 뭐가'), '[기기 뒤로] 상황 → 홈');
  } catch (e) {
    check(false, '[뒤로] 흐름 완주', e.message.split('\n')[0]);
    await shot(page, '뒤로');
  }
  await page.context().close();
}

async function sameDayTwice(browser) {
  const page = await newPage(browser, { birth: PEOPLE[1].b, frozen: true });
  try {
    for (const [c, o] of [['돈', '모으고 싶어요'], ['돈', '모으고 싶어요'], ['사람 관계', '가족이에요']]) {
      await drawFromHome(page, { concern: c, option: o });
      await checkResult(page, `[같은 날 여러 번 ${c}/${o}]`, { name: PEOPLE[1].b.name, concern: c });
    }
  } catch (e) {
    check(false, '[같은 날 여러 번] 흐름 완주', e.message.split('\n')[0]);
    await shot(page, '같은날');
  }
  await page.context().close();
}

async function gift(browser) {
  for (const frozen of [false, true]) {
    const tag = frozen ? '/정지웹뷰' : '';
    const page = await newPage(browser, { frozen });
    try {
      await page.goto(`${BASE}gift?m=1`, { waitUntil: 'networkidle' });
      await wait(page, 600);
      check((await text(page)).includes('누군가 작은 행운을 보냈어요'), `[봉투${tag}] 링크로 열면 봉투`);
      await probe(page, `[봉투${tag}]`);
      await tap(page, '봉투 열어보기');
      await wait(page, 800);
      await probe(page, `[열린 봉투${tag}]`);
      await tap(page, '나도 오늘 쪽지 열어보기');
      await wait(page, 700);
      const t = await text(page);
      check(t.includes('언제 태어났어요') || t.includes('요즘 뭐가'), `[봉투${tag}] 내 쪽지로 이어진다`, t.slice(0, 50).replace(/\n/g, ' '));
      await page.locator('.field__input').first().fill('봉투손님');
      await tap(page, '여자');
      await tap(page, '다음');
      await wait(page, 700);
      const t2 = await text(page);
      check(t2.includes('요즘 뭐가'), `[봉투${tag}] 생년월일 뒤 고민 고르기`, t2.slice(0, 50).replace(/\n/g, ' '));
      await tap(page, '몸과 컨디션'); await wait(page, 600);
      await tap(page, '잠을 잘 못 자요'); await wait(page, 700);
      await pickNote(page);
      await checkResult(page, `[봉투 손님 결과${tag}]`, { name: '봉투손님', concern: '몸과 컨디션' });
      // 다시 열면 같은 봉투가 또 뜨지 않는다
      await page.reload({ waitUntil: 'networkidle' });
      await wait(page, 700);
      check(!(await text(page)).includes('누군가 작은 행운을 보냈어요'), `[봉투${tag}] 다시 열면 봉투가 또 안 뜬다`);
    } catch (e) {
      check(false, `[봉투${tag}] 흐름 완주`, e.message.split('\n')[0]);
      await shot(page, `봉투${tag}`);
    }
    await page.context().close();
  }
}

async function compat(browser) {
  for (const frozen of [false, true]) {
    const tag = frozen ? '/정지웹뷰' : '';
    const page = await newPage(browser, { frozen, birth: PEOPLE[0].b });
    try {
      await page.goto(`${BASE}#/compat`, { waitUntil: 'networkidle' });
      await wait(page, 900);
      await probe(page, `[궁합${tag}]`);
      const btns = await page.locator('.app__body button').all();
      check(btns.length > 3, `[궁합${tag}] 누를 게 있다`, String(btns.length));
      await page.locator('button.app__nav-back').first().click();
      await wait(page, 700);
      check((await text(page)).includes('요즘 뭐가'), `[궁합${tag}] 뒤로가면 홈`);
    } catch (e) {
      check(false, `[궁합${tag}] 흐름 완주`, e.message.split('\n')[0]);
      await shot(page, `궁합${tag}`);
    }
    await page.context().close();
  }
}

async function yesterdayAndEdit(browser) {
  const y = new Date(Date.now() + 9 * 3600e3 - 86400e3).toISOString().slice(0, 10);
  const page = await newPage(browser, {
    birth: PEOPLE[2].b,
    extraStorage: { tomorrowNoteLastNote: JSON.stringify({ dateKey: y, title: '어제 쪽지 제목', doItem: '어제 할 일' }) },
  });
  try {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await wait(page, 600);
    await probe(page, '[어제 쪽지가 있는 홈]', { expectName: PEOPLE[2].b.name });
    // 정보 고치기 → 생년월일 화면 → 저장 → 홈(또는 뽑기)
    await tap(page, '고치기');
    await wait(page, 700);
    check((await text(page)).includes('언제 태어났어요'), '[고치기] 생년월일 화면이 열린다');
    await probe(page, '[고치기 화면]');
    await page.locator('.field__input').first().fill('이순');
    const save = page.locator('.app__bottom button, .btn--primary').first();
    await save.click();
    await wait(page, 800);
    await probe(page, '[고친 뒤]');
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await wait(page, 500);
    check((await text(page)).includes('이순'), '[고치기] 고친 이름이 남는다');
    // 지우기
    await tap(page, '고치기');
    await wait(page, 600);
    const del = page.getByRole('button', { name: /지우기|삭제/ }).first();
    if (await del.count()) {
      page.once('dialog', (dl) => dl.accept());
      await del.scrollIntoViewIfNeeded();
      await del.click();
      await wait(page, 600);
      const confirm = page.getByRole('button', { name: /지울게요|지우기|삭제/ }).last();
      if ((await text(page)).includes('언제 태어났어요') && (await confirm.count())) { await confirm.click().catch(() => {}); await wait(page, 600); }
      await page.goto(BASE, { waitUntil: 'networkidle' });
      await wait(page, 500);
      check(!(await text(page)).includes('이순'), '[지우기] 지우면 이름이 사라진다');
      await probe(page, '[지운 뒤 홈]');
    } else check(false, '[지우기] 지우는 버튼이 있다');
  } catch (e) {
    check(false, '[어제·고치기·지우기] 흐름 완주', e.message.split('\n')[0]);
    await shot(page, '어제고치기');
  }
  await page.context().close();
}

async function storageBlocked(browser) {
  const page = await newPage(browser, { storage: 'blocked', frozen: true });
  try {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await wait(page, 500);
    await probe(page, '[저장소 막힘 홈]');
    await tap(page, '일과 이직');
    await wait(page, 600);
    await page.locator('.field__input').first().fill('막힘이');
    await tap(page, '여자');
    await tap(page, '다음');
    await wait(page, 700);
    await tap(page, '첫 직장을 구하고 있어요');
    await wait(page, 700);
    await pickNote(page);
    await checkResult(page, '[저장소 막힘 결과]', { name: '막힘이', concern: '일과 이직' });
  } catch (e) {
    check(false, '[저장소 막힘] 흐름 완주', e.message.split('\n')[0]);
    await shot(page, '저장소막힘');
  }
  await page.context().close();
}

// ── 실행 ────────────────────────────────────────────────────
const server = startPreview();
let code = 0;
try {
  if (!(await waitForServer())) {
    console.error(`❌ 미리보기 서버(${BASE})가 안 떴어요. npm run build:web 을 먼저 하세요.`);
    process.exit(1);
  }
  const browser = await chromium.launch({
    args: ['--no-sandbox'],
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  });
  try {
    const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
    const SUITES = { firstVisit: async () => { await firstVisit(browser, false); await firstVisit(browser, true); }, backNav, sameDayTwice, gift, compat, yesterdayAndEdit, storageBlocked, matrix };
    for (const [name, fn] of Object.entries(SUITES)) {
      if (only && only !== name) continue;
      const t0 = Date.now();
      await (fn.length ? fn(browser) : fn());
      console.log(`· ${name} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
  } finally {
    await browser.close();
  }
} catch (e) {
  check(false, '점검 실행', e.message.split('\n')[0]);
} finally {
  server.kill();
}

const failed = results.filter((r) => !r.pass);
console.log(`\n전 구간 흐름 점검: 통과 ${results.length - failed.length} / ${results.length}${failed.length ? `  ❌ 실패 ${failed.length}` : ''}`);
if (failShots.length) console.log(`실패 화면 캡처: release/flows/ (${failShots.length}장)`);
if (failed.length) code = 1;
process.exit(code);
