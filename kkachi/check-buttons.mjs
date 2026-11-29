#!/usr/bin/env node
// 모든 화면의 모든 버튼을 하나씩 눌러 본다.
//
//   node kkachi/check-buttons.mjs <까치.html> [--frozen]
//
// 홈, 쪽지 결과(까치 대화가 끝난 뒤 '더 자세히 보기' 까지), 궁합, 생년월일 고치기,
// 까치랑 이야기 방. 화면마다 보이는 버튼을 다 모아, 버튼 하나마다 같은 상태에서 시작해
// 누르고 본다:
//   - 콘솔 에러가 없는가, 빈 화면이 아닌가, 깨진 글자·투명하게 갇힌 글이 없는가
//   - 누르면 뭐라도 바뀌는가(화면 이동, 펼침, 안내 문구, 체크). 아무 반응이 없으면 실패
//   - 44px 미만 버튼, 가로 스크롤
// 공유 버튼(순위 공유하기, 친구한테 보내기)은 토스 앱의 공유창으로 열려 브라우저에서는 반응을 못 본다. 건너뛴다.
// 광고는 브라우저에서 '지원 안 함' 으로 돌아와 그대로 통과(앱의 원래 규칙)한다.

import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const require = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)));
const { chromium } = require('playwright-core');
const file = process.argv[2];
if (!file) {
  console.error('사용법: node kkachi/check-buttons.mjs <까치.html> [--frozen]');
  process.exit(1);
}
const FROZEN = process.argv.includes('--frozen');
const URL0 = pathToFileURL(file).href;
const START = new Date('2026-11-29T10:30:00+09:00');
const BIRTH = { date: '1994-12-30', time: '11:30', name: '홍길동', gender: 'female', calendar: 'solar' };

const fails = [];
let pass = 0;
function check(c, name, detail = '') {
  if (c) pass += 1;
  else {
    fails.push(name);
    console.log('X', name, detail ? `— ${String(detail).slice(0, 260)}` : '');
  }
  return !!c;
}

const browser = await chromium.launch({ args: ['--no-sandbox'], executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', permissions: ['clipboard-read', 'clipboard-write'] });
await ctx.clock.install({ time: START });
await ctx.addInitScript((b) => {
  try {
    if (!localStorage.getItem('tomorrowNoteBirth')) localStorage.setItem('tomorrowNoteBirth', JSON.stringify(b));
  } catch {
    /* no-op */
  }
}, BIRTH);
await ctx.addInitScript(() => {
  try {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  } catch {
    /* no-op */
  }
});
if (FROZEN) {
  await ctx.addInitScript(() => {
    const put = () => {
      const s = document.createElement('style');
      s.textContent = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';
      (document.head || document.documentElement).appendChild(s);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put);
    else put();
  });
}
const p = await ctx.newPage();
p.setDefaultTimeout(5000);
const errs = [];
p.on('console', (m) => {
  if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160));
});
p.on('pageerror', (e) => errs.push(`PAGEERR ${e.message.slice(0, 200)}`));
await p.route('**/todaynote-ai.vercel.app/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ a: '가짜 서버 답이에요. 내 사주로 보면 이번 겨울은 무리하지 않는 게 좋아요.', next: ['더 알려줘', '이번 주는 어때?'], left: 30 }) }));
await p.route('**/script.google.com/**', (r) => r.fulfill({ status: 200, body: '' }));

async function run(ms) {
  let left = ms;
  while (left > 0) {
    const step = Math.min(left, 400);
    await p.clock.runFor(step);
    await p.waitForTimeout(15);
    left -= step;
  }
}

const LOOK = () => {
  const t = document.body.innerText.replace(/\u00a0/g, ' ');
  const faded = [];
  for (const el of document.querySelectorAll('.app *')) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    if (!own || el.closest('button:disabled') || el.closest('.note--dim') || el.closest('[hidden]') || el.closest('details:not([open])')) continue;
    let n = el;
    let op = 1;
    while (n && n !== document.documentElement) {
      op *= parseFloat(getComputedStyle(n).opacity);
      n = n.parentElement;
    }
    if (op < 0.9) faded.push(own.slice(0, 14));
  }
  const small = [...document.querySelectorAll('.app button, .app summary')].filter((b) => {
    if (b.closest('details:not([open])') && b.tagName !== 'SUMMARY') return false;
    const r = b.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return false;
    let w = r.width;
    let h = r.height;
    for (const pe of ['::before', '::after']) {
      const cs = getComputedStyle(b, pe);
      if (cs.content === 'none' || cs.position !== 'absolute') continue;
      const grow = (v) => Math.max(0, -(parseFloat(v) || 0));
      h = Math.max(h, r.height + grow(cs.top) + grow(cs.bottom));
      w = Math.max(w, r.width + grow(cs.left) + grow(cs.right));
    }
    b.__w = w;
    b.__h = h;
    return h < 43.5 || w < 43.5;
  }).map((b) => `${(b.innerText.replace(/\u00a0/g, ' ') || b.getAttribute('aria-label') || '').trim().slice(0, 12)} ${Math.round(b.__w)}x${Math.round(b.__h)}`);
  return {
    t,
    sig: `${[...document.querySelectorAll('[class*="--on"],[class*="--active"],[class*="--sel"],[aria-selected="true"]')].map((x) => (x.innerText.replace(/\u00a0/g, ' ') || x.getAttribute('aria-label') || '').trim().slice(0, 10)).join(',')}|${location.hash}|${t.length}|${document.querySelectorAll('details[open]').length}|${document.querySelectorAll('[aria-pressed="true"],[aria-checked="true"],[aria-expanded="true"]').length}|${t.slice(0, 120)}|${t.slice(-160)}`,
    faded,
    small,
    broken: t.match(/[^\n]{0,12}(undefined|NaN|\bnull\b|\[object|Infinity|\$\{)[^\n]{0,12}/)?.[0] ?? null,
    ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    over: [...document.querySelectorAll('.app p, .app li, .app .btn, .app .kc-bub, .app .kc-pick, .app .sec-card, .app section, .app h1, .app h2')].filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).overflowX !== 'auto' && el.scrollWidth > el.clientWidth + 1).map((el) => el.innerText.slice(0, 20)),
    toast: document.querySelector('.toast')?.innerText.replace(/\u00a0/g, ' ') ?? null,
    empty: (document.querySelector('.app__body')?.innerText.replace(/\u00a0/g, ' ').trim().length ?? 0) < 20,
  };
};
const listButtons = () =>
  p.evaluate(() =>
    [...document.querySelectorAll('.app button, .app summary, #tn-navbar button')]
      .filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !b.disabled && !b.closest('section.kc[aria-label="까치가 전하는 오늘의 쪽지"]');
      })
      .map((b, i) => ({
        i,
        label: (b.innerText.replace(/\u00a0/g, ' ') || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30),
        tag: b.tagName,
        cls: String(b.className).split(' ')[0],
        // 이미 눌려 있는 버튼(고른 성별, 고른 탭)은 다시 눌러도 그대로가 맞다
        on: b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true' || /--(on|active|sel)/.test(String(b.className)),
      })),
  );
const snapshot = () => p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]))));
async function restore(snap, go) {
  await p.evaluate((s) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, v);
  }, snap);
  await p.goto(URL0);
  await run(1500);
  await go();
  await run(800);
}
const tapText = async (t) => {
  const b = p.getByRole('button', { name: t, exact: true }).first();
  if (await b.count()) return b.click({ force: true });
  return p.locator('button', { hasText: t }).first().click({ force: true });
};

// 누르면 화면 밖으로 나가는 버튼(뒤로가기 등)은 '이동' 으로 본다
async function sweep(screen, snap, go, { skip = [] } = {}) {
  await restore(snap, go);
  const base = await p.evaluate(LOOK);
  check(!base.empty, `[${screen}] 빈 화면 아님`);
  check(!base.broken, `[${screen}] 깨진 글자 없음`, base.broken);
  check(base.faded.length === 0, `[${screen}] 투명하게 갇힌 글 없음`, base.faded.join(','));
  check(base.small.length === 0, `[${screen}] 버튼 44px 이상`, base.small.join(' / '));
  check(!base.ox, `[${screen}] 가로 스크롤 없음`);
  check(base.over.length === 0, `[${screen}] 글자가 칸 밖으로 넘치지 않음`, base.over.join(' / '));
  check(errs.length === 0, `[${screen}] 콘솔 에러 없음`, errs.join(' | '));
  errs.length = 0;
  const btns = await listButtons();
  let n = 0;
  for (const b of btns) {
    if (skip.some((s) => (s instanceof RegExp ? s.test(b.label) : s === b.label))) continue;
    await restore(snap, go);
    const before = await p.evaluate(LOOK);
    const loc = p.locator('.app button, .app summary, #tn-navbar button').filter({ visible: true });
    const all = await p.evaluate(() =>
      [...document.querySelectorAll('.app button, .app summary, #tn-navbar button')].filter((x) => {
        const r = x.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !x.disabled && !x.closest('section.kc[aria-label="까치가 전하는 오늘의 쪽지"]');
      }).map((x) => (x.innerText.replace(/\u00a0/g, ' ') || x.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30)),
    );
    const idx = all.indexOf(b.label);
    if (idx < 0) {
      check(false, `[${screen}] "${b.label}" 다시 열었을 때도 있다`);
      continue;
    }
    void loc;
    await p.evaluate((label) => {
      const el = [...document.querySelectorAll('.app button, .app summary, #tn-navbar button')].filter((x) => {
        const r = x.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !x.disabled && !x.closest('section.kc[aria-label="까치가 전하는 오늘의 쪽지"]');
      }).find((x) => (x.innerText.replace(/\u00a0/g, ' ') || x.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30) === label);
      el.scrollIntoView({ block: 'center' });
      el.click();
    }, b.label);
    await run(3500);
    const after = await p.evaluate(LOOK);
    const tag = `[${screen}] "${b.label || b.cls}"`;
    check(after.sig !== before.sig || !!after.toast || b.on, `${tag} 누르면 반응한다`, `토스트 ${after.toast}`);
    check(!after.empty, `${tag} 누른 뒤 빈 화면 아님`, after.t.slice(0, 80));
    check(!after.broken, `${tag} 누른 뒤 깨진 글자 없음`, after.broken);
    check(after.faded.length === 0, `${tag} 누른 뒤 투명하게 갇힌 글 없음`, after.faded.join(','));
    check(!after.ox, `${tag} 누른 뒤 가로 스크롤 없음`);
    check(after.over.length === 0, `${tag} 누른 뒤 글자가 칸 밖으로 넘치지 않음`, after.over.join(' / '));
    check(!/쪽지를 불러오지 못했어요|문제가 생겼어요/.test(after.t), `${tag} 누른 뒤 오류 화면 아님`, after.t.slice(0, 80));
    check(errs.length === 0, `${tag} 콘솔 에러 없음`, errs.join(' | '));
    errs.length = 0;
    n += 1;
  }
  return n;
}

const t0 = Date.now();
let total = 0;
try {
  // 0. 아무것도 안 한 홈
  await p.goto(URL0);
  await run(1500);
  const fresh = await snapshot();
  total += await sweep('홈(쪽지 전)', fresh, async () => {}, { skip: ['‹', '순위 공유하기'] });

  // 1. 쪽지 열고 대화 끝내기
  await tapText('오늘 쪽지 열기');
  await run(600);
  await tapText('홍길동님 정보로 볼게요');
  await run(700);
  await p.locator('button', { hasText: '연애' }).first().click({ force: true });
  await run(700);
  await p.locator('button', { hasText: '썸을' }).first().click({ force: true });
  await run(900);
  await p.locator('button.note').first().click({ force: true });
  await run(8000);
  await tapText('오늘은 그만할래');
  await run(9000);
  const afterNote = await snapshot();
  const toResult = async () => {
    await tapText('오늘 쪽지 다시 보기');
    await run(2500);
  };
  total += await sweep('쪽지 결과', afterNote, toResult, { skip: [/^오늘은 그만할래$/, '친구한테 보내기'] });
  total += await sweep('홈(쪽지 뒤)', afterNote, async () => {}, { skip: ['‹', '순위 공유하기'] });
  total += await sweep('궁합', afterNote, async () => {
    await p.evaluate(() => {
      location.hash = '#/compat';
    });
    await run(1500);
  });
  total += await sweep('생년월일 고치기', afterNote, async () => {
    await tapText('변경');
    await run(800);
  }, { skip: [/^\d{4}$/, /^\d{1,2}월$/, /^\d{1,2}일$/, /^\d{1,2}시$/, /^\d{1,2}분$/, '오전', '오후'] });
  total += await sweep('까치랑 이야기', afterNote, async () => {
    await tapText('까치랑 더 이야기하기');
    await run(4000);
  });
} catch (e) {
  check(false, '점검 실행', e.message.split('\n')[0]);
}
await browser.close();
console.log(`\n모든 버튼${FROZEN ? '(멈춘 웹뷰)' : ''}: 버튼 ${total}개 눌러 봄, 통과 ${pass} / ${pass + fails.length}${fails.length ? `, 실패 ${fails.length}` : ''} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
process.exit(fails.length ? 1 : 0);
