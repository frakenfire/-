// 스레드 댓글에 '제 생일 1995.1.1 인데 무슨 일주예요?' 가 달리면 바로 답할 한 줄을 만든다(12-01).
//   node --experimental-strip-types scripts/ilju.mts 1995-01-01 [1995-03-14 ...]
// 일주는 태어난 날만으로 정해진다(시각은 필요 없다). 앱과 같은 계산(computeFourPillars)을 쓴다.
import { computeFourPillars } from '../src/lib/fourPillars.ts';
import { dayPillarKey, dayPillarOf } from '../src/data/dayPillar.ts';

for (const arg of process.argv.slice(2)) {
  const [year, month, day] = arg.split(/[-./]/).map(Number);
  if (!year || !month || !day) { console.log(`${arg}: 날짜를 1995-01-01 처럼 적어 주세요`); continue; }
  const p = computeFourPillars({ year, month, day, hour: null } as never);
  const key = dayPillarKey(p.day.stem, p.day.branch);
  const read = dayPillarOf(p.day.stem, p.day.branch);
  // 첫 줄(날짜)은 확인용. 댓글에는 둘째 줄부터 붙여 넣는다(생일을 되풀이하지 않게)
  console.log(`[${arg}]\n${key}일주예요. ${read?.nick ?? ''}이에요.\n${read?.line ?? ''}\n내 오늘 점수와 할 일은 토스 "까치가 물어다 준 운세"에서 볼 수 있어요.\n`);
}
