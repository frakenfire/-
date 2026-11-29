#!/usr/bin/env node
// 까치랑 이야기 점검 — 실제 브라우저로 대화방을 끝까지 눌러 본다.
//
//   node kkachi/check-talk.mjs <까치.html> [--quick]
//
// 잡는 것
//  1. 답 전수: 생년월일 수백 개 × 질문 전부. 빈 답, 깨진 글자(undefined·NaN·null),
//     조사 어긋남, 마침표 겹침, 같은 문장 반복
//  2. 대화: 모든 주제의 모든 질문을 눌러 답이 붙는지. 일반 웹뷰와 멈춘 웹뷰 둘 다
//  3. 무료 3번 → 광고 → 3번 더 → 하루 한도
//  4. 기억: 새로고침 뒤 대화가 남는지, 다음 날 지난 질문을 기억하는지, 지우면 사라지는지
//  5. 직접 물어보기: AI 답이 오면 붙고, 못 오면 질문 횟수를 안 쓰는지
//  6. 쪽지와 숫자가 같은지, 뒤로가기, 그만하기와 다시 하기, 저장이 막힌 웹뷰
//  7. 퍼널: 대화방은 오늘 쪽지(광고)를 연 뒤에만 열린다. 쪽지 전에는 홈 카드가
//     쪽지로 보내고, 쪽지 결과 화면이 정문이며, 날이 바뀌면 다시 잠긴다.
//
// 오늘 쪽지는 처음에 한 번 실제로 뽑아 두고(DRAW), 다른 점검은 그 기록을 심어서 시작한다.
//
// 서버(AI)는 가짜 응답으로 바꿔 돌린다. 점검 때문에 진짜 서버에 질문이 나가지 않는다.

import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const require = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)));
const { chromium } = require('playwright-core');
const file = process.argv[2];
if (!file) {
  console.error('사용법: node kkachi/check-talk.mjs <까치.html> [--quick]');
  process.exit(1);
}
const QUICK = process.argv.includes('--quick');
const URL0 = pathToFileURL(file).href;
const PRE = 'tomorrowNoteTalk:';
const BIRTH = { date: '1994-12-30', time: '11:30', name: '홍길동', gender: 'female', calendar: 'solar' };
const PEOPLE = [
  BIRTH,
  { date: '1988-07-15', time: null, name: '박준', gender: 'male', calendar: 'solar' },
  { date: '1961-02-04', time: '05:00', name: '정말순', gender: 'female', calendar: 'solar' },
  { date: '2005-02-04', time: '00:10', name: '최민', gender: 'male', calendar: 'solar' },
];

const fails = [];
let pass = 0;
function check(c, name, detail = '') {
  if (c) pass += 1;
  else {
    fails.push(name);
    console.log('X', name, detail ? `— ${detail}` : '');
  }
  return !!c;
}

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
});

const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const kstDay = (off) => new Date(Date.now() + 9 * 3600e3 + off * 86400e3).toISOString().slice(0, 10);

let DRAW = null;
async function open({ frozen = false, birth = BIRTH, seed = {}, storage = 'ok', ai = 'ok', draw = true } = {}) {
  if (draw && DRAW) seed = { tomorrowNoteTodayDraw: DRAW, ...seed };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (storage === 'blocked') {
    await ctx.addInitScript(() => {
      const t = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
      Object.defineProperty(window, 'localStorage', { get: t, configurable: true });
      Object.defineProperty(window, 'sessionStorage', { get: t, configurable: true });
    });
  } else {
    await ctx.addInitScript(([b, s]) => {
      try {
        if (sessionStorage.getItem('__seed')) return;
        sessionStorage.setItem('__seed', '1');
        if (b) localStorage.setItem('tomorrowNoteBirth', JSON.stringify(b));
        for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      } catch {
        /* no-op */
      }
    }, [birth, seed]);
  }
  await ctx.addInitScript(() => {
    window.__KK_TEST__ = true;
  });
  if (frozen) {
    await ctx.addInitScript(() => {
      const put = () => {
        const s = document.createElement('style');
        s.textContent = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
        (document.head || document.documentElement).appendChild(s);
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put);
      else put();
      window.requestAnimationFrame = () => 0;
      window.cancelAnimationFrame = () => {};
    });
  }
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.errs = [];
  p.asked = [];
  p.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) p.errs.push(m.text().slice(0, 160));
  });
  p.on('pageerror', (e) => p.errs.push(`PAGEERR ${e.message.slice(0, 200)}`));
  await p.route('**/todaynote-ai.vercel.app/**', async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    p.asked.push(body);
    if (ai === 'fail') return route.fulfill({ status: 500, body: 'x' });
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ a: `가짜 서버가 답해요. 물어본 말은 ${body.q}예요. 자료는 ${String(body.ctx).split('\n').length}줄 받았어요.`, next: ['이어서 물어볼 말 하나', '이어서 물어볼 말 둘'], left: 30 }),
    });
  });
  // 점검이 사용자 의견·통계 서버로 나가지 않게 막는다
  await p.route('**/script.google.com/**', (r) => r.fulfill({ status: 200, body: '' }));
  await p.goto(URL0);
  await p.waitForTimeout(1500);
  return p;
}

const probe = (p) =>
  p.evaluate(() => {
    const faded = [];
    for (const el of document.querySelectorAll('body *')) {
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
      if (!own) continue;
      if (el.closest('.note--dim') || el.closest('button:disabled')) continue;
      let n = el;
      let op = 1;
      while (n && n !== document.documentElement) {
        op *= parseFloat(getComputedStyle(n).opacity);
        n = n.parentElement;
      }
      if (op < 0.9) faded.push(own.slice(0, 14));
    }
    const t = document.body.innerText.replace(/\u00a0/g, ' ');
    const small = [...document.querySelectorAll('.kkt button, .kkt-home button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.width > 0 && (r.height < 44 || r.width < 44);
    }).map((b) => b.innerText.replace(/\u00a0/g, ' ').slice(0, 10));
    return {
      t,
      faded,
      small,
      broken: [...new Set(t.match(/[^\n]{0,10}(undefined|NaN|\bnull\b|\[object|Infinity|\$\{)[^\n]{0,10}/g) || [])],
      btns: [...document.querySelectorAll('button')].map((x) => x.innerText.replace(/\u00a0/g, ' ').trim().replace(/\s+/g, ' ')).filter(Boolean),
      ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      typing: document.querySelectorAll('.kc-typing').length,
      bubbles: document.querySelectorAll('.kkt .kc-bub').length,
    };
  });

async function verify(p, where) {
  const d = await probe(p);
  check(d.faded.length === 0, `${where} 투명하게 갇힌 글 없음`, d.faded.slice(0, 4).join(','));
  check(d.broken.length === 0, `${where} 깨진 글자 없음`, d.broken.join(' / '));
  check(!d.ox, `${where} 가로 스크롤 없음`);
  // 버튼이 막 그려지는 순간에 재면 크기가 덜 잡힌다. 작게 나오면 한 프레임 뒤 다시 잰다.
  let small = d.small;
  if (small.length) {
    await p.waitForTimeout(300);
    small = (await probe(p)).small;
  }
  check(small.length === 0, `${where} 버튼이 44px 이상`, small.join(','));
  check(p.errs.length === 0, `${where} 콘솔 에러 없음`, p.errs.join(' | '));
  p.errs.length = 0;
  return d;
}

const tap = (p, text) => p.locator('button', { hasText: text }).first().click({ force: true });
const tapExact = (p, text) => p.getByRole('button', { name: text, exact: true }).first().click({ force: true });

// 까치가 다 말하고 고를 것이 다시 뜰 때까지 기다린다
async function settle(p, ms = 16000) {
  const t0 = Date.now();
  let d = await probe(p);
  while (Date.now() - t0 < ms) {
    d = await probe(p);
    if (!d.typing && d.btns.length > 1) return d;
    await p.waitForTimeout(250);
  }
  return d;
}

async function enter(p) {
  await tap(p, '까치랑 더 이야기하기');
  return settle(p);
}

const lsGet = (p, k) => p.evaluate((key) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }, k);

// ── 0. 퍼널 — 오늘 쪽지를 실제로 뽑고, 그 기록을 다른 점검에 쓴다 ──
async function waitFor(p, test, ms = 20000) {
  const t0 = Date.now();
  let d = await probe(p);
  while (Date.now() - t0 < ms) {
    d = await probe(p);
    if (test(d)) return d;
    await p.waitForTimeout(300);
  }
  return d;
}

async function funnel(frozen) {
  const tag = `[퍼널${frozen ? '/정지' : ''}]`;
  const p = await open({ frozen, draw: false });
  try {
    let d = await verify(p, `${tag} 쪽지 전 홈`);
    check(d.btns.includes('오늘 쪽지 먼저 열기') && !d.btns.includes('까치랑 더 이야기하기'), `${tag} 쪽지 전에는 홈에서 대화방으로 못 간다`, d.btns.join('/'));
    check(d.btns.includes('오늘 쪽지 열기'), `${tag} 오늘 쪽지 열기 버튼은 그대로다`);
    check(d.t.includes('까치랑 이야기는 오늘 쪽지를 연 뒤에 열려요'), `${tag} 왜 잠겼는지 말해 준다`);
    await tapExact(p, '오늘 쪽지 먼저 열기');
    await p.waitForTimeout(600);
    d = await probe(p);
    check(d.btns.some((x) => /정보로 볼게요/.test(x)), `${tag} 잠긴 카드를 누르면 쪽지 여는 길로 간다`, d.btns.join('/'));
    await tap(p, '정보로 볼게요');
    await p.waitForTimeout(600);
    await tap(p, '연애');
    await p.waitForTimeout(600);
    await tap(p, '썸을');
    await p.waitForTimeout(800);
    d = await verify(p, `${tag} 쪽지 고르기`);
    check(d.t.includes('광고 뒤에 열려요'), `${tag} 쪽지는 여전히 광고 뒤에 열린다`, d.t.slice(0, 120).replace(/\n/g, ' '));
    await p.locator('button.note').first().click({ force: true });
    d = await waitFor(p, (x) => /오늘의 쪽지/.test(x.t) && x.btns.some((b) => /그만/.test(b)));
    check(!d.btns.includes('까치한테 더 물어보기'), `${tag} 쪽지 첫 대화 중에는 대화방 버튼이 없다`, d.btns.join('/'));
    await tapExact(p, '오늘은 그만할래');
    d = await waitFor(p, (x) => x.btns.includes('까치한테 더 물어보기'));
    check(d.btns.includes('까치한테 더 물어보기'), `${tag} 첫 대화가 끝나면 결과 화면에 대화방 정문이 뜬다`, d.btns.join('/').slice(0, 120));
    check(d.btns.some((x) => /광고$/.test(x)), `${tag} 다른 고민(광고) 버튼도 그대로다`);
    await verify(p, `${tag} 결과 화면 정문`);
    if (!frozen && !DRAW) DRAW = await p.evaluate(() => localStorage.getItem('tomorrowNoteTodayDraw'));
    await tapExact(p, '까치한테 더 물어보기');
    d = await settle(p);
    check(d.t.includes('까치랑 이야기') && d.btns.includes('나에 대해'), `${tag} 정문으로 들어가면 대화방`, d.btns.join('/'));
    await verify(p, `${tag} 대화방`);
    await p.locator('#tn-navbar button').first().click({ force: true });
    await p.waitForTimeout(700);
    d = await probe(p);
    check(d.btns.includes('까치한테 더 물어보기'), `${tag} 대화방에서 뒤로가면 쪽지 결과로`, d.btns.join('/').slice(0, 80));
    await p.reload();
    await p.waitForTimeout(1500);
    d = await verify(p, `${tag} 쪽지 뒤 홈`);
    check(d.btns.includes('까치랑 더 이야기하기') && !d.btns.includes('오늘 쪽지 먼저 열기'), `${tag} 쪽지를 연 날엔 홈 카드가 열린다`, d.btns.join('/'));
  } catch (e) {
    check(false, `${tag} 흐름 완주`, e.message.split('\n')[0]);
  }
  await p.context().close();
}

// 어제 연 쪽지로는 오늘 대화방이 안 열린다
async function nextDay() {
  const old = JSON.parse(DRAW);
  old.date = kstDay(-1);
  for (const k of Object.keys(old.by || {})) if (old.by[k] && typeof old.by[k] === 'object' && 'date' in old.by[k]) old.by[k].date = old.date;
  const p = await open({ draw: false, seed: { tomorrowNoteTodayDraw: old, [`${PRE}kk:talk:${old.date}`]: { log: [{ k: ['어제 대화'] }], used: 2, bonus: 0 } } });
  try {
    const d = await verify(p, '[다음 날] 홈');
    check(d.btns.includes('오늘 쪽지 먼저 열기') && !d.btns.includes('까치랑 더 이야기하기'), '[다음 날] 어제 쪽지로는 대화방이 다시 잠긴다', d.btns.join('/'));
  } catch (e) {
    check(false, '[다음 날] 흐름 완주', e.message.split('\n')[0]);
  }
  await p.context().close();
}

// ── 1. 답 전수 ──────────────────────────────────────────
async function dataSweep() {
  const p = await open();
  const n = QUICK ? 60 : 400;
  const res = await p.evaluate(async (count) => {
    const { Wl, gA, Cn } = window.__KKD;
    const T = window.__KK.test;
    let seed = 20261128;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const names = ['홍길동', '이서연', '박준', '김하늘', '최민', '정말순', null, '남궁민수', '선우', '황보라'];
    const bad = [];
    const labels = new Set();
    let answers = 0;
    let people = 0;
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    for (let i = 0; i < count; i += 1) {
      const y = 1935 + Math.floor(rnd() * 86);
      const m = 1 + Math.floor(rnd() * 12);
      const d = 1 + Math.floor(rnd() * 28);
      const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const time = rnd() < 0.3 ? null : `${String(Math.floor(rnd() * 24)).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}`;
      const gender = rnd() < 0.5 ? 'male' : 'female';
      const name = names[i % names.length];
      const who = `${date} ${time ?? '시각모름'} ${gender} ${name ?? '이름없음'}`;
      try {
        const input = Wl(date, time, gA(undefined).longitude);
        const pillars = Cn(input);
        const draw = i % 5 === 0 ? { concernKey: ['love', 'work', 'money', 'people', 'health', 'mind'][i % 6], option: null } : null;
        const cx = T.makeCx({ input, pillars, gender, name, dateKey: today, draw });
        const topics = T.topicsOf(cx);
        people += 1;
        for (const t of topics) {
          const seenLabel = new Set();
          for (const q of t.qs) {
            labels.add(q.id);
            if (seenLabel.has(q.label)) bad.push(`${who} | ${q.id} 버튼 글이 겹침: ${q.label}`);
            seenLabel.add(q.label);
            if (q.label.length > 22) bad.push(`${who} | ${q.id} 버튼 글이 김: ${q.label}`);
            let bubbles;
            try {
              bubbles = T.answerOf(q);
            } catch (e) {
              bad.push(`${who} | ${q.id} 계산 중 오류: ${e.message}`);
              continue;
            }
            answers += 1;
            if (!bubbles.length) bad.push(`${who} | ${q.id} 답이 비었음`);
            const flat = [];
            for (const b of bubbles) for (const part of b) (typeof part === 'string' ? [part] : [part.k, ...(part.v || [])]).forEach((s) => s && flat.push(s));
            const text = flat.join(' ¶ ');
            const m1 = text.match(/undefined|NaN|\bnull\b|\[object|Infinity|\$\{/);
            if (m1) bad.push(`${who} | ${q.id} 깨진 글자 ${m1[0]}: ${text.slice(Math.max(0, m1.index - 20), m1.index + 20)}`);
            const m2 = text.match(/\.\.|요요\.|  |\( ?\)|, ,|은는 |을를 |이가 은|^\s*[.,]/);
            if (m2) bad.push(`${who} | ${q.id} 어색한 자리 "${m2[0]}": ${text.slice(Math.max(0, m2.index - 20), m2.index + 20)}`);
            // 받침 있는 글자 뒤 '예요', 받침 없는 글자 뒤 '이에요'
            for (const mm of text.matchAll(/([가-힣])(예요|이에요)[.]/g)) {
              const jong = (mm[1].charCodeAt(0) - 0xac00) % 28 !== 0;
              if (mm[2] === '예요' && jong && !/[이]$/.test(mm[1])) bad.push(`${who} | ${q.id} 받침 뒤 예요: ${text.slice(Math.max(0, mm.index - 12), mm.index + 6)}`);
            }
            for (const mm of text.matchAll(/([가-힣])(는|은) /g)) {
              // '○○는/은' 조사 검사는 낱말 경계를 알 수 없어 여기서 하지 않는다
              void mm;
            }
            const dup = flat.filter((s, k) => s.length > 12 && flat.indexOf(s) !== k);
            if (dup.length) bad.push(`${who} | ${q.id} 같은 문장이 두 번: ${dup[0].slice(0, 30)}`);
            if (flat.some((s) => typeof s !== 'string')) bad.push(`${who} | ${q.id} 글이 아닌 값`);
            if (text.length < 30) bad.push(`${who} | ${q.id} 답이 너무 짧음: ${text}`);
          }
        }
        const ctx = T.aiContext(cx, ['앞서 물어본 것']);
        if (/undefined|NaN|\bnull\b|\[object/.test(ctx) || ctx.split('\n').length < 10) bad.push(`${who} | AI 자료가 이상함: ${ctx.slice(0, 80)}`);
        for (const mem of [{ d: {} }, { d: { '2020-01-01': ['지난 질문'] } }]) {
          const g = JSON.stringify(T.greeting(cx, mem));
          if (/undefined|NaN|null|\[object/.test(g)) bad.push(`${who} | 인사가 이상함: ${g.slice(0, 80)}`);
        }
      } catch (e) {
        bad.push(`${who} | 사람 전체 오류: ${e.message}`);
      }
    }
    return { bad: [...new Set(bad)].slice(0, 40), badCount: bad.length, answers, people, kinds: labels.size };
  }, n);
  check(res.people === n, '[전수] 모든 생년월일에서 사주가 세워진다', `${res.people}/${n}`);
  check(res.kinds >= 40, '[전수] 질문 종류가 40개 이상', String(res.kinds));
  check(res.badCount === 0, `[전수] ${res.people}명 × 질문 ${res.kinds}종 = 답 ${res.answers}개가 전부 멀쩡하다`, `${res.badCount}건\n   ${res.bad.join('\n   ')}`);
  await p.context().close();
  return res;
}

// ── 2. 모든 질문을 실제로 눌러 본다 ─────────────────────
async function askEverything(frozen, birth) {
  const tag = `[전 질문${frozen ? '/정지' : ''}/${birth.name}]`;
  // 하루 한도에 안 걸리게 광고 본 횟수를 넉넉히 심는다. 한도는 따로 본다.
  const day = kstToday();
  const p = await open({ frozen, birth });
  try {
    let d = await enter(p);
    await verify(p, `${tag} 입장`);
    await p.evaluate(([k]) => {
      const s = JSON.parse(localStorage.getItem(k));
      s.bonus = 30;
      localStorage.setItem(k, JSON.stringify(s));
    }, [`${PRE}kk:talk:${day}`]);
    await p.reload();
    await p.waitForTimeout(1200);
    d = await enter(p);
    const topics = d.btns.filter((x) => !/^‹$|직접 물어볼래|그만/.test(x));
    check(topics.length === 8, `${tag} 주제 여덟 개`, topics.join('/'));
    let asked = 0;
    for (const topic of QUICK ? topics.slice(0, 3) : topics) {
      await tapExact(p, topic);
      await p.waitForTimeout(250);
      for (let guard = 0; guard < 10; guard += 1) {
        d = await probe(p);
        const qs = d.btns.filter((x) => !/^‹$|다른 주제 보기|직접 물어볼래|그만|친구한테 보내기/.test(x));
        if (!qs.length || topics.includes(qs[0])) break;
        const before = d.bubbles;
        await tapExact(p, qs[0]);
        d = await settle(p);
        asked += 1;
        if (!check(d.bubbles > before + 1 && !d.typing, `${tag} "${qs[0]}" 에 답이 붙는다`, `말풍선 ${before}→${d.bubbles}`)) break;
        check(!d.t.includes('답을 가져오지 못했어요'), `${tag} "${qs[0]}" 답을 못 가져온 게 아니다`);
        await verify(p, `${tag} "${qs[0]}"`);
      }
      d = await probe(p);
      if (d.btns.includes('다른 주제 보기')) {
        await tapExact(p, '다른 주제 보기');
        await p.waitForTimeout(250);
      }
    }
    check(asked >= (QUICK ? 12 : 40), `${tag} 질문 ${asked}개를 다 눌렀다`);
    const mem = await lsGet(p, `${PRE}kk:mem`);
    check(mem && mem.d[day] && mem.d[day].length === asked, `${tag} 물어본 것 ${asked}개가 기억에 남는다`, String(mem?.d?.[day]?.length));
  } catch (e) {
    check(false, `${tag} 흐름 완주`, e.message.split('\n')[0]);
  }
  await p.context().close();
}

// ── 3. 무료 → 광고 → 한도 ──────────────────────────────
async function quota(frozen) {
  const tag = `[한도${frozen ? '/정지' : ''}]`;
  const p = await open({ frozen });
  try {
    let d = await probe(p);
    check(/오늘 물어볼 수 있는 질문이 3번 남았어요/.test(d.t), `${tag} 홈 카드에 3번 남음`);
    d = await enter(p);
    const order = ['나에 대해', '대운과 오늘', '일과 이직', '돈', '연애', '사람 관계', '몸과 컨디션', '마음'];
    let used = 0;
    const askOne = async () => {
      d = await probe(p);
      if (d.btns.includes('다른 주제 보기')) { await tapExact(p, '다른 주제 보기'); await p.waitForTimeout(200); }
      for (const t of order) {
        await tapExact(p, t);
        await p.waitForTimeout(200);
        d = await probe(p);
        const qs = d.btns.filter((x) => !/^‹$|다른 주제 보기|직접 물어볼래|그만|친구한테 보내기/.test(x) && !order.includes(x));
        if (qs.length) {
          await tapExact(p, qs[0]);
          d = await settle(p);
          used += 1;
          return true;
        }
      }
      return false;
    };
    for (let i = 0; i < 3; i += 1) await askOne();
    d = await settle(p);
    check(/오늘 무료 질문을 다 썼어요/.test(d.t), `${tag} 3번 쓰면 무료가 끝났다고 말한다`, d.t.slice(-160).replace(/\n/g, ' '));
    check(d.btns.some((x) => /2번 더 물어보기/.test(x)), `${tag} 광고 버튼이 뜬다`, d.btns.join('/'));
    check(/오늘은 광고로 2번 더 받을 수 있어요/.test(d.t), `${tag} 광고로 몇 번 더 받을 수 있는지 말한다`);
    check(/오늘 남은 질문 0번/.test(d.t), `${tag} 방 위에 남은 질문이 0번으로 보인다`, (d.t.match(/오늘 남은 질문[^\n]*/) || [''])[0]);
    check(!d.btns.includes('나에 대해'), `${tag} 한도 뒤엔 질문 버튼이 안 뜬다`);
    await verify(p, `${tag} 한도 안내`);
    for (let ad = 1; ad <= 2; ad += 1) {
      await tap(p, '2번 더 물어보기');
      d = await settle(p);
      check(d.btns.includes('나에 대해') || d.btns.includes('다른 주제 보기'), `${tag} 광고 ${ad}번째 뒤 다시 물어볼 수 있다`, d.btns.join('/').slice(0, 80));
      check(/고마워요![\s\S]*질문 2번이 더 생겼어요/.test(d.t), `${tag} 광고 ${ad}번째 뒤 까치가 고맙다고 하고 몇 번 생겼는지 말한다`, d.t.slice(-160).replace(/\n/g, ' '));
      check(ad === 2 ? /이게 마지막이에요/.test(d.t) : /오늘은 광고로 1번 더 받을 수 있어요/.test(d.t), `${tag} 광고 ${ad}번째 뒤 남은 광고 횟수를 말한다`);
      for (let i = 0; i < 2; i += 1) await askOne();
      d = await settle(p);
    }
    check(used === 7, `${tag} 하루에 7번까지 물어봤다(무료 3 + 광고 2번 × 2)`, String(used));
    check(/오늘 질문은 여기까지예요/.test(d.t), `${tag} 광고 2번 뒤엔 오늘은 끝이라고 말한다`, d.t.slice(-160).replace(/\n/g, ' '));
    check(!d.btns.some((x) => /더 물어보기/.test(x)), `${tag} 한도 뒤엔 광고 버튼도 없다`, d.btns.join('/'));
    await verify(p, `${tag} 하루 끝`);
    const st = await lsGet(p, `${PRE}kk:talk:${kstToday()}`);
    check(st && st.used === 7 && st.bonus === 2, `${tag} 쓴 횟수가 저장된다`, JSON.stringify({ used: st?.used, bonus: st?.bonus }));
    // 홈 카드도 같은 말을 한다
    await p.locator('#tn-navbar button').first().click({ force: true });
    await p.waitForTimeout(600);
    d = await probe(p);
    check(/오늘은 짧은 광고를 보면 더 물어볼 수 있어요|오늘 물어볼 수 있는 질문이/.test(d.t), `${tag} 뒤로가면 홈`, d.t.slice(0, 80).replace(/\n/g, ' '));
  } catch (e) {
    check(false, `${tag} 흐름 완주`, e.message.split('\n')[0]);
  }
  await p.context().close();
}

// ── 4. 기억 ─────────────────────────────────────────────
async function memory() {
  // 어제 물어본 것을 오늘 기억하는가
  const y = kstDay(-1);
  let p = await open({ seed: { [`${PRE}kk:mem`]: { d: { [y]: ['올해랑 내년 연애운은 어때?'] } } } });
  try {
    let d = await enter(p);
    check(d.t.includes('또 왔네요') && d.t.includes('올해랑 내년 연애운은 어때?'), '[기억] 다음 날 지난 질문을 말한다', d.t.slice(0, 300).replace(/\n/g, ' '));
    check(d.t.includes('지금까지 물어본 것 1개'), '[기억] 기억 카드에 개수가 나온다');
    await verify(p, '[기억] 다음 날 인사');
    await tapExact(p, '나에 대해');
    await tapExact(p, '나는 어떤 사람이야?');
    d = await settle(p);
    const before = d.bubbles;
    // 새로고침해도 대화가 남는다
    await p.reload();
    await p.waitForTimeout(1200);
    d = await enter(p);
    check(d.bubbles === before, '[기억] 새로고침 뒤 대화가 그대로 남는다', `${before}→${d.bubbles}`);
    check((d.t.match(/또 왔네요/g) || []).length === 1, '[기억] 인사를 두 번 하지 않는다');
    check(d.t.includes('남은 질문 2번'), '[기억] 남은 횟수도 남는다', d.t.slice(-200).replace(/\n/g, ' '));
    // 그만하기 → 다시 하기 → 홈으로
    await tapExact(p, '오늘은 그만할래');
    d = await settle(p);
    check(d.t.includes('오늘 이야기는 여기까지 할게요') && d.btns.includes('더 물어볼래') && d.btns.includes('홈으로 갈래'), '[그만] 인사하고 두 길을 준다', d.btns.join('/'));
    await verify(p, '[그만] 끝인사');
    await p.reload();
    await p.waitForTimeout(1200);
    d = await enter(p);
    check(d.btns.includes('더 물어볼래'), '[그만] 다시 들어와도 끝난 상태다', d.btns.join('/'));
    await tapExact(p, '더 물어볼래');
    d = await settle(p);
    check(d.btns.includes('나에 대해'), '[그만] 더 물어볼래를 누르면 주제가 다시 뜬다', d.btns.join('/'));
    await tapExact(p, '오늘은 그만할래');
    d = await settle(p);
    await tapExact(p, '홈으로 갈래');
    await p.waitForTimeout(600);
    d = await probe(p);
    check(d.t.includes('띠별 순위'), '[그만] 홈으로 갈래를 누르면 홈', d.t.slice(0, 60).replace(/\n/g, ' '));
    // 내 정보를 지우면 기억도 지워진다
    await tapExact(p, '변경');
    await p.waitForTimeout(600);
    await tap(p, '입력한 정보 지우기');
    await p.waitForTimeout(300);
    await tap(p, '네, 지울게요');
    await p.waitForTimeout(800);
    const left = await p.evaluate((pre) => Object.keys(localStorage).filter((k) => k.startsWith(pre)), PRE);
    check(left.length === 0, '[지우기] 정보를 지우면 대화와 기억도 지워진다', left.join(','));
    d = await verify(p, '[지우기] 지운 뒤 홈');
    check(d.btns.includes('오늘 쪽지 먼저 열기'), '[지우기] 홈 카드가 다시 잠긴다', d.btns.join('/'));
  } catch (e) {
    check(false, '[기억] 흐름 완주', e.message.split('\n')[0]);
  }
  await p.context().close();

  // 생일이 없는 사람
  p = await open({ birth: null });
  try {
    let d = await verify(p, '[처음] 홈');
    check(d.btns.includes('오늘 쪽지 먼저 열기') && !d.btns.includes('까치랑 더 이야기하기'), '[처음] 생일이 없으면 쪽지 먼저', d.btns.join('/'));
    await tapExact(p, '오늘 쪽지 먼저 열기');
    await p.waitForTimeout(700);
    d = await probe(p);
    check(d.t.includes('언제 태어났나요'), '[처음] 누르면 생년월일 화면', d.t.slice(0, 60).replace(/\n/g, ' '));
  } catch (e) {
    check(false, '[처음] 흐름 완주', e.message.split('\n')[0]);
  }
  await p.context().close();
}

// ── 5. 직접 물어보기 ────────────────────────────────────
async function freeForm() {
  let p = await open();
  try {
    let d = await enter(p);
    await tapExact(p, '직접 물어볼래');
    await p.waitForTimeout(300);
    check(await p.locator('.kc-ask__in').count() === 1, '[직접] 입력창이 뜬다');
    check(await p.locator('.kc-pick:disabled').count() === 1, '[직접] 한 글자도 안 쓰면 보내기가 잠긴다');
    await p.locator('.kc-ask__in').fill('내년에 이사해도 돼?');
    await tapExact(p, '보내기');
    d = await settle(p);
    check(d.t.includes('내년에 이사해도 돼?') && d.t.includes('가짜 서버가 답해요'), '[직접] 서버 답이 붙는다', d.t.slice(-260).replace(/\n/g, ' '));
    check(d.t.includes('AI 답변'), '[직접] AI 답변이라고 표시한다');
    check(d.btns.includes('이어서 물어볼 말 하나'), '[직접] 이어 물을 말이 뜬다', d.btns.join('/'));
    const sent = p.asked[0];
    check(sent && sent.q === '내년에 이사해도 돼?' && /타고난 일주/.test(sent.ctx) && /연애운: 오늘 \d+점/.test(sent.ctx) && /이름: 홍길동/.test(sent.ctx), '[직접] 내 사주 자료를 같이 보낸다', String(sent?.ctx).slice(0, 120));
    check(sent && !/1994|12월 30일|생년월일/.test(sent.ctx), '[직접] 생년월일은 서버로 안 보낸다');
    await verify(p, '[직접] 답');
    await tapExact(p, '이어서 물어볼 말 하나');
    d = await settle(p);
    check(p.asked.length === 2 && p.asked[1].history.length === 1, '[직접] 이어 물으면 앞 대화를 같이 보낸다', JSON.stringify(p.asked[1]?.history).slice(0, 100));
    check(d.t.includes('남은 질문 1번'), '[직접] 두 번 물으면 한 번 남는다', d.t.slice(-200).replace(/\n/g, ' '));
    await tapExact(p, '직접 물어볼래');
    await p.waitForTimeout(200);
    await tapExact(p, '안 물을래');
    d = await settle(p);
    check(d.btns.includes('나에 대해'), '[직접] 안 물을래를 누르면 주제로 돌아간다', d.btns.join('/'));
  } catch (e) {
    check(false, '[직접] 흐름 완주', e.message.split('\n')[0]);
  }
  await p.context().close();

  // 서버가 못 답하면 횟수를 안 쓴다
  p = await open({ ai: 'fail', frozen: true });
  try {
    let d = await enter(p);
    await tapExact(p, '직접 물어볼래');
    await p.locator('.kc-ask__in').fill('올해 조심할 건 뭐야?');
    await p.locator('.kc-ask__in').press('Enter');
    d = await settle(p);
    check(d.t.includes('지금은 답을 가져오지 못했어요'), '[직접/실패] 못 가져왔다고 말한다', d.t.slice(-200).replace(/\n/g, ' '));
    const st = await lsGet(p, `${PRE}kk:talk:${kstToday()}`);
    check(st && st.used === 0, '[직접/실패] 질문 횟수를 안 쓴다', String(st?.used));
    check(d.btns.includes('직접 물어볼래'), '[직접/실패] 다시 물어볼 수 있다', d.btns.join('/'));
    await verify(p, '[직접/실패]');
  } catch (e) {
    check(false, '[직접/실패] 흐름 완주', e.message.split('\n')[0]);
  }
  await p.context().close();
}

// ── 6. 쪽지와 숫자가 같은가, 저장이 막힌 웹뷰 ───────────
async function consistency() {
  const p = await open({ draw: false });
  try {
    await tap(p, '오늘 쪽지 열기');
    await p.waitForTimeout(500);
    await tap(p, '정보로 볼게요');
    await p.waitForTimeout(600);
    await tap(p, '연애');
    await p.waitForTimeout(600);
    await tap(p, '썸을');
    await p.waitForTimeout(700);
    await p.locator('button.note').first().click({ force: true });
    let t0 = Date.now();
    let d = await probe(p);
    while (Date.now() - t0 < 15000 && !/연애운\n\d+점/.test(d.t)) {
      await p.waitForTimeout(400);
      d = await probe(p);
    }
    await p.waitForTimeout(1200);
    d = await probe(p);
    const noteScore = d.t.match(/연애운\n(\d+)점/)?.[1];
    check(!!noteScore, '[일치] 쪽지에 연애운 점수가 있다', d.t.slice(0, 80).replace(/\n/g, ' '));
    await p.reload();
    await p.waitForTimeout(1500);
    d = await enter(p);
    await tapExact(p, '연애');
    await p.waitForTimeout(200);
    await tapExact(p, '오늘 연애운은 어때?');
    d = await settle(p);
    const talkScore = d.t.match(/오늘 연애운은 (\d+)점이에요/)?.[1];
    check(talkScore === noteScore, '[일치] 대화방의 오늘 연애운이 쪽지와 같다', `쪽지 ${noteScore} / 대화방 ${talkScore}`);
    await verify(p, '[일치] 쪽지 뒤 대화방');
  } catch (e) {
    check(false, '[일치] 흐름 완주', e.message.split('\n')[0]);
  }
  await p.context().close();

  const b = await open({ storage: 'blocked', frozen: true, birth: null });
  try {
    const d = await verify(b, '[저장 막힘] 홈');
    check(d.btns.includes('오늘 쪽지 먼저 열기'), '[저장 막힘] 홈 카드가 뜬다', d.btns.join('/'));
  } catch (e) {
    check(false, '[저장 막힘] 흐름 완주', e.message.split('\n')[0]);
  }
  await b.context().close();
}

const t00 = Date.now();
await funnel(false);
if (!DRAW) {
  console.log('X 오늘 쪽지를 뽑지 못해 나머지 점검을 할 수 없어요.');
  process.exit(1);
}
const sweep = await dataSweep();
const lanes = [
  () => askEverything(false, PEOPLE[0]),
  () => askEverything(true, PEOPLE[1]),
  ...(QUICK ? [] : [() => askEverything(true, PEOPLE[2]), () => askEverything(false, PEOPLE[3])]),
  () => quota(false),
  () => quota(true),
  memory,
  freeForm,
  consistency,
  () => funnel(true),
  nextDay,
];
let li = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (li < lanes.length) await lanes[li++]();
}));
await browser.close();
console.log(`\n까치랑 이야기 점검: 답 ${sweep.answers}개 전수 + 통과 ${pass} / ${pass + fails.length}${fails.length ? `, 실패 ${fails.length}` : ''} (${((Date.now() - t00) / 1000).toFixed(0)}s)`);
process.exit(fails.length ? 1 : 0);
