// sceneByOption.ts 의 빈 칸(검사에 걸려 빠진 문장)을 사람이 쓴 문장으로 채우고 오타를 고친다(11-25).
//   node scripts/fix-option-scenes.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const P = 'src/data/sceneByOption.ts';
const src = readFileSync(P, 'utf8');
const at = src.indexOf('OptionScene>> = ') + 16;
const d = JSON.parse(src.slice(at).replace(/;\s*$/, ''));
const FILL = {
  'work/rest': {
    self: { scene: '희망하는 직무를 살피며 나만의 장점을 차분하게 적어 보게 돼요.', act: '취업을 먼저 한 친구에게 내가 쓴 서류를 보여 주고 고칠 점을 물어보세요.' },
    output: { scene: '면접 예상 질문에 대한 내 답을 노트에 차근차근 정리하게 돼요.' },
    authority: { scene: '정해 둔 시간에 맞춰 자리에 앉아 공부를 이어 가게 돼요.' },
    support: { scene: '혼자 고민하던 구직 방향을 지인과 이야기하다 실마리를 얻을 수 있어요.' },
  },
  'work/start': {
    self: { act: '지원서를 내기 전에 주변 사람에게 보여 주고 솔직한 의견을 물어보세요.', down: ['다른 사람의 의견을 흘려듣다가 쓸 만한 정보를 놓치기 쉬워요.', '내 방식만 고집하다 서류 한 장에 시간을 너무 많이 쓸 수 있어요.'] },
    output: { scene: '거울 앞에서 예상 면접 질문에 답해 보면 문장이 막힘없이 이어져요.' },
    wealth: { down: ['당장 눈앞의 조건만 따지다가 오래 쌓아야 할 준비를 미루기 쉬워요.', '비용을 아끼려다 꼭 필요한 강의나 문제집을 놓쳐 준비가 늦어질 수 있어요.'] },
    authority: { scene: '서류 마감 시간을 몇 번씩 확인하며 실수를 줄이게 돼요.' },
    support: { scene: '조용한 곳에서 부족했던 부분을 복습하다 보면 마음도 차분해져요.' },
  },
};
for (const [k, groups] of Object.entries(FILL)) for (const [g, f] of Object.entries(groups)) Object.assign(d[k][g], f);
const FIX = [[/의소침/g, '의기소침'], [/정정한 인상/g, '단정한 인상']];
const fix = (t) => FIX.reduce((x, [re, to]) => x.replace(re, to), t);
let empty = 0;
for (const k of Object.keys(d)) for (const g of Object.keys(d[k])) {
  const r = d[k][g];
  for (const f of ['head', 'scene', 'act']) { if (r[f]) r[f] = fix(r[f]); else empty++; }
  r.up = r.up.map(fix); r.down = r.down.map(fix);
  if (!r.up.length || !r.down.length) empty++;
}
writeFileSync(P, src.slice(0, at) + JSON.stringify(d, null, 2) + ';\n');
console.log('남은 빈 칸', empty);
