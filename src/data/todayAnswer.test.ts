import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONCERNS } from './concerns.ts';
import { TODAY_ANSWER } from './todayAnswer.ts';

// 고른 상황마다 오늘의 답이 세 밴드 모두 있어야 한다. 빠지면 결과 맨 위 카드가 빈다.
test('스물네 상황 모두 오늘의 답이 세 밴드씩 있다', () => {
  for (const c of CONCERNS) {
    for (const o of c.options) {
      const a = TODAY_ANSWER[c.key][o.key];
      assert.ok(a, `${c.key}/${o.key} 답 없음`);
      assert.ok(a.q.endsWith('?'), `${c.key}/${o.key} 물음이 아님`);
      for (const b of ['good', 'ok', 'hard'] as const) {
        assert.ok(a[b].label && a[b].line.endsWith('.'), `${c.key}/${o.key}/${b}`);
      }
      // 세 밴드가 같은 말을 하면 눈금이 의미 없다
      assert.equal(new Set([a.good.label, a.ok.label, a.hard.label]).size, 3, `${c.key}/${o.key} 답이 겹침`);
    }
  }
});
