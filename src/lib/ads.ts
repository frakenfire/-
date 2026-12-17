// 광고 어댑터 — 보상 무결성(reward integrity)이 핵심.
// 앱인토스 공식 SDK(showFullScreenAd)는 'userEarnedReward' 이벤트가 왔을 때만
// 보상을 지급해야 한다. dismissed/failed/미지원은 절대 rewarded 로 위장하지 않는다.
//
// 환경 분기:
//  - 토스 웹뷰(실기기/샌드박스): 실제 SDK 호출 (isSupported() === true)
//  - 그 외(로컬 개발·웹 프리뷰): mock (개발 편의). 단, mock 은 운영 번들에서
//    빌드 가드(CI: scripts/check-no-mock, .github/workflows/ci.yml)로 차단한다.
import { loadFullScreenAd, showFullScreenAd } from '@apps-in-toss/web-framework';
import type { AdResult } from './adResult.ts';
import { logEvent } from './toss.ts';

export { isRewarded, isUnsupportedFreePass, isNoFillFreePass, adResultMessage } from './adResult.ts';
export type { AdResult } from './adResult.ts';

// 광고 지점별 adGroupId.
//  TODO(콘솔): 앱인토스 콘솔에서 발급받은 실제 adGroupId 로 교체해야 운영 노출됨.
//
// 'REPLACE_' 가 남아 있으면 showRewardAd 가 호출 자체를 막고 'unsupported' 를
// 돌려준다 (아래 참고). 제출 전 점검은 scripts/check-release.mjs 가 한다 —
// 기본 실행에서는 남은 값을 목록으로 보여주고, --release 로 돌리면 실패시킨다.
// npm run check:release / npm run check:release -- --release
// 여기 적힌 것은 전부 제출 전에 앱인토스 콘솔에서 발급받아 채워야 하는 값이다.
// 그러니 실제로 부르는 자리만 적어야 한다. 전에는 여섯 개가 적혀 있었는데
// 부르는 곳은 셋뿐이라(detail·saveImage·retry 는 '예비'로 남아 있었다),
// 쓰지도 않을 광고 자리 셋을 콘솔에서 더 만들라고 시키고 있었다.
// 카드 저장은 무료로 둔다 - 저장하고 공유해서 들어오는 길에 마찰을 안 넣는다.
// 세 자리 모두 전면 광고(이미지·짧은 영상, 몇 초 뒤 닫기) 그룹 하나를 같이 쓴다.
// 보상형은 30초 영상을 끝까지 봐야 해서 너무 길다는 사용자 판단(2026-10-06).
// 보상형 그룹(쪽지·궁합·고민) 셋은 콘솔에 그대로 있으니 되돌릴 때 여기만 바꾸면 된다.
//   note    ait.v2.live.6735b1fea3ce40de
//   compat  ait.v2.live.26a13f971a204709
//   concern ait.v2.live.6d5d7c31970f4dc7
export const AD_GROUPS = {
  // 쪽지를 누른 뒤 결과 전에 한 번. 오늘 첫 장부터 붙는다 - 규칙은
  // adPolicy.ts 의 shouldShowNoteAd 에 있고 테스트가 못 박는다.
  note: 'ait.v2.live.ce62bd8747d24d40',
  compat: 'ait.v2.live.ce62bd8747d24d40',
  // 사람이 직접 눌러서 보는 보상 자리('광고 보고 더 물어보기', '다른 고민 열기').
  // 12-07 사장님: 리워드가 작동을 안 한다. 전면 그룹(ce62…)을 보상 자리에 같이 써서, 채워질 광고가 없으면
  // '불러오지 못했어요' 만 뜨고 아무것도 안 열렸다(12-04~05 요청 23건 중 노출 5건). 콘솔의 보상형 그룹 '다른 고민 열기' 로 바꾼다
  // 12-15 사장님: 30초는 너무 길다. 다시 전면 그룹으로. 콘솔 분석(11-01~12-15)에서 전면은 요청 115건 중 114건이 채워졌다.
  // 12-07에 '노출 5건'으로 보였던 건 미리 불러 두고 안 띄운 몫이었다. 혹시 못 불러오면 isNoFillFreePass 가 그냥 열어 준다
  concern: 'ait.v2.live.ce62bd8747d24d40',
} as const;

export type AdPlacement = keyof typeof AD_GROUPS;


// 개발용 테스트 광고 ID. 문서에 적힌 값 그대로다.
//
// 콘솔에서 받은 adGroupId 를 아직 안 넣었으면 이걸 쓴다. 전에는 그냥
// 'no-ad-group' 으로 돌려보냈는데, 그러면 실기기에 올려도 광고 흐름을
// 한 번도 못 밟아본 채로 제출하게 된다. 반대로 실제 ID 로 개발 중에
// 테스트하는 건 정책 위반이라, 둘 다 피하려면 테스트 ID 가 맞다.
//
// 제출을 막는 건 scripts/check-release.mjs 다 - REPLACE_ 가 남아 있으면
// npm run check:release -- --release 가 실패한다.
const AD_TEST_GROUP = 'ait-ad-test-interstitial-id';

const AD_TIMEOUT_MS = 20_000;
// 미리 불러오는 데 쓰는 시간. show 를 누른 뒤 이만큼은 기다려 준다.
const AD_LOAD_TIMEOUT_MS = 8_000;

function realAdSupported(): boolean {
  try {
    return typeof showFullScreenAd?.isSupported === 'function' && showFullScreenAd.isSupported()
      && typeof loadFullScreenAd?.isSupported === 'function' && loadFullScreenAd.isSupported();
  } catch {
    return false;
  }
}

/** 콘솔에서 받은 광고 그룹을 다 채웠는가. */
function adsConfigured(): boolean {
  return Object.values(AD_GROUPS).every((id) => !id.startsWith('REPLACE_'));
}

/** 이 자리에 실제로 넘길 adGroupId. 콘솔 값이 없으면 테스트 ID. */
function groupIdOf(placement: AdPlacement): string {
  const id = AD_GROUPS[placement];
  return id.startsWith('REPLACE_') ? AD_TEST_GROUP : id;
}

// 자리마다 미리 불러둔 광고 하나. 문서 규칙 그대로다 -
// 같은 adGroupId 는 한 번에 하나만 미리 불러둘 수 있다.
type Pending = { ready: Promise<boolean>; unregister: () => void };
// 열쇠는 자리 이름이 아니라 adGroupId 다.
//
// 문서: 'adGroupId가 같으면 한 번에 하나의 광고만 미리 로드할 수 있어요.'
// 세 자리에 콘솔 그룹 하나를 같이 쓰면(그래도 된다) 자리 이름으로 세는 순간
// 같은 그룹을 세 번 불러오게 된다. 그룹으로 세면 한 번만 부른다.
const loaded = new Map<string, Pending>();

/**
 * 광고를 미리 불러둔다. 화면에 들어설 때 부른다.
 *
 * 문서: '광고는 반드시 load -> show -> (다음 load) 순서로 호출해 주세요.'
 * 전에는 show 만 부르고 load 를 아예 안 불렀다. 그러면 실기기에서 광고가
 * 안 뜬다. 브라우저에서는 isSupported() 가 false 라 이 길을 한 번도 안
 * 밟아서, 검사 셋 중 무엇도 이걸 못 봤다.
 */
export function preloadAd(placement: AdPlacement): void {
  if (USE_MOCK || !realAdSupported()) return;
  // 광고를 안 부를 거면 미리 불러오지도 않는다.
  if (!adsConfigured() && import.meta.env.PROD) return;
  const adGroupId = groupIdOf(placement);
  if (loaded.has(adGroupId)) return;
  let settle: (ok: boolean) => void = () => {};
  const ready = new Promise<boolean>((resolve) => { settle = resolve; });
  let unregister: () => void = () => {};
  try {
    unregister = loadFullScreenAd({
      options: { adGroupId },
      onEvent: (event) => { if (event.type === 'loaded') settle(true); },
      onError: () => { settle(false); markAdOff(); try { unregister(); } catch { /* 이미 풀림 */ } loaded.delete(adGroupId); },
    });
  } catch {
    settle(false);
    return;
  }
  loaded.set(adGroupId, { ready, unregister });
}

// 로컬 개발 서버(npm run dev)에서만 mock. 운영/프리뷰 빌드는 실 SDK 경로를 타고,
// 토스 밖(프리뷰)·구버전 토스에서는 isSupported()===false  'unsupported'.
// (import.meta.env.DEV 는 운영 빌드에서 정적으로 false 라 mock 코드가 트리셰이킹됨)
const USE_MOCK = import.meta.env.DEV;

function mockRewardAd(): Promise<AdResult> {
  // 개발 편의용: 항상 보상 성공으로 간주. (운영 번들엔 CI 가드로 포함 차단)
  return new Promise((resolve) => setTimeout(() => resolve({ status: 'rewarded' }), 400));
}

function withTimeout(p: Promise<AdResult>, ms: number): Promise<AdResult> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve({ status: 'failed', code: 'timeout' }), ms);
    p.then((r) => {
      clearTimeout(t);
      resolve(r);
    }).catch(() => {
      clearTimeout(t);
      resolve({ status: 'failed', code: 'exception' });
    });
  });
}

function realRewardAd(placement: AdPlacement, adGroupId: string): Promise<AdResult> {
  return new Promise((resolve) => {
    let earned = false;
    let settled = false;
    let unregister: () => void = () => {};
    const notShown = setTimeout(() => done({ status: 'failed', code: 'timeout' }), AD_TIMEOUT_MS);
    const done = (r: AdResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(notShown);
      // 콜백 등록을 풀어준다. 안 풀면 화면을 오갈수록 쌓인다.
      try { unregister(); } catch { /* 이미 풀린 경우 */ }
      // 문서 권장: 하나 보여준 뒤에는 다음 것을 미리 불러둔다.
      // 미리 불러온 쪽의 구독도 푼다(12-15 점검: 안 풀어 광고를 볼수록 쌓였다)
      try { loaded.get(adGroupId)?.unregister(); } catch { /* 이미 풀림 */ }
      loaded.delete(adGroupId);
      preloadAd(placement);
      resolve(r);
    };
    try {
      unregister = showFullScreenAd({
        options: { adGroupId },
        onEvent: (event) => {
          // 광고가 실제로 화면에 떴을 때만 연다. 전면 광고에는 'userEarnedReward' 가
          // 없어서 'impression'(노출) 이 그 자리다. 안 뜨고 닫힌 것('dismissed' 만)은 열지 않는다.
          if (event.type === 'show') clearTimeout(notShown);
          if (event.type === 'userEarnedReward' || event.type === 'impression') {
            earned = true;
            clearTimeout(notShown);
          } else if (event.type === 'dismissed') {
            done(earned ? { status: 'rewarded' } : { status: 'dismissed' });
          } else if (event.type === 'failedToShow') {
            done({ status: 'failed', code: 'failedToShow' });
          }
        },
        onError: () => done({ status: 'failed', code: 'error' }),
      });
    } catch {
      done({ status: 'failed', code: 'throw' });
    }
  });
}

/** 미리 불러둔 게 없으면 지금 불러서 기다린다. 오래 걸리면 포기한다. */
async function awaitLoaded(placement: AdPlacement): Promise<boolean> {
  preloadAd(placement);
  const pending = loaded.get(groupIdOf(placement));
  if (!pending) return false;
  return await Promise.race([
    pending.ready,
    new Promise<boolean>((r) => setTimeout(() => r(false), AD_LOAD_TIMEOUT_MS)),
  ]);
}

// 마지막으로 광고가 화면에 뜬 시각. 짧은 사이에 광고를 또 띄우지 않는 데 쓴다(12-15 점검: 한 흐름에 광고 4번)
let lastShownAt = 0;
export const lastAdAt = (): number => lastShownAt;
// 광고가 한 번이라도 실패하면 그날은 광고 안내와 [광고] 표시를 숨긴다. 12-26부터 광고가 회수된 앱은 요청마다 에러를 받는데
// 안내만 남아 있으면 '광고가 나와요' 하고 안 나와서 이상해 보인다(12-17 사장님)
const OFF_KEY = 'adOffDay';
const today = () => new Date().toDateString();
let adOff = (() => { try { return localStorage.getItem(OFF_KEY) === today(); } catch { return false; } })();
export const adsLive = (): boolean => !adOff;
function markAdOff(): void { adOff = true; try { localStorage.setItem(OFF_KEY, today()); } catch { /* 저장 못 해도 이번 실행에선 숨긴다 */ } }
// 광고를 부르는 중에 또 누르면 같은 광고를 기다린다. 두 번 띄우지 않는다(연타 방지)
let inFlight: Promise<AdResult> | null = null;
/** 지정한 지점의 보상형 광고를 노출하고, 구조화된 결과를 돌려준다. 절대 throw 하지 않는다. */
export function showRewardAd(placement: AdPlacement): Promise<AdResult> {
  if (inFlight) return inFlight;
  // 3분 안에 광고를 이미 봤으면 이번 광고는 건너뛰고 내용은 그대로 연다. 쪽지 광고 뒤 질문 몇 번 만에 또 뜬다는 지적(12-16 사장님)
  if (Date.now() - lastShownAt < 180_000) return Promise.resolve({ status: 'unsupported' });
  // 안내를 숨긴 날은 광고도 띄우지 않는다. 예고 없이 광고가 뜨면 심사 반려 사유다(12-11)
  if (adOff) return Promise.resolve({ status: 'unsupported' });
  inFlight = showAdOnce(placement).then((r) => { if (r.status === 'rewarded' || r.status === 'dismissed') lastShownAt = Date.now(); if (r.status === 'failed') markAdOff(); return r; }).finally(() => { inFlight = null; });
  return inFlight;
}
async function showAdOnce(placement: AdPlacement): Promise<AdResult> {
  if (USE_MOCK) return withTimeout(mockRewardAd(), AD_TIMEOUT_MS);
  // 콘솔 광고 그룹을 아직 못 받았으면, 운영 빌드에서는 광고를 아예 안 부른다.
  //
  // 광고 그룹은 콘솔에서 신청하면 '시스템에 반영된 후 알려준다' 고 하고
  // 기다려야 한다. 그렇다고 출시를 미룰 이유는 없다. 이때 테스트 광고를
  // 실사용자에게 띄우면 돈도 안 되고 검수자 눈에는 덜 만든 앱으로 보인다.
  // 그래서 운영에서는 'unsupported' 로 돌려보낸다 - 이 값은 보상 위장이
  // 아니라 '광고를 못 보는 사람에게는 그냥 열어준다' 는 뜻이고
  // (adResult.ts 의 isUnsupportedFreePass), 그러면 두 번째 쪽지도 궁합도
  // 다른 고민도 전부 무료로 열린다. 수익만 없고 앱은 온전하다.
  //
  // 운영이 아닌 빌드에서는 문서에 적힌 테스트 ID 로 흐름을 밟아볼 수 있다.
  if (!adsConfigured() && import.meta.env.PROD) return { status: 'unsupported' };
  if (!realAdSupported()) return { status: 'unsupported' };
  // load -> show 순서를 지킨다. 못 불러왔으면 보여주지 않는다.
  if (!(await awaitLoaded(placement))) return { status: 'failed', code: 'not-loaded' };
  const r = await realRewardAd(placement, groupIdOf(placement));
  // 결과를 콘솔 이벤트로 남긴다. 실패 이유(timeout, failedToShow 등)를 모르면 고칠 수가 없다
  logEvent('ad_result', { placement, status: r.status, code: 'code' in r ? String(r.code) : '' });
  return r;
}

