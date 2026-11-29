#!/usr/bin/env node
// 쪽지 속 까치 대화 — 모든 버튼 갈래를 끝까지 눌러 보는 점검.
//
//   node kkachi/check-note-talk.mjs <까치.html> [--quick] [--days=8] [--dump=dir]
//
// 쪽지를 열면 까치가 버튼으로 몇 번 주고받는다. 이 앱에서 가장 중요한 자리다.
// 한 길만 눌러서는 다른 갈래에서 막히는 걸 못 본다. 그래서
//  1. 갈래 탐색: 고민 6 × 상황 4 마다, 버튼이 갈라지는 자리에서 모든 버튼을 눌러 본다.
//     대화 상태(localStorage)를 저장했다가 갈래마다 되살려서 처음부터 다시 누르지 않는다.
//     시계를 앞당겨 까치가 한 줄씩 말하는 기다림도 없앤다.
//  2. 하루하루: 같은 사람이 여러 날 쪽지를 연다. 둘째 날 "어제 한 일 어땠어요?",
//     내 이야기 묻기, 7일 출석 선물이 제때 나오는지.
//  3. 매 자리마다: 까치 답이 붙는지, 버튼이 다시 뜨거나 대화가 제대로 끝나는지(막힌 곳),
//     깨진 글자·같은 문장 반복·지난 날짜·44px 미만 버튼·콘솔 에러, 점수가 쪽지와 같은지.
//
// AI 서버는 가짜 응답으로 바꾼다. 실패 응답 갈래도 따로 본다.

import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';

const require = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)));
const { chromium } = require('playwright-core');
const file = process.argv[2];
if (!file) {
  console.error('사용법: node kkachi/check-note-talk.mjs <까치.html> [--quick] [--days=8] [--dump=dir]');
  process.exit(1);
}
const QUICK = process.argv.includes('--quick');
const DAYS = Number(process.argv.find((a) => a.startsWith('--days='))?.slice(7) ?? 8);
const DUMP = process.argv.find((a) => a.startsWith('--dump='))?.slice(7) ?? null;
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? null;
const URL0 = pathToFileURL(file).href;
const START = new Date('2026-11-29T10:30:00+09:00');

const PEOPLE = [
  { date: '1994-12-30', time: '11:30', name: '홍길동', gender: 'female', calendar: 'solar' },
  { date: '1988-07-15', time: null, name: '박준', gender: 'male', calendar: 'solar' },
  { date: '1961-02-04', time: '05:00', name: '정말순', gender: 'female', calendar: 'solar' },
  { date: '2005-02-04', time: '00:10', name: '최민', gender: 'male', calendar: 'solar' },
  { date: '1979-09-09', time: '19:45', name: '선우', gender: 'female', calendar: 'solar' },
];

const fails = [];
let pass = 0;
const failSeen = new Set();
function check(c, name, detail = '') {
  if (c) pass += 1;
  else {
    fails.push(name);
    const key = name.replace(/\[[^\]]*\]\s*/, '');
    if (!failSeen.has(key) || fails.length < 40) console.log('X', name, detail ? `— ${String(detail).slice(0, 300)}` : '');
    failSeen.add(key);
  }
  return !!c;
}

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
});

// ── 페이지 ──────────────────────────────────────────────
async function newPage({ birth, ai = 'ok', now = START }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.clock.install({ time: now });
  await ctx.addInitScript((b) => {
    try {
      if (!localStorage.getItem('tomorrowNoteBirth')) localStorage.setItem('tomorrowNoteBirth', JSON.stringify(b));
    } catch {
      /* no-op */
    }
  }, birth);
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.errs = [];
  p.aiCalls = [];
  p.varyCalls = [];
  p.aiMode = ai;
  p.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) p.errs.push(m.text().slice(0, 160));
  });
  p.on('pageerror', (e) => p.errs.push(`PAGEERR ${e.message.slice(0, 200)}`));
  await p.route('**/todaynote-ai.vercel.app/**', async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    // 까치 첫마디(사용자가 고른 말에 반응하는 한 문장)는 질문 답과 따로 센다
    if (String(body.q).startsWith('[까치 첫마디]')) {
      p.varyCalls.push(body);
      if (p.aiMode === 'fail') return route.fulfill({ status: 500, body: 'x' });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ a: `가짜 첫마디 ${['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][(p.varyCalls.length - 1) % 10]}, 그 마음 잘 알겠어요.`, next: [], left: 30 }) });
    }
    p.aiCalls.push(body);
    if (p.aiMode === 'fail') return route.fulfill({ status: 500, body: 'x' });
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ a: `가짜 서버 답이에요. 물어본 말은 "${body.q}"이고 자료는 ${String(body.ctx).split('\n').length}줄 받았어요.`, next: [`${body.q.slice(0, 6)} 더 알려줘`, '그럼 이번 주는 어때?'], left: 30 }),
    });
  });
  await p.route('**/script.google.com/**', (r) => r.fulfill({ status: 200, body: '' }));
  await p.goto(URL0);
  await run(p, 1500);
  return p;
}

// 시계를 앞당겨 타이머를 돌린다. 까치가 한 줄씩 말하는 간격(최대 2.6초)을 건너뛴다.
async function run(p, ms) {
  let left = ms;
  while (left > 0) {
    const step = Math.min(left, 400);
    await p.clock.runFor(step);
    await p.waitForTimeout(15);
    left -= step;
  }
}

const tap = async (p, text) => {
  const btn = p.getByRole('button', { name: text, exact: true }).first();
  if (await btn.count()) return btn.click({ force: true });
  // 광고 버튼은 "▷" "광고" 표식과 글이 따로 그려져 글자 그대로는 안 잡힌다. 표식을 떼고 찾는다
  const plain = typeof text === 'string' ? text.replace(/^▷\s*광고\s*/, '') : text;
  try {
    return await p.locator('button', { hasText: plain }).first().click({ force: true, timeout: 4000 });
  } catch (e) {
    const have = await p.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.innerText.replace(/\u00a0/g, ' ').trim().replace(/\s+/g, ' ')).filter(Boolean).join(' / '));
    throw new Error(`"${text}" 버튼이 없음. 있는 버튼: ${have.slice(0, 200)}`);
  }
};

// 쪽지 속 대화의 지금 모습
const READ = () => {
  const kc = document.querySelector('section.kc[aria-label="까치가 전하는 오늘의 쪽지"]');
  const t = document.body.innerText.replace(/\u00a0/g, ' ');
  if (!kc) return { kc: false, t, rows: [], buttons: [], gone: t.replace(/\s+/g, ' ').slice(0, 160) };
  const rows = [...kc.children].map((el) => {
    const me = el.querySelector('.kc-bub--me');
    const bub = el.querySelector('.kc-bub:not(.kc-bub--me)');
    if (el.querySelector('.kc-typing')) return { typing: true };
    if (me) return { me: me.innerText.replace(/\u00a0/g, ' ').trim() };
    if (el.querySelector('.kc-note')) return { note: el.innerText.replace(/\u00a0/g, ' ').trim() };
    if (bub) return { bird: [...bub.querySelectorAll('.kc-s, :scope > *')].length ? bub.innerText.replace(/\u00a0/g, ' ').trim() : bub.innerText.replace(/\u00a0/g, ' ').trim() };
    if (el.querySelector('.kc-picks')) return { picks: [...el.querySelectorAll('button')].map((b) => b.innerText.replace(/\u00a0/g, ' ').trim().replace(/\s+/g, ' ')) };
    if (el.querySelector('.kc-ask')) return { ask: true };
    const txt = el.innerText.replace(/\u00a0/g, ' ').trim();
    return txt ? { other: txt } : null;
  }).filter(Boolean);
  const picksEl = kc.querySelector('.kc-picks');
  const buttons = picksEl ? [...picksEl.querySelectorAll('button')].map((b) => b.innerText.replace(/\u00a0/g, ' ').trim().replace(/\s+/g, ' ')) : [];
  const small = picksEl
    ? [...picksEl.querySelectorAll('button')].filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && (r.height < 44 || r.width < 44);
      }).map((b) => b.innerText.replace(/\u00a0/g, ' ').trim())
    : [];
  const faded = [];
  for (const el of kc.querySelectorAll('*')) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    if (!own || el.closest('button:disabled')) continue;
    let n = el;
    let op = 1;
    while (n && n !== document.documentElement) {
      op *= parseFloat(getComputedStyle(n).opacity);
      n = n.parentElement;
    }
    if (op < 0.9) faded.push(own.slice(0, 14));
  }
  return {
    kc: true,
    t,
    rows,
    buttons,
    small,
    faded,
    typing: !!kc.querySelector('.kc-typing'),
    askBox: !!kc.querySelector('.kc-ask'),
    left: kc.querySelector('.kc-left')?.innerText.replace(/\u00a0/g, ' ').trim() ?? null,
    resultCard: !!document.querySelector('#result-talk'),
    more: t.includes('더 자세히 보기'),
    score: Number((t.match(/연애운|직장운|금전운|대인운|건강운|마음운/) && kc.querySelector('.kc-note__score b')?.innerText.replace(/\u00a0/g, ' ').replace(/\D/g, '')) || 0),
    // 글자가 말풍선·쪽지 카드·버튼 밖으로 넘치는가
    over: [...kc.querySelectorAll('.kc-bub, .kc-note, .kc-pick, .kc-stop')].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.innerText.slice(0, 24)),
    // 까치 얼굴과 움직임
    faces: [...kc.querySelectorAll('img.kc-face')].map((img) => img.getAttribute('src').slice(-40)),
    noteBirdAnim: kc.querySelector('.kc-note__bird img') ? getComputedStyle(kc.querySelector('.kc-note__bird img')).animationName : undefined,
    talkingAnim: (() => {
      const rows = [...kc.children];
      const pi = rows.findIndex((r) => r.querySelector('.kc-picks, .kc-ask'));
      if (pi < 1) return null;
      const face = rows[pi - 1].querySelector('img.kc-face');
      return face ? getComputedStyle(face).animationName : 'no-face';
    })(),
  };
};

async function settle(p, maxMs = 30000) {
  let s = await p.evaluate(READ);
  let waited = 0;
  while (waited < maxMs) {
    if (s.kc && !s.typing && (s.buttons.length || s.askBox || s.resultCard)) {
      if (s.small.length) {
        await p.waitForTimeout(250);
        s.small2 = (await p.evaluate(READ)).small;
      }
      return s;
    }
    await run(p, 500);
    waited += 500;
    s = await p.evaluate(READ);
  }
  return s;
}

// ── 글 검사 ─────────────────────────────────────────────
const today = (d) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
function textChecks(tag, s, dateKey) {
  // s.small 은 settle 직후 잰 값. 작게 나오면 호출한 쪽에서 다시 잰 값(s.small2)으로 판단한다
  const birds = s.rows.filter((r) => r.bird).map((r) => r.bird);
  const all = [...birds, ...s.rows.filter((r) => r.note).map((r) => r.note)].join('\n');
  const broken = all.match(/[^\n]{0,12}(undefined|NaN|\bnull\b|\[object|Infinity|\$\{|\{\{)[^\n]{0,12}/);
  check(!broken, `${tag} 깨진 글자 없음`, broken?.[0]);
  const odd = all.match(/[^\n]{0,14}(\.\.(?!\.)|요요\.|[가-힣]  [가-힣]|\(\)|, ,|을를|은는|와과|으로로|이에요요|예요요)[^\n]{0,14}/);
  check(!odd, `${tag} 어색한 글자 조합 없음`, odd?.[0]);
  // 같은 문장이 두 번 — 까치 말풍선끼리만 본다(쪽지 카드와 겹치는 건 '쪽지에서 말한' 인용이라 허용)
  const sents = birds.flatMap((b) => b.split(/\n|(?<=[.?!])\s+/)).map((x) => x.trim()).filter((x) => x.length > 14);
  const dup = sents.find((x, i) => sents.indexOf(x) !== i);
  check(!dup, `${tag} 까치가 같은 문장을 두 번 하지 않음`, dup);
  // 지난 날짜를 '좋은 날'로 말하지 않는다
  const [ty, tm, td] = dateKey.split('-').map(Number);
  for (const m of all.matchAll(/(\d{1,2})월 (\d{1,2})일(과|이|은|,|\)| )/g)) {
    const mm = Number(m[1]);
    const dd = Number(m[2]);
    const y = mm < tm - 6 ? ty + 1 : ty;
    const when = new Date(Date.UTC(y, mm - 1, dd));
    const now = new Date(Date.UTC(ty, tm - 1, td));
    const ctx = all.slice(Math.max(0, m.index - 30), m.index + 30);
    if (/좋은 날|피하는|좋아요|이에요\./.test(ctx) && /앞으로|다음 주|좋은 날/.test(ctx)) check(when >= now, `${tag} 앞으로의 날짜가 오늘 이후`, ctx.replace(/\n/g, ' '));
  }
  const small = s.small2 ?? s.small;
  check(small.length === 0, `${tag} 대화 버튼이 44px 이상`, small.join(','));
  check(s.faded.length === 0, `${tag} 투명하게 갇힌 글 없음`, s.faded.join(','));
  check(!s.over || s.over.length === 0, `${tag} 글자가 말풍선·버튼 밖으로 넘치지 않음`, (s.over || []).join(' / '));
  // 까치가 움직인다: 쪽지 위 까치는 둥실, 지금 말하는 까치는 갸웃
  if (s.noteBirdAnim !== undefined) check(/kk-bob/.test(s.noteBirdAnim), `${tag} 쪽지 위 까치가 움직인다`, s.noteBirdAnim);
  if (s.talkingAnim && s.talkingAnim !== 'no-face') check(/kk-idle/.test(s.talkingAnim), `${tag} 지금 말하는 까치가 움직인다`, s.talkingAnim);
}

// ── 쪽지 열기 ───────────────────────────────────────────
const CONCERNS = ['일과 이직', '돈', '연애', '사람 관계', '몸과 컨디션', '마음'];
async function openNote(p, concern, optionIndex, noteIndex = 0) {
  const home = await p.evaluate(() => document.body.innerText.replace(/\u00a0/g, ' '));
  if (/오늘 쪽지 (다시 보기|이어 보기)/.test(home) && !concern) {
    await tap(p, /오늘 쪽지 (다시 보기|이어 보기)/);
    await run(p, 1200);
    return settle(p);
  }
  await tap(p, home.includes('오늘 쪽지 열기') ? '오늘 쪽지 열기' : '다른 고민도 보기');
  await run(p, 600);
  const who = p.getByRole('button', { name: /정보로 볼게요/ }).first();
  if (await who.count()) {
    await who.click({ force: true });
    await run(p, 700);
  }
  await p.locator('button', { hasText: concern }).first().click({ force: true });
  await run(p, 700);
  const opts = p.locator('.app__body button:not(.app__nav-back)');
  const n = await opts.count();
  const labels = [];
  for (let i = 0; i < n; i += 1) labels.push((await opts.nth(i).innerText()).replace(/\s*›\s*/, '').trim());
  const real = labels.filter((x) => x && !/^‹$/.test(x));
  await p.locator('.app__body button', { hasText: real[optionIndex % real.length] }).first().click({ force: true });
  await run(p, 900);
  await p.locator('button.note').nth(noteIndex).click({ force: true });
  await run(p, 3000);
  return settle(p);
}

const snapshot = (p) => p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]))));
const missTap = [];
async function restore(p, snap) {
  await p.evaluate((s) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v);
  }, snap);
  await p.reload();
  await run(p, 1500);
  // 새로고침하면 브라우저가 스크롤 자리를 되살려, 버튼이 미리보기 상단바 밑에 깔린 채로 눌리는 일이 있었다
  await p.evaluate(() => window.scrollTo(0, 0));
  await tap(p, /오늘 쪽지 (다시 보기|이어 보기)/);
  await run(p, 1500);
  // 한 번 눌렀는데 쪽지가 안 열리면 사용자도 겪는 문제다. 따로 세어 두고(missTap) 한 번 더 눌러 본다
  if (!(await p.locator('section.kc').count())) {
    missTap.push(await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /오늘 쪽지/.test(b.innerText)).map((b) => `${b.innerText.replace(/\s+/g, ' ')}@${Math.round(b.getBoundingClientRect().top)}:${b.disabled}`).join(' | ')));
    await tap(p, /오늘 쪽지 (다시 보기|이어 보기)/);
    await run(p, 2500);
  }
  return settle(p);
}

// ── 1. 갈래 탐색 ────────────────────────────────────────
// AI 자리에서는 버튼 수가 많아 갈래가 폭발한다. 거기서는 버튼마다 한 번씩만 눌러 보고
// (각각 한 단계), 따로 한 줄로 한도·광고·이제 됐어까지 끝까지 간다.
const STOP = '오늘은 그만할래';
const DONE = '이제 됐어';
const ASK = '직접 물어볼래';
const isAiStage = (s) => s.rows.some((r) => r.bird && /쪽지 보고 더 궁금한 거 있어요/.test(r.bird));

async function explore(ci, oi, person, frozenNote = 0) {
  const tag0 = `[${CONCERNS[ci]}/상황${oi + 1}/${person.name}]`;
  const p = await newPage({ birth: person });
  const transcripts = [];
  let nodes = 0;
  let ends = 0;
  try {
    let s = await openNote(p, CONCERNS[ci], oi, (ci + oi) % 6);
    check(s.kc, `${tag0} 쪽지 속 대화가 뜬다`);
    const noteScore = s.score;
    check(noteScore > 0, `${tag0} 쪽지에 점수가 있다`, String(noteScore));
    const dateKey = today(START);
    const stack = [{ path: [], snap: await snapshot(p) }];
    const seenAi = new Set();
    const faceKinds = new Set();
    while (stack.length) {
      const { path, snap } = stack.pop();
      s = path.length ? await restore(p, snap) : await restore(p, snap);
      const tag = `${tag0} ${path.length ? path.join(' > ') : '처음'}`;
      nodes += 1;
      if (!check(s.kc, `${tag} 쪽지 대화가 화면에 있다`, s.gone)) continue;
      // 자유 입력은 AI 비용이 끝없어 뺐다. 정해진 질문만 있어야 한다
      check(!s.buttons.includes(ASK) && !s.askBox, `${tag} 직접 물어볼래(자유 입력)가 없다`, s.buttons.join('/'));
      check(!s.rows.some((r) => /직접 써서/.test(r.bird || '')), `${tag} 직접 써서 물어보라는 말이 없다`);
      check(!s.typing, `${tag} 까치가 말을 끝낸다(멈춤 없음)`);
      textChecks(tag, s, dateKey);
      for (const fsrc of s.faces || []) faceKinds.add(fsrc);
      check(p.errs.length === 0, `${tag} 콘솔 에러 없음`, p.errs.join(' | '));
      p.errs.length = 0;
      const ended = /오늘은 여기까지 할게요|내일 새 쪽지로 다시 만나요/.test(s.rows.map((r) => r.bird || '').join(' '));
      if (!s.buttons.length && !s.askBox) {
        check(ended, `${tag} 버튼이 없으면 대화가 끝인사로 끝난다(막힌 곳 없음)`, s.rows.slice(-2).map((r) => r.bird || r.me || '').join(' / '));
        check(s.resultCard && s.more, `${tag} 끝나면 결과 화면 나머지가 펼쳐진다`);
        ends += 1;
        if (transcripts.length < 3) transcripts.push({ path, rows: s.rows });
        continue;
      }
      const ai = isAiStage(s);
      const options = s.buttons.filter((b) => b !== STOP);
      // 그만하기는 어느 자리에서든 한 번씩 확인(처음 자리와 AI 자리 첫 진입에서만)
      const tryStop = path.length === 0 || (ai && !seenAi.has('stop'));
      if (tryStop) {
        if (ai) seenAi.add('stop');
        await tap(p, STOP);
        await run(p, 4000);
        const t = await settle(p);
        const ok = /알겠어요|오늘은 여기까지/.test(t.rows.map((r) => r.bird || '').join(' '));
        check(ok && !t.buttons.length, `${tag} > 그만할래 끝인사`, t.buttons.join('/'));
        check(t.resultCard && t.more, `${tag} > 그만할래 뒤 결과 화면이 펼쳐진다`);
        s = await restore(p, snap);
      }
      for (const b of options) {
        if (ai) {
          // AI 자리: 버튼 종류마다 한 번만
          const kind = b === ASK ? 'ask' : b === DONE ? 'done' : /광고/.test(b) ? 'ad' : /더 알려줘|이번 주는/.test(b) ? 'next' : `p:${b.replace(/\d+/g, 'N')}`;
          if (seenAi.has(kind)) continue;
          seenAi.add(kind);
        }
        if (path.length > 14) {
          check(false, `${tag} 대화가 너무 길다(15번 넘게 눌러도 안 끝남)`);
          break;
        }
        s = await restore(p, snap);
        const before = s.rows.filter((r) => r.bird).length;
        const calls = p.aiCalls.length;
        await tap(p, b);
        await run(p, 600);
        if (b === ASK) {
          const box = await p.locator('.kc-ask__in').count();
          check(box === 1, `${tag} > ${b} 입력창이 뜬다`);
          if (box) {
            await p.locator('.kc-ask__in').fill('내 사주로 이번 겨울 조심할 건 뭐야?');
            await p.locator('.kc-ask__in').press('Enter');
          }
        }
        await run(p, 6000);
        const t = await settle(p);
        const after = t.rows.filter((r) => r.bird).length;
        const reply = t.rows.slice(-6).map((r) => r.bird || r.me || '').join(' / ');
        check(after > before || (b === DONE && /오늘은 여기까지/.test(reply)) || /광고/.test(b), `${tag} > ${b} 누르면 까치가 답한다`, reply);
        // 쪽지와 까치 답이 맞물리는가 — "그럼 오늘 ○○ 해 볼까요, 아니면 △△ 할까요?" 자리
        const lastBird = [...s.rows].reverse().find((r) => r.bird)?.bird ?? '';
        const noteTxt = s.rows.find((r) => r.note)?.note ?? '';
        const band = /점으로 좋은 편이라/.test(noteTxt) ? 'good' : /점으로 무난한 편이라/.test(noteTxt) ? 'ok' : /점으로 조금 약한 편이라/.test(noteTxt) ? 'hard' : null;
        if (/^그럼 /.test(lastBird) && options.length === 2) {
          check(!!band, `${tag} 쪽지에서 오늘 점수 구간을 읽는다`, noteTxt.slice(0, 120));
          const active = options.indexOf(b) === 0;
          const said = t.rows.filter((r) => r.bird).slice(before).map((r) => r.bird).join(' ');
          const want = {
            'good/true': /해 볼 만한 날/,
            'good/false': /아쉽지만/,
            'ok/true': /쪽지에서는[\s\S]+그 선을 지키면서 해 보세요/,
            'ok/false': /그렇게 해도 괜찮아요\.\s*쪽지에서는[\s\S]+고 했어요/,
            'hard/true': /그래도 하기로 했다면/,
            'hard/false': /쪽지에서 말한 대로 오늘은 그게 맞아요/,
          }[`${band}/${active}`];
          if (want) check(want.test(said), `${tag} > ${b} 쪽지(${band})와 맞는 답을 한다(${active ? '하는 쪽' : '안 하는 쪽'})`, said.slice(0, 160));
          check(!(band !== 'hard' && /그게 맞아요/.test(said) && !active) || band === 'hard', `${tag} > ${b} 쪽지와 반대인데 맞다고 하지 않는다`, said.slice(0, 120));
        }
        if (ai && b !== DONE && !/광고/.test(b)) check(p.aiCalls.length === calls + 1, `${tag} > ${b} AI 에 한 번 묻는다`, `${p.aiCalls.length - calls}번`);
        if (ai && p.aiCalls.length > calls) {
          const ctx = p.aiCalls[p.aiCalls.length - 1].ctx;
          check(/오늘 날짜:/.test(ctx) && /점/.test(ctx) && !/undefined|NaN|null/.test(ctx), `${tag} > ${b} AI 자료가 멀쩡하다`, ctx.slice(0, 160));
          check(new RegExp(`${noteScore}점`).test(ctx), `${tag} > ${b} AI 자료의 점수가 쪽지와 같다`, ctx.split('\n').find((l) => /점\(/.test(l)));
        }
        stack.push({ path: [...path, b], snap: await snapshot(p) });
      }
    }
    // AI 첫마디: 사용자가 고른 말 다음 까치 답에 AI 가 쓴 첫마디가 붙고, 하루 8번을 넘지 않는다
    const vary = await p.evaluate(() => Object.keys(localStorage).filter((k) => /vary:/.test(k)).map((k) => [k, localStorage.getItem(k)]));
    const shown = vary.filter(([k, v]) => !/vary:n:/.test(k) && /가짜 첫마디/.test(v));
    const used = Math.max(0, ...vary.filter(([k]) => /vary:n:/.test(k)).map(([, v]) => Number(JSON.parse(v))));
    check(shown.length > 0, `${tag0} 까치 답에 AI 첫마디가 붙는다`, `${vary.length}개 저장`);
    check(used <= 8, `${tag0} AI 첫마디는 하루 8번까지`, String(used));
    // 까치 표정이 대화 내내 한 가지가 아니었는가 — 끝까지 간 대화들에서 본 얼굴 수
    check(faceKinds.size >= 3, `${tag0} 까치 표정이 세 가지 이상 나온다`, `${faceKinds.size}가지`);
    // AI 자리 한 줄: 무료 3번 → 광고 → 2번 → 하루 끝 → 이제 됐어
    s = await restore(p, stack.length ? stack[0].snap : await snapshot(p));
  } catch (e) {
    check(false, `${tag0} 흐름 완주`, e.message.split('\n')[0]);
  }
  await p.context().close();
  return { nodes, ends, transcripts };
}

// AI 자리 끝까지 — 한도·광고·하루 끝·이제 됐어
async function aiLine(ci, person, aiMode = 'ok') {
  const tag = `[AI 한 줄/${CONCERNS[ci]}/${person.name}${aiMode === 'fail' ? '/서버 실패' : ''}]`;
  const p = await newPage({ birth: person, ai: aiMode });
  try {
    let s = await openNote(p, CONCERNS[ci], 0, 0);
    // AI 자리까지: 각 자리에서 첫 버튼
    for (let i = 0; i < 8 && !isAiStage(s); i += 1) {
      const b = s.buttons.find((x) => x !== STOP);
      if (!b) break;
      await tap(p, b);
      await run(p, 6000);
      s = await settle(p);
    }
    if (aiMode === 'fail') check(!s.rows.some((r) => /가짜 첫마디/.test(r.bird || '')) && s.rows.some((r) => /^(역시 그렇군요|그렇다면|좋아요|그렇군요)/.test(r.bird || '')), `${tag} 서버가 안 되면 원래 문장으로 이어진다`, s.rows.slice(-3).map((r) => r.bird || r.me || '').join(' / '));
    check(isAiStage(s), `${tag} 궁금한 거 묻는 자리까지 간다`, s.buttons.join('/') + ' ## ' + s.rows.slice(-4).map((r) => JSON.stringify(r).slice(0, 120)).join(' | '));
    let asked = 0;
    for (let i = 0; i < 12; i += 1) {
      s = await settle(p);
      const ad = s.buttons.find((x) => /광고/.test(x) || /번 더 물어보기/.test(x));
      if (ad && !s.buttons.some((x) => x !== STOP && x !== DONE && !/더 물어보기/.test(x))) {
        await tap(p, ad);
        await run(p, 2500);
        continue;
      }
      const q = s.buttons.find((x) => x !== STOP && x !== DONE && x !== ASK && !/더 물어보기/.test(x));
      if (!q) break;
      await tap(p, q);
      await run(p, 6000);
      asked += 1;
    }
    s = await settle(p);
    const bird = s.rows.map((r) => r.bird || '').join(' ');
    if (aiMode === 'ok') {
      check(asked === 5, `${tag} 무료 3번 + 광고 2번 = 5번 묻는다`, String(asked));
      check(/질문은 여기까지예요/.test(bird), `${tag} 하루 끝이라고 말한다`, s.rows.slice(-2).map((r) => r.bird || '').join(' / '));
    } else {
      check(/지금은 답을 가져오지 못했어요/.test(bird) || s.rows.some((r) => r.bird && r.bird.length > 20), `${tag} 서버가 실패해도 답(준비된 답)이 나온다`, bird.slice(-200));
    }
    textChecks(tag, s, today(START));
    if (s.buttons.includes(DONE)) {
      await tap(p, DONE);
      await run(p, 5000);
      s = await settle(p);
      check(/오늘은 여기까지 할게요/.test(s.rows.map((r) => r.bird || '').join(' ')), `${tag} 이제 됐어 → 끝인사`, s.rows.slice(-1).map((r) => r.bird).join(''));
      check(s.resultCard, `${tag} 끝나면 까치랑 더 이야기 정문이 뜬다`);
    }
    check(p.errs.length === 0, `${tag} 콘솔 에러 없음`, p.errs.join(' | '));
  } catch (e) {
    check(false, `${tag} 흐름 완주`, `${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('check-note-talk')) || '').trim()}`);
  }
  await p.context().close();
}

// ── 2. 하루하루 ─────────────────────────────────────────
async function daily(person, concern, picks) {
  const tag0 = `[${DAYS}일/${person.name}/${concern}]`;
  const p = await newPage({ birth: person });
  const seen = { yesterday: 0, profile: new Set(), week: false, clash: 0, plan: [] };
  try {
    for (let day = 0; day < DAYS; day += 1) {
      const now = new Date(START.getTime() + day * 86400e3);
      await p.clock.setSystemTime(now);
      await p.reload();
      await run(p, 1500);
      const tag = `${tag0} ${day + 1}일째`;
      const home = await p.evaluate(() => document.body.innerText.replace(/\u00a0/g, ' '));
      check(home.includes('오늘 쪽지 열기'), `${tag} 홈에 새 쪽지가 와 있다`, home.slice(0, 80).replace(/\n/g, ' '));
      check(home.includes('오늘 쪽지 먼저 열기'), `${tag} 까치랑 이야기는 다시 잠겨 있다`);
      let s = await openNote(p, concern, day % 4, day % 6);
      let guard = 0;
      while (guard < 16) {
        guard += 1;
        const birds = s.rows.map((r) => r.bird || '').join('\n');
        if (s.askBox) break;
        const opts = s.buttons.filter((b) => b !== STOP);
        if (!opts.length) break;
        let b = opts[picks(day, guard, opts) % opts.length];
        if (isAiStage(s)) b = guard % 3 === 0 && opts.includes(DONE) ? DONE : opts.find((x) => x !== ASK && !/광고/.test(x) && x !== DONE) ?? DONE;
        const howAnswer = /해 보니 어땠어요/.test(birds) && (b === '잘 됐어' || b === '별로였어');
        if (howAnswer) seen.yesterday += 1;
        const nBirds = s.rows.filter((r) => r.bird).length;
        const noteTxt = s.rows.find((r) => r.note)?.note ?? '';
        await tap(p, b);
        await run(p, 6000);
        s = await settle(p);
        if (howAnswer) {
          // 어제 한 일에 대한 답이 오늘 점수와 맞는가
          const reply = s.rows.filter((r) => r.bird)[nBirds]?.bird ?? '';
          const band = /점으로 좋은 편이라/.test(noteTxt) ? 'good' : /점으로 무난한 편이라/.test(noteTxt) ? 'ok' : 'hard';
          const up = /어제보다 \d+점 상승/.test(noteTxt);
          check(reply.length > 10, `${tag} "${b}" 에 까치가 답한다`, reply);
          if (band === 'ok') check(!/좋은 날/.test(reply), `${tag} "${b}" 무난한 날을 좋은 날이라 하지 않는다`, reply);
          if (!up) check(!/어제보다 나은/.test(reply), `${tag} "${b}" 점수가 안 올랐는데 어제보다 낫다고 하지 않는다`, reply);
        }
        if (b === DONE) break;
      }
      const birds = s.rows.map((r) => r.bird || '').join('\n');
      textChecks(tag, s, today(now));
      if (/맞혀 볼 수 있을 것 같아요/.test(birds)) seen.clash += 1;
      for (const m of birds.matchAll(/하나만 여쭤볼게요\.?\s*\n?(.+)/g)) seen.profile.add(m[1].trim());
      if (/7일 출석을 채운 선물/.test(birds)) seen.week = true;
      if (day > 0) check(/(어제|\d+월 \d+일에) .+ 했죠\. 해 보니 어땠어요\?/.test(birds), `${tag} 어제 정한 일을 물어본다`, birds.slice(0, 200).replace(/\n/g, ' '));
      check(p.errs.length === 0, `${tag} 콘솔 에러 없음`, p.errs.join(' | '));
      p.errs.length = 0;
      if (DUMP && day < 3) {
        mkdirSync(DUMP, { recursive: true });
        writeFileSync(`${DUMP}/day${day + 1}-${person.name}-${concern}.txt`, s.rows.map((r) => (r.me ? `나: ${r.me}` : r.bird ? `까치: ${r.bird}` : r.note ? `[쪽지]\n${r.note}` : r.picks ? `[버튼] ${r.picks.join(' / ')}` : '')).join('\n\n'));
      }
    }
    check(seen.clash === 1, `${tag0} '맞혀 볼게요'는 첫날 한 번만`, String(seen.clash));
    check(seen.yesterday >= DAYS - 2, `${tag0} 날마다 어제 한 일을 물어보고 답을 받는다`, `${seen.yesterday}/${DAYS - 1}`);
    check(seen.profile.size >= 2, `${tag0} 날마다 내 이야기를 하나씩 물어본다`, [...seen.profile].join(' / '));
    if (DAYS >= 8) check(seen.week, `${tag0} 7일 출석을 채우면 한 주 정리를 준다`);
  } catch (e) {
    check(false, `${tag0} 흐름 완주`, e.message.split('\n')[0]);
  }
  await p.context().close();
}

// ── 실행 ────────────────────────────────────────────────
const t0 = Date.now();
const jobs = [];
if (!ONLY || ONLY === 'tree') {
  for (let ci = 0; ci < 6; ci += 1) {
    for (let oi = 0; oi < 4; oi += 1) {
      if (QUICK && oi !== ci % 4) continue;
      jobs.push(() => explore(ci, oi, PEOPLE[(ci + oi) % PEOPLE.length]));
    }
  }
}
if (!ONLY || ONLY === 'ai') {
  for (let ci = 0; ci < 6; ci += 1) {
    if (QUICK && ci > 1) continue;
    jobs.push(() => aiLine(ci, PEOPLE[(ci + 2) % PEOPLE.length]));
  }
  jobs.push(() => aiLine(2, PEOPLE[0], 'fail'));
}
if (!ONLY || ONLY === 'daily') {
  jobs.push(() => daily(PEOPLE[0], '연애', (d, g) => d + g));
  if (!QUICK) {
    jobs.push(() => daily(PEOPLE[1], '일과 이직', (d, g) => d * 3 + g * 2 + 1));
    jobs.push(() => daily(PEOPLE[3], '마음', () => 0));
  }
}
let nodes = 0;
let ends = 0;
let ji = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (ji < jobs.length) {
      const r = await jobs[ji++]();
      if (r) {
        nodes += r.nodes;
        ends += r.ends;
      }
    }
  }),
);
await browser.close();
console.log(`\n쪽지 속 까치 대화: 갈래 ${nodes}자리 · 끝 ${ends}곳 · 통과 ${pass} / ${pass + fails.length}${fails.length ? `, 실패 ${fails.length}` : ''} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
if (missTap.length) console.log(`! 첫 번에 안 열린 '오늘 쪽지' 누르기 ${missTap.length}번:`, missTap.slice(0, 5).join(' || '));
check(missTap.length === 0, '오늘 쪽지 이어 보기를 한 번 누르면 열린다', String(missTap.length));
process.exit(fails.length ? 1 : 0);
