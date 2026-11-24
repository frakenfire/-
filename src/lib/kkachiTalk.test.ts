import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clashYears, pickDays, yearBranch, dayLabel } from './kkachiTalk.ts';

test('연지는 서기 4년 갑자에서 센다', () => {
  assert.equal(yearBranch(2024), 4); // 갑진년, 진=4
  assert.equal(yearBranch(2026), 6); // 병오년, 오=6
});

// 1995-01-01 생(갑술년 임진일): 술을 치는 진년, 진을 치는 술년
test('태어난 해와 날을 치는 해를 찾는다', () => {
  const r = clashYears(10, 4, 2026);
  assert.deepEqual(r.past, [2018, 2024]);
  assert.equal(r.next, 2030);
});

test('좋은 날 둘과 나쁜 날 하나, 오늘은 뺀다', () => {
  const days = [
    { date: '2026-11-24', score: 99 },
    { date: '2026-11-25', score: 60 },
    { date: '2026-11-26', score: 90 },
    { date: '2026-11-27', score: 50 },
    { date: '2026-11-28', score: 80 },
  ];
  assert.deepEqual(pickDays(days), { good: ['2026-11-26', '2026-11-28'], bad: '2026-11-27' });
  assert.equal(dayLabel('2026-12-01'), '12월 1일');
});

test('한 주 정리: 지난 7일 최고와 다음 7일 좋은 날 둘', async () => {
  const { weekReport } = await import('./kkachiTalk.ts');
  const past = [{ date: '2026-11-18', score: 60 }, { date: '2026-11-20', score: 84 }, { date: '2026-11-24', score: 66 }];
  const days = ['24', '25', '26', '27', '28', '29', '30', '31'].map((d, i) => ({ date: `2026-11-${d}`, score: [99, 50, 90, 40, 80, 30, 20, 95][i] }));
  const r = weekReport(past, days);
  assert.deepEqual(r.best, { date: '2026-11-20', score: 84 });
  assert.deepEqual(r.next, ['2026-11-26', '2026-11-31']);
});
