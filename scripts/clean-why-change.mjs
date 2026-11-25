// whyChange.ts 에서 검사(check:plain, check:fortunespeak)에 걸리는 문장을 빼고 오타를 고친다. 칸이 비면 알린다.
//   node scripts/clean-why-change.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const P = 'src/data/whyChange.ts';
const src = readFileSync(P, 'utf8');
const at = src.indexOf('Dir>> = ') + 8;
const data = JSON.parse(src.slice(at).replace(/;\s*$/, ''));
const BAD = /작용|손익|균형을|피드백|돌아와|니다(?=[.\s]|$)|까닭|역량|온기가 돌|손실|완벽|페이스|뿜어|일희일비|환경이 만들어/;
const FIX = [[/응리광/g, '어리광']];
let dropped = 0;
for (const c of Object.keys(data)) for (const g of Object.keys(data[c])) for (const d of ['up', 'down']) {
  const before = data[c][g][d];
  data[c][g][d] = before.map((t) => FIX.reduce((x, [re, to]) => x.replace(re, to), t)).filter((t) => !BAD.test(t));
  dropped += before.length - data[c][g][d].length;
  if (!data[c][g][d].length) console.log('빈 칸', c, g, d);
}
writeFileSync(P, src.slice(0, at) + JSON.stringify(data, null, 2) + ';\n');
console.log('뺀 문장', dropped);
