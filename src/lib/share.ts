// 공유 — 앱인토스 공식 share() 우선, 미지원 시 웹 표준(navigator.share)·클립보드 폴백.
// 중요: 사용자가 공유창을 '취소'한 것을 성공으로 처리하지 않는다(보상 무결성).
import { share as tossShare, getTossShareLink } from '@apps-in-toss/web-framework';

// 공유가 곧 '친구에게 도움 주기'가 되도록, 받는 사람이 바로 쓸 수 있는
// 행동 처방 브리핑 형태로 보낸다.
export type ShareBriefing = {
  title: string;
  score: number;
  headline: string; // 기분에 맞춘 하루 설계 한 줄 (와닿는 훅)
  doItem: string; // 오늘 이렇게 보내요 (구체 행동)
  dontItem: string; // 오늘은 접어둬요
  brag?: string; // "상위 8%" 자랑 문구
  pinpoint?: string; // 콕 집은 한마디 — '어떻게 알았지' 후킹 라인
  /** 고민을 골라 뽑았으면 그 이름 — '돈', '연애' */
  topic?: string;
  /** '2027년 1월' */
  bestWhen?: string;
  /** '2027년 5월' */
  careWhen?: string;
  /** 홈 카드의 오늘 한 줄('실속을 챙기기 좋은 날'). 있으면 점수 다음 줄이 된다 */
  persona?: string;
};

// 'shared' 실제 공유됨 / 'copied' 공유 미지원이라 문구 복사 / 'cancelled' 사용자가 취소 / 'failed' 실패
export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export function buildShareText(b: ShareBriefing): string {
  // 친구에게 가는 글은 짧게 — 내 결과 한 줄과 '나도 보러가기' 뒤에 링크.
  // 풀이를 길게 옮겨 적고 '너는 몇 점 나오는지 봐봐' 로 맺으면 앱 설명문 겸
  // 남에게 시키는 말이 된다(실기기에서 받아본 사용자 지적). 생년월일과
  // 명식은 절대 넣지 않는다 - 단톡방에 던져지는 글이다.
  const head = b.topic
    ? `[까치가 물어다 준 운세] ${b.topic} ${b.score}점`
    : b.brag
      ? `[까치가 물어다 준 운세] ${b.title}, 오늘 점수 ${b.score}점 (${b.brag})`
      : `[까치가 물어다 준 운세] ${b.title}, 오늘 점수 ${b.score}점`;
  const quote = !b.topic && b.pinpoint ? b.pinpoint : b.headline;
  if (b.persona) {
    // 카톡 목록에는 첫 줄만 보인다. 20자 안쪽으로 점수부터(조사 2026-10-19).
    const top = b.topic ? `[까치가 물어다 준 운세] ${b.topic} ${b.score}점` : `[까치가 물어다 준 운세] 오늘 ${b.score}점`;
    return [top, b.persona, ``, `"${quote}"`, ``, `나도 보러가기`].join('\n');
  }
  return [head, ``, `"${quote}"`, ``, `나도 보러가기`].join('\n');
}

function tossSupported(fn: unknown): fn is { isSupported?: () => boolean } {
  return typeof fn === 'function';
}

// 앱인토스 딥링크 슬러그 — 콘솔 발급 앱 ID 와 반드시 같아야 링크가 열린다.
// apply-console-values.mjs 가 apps-in-toss.config.ts 의 appName 과 함께 교체하고,
// check-release-ready 가 둘의 불일치를 잡는다.
export const INTOSS_APP_SLUG = 'todaymyheart';

// 앱인토스 딥링크를 붙여 수신자가 미니앱으로 바로 진입하게 한다. (토스 웹뷰에서만 동작)
// getTossShareLink 는 'intoss://<앱이름>[/경로]' 형식만 받는다 — '/' 같은 상대경로를
// 넘기면 조용히 실패해 링크 없는 문구가 나갔다.
async function appendTossLink(text: string, path: string): Promise<string> {
  try {
    if (getTossShareLink && (getTossShareLink as { isSupported?: () => boolean }).isSupported?.() !== false) {
      const deepPath = `intoss://${INTOSS_APP_SLUG}${path === '/' ? '' : path}`;
      const link = await getTossShareLink(deepPath);
      if (link) return `${text}\n\n${link}`;
    }
  } catch {
    /* 딥링크 실패 시 링크 없이 공유 */
  }
  return text;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallthrough */
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function isAbort(e: unknown): boolean {
  return !!e && typeof e === 'object' && 'name' in e && (e as { name?: string }).name === 'AbortError';
}

/**
 * 임의 텍스트 공유. 결과를 4가지 상태로 구분한다.
 * 취소(cancelled)는 절대 성공(shared/copied)으로 처리하지 않는다.
 * @param path 앱인토스 딥링크 경로 (예: '/compat'). 토스 웹뷰에서 링크가 붙는다.
 */
export async function shareMessage(text: string, path = '/'): Promise<ShareOutcome> {
  // 1) 앱인토스 공식 공유 (토스 웹뷰)
  if (tossSupported(tossShare) && (tossShare as { isSupported?: () => boolean }).isSupported?.() !== false) {
    try {
      const withLink = await appendTossLink(text, path);
      await tossShare({ message: withLink });
      return 'shared';
    } catch (e) {
      if (isAbort(e)) return 'cancelled';
      // 토스 공유 실패 아래 웹 표준으로 폴백
    }
  }

  // 2) 웹 표준 공유
  const nav = navigator as Navigator & {
    share?: (data: { text?: string; title?: string }) => Promise<void>;
  };
  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title: '까치가 물어다 준 운세', text });
      return 'shared';
    } catch (e) {
      if (isAbort(e)) return 'cancelled'; // 사용자가 취소 복사로 넘어가지 않는다
      // 미지원/기타 오류만 복사로 폴백
    }
  }

  // 3) 공유 자체가 불가능한 환경 문구 복사
  return (await copyText(text)) ? 'copied' : 'failed';
}

/**
 * 궁합 잠금 해제용 공유. 실제 공유(shared) 또는 복사(copied) 성공에만 true.
 * 취소·실패는 false (보상 위장 금지).
 */
export async function shareForUnlock(text: string, path = '/?go=compat'): Promise<boolean> {
  const outcome = await shareMessage(text, path);
  return outcome === 'shared' || outcome === 'copied';
}

/** 결과 공유(자랑). 상태를 그대로 돌려줘 화면이 취소/성공을 구분해 안내한다. */
export async function shareBriefing(b: ShareBriefing, path = '/'): Promise<ShareOutcome> {
  return shareMessage(buildShareText(b), path);
}


//  띠 서열 공유 문구 
// 단톡방에 던져지는 앱의 얼굴. 순위마다 기운 한 단어를 붙여 '내용'이 있게 하고,
// 받은 사람이 자기 순위를 확인하러 들어오게 훅으로 닫는다. (링크는 shareMessage 가 붙임)
// emoji 는 이모지를 걷어낸 뒤로 글에 쓰지 않는다. 예전 호출부가 넘겨도 되게 칸만 남긴다.
export type RankingShareRow = { label: string; emoji?: string; toneWord: string };

export function buildRankingShareText(args: {
  dateLabel: string;
  top3: RankingShareRow[];
  last: RankingShareRow;
  me?: { label: string; emoji?: string; rank: number; gloss: string } | null;
}): string {
  // 메달 이모지 대신 숫자. 순위는 숫자가 더 정확하다.
  // 단톡방에 그대로 붙는 글이라 해요체로 쓰고, 가운뎃점 대신 쉼표로 나눈다.
  const lines = [
    `${args.dateLabel} 띠별 순위`,
    ``,
    ...args.top3.map((r, i) => `${i + 1}위 ${r.label}, ${r.toneWord}`),
    `12위 ${args.last.label}, ${args.last.toneWord}`,
    ``,
  ];
  if (args.me) {
    lines.push(`나(${args.me.label})는 오늘 ${args.me.rank}위, ${args.me.gloss}`);
    lines.push(`여러분 띠는 몇 위게요? 열면 바로 볼 수 있어요`);
  } else {
    lines.push(`여러분 띠가 몇 위인지 열면 바로 볼 수 있어요`);
  }
  return lines.join('\n');
}