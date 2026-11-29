import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeFourPillars } from './fourPillars.ts';
import { computeTiming } from './timing.ts';
import { buildDeepRead } from './deepRead.ts';
import { buildRevealSteps } from './revealSteps.ts';
import { CONCERNS } from '../data/concerns.ts';

const AT = new Date('2026-11-28T10:00:00+09:00');

function stepsFor(input: { year: number; month: number; day: number; hour: number | null }, name: string | null) {
  const p = computeFourPillars(input);
  return CONCERNS.map((c) => {
    const t = computeTiming(input, p, 'female', c.key, AT);
    const read = buildDeepRead(p, t, c.key, c.options[0].key, '2026-11-28', name);
    return { c, p, read, steps: buildRevealSteps({ name, concernLabel: c.label, read }) };
  });
}

test('여덟 글자 칸은 실제 계산한 명식 그대로다', () => {
  for (const { p, steps } of stepsFor({ year: 1994, month: 12, day: 30, hour: 11 }, '홍길동')) {
    const chips = steps[0].chips!.map((c) => c.v);
    assert.equal(chips.length, 4);
    assert.equal(chips[2], p.day.kor, '날 칸이 일주와 다르다');
    assert.equal(chips[0], p.year.kor);
    assert.equal(steps[0].chips!.filter((c) => c.me).length, 1, '나를 뜻하는 칸은 날 하나');
  }
});

test('이름을 불러 주고, 고른 고민을 짚는다', () => {
  for (const { c, steps } of stepsFor({ year: 1988, month: 7, day: 15, hour: 4 }, '박준')) {
    assert.match(steps[0].title, /^박준님 사주/);
    assert.ok(steps[2].title.startsWith(c.label), `${c.label}: ${steps[2].title}`);
    assert.ok(steps[steps.length - 1].title.includes(c.label));
  }
});

test('시각을 모르면 여섯 글자라고 말한다', () => {
  const [{ steps }] = stepsFor({ year: 1972, month: 6, day: 10, hour: null }, null);
  assert.equal(steps[0].chips!.length, 3);
  assert.match(steps[0].title, /여섯 글자/);
  assert.match(steps[0].title, /^내 사주/);
});

test('깨진 글자가 없다', () => {
  for (const input of [{ year: 1961, month: 2, day: 4, hour: 5 }, { year: 2005, month: 2, day: 4, hour: 0 }, { year: 1930, month: 1, day: 1, hour: null }]) {
    for (const { steps } of stepsFor(input, '정말순')) {
      const all = JSON.stringify(steps);
      assert.doesNotMatch(all, /undefined|NaN|null|\[object/);
      for (const s of steps) assert.ok(s.title.length > 4);
      // 시기 칸은 '타고난 자리' 를 빼고 십 년·올해·이번 달·오늘
      assert.ok(steps[3].chips!.length >= 3);
    }
  }
});
