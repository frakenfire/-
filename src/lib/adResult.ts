// 광고 결과 판정 — SDK 비의존 순수 로직(테스트 가능). ads.ts 가 이걸 재export 한다.

export type AdResult =
  | { status: 'rewarded'; unitType?: string; unitAmount?: number }
  | { status: 'dismissed' }
  | { status: 'failed'; code?: string }
  | { status: 'unsupported' };

/** 보상 지급 여부 — 'userEarnedReward'(rewarded)일 때만 true. */
export function isRewarded(result: AdResult): boolean {
  return result.status === 'rewarded';
}

/**
 * 광고 미지원(구버전 토스 등)일 때 기능을 무료로 열지 여부.
 * '보상 위장'이 아니라, 광고를 아예 못 보는 사용자를 위한 명시적 정책이다.
 * dismissed/failed 와는 분명히 구분한다(그쪽은 절대 열리면 안 됨).
 */
export function isUnsupportedFreePass(result: AdResult): boolean {
  return result.status === 'unsupported';
}

/**
 * 광고가 아예 오지 않은 경우(채울 광고가 없음, 띄우기 실패). 사람이 닫은 게 아니라 광고 쪽 사정이라
 * 누른 사람에게 '다시 눌러 주세요' 를 되풀이시키지 않고 그냥 열어 준다(12-07 사장님: 리워드가 작동을 안 한다).
 * 닫은 것(dismissed)과 오류(error·timeout)는 여전히 열지 않는다.
 */
export function isNoFillFreePass(result: AdResult): boolean {
  return result.status === 'failed' && (result.code === 'not-loaded' || result.code === 'failedToShow');
}

/** 결과 상태에 맞는 사용자 안내 문구. */
export function adResultMessage(result: AdResult): string {
  switch (result.status) {
    case 'dismissed':
      return '광고가 뜨지 않았어요. 한 번 더 눌러주세요';
    case 'failed':
      return '앗, 광고를 불러오지 못했어요. 잠시 후 다시 시도해요';
    default:
      return '';
  }
}
