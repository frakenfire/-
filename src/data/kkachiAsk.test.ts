import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KKACHI_ASK } from './kkachiAsk.ts';
import { KKACHI_TODAY } from './kkachiToday.ts';
import { KKACHI_TODAY_G } from './kkachiTodayGemini.ts';
import { CONCERNS } from './concerns.ts';

// 사장님 11-24: 고민과 상황을 골라 놓았는데 까치가 '뭐가 고민돼요?' 처럼 또 물으면 안 된다.
// 고른 상황 이름의 낱말이 질문 보기에 그대로 나오면 같은 걸 다시 묻는 것이다.
test('고른 상황을 다시 묻는 질문이 없다', () => {
  const twice: string[] = [];
  for (const c of CONCERNS) {
    for (const o of c.options) {
      const stem = o.label.replace(/(이에요|예요|해요|어요|아요|요)$/, '').slice(0, 2);
      const asks = KKACHI_ASK[c.key].filter((a) => !a.skip?.includes(o.key));
      for (const a of asks) if (/고민|힘든 점|상태에 더 가까워|신경 쓰이는 건/.test(a.q)) twice.push(`${c.key}/${o.key} ${a.q}`);
      for (const a of asks) if (a.options.some((x) => x.startsWith(stem) && stem.length === 2 && /모으|갚|불리|불안|지쳤|회사 사람|친구|가족/.test(x))) twice.push(`${c.key}/${o.key} ${a.q}`);
    }
  }
  assert.deepEqual(twice, []);
});

test('혼자인 사람에게 그 사람을 묻지 않는다', () => {
  const asks = KKACHI_ASK.love.filter((a) => !a.skip?.includes('alone'));
  const pool = [...KKACHI_TODAY.love, ...KKACHI_TODAY_G.love].filter((a) => !a.skip?.includes('alone'));
  assert.deepEqual([...asks, ...pool].filter((a) => a.q.includes('그 사람')).map((a) => a.q), []);
});
