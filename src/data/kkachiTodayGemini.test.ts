import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KKACHI_TODAY } from './kkachiToday.ts';
import { KKACHI_TODAY_G } from './kkachiTodayGemini.ts';

// 제미나이 초안을 다듬은 오늘 질문도 사람이 쓴 kkachiToday.ts 와 같은 기준을 지킨다.
// 겹치는 질문을 빼서 고민마다 개수가 다르니, 고민마다 6개 이상만 본다.
const BANDS = ['good', 'ok', 'hard'] as const;
const textsOf = (src: typeof KKACHI_TODAY) => Object.values(src).flatMap((asks) =>
  asks.flatMap((a) => Object.values(a.reply).flatMap((b) => BANDS.map((band) => b[band]))));
const all = textsOf(KKACHI_TODAY_G);
const sentences = (ts: string[]) => ts.flatMap((t) => t.split(/(?<=[.?!])\s+/));

test('고민마다 오늘 질문 6개 이상, id 는 g_ 로 시작하고 겹치지 않는다', () => {
  for (const [concern, asks] of Object.entries(KKACHI_TODAY_G)) {
    assert.ok(asks.length >= 6, `${concern} ${asks.length}개`);
    assert.equal(new Set(asks.map((a) => a.id)).size, asks.length, concern);
    for (const a of asks) assert.match(a.id, /^g_/, `${concern}.${a.id}`);
  }
});

test('모든 질문 × 선택지 × 구간에 한마디가 있다', () => {
  const missing: string[] = [];
  for (const [concern, asks] of Object.entries(KKACHI_TODAY_G)) {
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

test('같은 칸, 같은 문장을 두 번 쓰지 않고 사람이 쓴 질문과도 겹치지 않는다', () => {
  assert.equal(new Set(all).size, all.length);
  const seen = new Map<string, number>();
  for (const s of sentences(all)) seen.set(s, (seen.get(s) ?? 0) + 1);
  assert.deepEqual([...seen].filter(([, n]) => n > 1).map(([s]) => s), []);
  const human = new Set(sentences(textsOf(KKACHI_TODAY)));
  assert.deepEqual(sentences(all).filter((s) => human.has(s)), []);
  for (const [concern, asks] of Object.entries(KKACHI_TODAY_G)) {
    const humanQ = new Set(KKACHI_TODAY[concern as keyof typeof KKACHI_TODAY].map((a) => a.q));
    assert.deepEqual(asks.filter((a) => humanQ.has(a.q)).map((a) => a.q), [], concern);
  }
});

test('금지어, 무른 어미, 지어낸 대사, 숫자가 없다', () => {
  // COPY_GUIDE_v6: 부정적인 미래를 단정하지 않도록 '~할 수 있어요' 는 허용한다(check-direct 가 한 칸 두 번까지 본다).
  const bad = all.filter((t) => /기운|견주|몫|기회|방식이|짚어|·|—|습니다|니다|기 쉬워요|편이에요|것 같아요|지도 몰라요|"|[0-9]/.test(t));
  assert.deepEqual(bad, []);
});

test('사랑에서 그런 사람 없다고 한 사람에게는 특정 상대를 말하지 않는다', () => {
  const bad = KKACHI_TODAY_G.love.flatMap((a) => {
    const r = a.reply['그런 사람 없어'];
    return r ? BANDS.map((b) => r[b]).filter((t) => /그 사람|상대/.test(t)) : [];
  });
  assert.deepEqual(bad, []);
});
