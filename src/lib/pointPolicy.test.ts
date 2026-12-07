import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointFor, nextPoint } from './pointPolicy.ts';

test('매일 1원, 연속 3일째 2원, 7일째 4원, 7일마다 다시', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14].map(pointFor), [1, 1, 2, 1, 1, 1, 4, 1, 1, 2, 4]);
  assert.equal(pointFor(0), 0);
});

test('한 주 매일 와도 11원, 하루 4원(콘솔 1인 하루 최대)을 넘지 않는다', () => {
  let sum = 0;
  for (let d = 1; d <= 7; d++) sum += pointFor(d);
  assert.equal(sum, 11);
  for (let d = 1; d <= 14; d++) assert.ok(pointFor(d) <= 4);
});

test('다음 포인트까지 남은 날', () => {
  // 오늘 아직 안 왔고 어제까지 2일 연속이면 오늘 오면 3일째라 2원
  assert.deepEqual(nextPoint(2, false), { inDays: 0, day: 3, won: 2 });
  // 오늘 3일째를 받았으면 내일 4일째 1원
  assert.deepEqual(nextPoint(3, true), { inDays: 1, day: 4, won: 1 });
});
