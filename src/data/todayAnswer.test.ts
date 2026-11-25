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

// 같은 밴드가 나온 날 매일 같은 문장이 뜨지 않게, 밴드마다 다른 벌이 네 개씩 더 있다.
test('오늘의 답 다른 벌이 상황과 밴드마다 네 개씩 있고 이름표가 겹치지 않는다', async () => {
  const { ANSWER_ALT } = await import('./todayAnswerAlt.ts');
  for (const c of CONCERNS) {
    for (const o of c.options) {
      for (const b of ['good', 'ok', 'hard'] as const) {
        const alt = ANSWER_ALT[c.key][o.key]?.[b] ?? [];
        assert.equal(alt.length, 4, `${c.key}/${o.key}/${b}`);
        for (const p of alt) assert.ok(p.label && p.line.endsWith('.'), `${c.key}/${o.key}/${b} ${p.label}`);
        const labels = [TODAY_ANSWER[c.key][o.key][b].label, ...alt.map((p) => p.label)];
        assert.equal(new Set(labels).size, 5, `${c.key}/${o.key}/${b} 이름표 겹침`);
      }
    }
  }
});

// 11-25 사장님: 쪽지가 질문에 바로 답하고, 점수가 낮은 날 '오늘 할 일' 은 결론과 같은 쪽이어야 한다.
// 앱은 hard 답의 마지막 행동 문장('~보세요/두세요/좋아요/괜찮아요')을 오늘 할 일로 꺼내 쓴다.
import { ANSWER_ALT } from './todayAnswerAlt.ts';
test('점수가 낮은 날 답은 모두 마지막에 오늘 할 행동이 있다', () => {
  const missing: string[] = [];
  for (const c of CONCERNS) {
    for (const o of c.options) {
      const all = [TODAY_ANSWER[c.key][o.key].hard, ...(ANSWER_ALT[c.key]?.[o.key]?.hard ?? [])];
      for (const a of all) {
        const last = a.line.split(/(?<=[.!?])\s+/).pop() ?? '';
        if (!/(보세요|두세요|좋아요|괜찮아요)\.$/.test(last)) missing.push(`${c.key}/${o.key}: ${a.label}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});
