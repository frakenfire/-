import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KKACHI_TODAY } from './kkachiToday.ts';

// 까치의 오늘 질문은 고민마다 15개, 모든 선택지 × 구간에 한마디가 있어야 한다.
// 선택지 글자를 고치고 reply 키를 안 고치면 그 답을 고른 사람에게는 아무 말도 안 나간다.
const BANDS = ['good', 'ok', 'hard'] as const;
const all = Object.values(KKACHI_TODAY).flatMap((asks) =>
  asks.flatMap((a) => Object.values(a.reply).flatMap((b) => BANDS.map((band) => b[band]))));

test('고민마다 오늘 질문 15개, id 는 겹치지 않는다', () => {
  for (const [concern, asks] of Object.entries(KKACHI_TODAY)) {
    assert.equal(asks.length, 15, concern);
    assert.equal(new Set(asks.map((a) => a.id)).size, 15, concern);
  }
});

test('모든 질문 × 선택지 × 구간에 한마디가 있다', () => {
  const missing: string[] = [];
  for (const [concern, asks] of Object.entries(KKACHI_TODAY)) {
    for (const a of asks) {
      assert.ok(a.options.length >= 2 && a.options.length <= 3, `${concern}.${a.id} 선택지 수`);
      assert.deepEqual(Object.keys(a.reply).sort(), [...a.options].sort(), `${concern}.${a.id} reply 키`);
      for (const o of a.options) {
        for (const band of BANDS) if (!a.reply[o]?.[band]?.trim()) missing.push(`${concern}.${a.id}.${o}.${band}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('같은 칸, 같은 문장을 두 번 쓰지 않는다', () => {
  assert.equal(new Set(all).size, all.length);
  const seen = new Map<string, number>();
  for (const s of all.flatMap((t) => t.split(/(?<=[.?!])\s+/))) seen.set(s, (seen.get(s) ?? 0) + 1);
  assert.deepEqual([...seen].filter(([, n]) => n > 1).map(([s]) => s), []);
});

test('금지어, 무른 어미, 지어낸 대사, 숫자가 없다', () => {
  // COPY_GUIDE_v6: 부정적인 미래를 단정하지 않도록 '~할 수 있어요' 는 허용한다(check-direct 가 한 칸 두 번까지 본다).
  const bad = all.filter((t) => /기운|견주|몫|기회|방식이|짚어|·|—|습니다|기 쉬워요|편이에요|것 같아요|지도 몰라요|"|[0-9]/.test(t));
  assert.deepEqual(bad, []);
});
