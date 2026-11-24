import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KKACHI_ASK } from './kkachiAsk.ts';
import { FACT_LINE } from './kkachiFacts.ts';

// 까치가 물은 모든 질문과 선택지에 오늘 구간 세 개짜리 한마디가 있어야 한다.
// 선택지 글자를 고치고 이 파일을 안 고치면 그 답을 고른 사람에게는 아무 말도 안 나간다.
test('모든 질문 × 선택지 × 구간에 한마디가 있다', () => {
  const missing: string[] = [];
  for (const [concern, asks] of Object.entries(KKACHI_ASK)) {
    for (const a of asks) {
      for (const o of a.options) {
        for (const band of ['good', 'ok', 'hard'] as const) {
          const line = FACT_LINE[concern as keyof typeof FACT_LINE]?.[a.id]?.[o]?.[band];
          if (!line || !line.trim()) missing.push(`${concern}.${a.id}.${o}.${band}`);
        }
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('같은 문장을 두 칸에 쓰지 않고, 금지어가 없다', () => {
  const all = Object.values(FACT_LINE).flatMap((q) => Object.values(q).flatMap((o) => Object.values(o).flatMap((b) => Object.values(b))));
  assert.equal(new Set(all).size, all.length);
  // COPY_GUIDE_v6: 부정적인 미래를 단정하지 않도록 '~할 수 있어요' 는 허용한다(check-direct 가 한 칸 두 번까지 본다).
  const bad = all.filter((t) => /기운|견주|몫|기회|방식이|짚어|·|—|습니다|기 쉬워요|편이에요|것 같아요|지도 몰라요|"/.test(t));
  assert.deepEqual(bad, []);
});
