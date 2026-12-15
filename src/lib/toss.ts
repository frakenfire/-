// 앱인토스 네이티브 브릿지 어댑터.
// 모든 호출은 토스 웹뷰 밖(브라우저/프리뷰)에서도 안전하게 폴백하도록 감싼다.
// isSupported() 로 게이팅하고, 실패/미지원 시 웹 표준 동작으로 대체한다.
import {
  saveBase64Data as tossSaveBase64Data,
  getServerTime as tossGetServerTime,
  requestNotificationAgreement as tossRequestNotiAgreement,
  eventLog as tossEventLog,
  SafeAreaInsets,
  requestReview as tossRequestReview,
  grantPromotionReward as tossGrantPromotionReward,
  graniteEvent,
  closeView,
} from '@apps-in-toss/web-framework';
import { Storage as tossStorage } from '@apps-in-toss/web-framework';
import { setServerNow } from './dateSeed.ts';

// 날아가면 안 되는 값은 토스 영구 저장소에도 적어 둔다(12-15 점검).
// 웹 저장소는 아이폰이 7일 안 들어오면 지우고, 토스 SDK 가 올라가면 주소가 바뀌어 못 읽는다. 그러면 생일을 다시 넣고 연속 출석이 1로 돌아간다
const KEEP = ['tomorrowNoteBirth', 'tomorrowNoteSkipBirth', 'tomorrowNoteZodiac', 'tomorrowNoteStarSign', 'tomorrowNoteStreakDate', 'tomorrowNoteStreakCount', 'tomorrowNoteShield', 'tomorrowNoteShieldUsed', 'tomorrowNoteStamps', 'kkachiPoint:pointDay', 'kkachiPoint:pointTotal'];
/** 지킬 값을 토스 저장소에 적는다. 토스 밖이면 아무것도 안 한다 */
export function backupKeep(): void {
  if (!inTossWebView()) return;
  for (const k of KEEP) {
    let v: string | null = null;
    try { v = window.localStorage.getItem(k); } catch { /* 막힘 */ }
    if (v != null) void tossStorage.setItem(k, v).catch((e) => reportError('backupKeep', e));
  }
}
/** 웹 저장소가 비었으면(생일이 없으면) 토스 저장소에서 되살린다. 1초 넘게 걸리면 그냥 시작한다 */
export async function restoreKeep(): Promise<void> {
  if (!inTossWebView()) return;
  try { if (window.localStorage.getItem('tomorrowNoteBirth') || window.localStorage.getItem('tomorrowNoteSkipBirth')) return; } catch { return; }
  const all = Promise.all(KEEP.map(async (k) => { const v = await tossStorage.getItem(k).catch(() => null); if (v != null && window.localStorage.getItem(k) == null) window.localStorage.setItem(k, v); return v != null; }));
  const n = await Promise.race([all.then((r) => r.filter(Boolean).length), new Promise<number>((r) => window.setTimeout(() => r(-1), 1000))]).catch(() => 0);
  if (n > 0) logEvent('storage_restored', { keys: n });
}

/**
 * SDK 가 isSupported 를 붙여준 함수만 그걸로 게이팅한다.
 *
 * 설치된 SDK(12-15 확인)에서 isSupported 가 없는 건 eventLog 뿐이다.
 * 그래서 '없으면 false' 로 두면 eventLog 는 토스 안에서도 영영 안 불린다.
 * 나머지(saveBase64Data, requestNotificationAgreement, getServerTime 등)는 isSupported 로 거른다
 */
function supported(fn: unknown): boolean {
  try {
    const s = (fn as { isSupported?: () => boolean } | undefined)?.isSupported;
    if (typeof s === 'function') return s();
    // isSupported 를 안 주는 함수는 '있으면 쓸 수 있다' 로 본다.
    return typeof fn === 'function';
  } catch {
    return false;
  }
}

/**
 * 지금 토스 웹뷰 안인가.
 *
 * SDK 의 브릿지가 직접 보는 신호와 같은 것을 본다 - window.ReactNativeWebView
 * 가 없으면 브릿지는 'ReactNativeWebView is not available in browser
 * environment' 로 던진다. 네이티브가 실패했을 때 웹 폴백으로 내려갈지,
 * 아니면 실패로 끝낼지를 이걸로 가른다.
 */
function inTossWebView(): boolean {
  try {
    return typeof window !== 'undefined'
      && (window as { ReactNativeWebView?: unknown }).ReactNativeWebView != null;
  } catch {
    return false;
  }
}

/**
 * Base64 이미지를 사용자 기기에 저장.
 * 토스 웹뷰: 공식 saveBase64Data. 그 외: 브라우저 다운로드 폴백.
 * @param dataUrl `data:image/png;base64,...` 형식의 canvas.toDataURL 결과
 */
export async function saveImageData(dataUrl: string, fileName: string): Promise<boolean> {
  const comma = dataUrl.indexOf(',');
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const mimeMatch = /^data:([^;]+);/.exec(dataUrl);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';

  // 토스 안에서는 네이티브 저장만 쓴다. 여기서 실패했는데 아래 웹 폴백으로
  // 내려가면 <a download> 가 조용히 아무것도 안 하고 true 를 돌려줘서
  // '저장 완료' 라고 거짓말을 하게 된다.
  if (inTossWebView()) {
    if (!supported(tossSaveBase64Data)) return false;
    try {
      await tossSaveBase64Data({ data: base64, fileName, mimeType });
      return true;
    } catch (e) {
      reportError('saveImage', e);
      return false; // 토스 저장 실패, 위장 성공 금지
    }
  }

  // 브라우저 폴백 (개발/웹 프리뷰)
  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}

/**
 * 신뢰할 수 있는 '오늘' 날짜 키(YYYY-MM-DD).
 * 토스 서버 시간을 우선 쓰고(기기 시간 조작 방지), 미지원 시 기기 시간 폴백.
 */
export async function getTrustedDateKey(fallback: () => string): Promise<string> {
  if (supported(tossGetServerTime)) {
    try {
      const ms = await tossGetServerTime();
      if (typeof ms === 'number' && Number.isFinite(ms)) {
        setServerNow(ms);
        const d = new Date(ms);
        const y = d.getFullYear();
        const m = `${d.getMonth() + 1}`.padStart(2, '0');
        const day = `${d.getDate()}`.padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
    } catch (e) {
      reportError('serverTime', e);
    }
  }
  return fallback();
}

/**
 * 토스 내비게이션 바·기기 뒤로가기 구독(graniteEvent 'backEvent').
 *
 * 전에는 'SDK 에 back 이벤트가 없다' 며 아무것도 안 했다. 그래서 첫 화면에서
 * 뒤로가기를 눌러도 앱이 안 닫혀 검토에서 반려됐다. 구독하면 토스의 기본 동작
 * (닫기)이 꺼지므로, 첫 화면에서는 handler 가 closeAppView 를 직접 불러야 한다.
 */
export function subscribeBackEvent(handler: () => void): () => void {
  try {
    return graniteEvent.addEventListener('backEvent', { onEvent: handler, onError: (e) => reportError('backEvent', e) });
  } catch {
    return () => {};
  }
}

/** 미니앱을 닫는다. 토스 밖(브라우저)에서는 아무 일도 없다. */
export function closeAppView(): void {
  try {
    void closeView().catch((e) => reportError('closeView', e));
  } catch {
    /* 토스 밖 */
  }
}

/**
 * Safe Area 를 CSS 변수(--sat, --sab)로 반영. 초기값 + 변화 구독. 미지원이면 no-op.
 *
 * 하단을 안 받아오던 때에는 화면 맨 아래 카드가 홈 인디케이터 바에 딱 붙어
 * 보였다. 아래 여백을 32px 줘도 그 32px 을 인디케이터가 그대로 덮는다.
 */
export function subscribeSafeArea(): () => void {
  const apply = (insets: { top?: number; bottom?: number } | undefined) => {
    if (!insets) return;
    if (typeof insets.top === 'number') {
      document.documentElement.style.setProperty('--sat', `${insets.top}px`);
    }
    if (typeof insets.bottom === 'number') {
      document.documentElement.style.setProperty('--sab', `${insets.bottom}px`);
    }
  };
  try {
    if (SafeAreaInsets && typeof SafeAreaInsets.get === 'function') {
      apply(SafeAreaInsets.get() as { top?: number; bottom?: number });
    }
    if (SafeAreaInsets && typeof SafeAreaInsets.subscribe === 'function') {
      const unsub = SafeAreaInsets.subscribe({ onEvent: (insets) => apply(insets) });
      return typeof unsub === 'function' ? unsub : () => {};
    }
  } catch {
    /* no-op */
  }
  return () => {};
}

/**
 * 퍼널 이벤트 로깅 — 토스 Analytics(eventLog). 미지원/실패 시 조용히 no-op.
 * 절대 throw 하지 않으며, 앱 흐름을 막지 않는다(fire-and-forget).
 */
export function logEvent(name: string, params: Record<string, unknown> = {}): void {
  try {
    // log_type 은 SDK 가 받는 값('event' 등)만. 'user_event' 로 보내 9월부터 우리 이벤트가 콘솔에 하나도 안 쌓였다(12-15 포인트 점검).
    // 형 변환 없이 불러 틀린 값은 tsc 가 잡는다
    if (typeof tossEventLog !== 'function') return;
    void tossEventLog({ log_name: name, log_type: 'event', params: params as Parameters<typeof tossEventLog>[0]['params'] }).catch(() => {});
  } catch {
    /* no-op */
  }
}

/** 운영 오류 관측 — 최소 컨텍스트를 이벤트로 남긴다(전송 실패해도 무시). */
export function reportError(where: string, error: unknown): void {
  // 개발 서버에서는 콘솔에도 남긴다. 하네스가 오류로 잡는다(12-15: 쪽지 열기 실패가 조용히 홈으로만 갔다)
  if (import.meta.env.DEV) console.error(`[${where}]`, error);
  const message = error instanceof Error ? error.message : String(error);
  logEvent('app_error', { where, message: message.slice(0, 300) });
}

// ── 리텐션: 아침 운세 알림 ──────────────────────────────────
// 운세 앱의 재방문은 '아침에 오는 알림'이 만든다(점신·포스텔러의 공통 장치).
// 앱인토스는 콘솔에서 알림 템플릿을 등록하고, SDK 로 동의 UI 를 띄운 뒤
// 콘솔에서 발송하는 구조다. 템플릿 코드를 아직 안 받았으면 기능 전체를 숨긴다.
// 연속 출석 토스 포인트(12-03 사장님: 며칠 오면 얼마로). 콘솔 프로모션 '미션 진행하고 포인트 받기' 의 코드.
// 금액과 날짜는 pointPolicy.ts. 콘솔의 1회, 1인 하루 최대 금액은 가장 큰 단계(10원)에 맞춘다.
// 테스트는 코드 앞에 TEST_ 를 붙인 값으로 토스 앱(QR)에서 한다(포인트가 실제로 나가지 않는다)
const PROMO_CODE: string = '01M8WVDQ6YC8D5Z4PCX468MQ60';
export const promoOn = (): boolean => PROMO_CODE !== '';

/** 오늘 몫의 토스 포인트를 준다(amount 가 0 이면 안 준다). 오늘 이미 받았으면 다시 부르지 않는다. 받은 합계는 기기에 적어 홈에 보여 준다.
 *  why: 실패하면 토스가 돌려준 이유(errorCode, message). 부른 쪽이 의견 시트에 남긴다(12-14 사장님: 실패 기록도 남게) */
let pointBusy: Promise<{ ok: boolean; tried: boolean; total: number; why: string }> | null = null;
export function givePointToday(dateKey: string, amount: number): Promise<{ ok: boolean; tried: boolean; total: number; why: string }> {
  if (pointBusy) return pointBusy.then((r) => ({ ...r, ok: false, tried: false, why: '' }));
  pointBusy = givePointOnce(dateKey, amount).finally(() => { pointBusy = null; });
  return pointBusy;
}
async function givePointOnce(dateKey: string, amount: number): Promise<{ ok: boolean; tried: boolean; total: number; why: string }> {
  const total = Number(safeLoad('pointTotal') ?? 0);
  if (!promoOn() || amount <= 0 || safeLoad('pointDay') === dateKey) return { ok: false, tried: false, total, why: '' };
  const g = await grantPoints(amount);
  logEvent('point_grant', { result: g.r, amount, why: g.why.slice(0, 200) });
  if (g.r !== 'ok') return { ok: false, tried: g.r === 'fail', total, why: g.why };
  safeSave('pointDay', dateKey);
  safeSave('pointTotal', String(total + amount));
  return { ok: true, tried: true, total: total + amount, why: '' };
}
export const pointTotal = (): number => Number(safeLoad('pointTotal') ?? 0);
const safeLoad = (k: string) => { try { return window.localStorage.getItem(`kkachiPoint:${k}`); } catch { return null; } };
const safeSave = (k: string, v: string) => { try { window.localStorage.setItem(`kkachiPoint:${k}`, v); } catch { /* 저장이 막혀도 지급은 됐다 */ } };

/** 토스 포인트를 준다. 성공이면 'ok'. 실패는 반환값으로 온다(throw 하지 않는다). why 는 실패 이유 */
async function grantPoints(amount: number): Promise<{ r: 'ok' | 'fail' | 'unsupported'; why: string }> {
  if (!promoOn() || !supported(tossGrantPromotionReward)) return { r: 'unsupported', why: '' };
  try {
    const r = await tossGrantPromotionReward({ params: { promotionCode: PROMO_CODE, amount } });
    if (r === undefined) return { r: 'unsupported', why: '토스 앱 버전이 낮음' };
    if (typeof r === 'object' && 'key' in r) return { r: 'ok', why: '' };
    return { r: 'fail', why: typeof r === 'object' ? JSON.stringify(r) : String(r) };
  } catch (e) {
    return { r: 'fail', why: `throw: ${e instanceof Error ? e.message : String(e)}` };
  }
}

export const NOTI_TEMPLATE_CODE = 'todaymyheart-kkachi-note'; // 12-01 새 캠페인 138632(까치가 오늘 운세를 물고 왔어요.), 옛 morning-note(125710)는 중단

/** 알림 동의를 요청할 수 있는 상태인가 (콘솔 템플릿 코드가 채워졌는가) */
export function canAskNotification(): boolean {
  return !NOTI_TEMPLATE_CODE.startsWith('REPLACE_');
}

export type NotiAgreement = 'newAgreement' | 'alreadyAgreed' | 'agreementRejected' | 'unsupported';

/**
 * 푸시 알림 동의 UI 를 요청한다. 토스 밖/미설정/실패는 전부 'unsupported' 로
 * 조용히 수렴 — 알림은 부가 기능이라 어떤 경우에도 본 흐름을 막지 않는다.
 *
 * SDK 는 Promise 가 아니라 콜백과 해제 함수를 돌려주는 모양이라 감싸서 쓴다.
 * (requestNotificationAgreement(params): () => void)
 */
export async function askNotificationAgreement(): Promise<NotiAgreement> {
  if (!canAskNotification()) return 'unsupported';
  try {
    return await new Promise<NotiAgreement>((resolve) => {
      try {
        if (!supported(tossRequestNotiAgreement)) { resolve('unsupported'); return; }
        let off: (() => void) | undefined;
        const end = (v: NotiAgreement) => { try { off?.(); } catch { /* 이미 풀림 */ } resolve(v); };
        off = tossRequestNotiAgreement({
          options: { templateCode: NOTI_TEMPLATE_CODE },
          onEvent: (r: { type: NotiAgreement }) => end(r.type),
          onError: (e: unknown) => { reportError('notiAgreement', e); end('unsupported'); },
        }) as (() => void) | undefined;
      } catch {
        resolve('unsupported');
      }
    });
  } catch {
    return 'unsupported';
  }
}

// ── 평판: 미니앱 리뷰 요청 ──────────────────────────────────
// 기분 좋은 순간(대길·스트릭 달성)에 한 번만 요청한다. 그 외 타이밍의
// 리뷰 요청은 평점을 깎는다. 미지원/실패는 조용히 무시.
export async function askReview(): Promise<boolean> {
  try {
    if (!supported(tossRequestReview)) return false;
    await tossRequestReview();
    return true;
  } catch (e) {
    reportError('review', e);
    return false;
  }
}
