// 까치 대화형 결과(11-24)에 쓰는 계산. 화면 글은 KkachiChat 이 짓고, 여기는 숫자만 낸다.

/** 연도의 지지(자=0 … 해=11). 서기 4년이 갑자년이다 */
export const yearBranch = (y: number) => (((y - 4) % 12) + 12) % 12;

/**
 * 태어난 해와 태어난 날의 지지를 정면으로 치는(충) 해.
 * 지난 12년 안의 해(오래된 순)와, 올해 다음으로 돌아오는 해.
 * '과거 맞히기' 에 쓴다: 충이 든 해에는 이사, 이직, 이별처럼 자리가 바뀌는 일이 잦다.
 */
export function clashYears(birthYearBranch: number, birthDayBranch: number, nowYear: number): { past: number[]; next: number } {
  const hit = new Set([(birthYearBranch + 6) % 12, (birthDayBranch + 6) % 12]);
  const past: number[] = [];
  for (let y = nowYear - 12; y < nowYear; y++) if (hit.has(yearBranch(y))) past.push(y);
  let next = nowYear + 1;
  while (!hit.has(yearBranch(next))) next++;
  return { past: past.slice(-2), next };
}

/** 앞으로 며칠 점수 중 좋은 날 둘(날짜순)과 나쁜 날 하나. 오늘은 뺀다 */
export function pickDays(days: { date: string; score: number }[]): { good: string[]; bad: string | null } {
  const ahead = days.slice(1);
  if (ahead.length < 3) return { good: [], bad: null };
  const byScore = [...ahead].sort((a, b) => b.score - a.score);
  const good = byScore.slice(0, 2).map((d) => d.date).sort();
  const bad = byScore[byScore.length - 1].date;
  return { good, bad };
}

/** '2026-12-01' → '12월 1일' */
export const dayLabel = (key: string) => {
  const [, m, d] = key.split('-').map(Number);
  return `${m}월 ${d}일`;
};
