#!/usr/bin/env node
// 화면 점검 — 처음부터 끝까지 한 사람처럼 지나가며, 단계마다 '눈에 보이는' 실수를 잡는다.
//   node kkachi/check-visual.mjs <까치.html> [chromium|webkit] [폭=390] [캡처 폴더]
//
// 잡는 것
//   가려짐   버튼·입력칸의 위·아래·왼쪽·오른쪽 끝을 눌렀을 때 그 버튼이 눌리는가(다른 것이 덮고 있지 않은가)
//   잘림     부모의 overflow 때문에 버튼 일부가 안 보이는가
//   화면 밖  버튼이 화면 폭 밖으로 나갔는가 / 가로 스크롤이 생겼는가
//   넘침     글자가 칸 밖으로 넘치거나 버튼 안에서 위아래로 잘리는가
//   겹침     버튼끼리 겹치는가
//   작은 글  12px 보다 작은 글이 있는가
//   안내     고르는 버튼 묶음 위에 '눌러서 …' 안내가 있는가
//   투명     애니메이션이 멈춰 글이 투명하게 갇혔는가
// 아이폰(토스 iOS)과 같은 엔진은 webkit 이다. 둘 다 돌린다.
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';

const require = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)));
const pw = require('playwright-core');
const [, , file, engine = 'chromium', widthArg = '390', shotDir] = process.argv;
if (!file) {
  console.error('사용법: node kkachi/check-visual.mjs <까치.html> [chromium|webkit] [폭] [캡처 폴더]');
  process.exit(2);
}
const W = Number(widthArg);
if (shotDir) mkdirSync(shotDir, { recursive: true });
const URL0 = pathToFileURL(file).href;
const BIRTH = { date: '1994-12-30', time: '11:30', name: '홍길동', gender: 'female', calendar: 'solar' };

const fails = [];
let pass = 0;
let steps = 0;
const check = (c, name, detail = '') => {
  if (c) pass += 1;
  else {
    fails.push(name);
    console.log('X', name, detail ? `— ${String(detail).slice(0, 300)}` : '');
  }
};

const launch = engine === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const browser = await launch;
const ctx = await browser.newContext({ viewport: { width: W, height: 844 }, deviceScaleFactor: 1, isMobile: engine !== 'webkit' ? true : undefined, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.clock.install({ time: new Date('2026-11-29T10:30:00+09:00') });
await ctx.addInitScript((b) => {
  try {
    if (!localStorage.getItem('tomorrowNoteBirth')) localStorage.setItem('tomorrowNoteBirth', JSON.stringify(b));
  } catch {
    /* no-op */
  }
}, BIRTH);
const p = await ctx.newPage();
p.setDefaultTimeout(4000);
const errs = [];
p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
await p.route('**/todaynote-ai.vercel.app/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ a: '연애운 86점은 어제보다 2점 떨어졌지만 충분히 좋은 편이에요. 오늘은 먼저 가볍게 안부를 묻는 정도가 잘 맞아요.', next: ['내일은 어때?', '이번 주는 어때?'], left: 30 }) }));
await p.route('**/script.google.com/**', (r) => r.fulfill({ status: 200, body: '' }));

const run = async (ms) => {
  for (let t = 0; t < ms; t += 300) {
    await p.clock.runFor(300);
    await p.waitForTimeout(8);
  }
};

// 페이지 안에서 도는 검사. 결과는 목록으로 돌려준다.
const PROBE = () => {
  const vw = document.documentElement.clientWidth;
  const out = { covered: [], clipped: [], offscreen: [], overlap: [], tiny: [], nohint: [], over: [], faded: [], punct: [], orphan: [], split: [], ox: false };
  const name = (el) => ((el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.tagName) + '').replace(/[\s\u00a0]+/g, ' ').trim().slice(0, 18);
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (!(r.width > 1 && r.height > 1)) return false;
    if (el.closest('[hidden]')) return false;
    // 닫힌 접기 안은 안 보인다(접기의 제목 줄은 보인다). 접기 안의 접기 제목도 바깥이 닫혀 있으면 안 보인다
    const outer = el.tagName === 'SUMMARY' ? el.parentElement?.parentElement : el;
    if (outer && outer.closest('details:not([open])') && !outer.closest('summary')) return false;
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) return false;
    }
    return true;
  };
  const SEL = 'button, summary, input:not([type=hidden]), textarea, select, a[href]';
  // 아래에서 올라온 시트가 열려 있으면 뒤 화면은 일부러 덮인 것이다. 시트 안만 본다
  const modal = [...document.querySelectorAll('[role=dialog], [aria-modal=true], .who-sheet, .sheet')].filter(shown).pop();
  const scope = modal ? [modal] : [document.querySelector('.app'), document.getElementById('tn-navbar')].filter(Boolean);
  // 화면에 붙어 있는 상단바 같은 것과, 스크롤 칸 안에서 지금 안 보이는 것은 겹침 검사에서 뺀다
  const fixedish = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) { const ps = getComputedStyle(n).position; if (ps === 'fixed' || ps === 'sticky') return true; } return false; };
  const inScrollView = (el) => { const r = el.getBoundingClientRect(); for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (!/auto|scroll|hidden|clip/.test(cs.overflowX + cs.overflowY)) continue; const ar = a.getBoundingClientRect(); if (r.bottom <= ar.top + 1 || r.top >= ar.bottom - 1 || r.right <= ar.left + 1 || r.left >= ar.right - 1) return false; } return true; };
  const ctl = scope.flatMap((s) => [...s.querySelectorAll(SEL)]).filter(shown).filter(inScrollView);
  const y0 = window.scrollY;
  for (const el of ctl) {
    // 안쪽 스크롤 칸(날짜 휠 등)은 건드리지 않는다: 굴리면 고른 값이 바뀐다. 화면만 움직인다
    window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - innerHeight / 2);
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.right > vw + 0.5) out.offscreen.push(name(el));
    // 부모가 overflow 로 자르는가(스크롤 되는 부모는 제외)
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const ov = cs.overflowX + ' ' + cs.overflowY;
      if (!/hidden|clip/.test(ov) || /auto|scroll/.test(ov)) continue;
      const ar = a.getBoundingClientRect();
      if (r.top < ar.top - 0.5 || r.bottom > ar.bottom + 0.5 || r.left < ar.left - 0.5 || r.right > ar.right + 0.5) {
        out.clipped.push(`${name(el)} ⊄ ${String(a.className).split(' ')[0] || a.tagName}`);
        break;
      }
    }
    // 네 끝을 찍어 본다
    const ix = Math.min(4, r.width / 4);
    const iy = Math.min(4, r.height / 4);
    const pts = [
      [r.left + r.width / 2, r.top + iy, '위'],
      [r.left + r.width / 2, r.bottom - iy, '아래'],
      [r.left + ix + Math.min(r.height / 2, r.width / 4), r.top + r.height / 2, '왼쪽'],
      [r.right - ix - Math.min(r.height / 2, r.width / 4), r.top + r.height / 2, '오른쪽'],
    ];
    for (const [x, y, side] of pts) {
      if (y < 0 || y > innerHeight || x < 0 || x > vw) continue;
      const hit = document.elementFromPoint(x, y);
      if (!hit) continue;
      const okHit = hit === el || el.contains(hit) || (hit.tagName === 'LABEL' && (hit.contains(el) || hit.htmlFor === el.id)) || (el.labels && [...el.labels].some((l) => l.contains(hit)));
      if (!okHit) {
        out.covered.push(`${name(el)}(${side}) ← ${String(hit.className || hit.tagName).split(' ')[0]}:${(hit.innerText || '').replace(/s+/g, ' ').slice(0, 14)} [${Math.round(r.top)}-${Math.round(r.bottom)} vs ${Math.round(hit.getBoundingClientRect().top)}-${Math.round(hit.getBoundingClientRect().bottom)}]`);
        break;
      }
    }
    // 버튼 안 글자가 위아래로 잘리는가
    if (/BUTTON|SUMMARY/.test(el.tagName) && el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflowY !== 'visible') out.over.push(`${name(el)} 세로`);
  }
  window.scrollTo(0, y0);
  // 버튼끼리 겹침(같은 순간의 위치로)
  const rs = ctl.filter((el) => !fixedish(el) && inScrollView(el)).map((el) => [el, el.getBoundingClientRect()]);
  for (let i = 0; i < rs.length; i += 1) {
    for (let j = i + 1; j < rs.length; j += 1) {
      const [a, ra] = rs[i];
      const [b, rb] = rs[j];
      if (a.contains(b) || b.contains(a)) continue;
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w > 1.5 && h > 1.5) out.overlap.push(`${name(a)} × ${name(b)}`);
    }
  }
  // 글자 넘침
  for (const el of document.querySelectorAll('.app p, .app li, .app h1, .app h2, .app h3, .app .kc-bub, .app .kc-pick, .app .kc-stop, .app .btn, .app button')) {
    if (!shown(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') continue;
    if (el.innerText.trim() && el.scrollWidth > el.clientWidth + 1) out.over.push(name(el));
  }
  // 작은 글, 투명하게 갇힌 글
  const tw = document.createTreeWalker(document.querySelector('.app') || document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = n.nodeValue.trim();
    const el = n.parentElement;
    if (!t || !el || !shown(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 11.5) out.tiny.push(`${t.slice(0, 12)} ${fs}px`);
    if (el.closest('button:disabled, .note--dim')) continue;
    let op = 1;
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity);
    if (op < 0.9) out.faded.push(t.slice(0, 12));
  }
  // 줄바꿈: 줄 첫머리에 문장부호가 오는가, 문단 마지막 줄에 한두 글자만 남는가
  for (const blk of document.querySelectorAll('.app p, .app li, .app .kc-bub, .app .kc-s, .app .sent, .app h1, .app h2, .app h3')) {
    if (!shown(blk) || blk.querySelector('p, li, .kc-s, .sent')) continue;
    const chars = [];
    const w = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      for (let i = 0; i < n.nodeValue.length; i += 1) {
        const ch = n.nodeValue[i];
        if (/[\s ]/.test(ch)) {
          if (chars.length) chars[chars.length - 1][3] = true;
          continue;
        }
        const rg = document.createRange();
        rg.setStart(n, i);
        rg.setEnd(n, i + 1);
        const rr = rg.getClientRects()[0];
        if (rr && rr.width > 0) chars.push([ch, Math.round(rr.top), n.parentElement]);
      }
    }
    const lines = [];
    for (const c of chars) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(last.top - c[1]) < 6 && last.el.closest('p, li, .kc-s, .sent, .kc-bub') === c[2].closest('p, li, .kc-s, .sent, .kc-bub')) last.t += (last.sp ? ' ' : '') + c[0];
      else lines.push({ top: c[1], t: c[0], el: c[2] });
      lines[lines.length - 1].sp = !!c[3];
    }
    // 숫자 앞 이름이 홀로 윗줄 끝에 남는가('불 / 28%')
    for (let i = 1; i < lines.length; i += 1) if (/(^|\s)[가-힣]{1,2}$/.test(lines[i - 1].t) && /^\d+(\.\d+)?(%|점)/.test(lines[i].t)) out.split.push(lines[i - 1].t.slice(-8) + '/' + lines[i].t.slice(0, 8));
    for (let i = 1; i < lines.length; i += 1) if (/^[,.?!)\]%·:;]/.test(lines[i].t)) out.punct.push(lines[i - 1].t.slice(-8) + '/' + lines[i].t.slice(0, 8));
    if (lines.length > 1) {
      const lastLine = lines[lines.length - 1].t.replace(/[.?!,]/g, '');
      // '1' + '일째' 처럼 큰 숫자 옆 단위는 따로 떨어진 게 아니다
      if (chars.length >= 10 && lastLine.length <= 2 && !/^\d/.test(lastLine) && !/\d$/.test(lines[lines.length - 2].t)) out.orphan.push(lines[lines.length - 2].t.slice(-8) + '/' + lines[lines.length - 1].t);
    }
  }
  // 고르는 버튼 묶음에 안내가 있는가
  for (const box of document.querySelectorAll('.kc-picks')) {
    if (!shown(box) || box.closest('.kc-ask')) continue;
    const real = [...box.querySelectorAll(':scope > .kc-pick')].filter((b) => !b.querySelector('.ad-notice'));
    if (!real.length) continue;
    const c = getComputedStyle(box, '::before').content;
    if (!c || c === 'none' || c === 'normal') out.nohint.push(name(real[0]));
  }
  out.ox = document.documentElement.scrollWidth > vw + 1;
  // 아래에 붙은 버튼 막대가 끝까지 내려도 내용을 덮는가(가려진 채로 못 보는 내용)
  out.hidden = [];
  {
    const y1 = window.scrollY;
    window.scrollTo(0, document.documentElement.scrollHeight);
    const bars = [...document.querySelectorAll('.app *')].filter((n) => {
      const cs = getComputedStyle(n);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') return false;
      const r = n.getBoundingClientRect();
      return r.height > 20 && r.bottom >= innerHeight - 2 && r.top > innerHeight / 2 && shown(n);
    });
    if (bars.length) {
      const top = Math.min(...bars.map((b) => b.getBoundingClientRect().top));
      for (const el of document.querySelectorAll('.app p, .app li, .app button, .app label, .app input, .app h2, .app h3, .app .kc-bub')) {
        if (!shown(el) || !inScrollView(el) || bars.some((b) => b.contains(el))) continue;
        const r = el.getBoundingClientRect();
        if (r.bottom > top + 2 && r.top < innerHeight) out.hidden.push(name(el));
      }
    }
    window.scrollTo(0, y1);
  }
  return out;
};

const KINDS = [
  ['covered', '버튼이 다른 것에 가려지지 않음'],
  ['clipped', '버튼이 잘리지 않음'],
  ['offscreen', '버튼이 화면 밖으로 안 나감'],
  ['overlap', '버튼끼리 안 겹침'],
  ['over', '글자가 칸을 안 넘침'],
  ['tiny', '12px 미만 글 없음'],
  ['nohint', '고르는 버튼 위에 안내 있음'],
  ['faded', '투명하게 갇힌 글 없음'],
  ['punct', '줄 첫머리에 쉼표·마침표 없음'],
  ['split', '숫자와 그 앞 이름이 갈라지지 않음'],
  ['hidden', '아래 고정 버튼이 내용을 끝내 덮지 않음'],
  ['orphan', '마지막 줄에 한두 글자만 남지 않음'],
];
const look = async (label) => {
  steps += 1;
  await run(500);
  // 가짜 시계와 달리 CSS 움직임은 실제 시간으로 돈다. 끝나는 움직임은 끝날 때까지 기다린다(최대 2초)
  // (페이지 안 타이머는 가짜 시계라 기다리기 상한은 바깥에서 건다)
  await Promise.race([
    p.evaluate(() => Promise.all(document.getAnimations().filter((x) => x.effect && x.effect.getTiming().iterations !== Infinity).map((x) => x.finished.catch(() => {})))),
    new Promise((r) => setTimeout(r, 2000)),
  ]);
  const r = await p.evaluate(PROBE);
  for (const [k, msg] of KINDS) check(r[k].length === 0, `[${label}] ${msg}`, [...new Set(r[k])].join(' / '));
  check(!r.ox, `[${label}] 가로 스크롤 없음`);
  // 자유 입력(직접 물어볼래)은 AI 비용이 끝없어 뺐다. 어느 화면에도 없어야 한다
  check((await p.locator('button', { hasText: '직접 물어볼래' }).count()) === 0 && (await p.locator('.app textarea, .kc-ask__in').count()) === 0, `[${label}] 직접 물어볼래·글 쓰는 칸 없음`);
  check(errs.length === 0, `[${label}] 페이지 오류 없음`, errs.join(' | '));
  errs.length = 0;
  // KK_FULL=<단계 이름> 이면 그 단계 화면을 위에서 아래까지 한 화면씩 잘라 찍는다
  if (shotDir && process.env.KK_FULL === label) {
    const total = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0, k = 1; y < total; y += 780, k += 1) {
      await p.evaluate((yy) => window.scrollTo(0, yy), y);
      await p.waitForTimeout(60);
      await p.screenshot({ path: `${shotDir}/full-${String(k).padStart(2, '0')}.png` });
    }
  }
  if (shotDir) {
    // 지금 고를 차례인 곳(마지막 버튼 묶음)을 화면에 두고 찍는다
    await p.evaluate(() => {
      const all = [...document.querySelectorAll('.kc-picks, .kc-ask, .kkt-picks')].filter((e) => e.getBoundingClientRect().height > 0);
      const last = all[all.length - 1];
      if (last) last.scrollIntoView({ block: 'end' });
      else window.scrollTo(0, 0);
      window.scrollBy(0, 40);
    });
    await p.screenshot({ path: `${shotDir}/${String(steps).padStart(2, '0')}-${label.replace(/[^\p{L}\p{N}]+/gu, '_')}.png` });
  }
};
const has = (t) => p.locator('button', { hasText: t }).count();
const tap = async (t, label) => {
  const loc = p.locator('button', { hasText: t });
  const ok = (await loc.count()) > 0;
  check(ok, `[${label ?? t}] "${t}" 버튼이 있다`);
  if (ok) await loc.last().click({ force: true });
  return ok;
};
const tapPick = async (i = 0) => {
  const loc = p.locator('section.kc .kc-picks .kc-pick:not(:has(.ad-notice))');
  const n = await loc.count();
  if (!n) return false;
  await loc.nth(Math.min(i, n - 1)).click({ force: true });
  return true;
};

const t0 = Date.now();
try {
  await p.goto(URL0);
  await run(2500);
  await look('홈 처음');
  await tap('오늘 쪽지 열기'); await run(700);
  await look('누구 운세 고르기');
  await tap('정보로 볼게요'); await run(800);
  await look('고민 고르기');
  await tap('연애'); await run(800);
  await look('연애 고민 고르기');
  await tap('썸을'); await run(1000);
  await look('쪽지 고르기');
  await p.locator('button.note').first().click({ force: true });
  await run(2500);
  await look('쪽지 펼치기');
  await run(12000);
  await look('쪽지 속 대화 첫 질문');
  await tap('맞아'); await run(9000);
  await look('맞아 다음');
  // 질문이 이어지는 동안 고를 때마다 본다(최대 4번)
  for (let k = 0; k < 4; k += 1) {
    const q = await p.locator('section.kc .kc-picks .kc-pick:not(:has(.ad-notice))').allInnerTexts();
    if (!q.length || q.some((x) => /\?\s*$/.test(x))) break;
    await tapPick(0); await run(9000);
    await look(`쪽지 대화 고르기 ${k + 1}`);
  }
  // 궁금한 것 묻기: 무료 3번을 다 쓰면 광고 버튼이 나온다
  for (let k = 0; k < 3; k += 1) {
    const q = (await p.locator('section.kc .kc-picks .kc-pick:not(:has(.ad-notice))').allInnerTexts()).filter((x) => /\?\s*$/.test(x));
    if (!q.length) break;
    await p.locator('section.kc .kc-picks .kc-pick', { hasText: q[0] }).first().click({ force: true });
    await run(9000);
    await look(`쪽지 대화 AI 질문 ${k + 1}`);
  }
  if (await has('직접 물어볼래')) {
    await tap('직접 물어볼래'); await run(1500);
    await look('쪽지 대화 직접 쓰기');
  }
  await tap((await has('이제 됐어')) ? '이제 됐어' : '오늘은 그만할래', '쪽지 대화 끝내기');
  await run(9000);
  await look('쪽지 대화 끝');
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await look('결과 아래');
  // 접힌 칸을 바깥부터 모두 펼친다(할 일 더 보기, 사주 풀이, 점수 풀이 …)
  for (let k = 0; k < 4; k += 1) {
    await p.evaluate(() => document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; }));
    await run(300);
  }
  await look('결과 접힌 칸 모두 펼침');
  if (await has('까치한테 더 물어보기')) {
    await tap('까치한테 더 물어보기'); await run(6000);
    await look('대화방 처음');
    await tap('나에 대해'); await run(800);
    await look('대화방 질문 고르기');
    await tapPick(0); await run(9000);
    await look('대화방 답');
    // 무료 질문을 다 쓸 때까지 '?' 로 끝나는 질문을 누른다
    const askOne = async () => {
      const qs = (await p.locator('section.kc .kc-picks .kc-pick:not(:has(.ad-notice))').allInnerTexts()).filter((x) => /\?\s*$/.test(x));
      if (!qs.length) return false;
      await p.locator('section.kc .kc-picks .kc-pick', { hasText: qs[0] }).last().click({ force: true });
      await run(9000);
      return true;
    };
    for (let k = 0; k < 6 && !(await p.locator('section.kc .kc-picks .ad-notice').count()); k += 1) {
      if (!(await askOne())) {
        if (await has('다른 주제 보기')) { await tap('다른 주제 보기'); await run(800); }
        if (await has('대운과 오늘')) { await tap('대운과 오늘'); await run(800); }
        if (!(await askOne())) break;
      }
    }
    await look('대화방 무료 다 씀');
    check((await p.locator('section.kc .kc-picks .ad-notice').count()) > 0, '[대화방] 무료 3번 뒤 광고 버튼이 나온다');
    if (await p.locator('section.kc .kc-picks .ad-notice').count()) {
      await p.locator('button', { has: p.locator('.ad-notice') }).last().click({ force: true });
      await run(20000);
      await look('대화방 광고 본 뒤');
    }
  } else check(false, '[결과] 까치한테 더 물어보기 버튼이 있다');
  // 홈으로
  await p.goto(URL0);
  await run(2500);
  await look('홈 쪽지 뒤');
  if (await has('변경')) {
    await tap('변경'); await run(800);
    await look('생년월일 고치기');
    await p.goto(URL0); await run(2000);
  }
  await p.evaluate(() => { location.hash = '#/compat'; });
  await run(1500);
  await look('궁합');
  // 다음 날: 어제 정한 일을 묻는 대화
  await p.clock.setSystemTime(new Date('2026-11-30T10:30:00+09:00'));
  await p.goto(URL0);
  await run(2500);
  await look('다음 날 홈');
  await tap('오늘 쪽지 열기'); await run(700);
  if (await has('정보로 볼게요')) { await tap('정보로 볼게요'); await run(800); }
  if (await has('연애')) { await tap('연애'); await run(800); }
  if (await has('썸을')) { await tap('썸을'); await run(1000); }
  if (await p.locator('button.note').count()) { await p.locator('button.note').first().click({ force: true }); }
  await run(16000);
  await look('다음 날 쪽지 대화');
  await tapPick(0); await run(9000);
  await look('다음 날 대화 고른 뒤');
} catch (e) {
  check(false, '점검 실행', e.message.split('\n')[0]);
}
await browser.close();
console.log(`\n화면 점검(${engine} ${W}px): ${steps}단계, 통과 ${pass} / ${pass + fails.length}${fails.length ? `, 실패 ${fails.length}` : ''} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
process.exit(fails.length ? 1 : 0);
