// 연속 출석 토스 포인트(12-03 사장님: 며칠 오면 얼마로). SDK 를 들이지 않아 노드 테스트에서 바로 본다.
// 연속 3일째 3원, 7일째 10원. 7일이 지나면 다시 3일째부터 센다(10일째 3원, 14일째 10원 ...).
// 매일 오는 사람 한 주 13원. 하루 첫 쪽지 광고 수익(eCPM 약 6,600원, 노출 절반쯤 = 하루 약 3원, 한 주 약 23원) 안쪽이다.
const POINT_STEPS = [
  { day: 3, won: 3 },
  { day: 7, won: 10 },
] as const;

/** 연속 n 일째에 주는 토스 포인트. 없으면 0 */
export function pointFor(streak: number): number {
  if (streak <= 0) return 0;
  const d = ((streak - 1) % 7) + 1;
  return POINT_STEPS.find((s) => s.day === d)?.won ?? 0;
}

/** 연속 n 일째가 선물 날(광고 없이 + 토스 포인트)인가 */
export const pointDay = (streak: number): boolean => pointFor(streak) > 0;

/** 다음에 받는 날까지 남은 날 수와 금액. 오늘 아직 안 왔으면 오늘이 streak+1 일째다 */
export function nextPoint(streak: number, drawnToday: boolean): { inDays: number; day: number; won: number } {
  const first = drawnToday ? streak + 1 : streak + 1;
  for (let n = first; n < first + 7; n++) {
    const won = pointFor(n);
    if (won) return { inDays: n - first + (drawnToday ? 1 : 0), day: n, won };
  }
  return { inDays: 0, day: first, won: 0 };
}
