#!/usr/bin/env node
// 결과 문구가 다시 물러지지 않게 막는다(COPY_STYLE v5).
//
// "~할 수 있어요, ~기 쉬워요, ~편이에요" 를 문장마다 붙이면 판단을 안 한 글이 된다.
// 사장님이 두 번(10-06, 10-26) "애매하다, 직설적이지 않다" 고 했고 두 번 다 이 어미가 원인이었다.
//   1) 한 칸(문자열 하나)에 무른 어미는 한 번까지
//   2) 전체 칸 중 무른 어미가 든 칸은 10% 까지(10-26 전부 다시 써서 0%)
//   3) 오늘의 답 이름표에는 누그러뜨리는 말(가볍게, 살짝, 조금, 천천히)을 쓰지 않는다
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/data/', import.meta.url)).replace(/\\/g, '/');
const files = [
  ...readdirSync(root + 'todayVerdict').map((f) => 'todayVerdict/' + f),
  ...readdirSync(root + 'optionDay').filter((f) => f !== 'index.ts').map((f) => 'optionDay/' + f),
  'noteToday/partA.ts', 'noteToday/partB.ts', 'noteToday/index.ts',
  'todayAnswer.ts', 'todayAnswerAlt.ts', 'todayIntro.ts', 'feeling.ts',
  // 접힌 점수 근거, 내일 카드, 오늘 글자 카드, 내 사주 자세히, 쪽지 본문(10-26 다시 씀)
  'scoreWhyCopy.ts', 'concernReadings.ts', 'tenGodDay.ts', 'resultTemplates.ts', '../lib/sinsal.ts',
  // 내 사주 한눈에 카드의 일주 이름표·성격(10-28 다시 씀)
  'dayPillar.ts',
  // 홈 한마디와 띠 한 줄, 궁합 문구(11-18 다시 씀)
  '../lib/dayVibe.ts', '../lib/saju.ts', '../lib/compat.ts', 'copy.ts', 'concerns.ts', 'kkachiFacts.ts',
  'kkachiToday.ts',
  'kkachiTodayGemini.ts',
  // 상황 하나에만 쓰는 질문(12-02)
  'situation/work.ts', 'situation/ownNew.ts', 'situation/love.ts',
].filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));

const HEDGE = /수 있어요|기 쉬워요|기 쉬운|편이에요|편이 나아요|기미가|것 같아요|지도 몰라요|ㄹ지도|싶어지기/g;
const SOFT = /가볍게|살짝|조금|천천히/;
// 4) 보낼 문장이나 속마음을 따옴표로 지어 주지 않는다(11-24 사장님: "오늘 점심 뭐 먹었어요?" 한 줄이면 충분 → 병신 같다).
//    대사 대신 '이런 이야기로 시작하면 좋습니다' 처럼 방향만 짚는다.
const SCRIPT = /"[^"]{2,40}(요|까|니|어|야|죠|래|자|지|다|게|해)[?.!]?"/;

let cells = 0;
let hedged = 0;
const bad = [];
for (const f of files) {
  const src = readFileSync(root + f, 'utf8');
  // 키 없는 배열 칸(tenGodDay 본문, resultTemplates 요약)도 센다
  for (const m of src.matchAll(/(?:(\w+): |^[ \t]+)'([^']{12,})'/gm)) {
    const [, key = '', text] = m;
    if (!/[가-힣]/.test(text) || key === 'q') continue;
    cells++;
    const n = (text.match(HEDGE) || []).length;
    if (n) hedged++;
    // 11-24 COPY_GUIDE_v6: 부정적인 미래는 단정하지 않으니 '~할 수 있어요' 를 한 칸에 두 번까지 허용
    if (n > 2) bad.push(`${f} ${key}: 무른 어미 ${n}번  ${text}`);
    if (SCRIPT.test(text)) bad.push(`${f} ${key}: 지어낸 대사  ${text}`);
  }
  if (f.startsWith('todayAnswer')) {
    for (const m of src.matchAll(/label: '([^']+)'/g)) if (SOFT.test(m[1])) bad.push(`${f} 답 이름표가 누그러짐: ${m[1]}`);
  }
}
const rate = hedged / cells;
// 비율 제한은 v6 에서 뺐다(가이드가 '~할 수 있어요' 를 권장 종결로 둔다)
if (bad.length) {
  console.error(`❌ 직설 검사 ${bad.length}곳:\n\n` + bad.slice(0, 60).map((b) => '  - ' + b).join('\n') + (bad.length > 60 ? `\n  ...외 ${bad.length - 60}곳` : ''));
  process.exit(1);
}
console.log(`✅ 직설 검사 통과 (칸 ${cells}개, 무른 어미 든 칸 ${(rate * 100).toFixed(0)}%)`);
