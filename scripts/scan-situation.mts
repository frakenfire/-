// 고민 단위로 써 둔 문장이 고른 상황과 어긋나는지 본다(12-02 사장님: 만나는 사람 있다고 했는데 전남친 얘기).
//   node --experimental-strip-types scripts/scan-situation.mts [출력.txt]
// 기준 표는 앱과 같은 src/data/situationClash.ts. 앱이 거른 뒤 실제로 나가는 것만 본다.
//   1) 상황마다 남는 '하나만 여쭤볼게요' 와 '오늘 질문' 수(너무 적으면 같은 질문이 금방 돌아온다)
//   2) 거르지 않는 곳(오늘 생길 일, 조용한 할 일, 쪽지 대체 문장)에 남은 어긋남. 올해·이번 달 풀이는 deepRead 가 거른다
import { writeFileSync } from 'node:fs';
import { CONCERNS } from '../src/data/concerns.ts';
import { KKACHI_ASK } from '../src/data/kkachiAsk.ts';
import { FACT_LINE } from '../src/data/kkachiFacts.ts';
import { KKACHI_TODAY } from '../src/data/kkachiToday.ts';
import { KKACHI_TODAY_G } from '../src/data/kkachiTodayGemini.ts';
import { NOTE_TODAY, noteTodayOf } from '../src/data/noteToday/index.ts';
import { CONCERN_TODAY } from '../src/data/scoreWhyCopy.ts';
import { SCENE_BY_OPTION } from '../src/data/sceneByOption.ts';
import { QUIET_DO } from '../src/lib/todayDecision.ts';
import { clashes, fitOptions } from '../src/data/situationClash.ts';

const out: string[] = [];
let left = 0;
for (const c of CONCERNS) {
  for (const o of c.options) {
    const key = `${c.key}/${o.key}`;
    const asks = KKACHI_ASK[c.key].filter((a) => !a.skip?.includes(o.key))
      .filter((a) => fitOptions(c.key, o.key, a.q, a.options, (x) => Object.values(FACT_LINE[c.key]?.[a.id]?.[x] ?? {})));
    const today = [...KKACHI_TODAY[c.key], ...KKACHI_TODAY_G[c.key]].filter((q) => !q.skip?.includes(o.key))
      .filter((q) => fitOptions(c.key, o.key, q.q, q.options, (x) => Object.values(q.reply[x] ?? {})));
    const found: string[] = [];
    const chk = (where: string, t: string | null | undefined) => { if (t && clashes(c.key, o.key, t)) found.push(`  [${where}] ${t}`); };
    for (const id of Object.keys(NOTE_TODAY)) chk(`쪽지 ${id}`, noteTodayOf(id, c.key, o.key));
    for (const [g, s] of Object.entries(CONCERN_TODAY[c.key])) {
      const ov = SCENE_BY_OPTION[key]?.[g as 'self'];
      chk(`생길일 ${g}`, `${ov?.head ?? s.head} ${ov?.scene ?? s.scene}`);
    }
    for (const t of QUIET_DO[c.key]) chk('조용한할일', t);
    left += found.length;
    out.push(`## ${key} (${o.label}) 내이야기 ${asks.length}개, 오늘질문 ${today.length}개${found.length ? `, 남은 어긋남 ${found.length}` : ''}`, ...found);
  }
}
const file = process.argv[2] || 'scan-situation.txt';
writeFileSync(file, out.join('\n'));
console.log(out.filter((l) => l.startsWith('##')).join('\n'));
console.log('남은 어긋남', left);
