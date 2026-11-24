import type { ConcernKey } from '../data/concerns.ts';
import type { TodayDecision } from '../types/fortune.ts';
import type { Band } from './timing.ts';
import type { TenGod, GodGroup } from './tenGods.ts';
import { todayAskOf } from '../data/todayVerdict.ts';
import { dayActOf } from '../data/optionDay/index.ts';

// 결과 맨 위 결론을 조립한다. 고민을 골라 뽑은 결과는 전부 여기서 나온다.
//
// 전체 종합은 고른 상황과 오늘 점수 밴드에서(todayVerdict), 할 것과 하지 말
// 것은 오늘 들어온 글자에서(concernDay) 나온다. 두 표를 따로 쓰므로 서로
// 반대로 말할 수 있다 - todayDecision.test 가 가능한 조합 칠백스무 개를 전부
// 조립해 본다. 그래서 조립은 이 함수 한 곳에서만 한다.
//
// 몸과 투자는 한 줄을 더 단다. 운세가 병원에 갈지, 얼마를 넣을지를 대신
// 정하면 안 된다.
export function composeTodayDecision(
  concern: ConcernKey,
  option: string | null,
  band: Band,
  god: TenGod,
  // 하지 말 것은 오늘 아래 글자(지지)에서 따로 고른다. 위 글자 하나로 둘 다
  // 고르면 열흘마다 같은 두 줄이 그대로 돌아왔다. 둘을 나누면 육십 일에 한 번이다.
  avoidGod: TenGod = god,
  pick: number | GodGroup = 0,
  moreGods: TenGod[] = [],
): TodayDecision {
  const overall = todayAskOf(concern, option, band, pick);
  const act = dayActOf(concern, option, god);
  const avoid = dayActOf(concern, option, avoidGod);
  // 오늘 해보면 좋은 것과 미뤄두면 좋은 것을 하나씩만 두니 너무 적다는 말을 들었다(2026-10-12).
  // 같은 날 사주의 다른 자리(같은 무리의 짝 십신, 지지 십신)에서 하나씩 더 뽑는다. 모두 오늘 사주에서 나온다.
  const extra = [...new Set(moreGods)].filter((g) => g !== god).map((g) => dayActOf(concern, option, g));
  const note =
    concern === 'health'
      ? '몸이 아프거나 불편한 곳이 있다면 운세와 상관없이 의료진과 먼저 상담해 보세요.'
      : concern === 'money' && option === 'invest'
        ? '실제 투자는 운세보다 가격과 위험을 따져 보고, 내 자금 계획에 맞춰 정하는 게 좋아요.'
        : undefined;
  return {
    overall: { headline: overall.head, summary: overall.sum },
    do: { action: act.doIt, why: act.doWhy },
    dont: { action: avoid.avoid, why: avoid.avoidWhy },
    ...(extra.length ? { more: {
      dos: extra.map((a) => ({ action: a.doIt, why: a.doWhy })),
      donts: extra.map((a) => ({ action: a.avoid, why: a.avoidWhy })),
    } } : {}),
    ...(note ? { note } : {}),
  };
}
