// 연속 출석 토스 포인트(12-03 사장님: 며칠 오면 얼마로). SDK 를 들이지 않아 노드 테스트에서 바로 본다.
// 연속 3일째 2원, 7일째 4원. 7일이 지나면 다시 3일째부터 센다(10일째 2원, 14일째 4원 ...).
// 영업이익 40%에 맞춘 금액(12-03 사장님). 대화하는 사람 하루: 첫 쪽지 광고 약 3.3원(eCPM 약 6,600원, 노출 절반쯤),
// AI 무료 질문 1번 약 1원(Flash-Lite), 포인트 한 주 6원 = 하루 약 0.9원. 남는 것 약 1.4원 = 약 43%
const POINT_STEPS = [
  { day: 3, won: 2 },
  { day: 7, won: 4 },
] as const;

/** 홈과 대화에 쓰는 안내 한 줄. 금액은 위 표에서 가져온다 */
/** 대화 끝에 까치가 하는 말 */
export const POINT_CHAT = `${POINT_STEPS[0].day}일 연속 오면 토스 포인트 ${POINT_STEPS[0].won}원, ${POINT_STEPS[1].day}일 연속이면 ${POINT_STEPS[1].won}원을 드려요. 자세한 건 홈에 있어요.`;
export const POINT_LINES = [`연속 ${POINT_STEPS[0].day}일째에 토스 포인트 ${POINT_STEPS[0].won}원을 드려요.`, `연속 ${POINT_STEPS[1].day}일째에는 ${POINT_STEPS[1].won}원을 드려요.`];

/** 연속 n 일째에 주는 토스 포인트. 없으면 0 */
export function pointFor(streak: number): number {
  if (streak <= 0) return 0;
  const d = ((streak - 1) % 7) + 1;
  return POINT_STEPS.find((s) => s.day === d)?.won ?? 0;
}

/** 다음에 받는 날까지 남은 날 수와 금액. 오늘 아직 안 왔으면 오늘이 streak+1 일째다 */
export function nextPoint(streak: number, drawnToday: boolean): { inDays: number; day: number; won: number } {
  const first = drawnToday ? streak + 1 : streak + 1;
  for (let n = first; n < first + 7; n++) {
    const won = pointFor(n);
    if (won) return { inDays: n - first + (drawnToday ? 1 : 0), day: n, won };
  }
  return { inDays: 0, day: first, won: 0 };
}
