// 까치 아티팩트 전 구간 점검: 고민×상황×(일반/정지 웹뷰), 쪽지 → 까치 대화 끝까지.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(new URL('../package.json', import.meta.url));
const { chromium } = require('playwright-core');
const URL0 = pathToFileURL(process.argv[2]).href;
const ONLY_FROZEN = process.argv.includes('--frozen-only');
const QUICK = process.argv.includes('--quick');
const PEOPLE = [
  { date: '1994-12-30', time: '11:30', name: '홍길동', gender: 'female', calendar: 'solar' },
  { date: '1988-07-15', time: null, name: '박준', gender: 'male', calendar: 'solar' },
  { date: '1972-06-10', time: '23:40', name: '이순자', gender: 'female', calendar: 'solar' },
  { date: '2005-02-04', time: '00:10', name: '최민', gender: 'male', calendar: 'solar' },
];
const fails = []; let pass = 0;
const check = (c, name, d = '') => { if (c) pass++; else { fails.push(name); console.log('X', name, d ? '— ' + d : ''); } return c; };
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });

async function open(frozen, person) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript((pp) => { try { if (pp && !localStorage.getItem('tomorrowNoteBirth')) localStorage.setItem('tomorrowNoteBirth', JSON.stringify(pp)); } catch {} }, person);
  if (frozen) await ctx.addInitScript(() => {
    const put = () => { const s = document.createElement('style'); s.textContent = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}'; (document.head || document.documentElement).appendChild(s); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put); else put();
    window.requestAnimationFrame = () => 0; window.cancelAnimationFrame = () => {};
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(7000);
  p.errs = []; p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text().slice(0, 160)); }); p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message.slice(0, 200)));
  await p.goto(URL0); await p.waitForTimeout(1600);
  return p;
}
const probe = (p) => p.evaluate(() => {
  const faded = [];
  for (const el of document.querySelectorAll('body *')) {
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(''); if (!own) continue;
    if (el.closest('.note--dim')) continue;
    let n = el, op = 1, sc = false;
    while (n && n !== document.documentElement) { const cs = getComputedStyle(n); op *= parseFloat(cs.opacity); if (/matrix\(0, 0, 0, 0/.test(cs.transform)) sc = true; n = n.parentElement; }
    if (op < 0.9 || sc) faded.push(own.slice(0, 14));
  }
  const t = document.body.innerText.replace(/\u00a0/g, ' ');
  return { t, faded, broken: [...new Set(t.match(/[^\n]{0,10}(undefined|NaN|\bnull\b|\[object|Infinity|\$\{)[^\n]{0,10}/g) || [])], btns: [...document.querySelectorAll('button')].map(x => x.innerText.replace(/\u00a0/g, ' ').trim().replace(/\s+/g, ' ')).filter(Boolean), ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
});
async function verify(p, where) {
  const d = await probe(p);
  check(d.faded.length === 0, `${where} 투명하게 갇힌 글 없음`, d.faded.slice(0, 4).join(','));
  check(d.broken.length === 0, `${where} 깨진 글자 없음`, d.broken.join(' / '));
  check(!d.ox, `${where} 가로 스크롤 없음`);
  check(p.errs.length === 0, `${where} 콘솔 에러 없음`, p.errs.join(' | ')); p.errs.length = 0;
  return d;
}
const click = (p, text) => p.locator('button', { hasText: text }).first().click({ force: true });
const SKIP = /^‹$|그만|안 물을래|직접 물어볼래|공유|보내기|저장|광고/;

async function run(ci, oi, frozen, person, noteIdx) {
  const tag = `[고민${ci + 1}/상황${oi + 1}/쪽지${noteIdx + 1}/${person.name}${frozen ? '/정지' : ''}]`;
  const p = await open(frozen, person);
  try {
    await verify(p, `${tag} 홈`);
    await click(p, '오늘 쪽지 열기'); await p.waitForTimeout(600);
    await click(p, '정보로 볼게요'); await p.waitForTimeout(700);
    let d = await verify(p, `${tag} 고민 고르기`);
    const concerns = d.btns.filter(x => x !== '‹');
    check(concerns.length === 6, `${tag} 고민 여섯 개`, String(concerns.length));
    await p.locator('button').nth(ci + 1).click({ force: true }); await p.waitForTimeout(700);
    d = await verify(p, `${tag} 상황 고르기`);
    const opts = d.btns.filter(x => x !== '‹');
    if (oi >= opts.length) { await p.context().close(); return; }
    await click(p, opts[oi].replace(/ ?›$/, '')); await p.waitForTimeout(800);
    d = await verify(p, `${tag} 쪽지 고르기`);
    check(await p.locator('button.note').count() === 6, `${tag} 쪽지 여섯 장`);
    await p.locator('button.note').nth(noteIdx).click({ force: true });
    let t0 = Date.now(), ok = false;
    while (Date.now() - t0 < 15000) { d = await probe(p); if (/오늘의 쪽지/.test(d.t) && d.btns.some(x => /그만/.test(x))) { ok = true; break; } await p.waitForTimeout(400); }
    check(/오늘의 쪽지/.test(d.t), `${tag} 쪽지 결과가 뜬다`, d.t.slice(0, 60).replace(/\n/g, ' '));
    check(ok, `${tag} 쪽지 뒤에 까치 물음과 답 버튼이 뜬다`, d.btns.join('/'));
    await p.waitForTimeout(1300);
    d = await verify(p, `${tag} 쪽지+첫 물음`);
    const sc = d.t.match(/(\d+)점/); check(sc && Number(sc[1]) > 0, `${tag} 점수가 0점이 아니다`, sc?.[0]);
    let rounds = 0, lastLen = d.t.length;
    for (; rounds < 12; rounds++) {
      const picks = d.btns.filter(x => !SKIP.test(x));
      if (!picks.length) break;
      // 대화가 끝나면 다른 고민(광고)·만족도 버튼만 남는다. 거기서부터는 대화가 아니다.
      if (d.btns.some(x => /광고$/.test(x)) || !d.btns.some(x => /그만/.test(x))) break;
      const pick = picks[(rounds + ci) % picks.length];
      await click(p, pick);
      let grew = false; t0 = Date.now();
      while (Date.now() - t0 < 14000) { await p.waitForTimeout(500); d = await probe(p); const typing = await p.locator('.kc-typing').count(); if (!typing && d.t.length > lastLen + 10 && d.btns.length > 1) { grew = true; break; } }
      if (!check(grew, `${tag} 대화 ${rounds + 1}번째 뒤 까치 답과 다음 버튼`, `고른 답 "${pick.slice(0, 14)}", 글자 ${lastLen}→${d.t.length}, 버튼 ${d.btns.join('/').slice(0, 90)}, 끝 "${d.t.slice(-70).replace(/\n/g, ' ')}"`)) break;
      lastLen = d.t.length;
      await verify(p, `${tag} 대화 ${rounds + 1}`);
    }
    check(rounds >= 2, `${tag} 대화가 두 번 넘게 이어진다`, String(rounds));
    await p.reload(); await p.waitForTimeout(1800);
    d = await verify(p, `${tag} 다시 온 홈`);
    const again = d.btns.find(x => /쪽지/.test(x));
    check(!!again, `${tag} 다시 온 홈에 쪽지 다시 보기`, d.btns.join('/').slice(0, 80));
    if (again) {
      await click(p, again);
      t0 = Date.now(); ok = false;
      while (Date.now() - t0 < 15000) { d = await probe(p); if (/오늘의 쪽지/.test(d.t) && d.btns.length > 1) { ok = true; break; } await p.waitForTimeout(400); }
      check(ok, `${tag} 다시 열어도 쪽지와 대화가 뜬다`, '끝 "' + d.t.slice(-80).replace(/\n/g, ' ') + '" 버튼 ' + d.btns.join('/'));
      await p.waitForTimeout(800);
      await verify(p, `${tag} 다시 연 쪽지`);
    }
  } catch (e) { check(false, `${tag} 흐름 완주`, e.message.split('\n')[0]); await p.screenshot({ path: `fail-${ci}-${oi}-${frozen ? 'f' : 'n'}.png` }).catch(() => {}); }
  await p.context().close();
}

const jobs = [];
for (let ci = 0; ci < 6; ci++) for (let oi = 0; oi < 4; oi++) {
  if (QUICK && oi !== ci % 4) continue;
  for (const frozen of ONLY_FROZEN ? [true] : [true, false]) jobs.push([ci, oi, frozen, PEOPLE[(ci + oi + (frozen ? 1 : 0)) % PEOPLE.length], (ci * 4 + oi) % 6]);
}
let i = 0; const t00 = Date.now();
await Promise.all(Array.from({ length: 5 }, async () => { while (i < jobs.length) { const j = jobs[i++]; await run(...j); } }));
await b.close();
console.log(`\n까치 전 구간: ${jobs.length}개 길, 통과 ${pass} / ${pass + fails.length}${fails.length ? `, 실패 ${fails.length}` : ''} (${((Date.now() - t00) / 1000).toFixed(0)}s)`);
process.exit(fails.length ? 1 : 0);
