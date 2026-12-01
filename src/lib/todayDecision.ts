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
// 할 것은 오늘 글자에서 나와 점수 밴드를 모른다. 그래서 '오늘은 혼자 쉬는 편이 좋아요' 날에
// '처음 가 보는 자리에 나가기' 가 같이 나왔다(11-30 전체 점검). 밴드에 맞지 않는 할 것은 여기서 뺀다.
//   약한 날: 크게 움직이는 일(연락, 만남, 약속, 나가기, 결제 등)
//   무난한 날: 관계나 돈을 못 박는 일(약속 잡기, 사이 정하기, 같이 가자고 하기 등)
export const BIG_MOVE = /고백|먼저 (연락|말|다가|전화)|연락하|통화|전화하|말을 걸|말 걸|인사 건네|만나|약속|자리에 나가|나가기|나가 보기|나가겠다|제안하기|먼저 제안|하자고|가자고|날짜와 장소|어떤 사이인지|지원서|지원하|결제하|계약|서명|투자하|사기$|그만두|퇴사|신청하기/;
const FIX_MOVE = /약속|날짜와 장소|어떤 사이인지|하자고|가자고|제안하기|고백|계약|서명/;
// 약한 날 하지 말 것에 '기다리기만 하지 말기' 가 있으면 '오늘은 기다리세요' 와 부딪힌다
const WAIT_DONT = /기다리|망설이/;
export const QUIET_DO: Record<ConcernKey, string[]> = {
  work: ['내일 할 일 세 가지를 오늘 밤에 미리 적어 두기', '오늘 맡은 일 하나를 마감 전에 끝내기'],
  money: ['오늘 쓴 돈을 자기 전에 한 줄로 적어 두기', '장바구니에 담아 둔 물건을 하루 더 두고 보기'],
  love: ['오늘 나를 기분 좋게 한 일 하나를 적어 두기', '연락을 기다리는 대신 내 할 일 하나를 먼저 끝내기'],
  people: ['서운했던 일은 바로 말하지 말고 메모로 적어 두기', '오늘 고마웠던 사람 한 명을 떠올려 두기'],
  health: ['자기 전에 휴대폰을 조금 일찍 내려놓기', '점심 전에 물 한 잔을 챙겨 마시기'],
  mind: ['오늘 할 일을 하나만 남기고 나머지는 내일로 적어 두기', '잠깐 혼자 걷는 시간을 만들기'],
};
// 연애와 사람 관계는 약한 날 상대에게 말을 거는 일도 뺀다('하루 기다리는 편' 날에 '대화를 시작하기')
const REACH_OUT = /대화를 시작|소식을 보내|보내기$|물어보기$|묻기$|전하기$|청하기$|건네기$|편하게 이야기/;
const fitsBand = (band: Band, action: string, social: boolean) => (band === 'hard' ? !BIG_MOVE.test(action) && !(social && REACH_OUT.test(action)) : band === 'ok' ? !FIX_MOVE.test(action) : true);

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
  const fitDos = [act, ...extra].map((a) => ({ action: a.doIt, why: a.doWhy })).filter((d) => fitsBand(band, d.action, concern === 'love' || concern === 'people'));
  // 다 빠지면 원래 하나는 남긴다(빈 칸보다 낫다). 대화 쪽지는 쪽지 답 문장과 조용한 일로 다시 채운다
  const dos = fitDos.length ? fitDos : [{ action: act.doIt, why: act.doWhy }];
  const allDonts = [avoid, ...extra].map((a) => ({ action: a.avoid, why: a.avoidWhy }));
  const fitDonts = band === 'hard' ? allDonts.filter((d) => !WAIT_DONT.test(d.action)) : allDonts;
  const donts = fitDonts.length ? fitDonts : allDonts.slice(0, 1);
  return {
    overall: { headline: overall.head, summary: overall.sum },
    do: dos[0],
    dont: donts[0],
    ...(dos.length > 1 || donts.length > 1 ? { more: { dos: dos.slice(1), donts: donts.slice(1) } } : {}),
    ...(note ? { note } : {}),
  };
}
