import type { FortuneType } from '../types/fortune.ts';

// 쪽지 종류의 이름표. 고르는 화면(TopicScreen)은 없앴고 — 이 앱은 종류를
// 묻지 않고 고민을 묻는다 — 이름표만 결과와 공유 문구에서 쓰인다.
export const FORTUNE_LABEL: Record<FortuneType, string> = {
  tomorrow: '오늘의 운세',
  month: '이번 달 운세',
  love: '애정운',
  money: '금전운',
  work: '직장운',
  caution: '주의할 것',
  luck: '행운의 아이템',
};
