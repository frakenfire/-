#!/usr/bin/env node
// 까치 빌드(HTML 한 장)에 고친 것과 새 기능을 끼워 넣는다.
//
//   node kkachi/build.mjs <받은 아티팩트.html> <내보낼.html>
//
// 까치는 소스 없이 묶인 HTML 로만 남아 있다. 그래서 묶음 안의 정해진 자리를
// 글자 그대로 찾아 바꾼다. 자리가 하나라도 안 맞으면 아무것도 쓰지 않고 멈춘다 —
// 반쯤 고친 파일이 나가는 것보다 안 나가는 게 낫다.
// 아티팩트에서 받은 원본(대화방 넣기 전 파일)에 돌린다.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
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
    .replace('scale(0)', 'scale(.6)')
    // 홈 까치는 오른쪽 위 멀리(120px, -90px)에서 날아 들어왔다. 웹뷰가 애니메이션을 멈추면
    // 그 출발 자리에 걸려 카드 밖으로 삐져나갔다(원본부터). 가까운 데서 날아오게 한다.
    .replace('translate(120px,-90px) rotate(18deg) scale(.6)', 'translate(24px,-16px) rotate(10deg) scale(.86)')
    // 출석 도장은 1.8배로 커졌다가 찍혔다. 멈추면 1.8배로 걸려 옆 날짜 칸을 덮었다. 작게 시작해 톡 커지게
    .replace('0%{transform:scale(1.8)}60%{transform:scale(.9)}', '0%{transform:scale(.8)}60%{transform:scale(1.12)}');
  html = html.slice(0, a) + fixed + html.slice(b + 2);
}
done.push('keyframes');

// 점수가 차오르는 효과는 requestAnimationFrame 으로 돈다. 멈추면 0점에 남는다.
const RAF_OLD = 'return Z=requestAnimationFrame(st),()=>cancelAnimationFrame(Z)},[Q])';
const RAF_NEW = 'Z=requestAnimationFrame(st);const __done=setTimeout(()=>C(Q),ie+150);return()=>{cancelAnimationFrame(Z);clearTimeout(__done)}},[Q])';
if (!html.includes(RAF_NEW)) once('점수 카운트업', RAF_OLD, RAF_NEW);

// ── 1-2. 쪽지 속 대화가 날을 넘어 이어지게 ──
// 까치는 "어제 ○○ 했죠. 해 보니 어땠어요?" 로 하루를 연다. 전에는 어제와 '고민+상황'
// 짝이 똑같아야만 물었다. 같은 연애 고민이라도 오늘 상황을 '혼자예요' 에서
// '썸 타는 중' 으로 바꿔 고르면 어제 정한 일을 못 찾아, 전날 끝인사에서 약속한
// "내일 쪽지에서 이어서 해요" 를 지키지 못했다. 같은 고민이면 상황이 달라도
// 가장 최근에 정한 일을 찾는다(같은 상황이 있으면 그걸 먼저).
const CONT_OLD = 'u=$o().filter(v=>v.c===o&&v.d<e.dateKey&&v.d>=Cp(e.dateKey)).sort((v,L)=>v.d<L.d?1:-1)[0]?.d??e.yesterdayKey,c=u===e.yesterdayKey?"어제":`${Bt(u)}에`,m=ut(`plan:${u}:${o}`)';
const CONT_NEW = '__pl=$o().filter(v=>(v.c===o||String(v.c??"").split("/")[0]===e.concernKey)&&v.plan&&v.d<e.dateKey&&v.d>=Cp(e.dateKey)).sort((v,L)=>v.d<L.d?1:v.d>L.d?-1:v.c===o?-1:L.c===o?1:0)[0],u=__pl?.d??e.yesterdayKey,__oc=__pl?.c??o,c=u===e.yesterdayKey?"어제":`${Bt(u)}에`,m=ut(`plan:${u}:${__oc}`)';
once('어제 정한 일 찾기', CONT_OLD, CONT_NEW);
once('어제 결과 읽기', '[_,pe]=b.useState(()=>ut(`how:${u}:${o}`))', '[_,pe]=b.useState(()=>ut(`how:${u}:${__oc}`))');
once(
  '어제 결과 적기',
  'v=>{wt(`how:${u}:${o}`,v),Rp($o().map(L=>L.d===u&&(L.c??o)===o?{...L,how:v}:L)),pe(v)}',
  'v=>{wt(`how:${u}:${__oc}`,v),Rp($o().map(L=>L.d===u&&(L.c??o)===__oc?{...L,how:v}:L)),pe(v)}',
);
// '지난번에 미뤄 둔 내년 이야기' 는 이 고민으로 처음 이어진 날 한 번만 한다. 기준도 같은 고민으로.
once('내년 이야기 한 번만', 'ze=!$o().some(v=>v.c===o&&v.d<u)&&re.length>0', 'ze=!$o().some(v=>String(v.c??"").split("/")[0]===e.concernKey&&v.d<u)&&re.length>0');

// ── 1-3. 쪽지와 까치 답이 어긋나지 않게 ──
// "그럼 오늘 ○○ 해 볼까요, 아니면 △△ 할까요?" 에 답하면 까치가 쪽지와 견줘 말한다.
// 전에는 쪽지 첫 문장에 '미루·기다리·기보다·아껴…' 같은 낱말이 있는지로 '쪽지가 하지 말라고
// 했다' 를 가렸다. 그래서 "미뤄 둔 일을 다시 시작해도 좋아요" 를 미루라는 말로 읽고,
// "새 지원을 하루 쉬어 가는 편이 좋아요" 를 하라는 말로 읽었다(360문장 중 수십 개).
// 그 결과 쪽지가 "먼저 다가가 보세요" 라고 한 날 '기다릴래' 를 누르면 "쪽지에서 말한 대로
// 그게 맞아요" 라고, 쪽지대로 '다시 해 볼래' 를 누르면 "그래도 하기로 했다면" 이라고 했다.
// 쪽지 문장은 점수 구간과 정확히 맞물려 있다(360문장 전부 확인):
//   좋은 날(good) = 해도 좋다, 무난한 날(ok) = 하되 작게, 조심할 날(hard) = 미루라.
// 그래서 낱말 대신 점수 구간으로 가른다. 선택지는 언제나 [하는 쪽, 안 하는 쪽] 순서다.
once(
  '쪽지 뜻 가르기',
  'L=/미루|미뤄|않는 편|하지 않|쉬는 편|지켜보|기다리|닫아 두|서두르지|꺼내 보지|기보다|줄여|아껴|참아|멈춰/.test($e[0])',
  'L=e.band==="hard"',
);
once(
  '안 하는 쪽 답',
  ':"좋아요. 쪽지에서 말한 대로 오늘은 그게 맞아요.";Ne&&Z(',
  ':e.band==="ok"?`좋아요. 그렇게 해도 괜찮아요. 쪽지에서는 ${ue}`:"좋아요. 쪽지에서 말한 대로 오늘은 그게 맞아요.";Ne&&Z(',
);
// 무난한 날(ok) 쪽지 문장은 "하되 작게" 가 많지만, 큰돈("비교하는 데까지만")·투자("계획을 다시
// 확인")·지출("한 번 더 생각")·헤어진 사람("하룻밤 두기")처럼 사실상 미루라는 것도 섞여 있다
// (검토 AI 가 찾음). 그래서 무난한 날은 쪽지 문장을 그대로 인용해 답한다 — 인용하면 어긋날 수 없다.
// 인용 문장을 만드는 규칙도 '괜찮아요.' 끝과 그 밖의 끝을 처리한다. 전에는 그런 문장을
// "오늘은 서두르지 않는 게 좋다고 했어요" 로 바꿔 쪽지와 다른 말을 했다.
once(
  '쪽지 인용',
  'ue=$e[0].endsWith("좋아요.")?$e[0].replace(/좋아요\\.$/,"좋다고 했어요."):/(이에요|예요)\\.$/.test($e[0])?$e[0].replace(/이에요\\.$/,"이라고 했어요.").replace(/예요\\.$/,"라고 했어요."):"오늘은 서두르지 않는 게 좋다고 했어요."',
  'ue=$e[0].endsWith("좋아요.")?$e[0].replace(/좋아요\\.$/,"좋다고 했어요."):/(이에요|예요)\\.$/.test($e[0])?$e[0].replace(/이에요\\.$/,"이라고 했어요.").replace(/예요\\.$/,"라고 했어요."):/괜찮아요\\.$/.test($e[0])?$e[0].replace(/괜찮아요\\.$/,"괜찮다고 했어요."):/해요\\.$/.test($e[0])?$e[0].replace(/해요\\.$/,"하다고 했어요."):`"${$e[0].replace(/\\.$/,"")}"라고 했어요.`',
);
once('무난한 날 하는 쪽 답', ':"좋아요. 무리하지 않는 선에서 해 보세요.":', ':`좋아요. 쪽지에서는 ${ue} 그 선을 지키면서 해 보세요.`:');
// '안 하는 쪽' 무난한 날 답은 위 '안 하는 쪽 답' 에서 넣은 문장을 인용형으로 바꾼다
// '직접 물어볼래'(자유 입력)는 묻는 말마다 AI 를 새로 불러 비용이 끝이 없다. 정해진 질문만 남긴다
once('직접 물어볼래 빼기', 'Be([...ui,...QA.map(v=>v.btn),Tt,...Qr?[Mt]:[]]', 'Be([...ui,...QA.map(v=>v.btn),...Qr?[Mt]:[]]');
once('직접 써서 안내 빼기', '"아래 질문을 누르거나 직접 써서 물어보세요."', '"아래 질문을 눌러 물어보세요."');
// '하지 말 일은 왜 그거야?' 는 말이 안 된다
once('하지 말라는 일 버튼', 'btn:"하지 말 일은 왜 그거야?"', 'btn:"하지 말라는 건 왜 그래?"');
// 쪽지 속 대화의 안내 말풍선("쪽지 보고 더 궁금한 거 있어요?")에 'AI 답변' 이 붙어 안내가 AI 답처럼 보였다
once('AI 안내 표시', 'l.jsx("span",{className:"kc-s kc-hint",children:"AI 답변"})', 'l.jsx("span",{className:"kc-s kc-hint",children:"질문에는 AI가 답해요"})');

// 다음 날 "해 보니 어땠어요?" 답. '오늘도 ○점이라' 는 무난한 날에도 좋은 날처럼 들렸고,
// '어제보다 나은 날이라' 는 점수가 내려간 날에도 나왔다.
once(
  '어제 잘 됐어 답',
  '`잘하셨어요. 오늘도 ${Ae}이 ${e.score}점이라 어제 하던 걸 그대로 이어 가 보세요.`',
  '`잘하셨어요. 오늘은 ${Ae}이 ${e.score}점으로 ${e.band==="good"?"좋은 날이라 어제 하던 걸 그대로 이어 가 보세요.":"무난한 날이라 어제 하던 걸 차분히 이어 가 보세요."}`',
);
once(
  '어제 별로였어 답',
  '`괜찮아요. 오늘은 ${Ae}이 ${e.score}점으로 어제보다 나은 날이라, 같은 일을 한 번 더 해 보기 좋아요.`',
  '`괜찮아요. 오늘은 ${Ae}이 ${e.score}점으로 ${e.delta>0?"어제보다 나은":"좋은"} 날이라, 같은 일을 한 번 더 해 보기 좋아요.`',
);

// ── 1-4. 까치 표정과 움직임 ──
// 대화 내내 까치는 거의 같은 얼굴(기본) 하나였고 움직이지 않았다. 그림은 여섯 가지가
// 있다(기본·기쁨·차분·걱정·하트·지침). 까치가 하는 말에 맞춰 얼굴을 고르고
// (__KK.faceOf — addon.js), 생각하는 동안에는 빈자리 대신 까치가 고개를 갸웃거리며,
// 쪽지 카드 위에는 그날 점수에 맞는 얼굴의 까치가 날아와 앉는다. 움직임은 CSS(addon.css).
// 일부러 고른 얼굴(점수에 맞춘 e.bird 등)은 그대로 두고, 기본·하트로 박혀 있던 자리만 고른다.
// 하트는 연애 고민에서만 나온다(전에는 돈·건강 고민에서도 '그럼 오늘…' 질문마다 하트였다).
once(
  '말풍선 얼굴 고르기',
  'Z=(v,L=et.base)=>{oe||me.push(l.jsx(i5,{face:L,children:v}))}',
  // 사용자가 고른 바로 다음 까치 말은 AI 가 매번 새로 쓴다(addon.js 의 Vary). 얼굴은 원래 말로 고른다
  'Z=(v,L)=>{const __p=me[me.length-1],__r=!!__p&&__p.type===h5&&(typeof v==="string"||!!v&&v.type===zt)&&__KK.canVary(v);oe||me.push(l.jsx(i5,{face:L&&L!==et.base&&L!==et.love?L:__KK.faceOf(v,e.concernKey),children:__r?l.jsx(__KK.Vary,{key:String(me.length),orig:v,ctx:{dateKey:e.dateKey,said:__p.props.text,name:e.name||"",info:`이름: ${e.name||""}\n오늘 날짜: ${e.dateKey}\n고민: ${e.concernKey}\n오늘 점수: ${e.score}점(${e.band==="good"?"좋은 날":e.band==="hard"?"약한 날":"무난한 날"})\n타고난 기운: ${e.read?.chart?.ilgan?.gloss||""}`}}):v}))}',
);
once(
  '쓰는 중 까치',
  'Qn<ss?l.jsxs("div",{className:"kc-row",children:[l.jsx("span",{className:"kc-face kc-face--blank"}),l.jsxs("div",{className:"kc-bub kc-typing"',
  'Qn<ss?l.jsxs("div",{className:"kc-row",children:[l.jsx(vo,{src:et.base,size:44,className:"kc-face kc-face--think"}),l.jsxs("div",{className:"kc-bub kc-typing"',
);
once(
  'AI 기다리는 까치',
  'l.jsx(vo,{src:et.base,size:36,className:"kc-face"}),l.jsxs("div",{className:"kc-bub kc-typing"',
  'l.jsx(vo,{src:et.base,size:44,className:"kc-face kc-face--think"}),l.jsxs("div",{className:"kc-bub kc-typing"',
);
once(
  '쪽지 위 까치',
  'Qe(l.jsxs(l.Fragment,{children:[l.jsxs("p",{className:"kc-note__top"',
  'Qe(l.jsxs(l.Fragment,{children:[l.jsx("div",{className:"kc-note__bird","aria-hidden":!0,children:l.jsx(vo,{src:e.bird,size:96})}),l.jsxs("p",{className:"kc-note__top"',
);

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

// ── 3. 토스에 올릴 때(--toss) ──
// 아티팩트 미리보기에는 토스 상단바를 흉내 낸 가짜 바가 HTML 에 박혀 있다("미리보기 (토스 내비 바 흉내)").
// 토스 앱 안에서는 진짜 상단바가 있어 둘이 겹친다. 올릴 때는 뺀다. 앱 쪽 뒤로가기는
// 토스 뒤로가기 신호로 그대로 돈다(가짜 바는 'tn-preview-back' 사건을 쏠 뿐이다).
if (process.argv.includes('--toss')) {
  const a = html.indexOf('<div id="tn-navbar"');
  const b = html.indexOf('</div>', a);
  if (a < 0 || b < 0) fail('[토스] 가짜 상단바를 못 찾았어요.');
  html = html.slice(0, a) + html.slice(b + '</div>'.length);
  done.push('가짜 상단바 빼기');
}

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`✅ ${out} (${(Buffer.byteLength(html) / 1048576).toFixed(2)}MB) — ${done.join(', ')}`);
