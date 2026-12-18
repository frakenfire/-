// 정미년 쪽지 시안용: 앱 계산 그대로 2027년 분야별 점수·좋은 달·조심할 달·문장을 뽑는다(12-18)
//   node --experimental-strip-types scripts/jeongmi-sample.mts 1990 9 2 male
import { computeFourPillars } from '../src/lib/fourPillars.ts';
import { computeTiming } from '../src/lib/timing.ts';
import { CONCERN_GOD } from '../src/data/concernReadings.ts';
import { TEN_GOD_KO } from '../src/lib/tenGods.ts';
const [y, m, d, g] = process.argv.slice(2);
const input = { year: +y, month: +m, day: +d, hour: 12 };
const p = computeFourPillars(input);
const out: Record<string, unknown> = { dayStem: p.dayStem };
for (const c of ['work', 'money', 'love', 'people', 'health', 'mind'] as const) {
  const t = computeTiming(input, p, (g as 'male' | 'female') ?? null, c, new Date(2027, 1, 10));
  const yr = t.years[0];
  const ms = t.months.filter((x) => x.year === 2027 || (x.year === 2028 && x.month === 1));
  out[c] = {
    year: yr.label, score: yr.score, god: TEN_GOD_KO[yr.tenGod], inner: TEN_GOD_KO[yr.branchGod],
    yearGood: CONCERN_GOD[c][yr.tenGod].yearGood, yearCare: CONCERN_GOD[c][yr.branchGod].yearCare, year1: CONCERN_GOD[c][yr.tenGod].year,
    best: `${t.bestMonth.label} ${t.bestMonth.score}`, bestTip: CONCERN_GOD[c][t.bestMonth.tenGod].goodTip,
    hard: `${t.hardMonth.label} ${t.hardMonth.score}`, hardTip: CONCERN_GOD[c][t.hardMonth.branchGod].careTip,
    months: ms.map((x) => `${x.month}월 ${x.score}`).join(', '),
  };
}
console.log(JSON.stringify(out, null, 1));
