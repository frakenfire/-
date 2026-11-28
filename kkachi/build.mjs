#!/usr/bin/env node
// 까치 빌드(HTML 한 장)에 고친 것과 새 기능을 끼워 넣는다.
//
//   node kkachi/build.mjs <받은 아티팩트.html> <내보낼.html>
//
// 까치는 소스 없이 묶인 HTML 로만 남아 있다. 그래서 묶음 안의 정해진 자리를
// 글자 그대로 찾아 바꾼다. 자리가 하나라도 안 맞으면 아무것도 쓰지 않고 멈춘다 —
// 반쯤 고친 파일이 나가는 것보다 안 나가는 게 낫다.
// 아티팩트에서 받은 원본(대화방 넣기 전 파일)에 돌린다.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [, , src, out] = process.argv;
if (!src || !out) {
  console.error('사용법: node kkachi/build.mjs <받은.html> <내보낼.html>');
  process.exit(1);
}
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
let html = readFileSync(src, 'utf8');
const addon = readFileSync(here('./addon.js'), 'utf8');
const css = readFileSync(here('./addon.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s*\n\s*/g, '')
  .trim();

const done = [];
function fail(msg) {
  console.error(`❌ ${msg} 아무것도 쓰지 않았어요.`);
  process.exit(1);
}
function once(name, from, to) {
  const n = html.split(from).length - 1;
  if (n !== 1) fail(`[${name}] 바꿀 자리가 ${n}곳이에요(1곳이어야 해요).`);
  html = html.replace(from, () => to);
  done.push(name);
}

// ── 1. 멈춘 웹뷰에서 화면이 투명하게 갇히던 것 ──
// 들어오는 애니메이션이 opacity 0 에서 시작하면, 토스 웹뷰가 광고나 화면 가림에
// 애니메이션을 멈출 때 쪽지와 까치 대화가 투명한 채로 남는다. 움직임만 남긴다.
const KEYFRAMES = ['rise-in', 'note-in', 'screen-in', 'faq-in', 'kc-in', 'ih-fly', 'ih-pop', 'ih-up', 'rn-stampin'];
for (const name of KEYFRAMES) {
  const head = `@keyframes ${name}{`;
  const a = html.indexOf(head);
  const b = html.indexOf('}}', a);
  if (a < 0 || b < 0) fail(`[keyframes ${name}] 못 찾았어요.`);
  const old = html.slice(a, b + 2);
  const fixed = old
    .replace(/opacity:[01];?/g, '')
    .replace(/;\}/g, '}')
    .replace(/\d+%\{\}/g, '')
    .replace('scale(0)', 'scale(.6)');
  html = html.slice(0, a) + fixed + html.slice(b + 2);
}
done.push('keyframes');

// 점수가 차오르는 효과는 requestAnimationFrame 으로 돈다. 멈추면 0점에 남는다.
const RAF_OLD = 'return Z=requestAnimationFrame(st),()=>cancelAnimationFrame(Z)},[Q])';
const RAF_NEW = 'Z=requestAnimationFrame(st);const __done=setTimeout(()=>C(Q),ie+150);return()=>{cancelAnimationFrame(Z);clearTimeout(__done)}},[Q])';
if (!html.includes(RAF_NEW)) once('점수 카운트업', RAF_OLD, RAF_NEW);

// ── 2. 까치랑 이야기 ──
const APP_TAIL = 'class PP extends b.Component';
// 끼워 넣을 자리는 손대지 않은 묶음을 기준으로 찾는다. 이미 넣은 파일에는 다시 못 넣는다.
if (html.includes('const __KK = (function')) fail('이미 대화방이 들어 있는 파일이에요. 아티팩트에서 받은 원본(대화방 넣기 전)으로 다시 돌려 주세요.');

// 화면 하나를 더한다. 다른 화면과 같은 자리(토스트 바로 앞)에 둔다.
once(
  '대화방 화면',
  `A&&l.jsx("div",{className:"toast",children:A})]})}${APP_TAIL}`,
  `e===__KK.SCREEN&&l.jsx(__KK.Screen,{birth:G,input:J,pillars:$,dateKey:N,draw:q,streak:F,toast:Re,onHome:()=>i()}),A&&l.jsx("div",{className:"toast",children:A})]})}${APP_TAIL}`,
);
// 대화방 코드는 화면 자리를 잡은 뒤에 넣는다. 먼저 넣으면 위에서 찾는 글자 사이가 벌어진다.
once('대화방 코드', APP_TAIL, `${addon}${APP_TAIL}`);

// 홈 카드 — 오늘 쪽지 카드 아래, 출석체크 위. 쪽지를 안 열었으면 쪽지로 보낸다(noted).
once('홈에 넘기기', 'l.jsx(BN,{onShareRanking:ln,', 'l.jsx(BN,{__kk:{ready:ko,noted:!!q,dateKey:N,go:()=>r(__KK.SCREEN)},onShareRanking:ln,');
once('홈 받기', 'function BN({userName:e=null,', 'function BN({__kk:__kk,userName:e=null,');
once(
  '홈 카드',
  'l.jsx(RN,{stamps:c,streak:t,yesterdayDone:m,id:"home-stamp"})',
  'l.jsx(__KK.HomeCard,{...__kk,userName:e,onStart:o}),l.jsx(RN,{stamps:c,streak:t,yesterdayDone:m,id:"home-stamp"})',
);

// 쪽지 결과 화면 — 까치 첫 대화가 끝나고 '더 자세히 보기' 가 펼쳐지는 자리 맨 위. 방의 정문이다.
once('결과에 넘기기', 'l.jsx(Z5,{result:xe,note:j,', 'l.jsx(Z5,{__kk:{dateKey:N,go:()=>r(__KK.SCREEN)},result:xe,note:j,');
once('결과 받기', 'function Z5({result:e,note:t,', 'function Z5({__kk:__kk,result:e,note:t,');
once(
  '결과 카드',
  'oe&&!w?null:l.jsxs(l.Fragment,{children:[oe?l.jsx("p",{className:"kk-more__head",children:"더 자세히 보기"}):null,',
  'oe&&!w?null:l.jsxs(l.Fragment,{children:[l.jsx(__KK.ResultCard,{...__kk}),oe?l.jsx("p",{className:"kk-more__head",children:"더 자세히 보기"}):null,',
);

// 스타일은 표시해 두고 넣는다. 다시 돌리면 표시 사이만 갈아 끼운다.
const CSS_A = '/*kkt:start*/';
const CSS_B = '/*kkt:end*/';
if (html.includes(CSS_A)) {
  html = html.slice(0, html.indexOf(CSS_A)) + CSS_A + css + html.slice(html.indexOf(CSS_B));
  done.push('스타일 교체');
} else {
  // 앱 스타일 묶음이 끝나는 자리(미리보기 내비 바 바로 앞)에 덧붙인다.
  const nav = html.indexOf('<div id="tn-navbar"');
  const end = html.lastIndexOf('</style>', nav);
  if (nav < 0 || end < 0) fail('[스타일] 넣을 자리를 못 찾았어요.');
  html = `${html.slice(0, end)}${CSS_A}${css}${CSS_B}${html.slice(end)}`;
  done.push('스타일');
}

writeFileSync(out, html);
console.log(`✅ ${out} (${(Buffer.byteLength(html) / 1048576).toFixed(2)}MB) — ${done.join(', ')}`);
