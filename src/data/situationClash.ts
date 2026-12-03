import type { ConcernKey } from './concerns.ts';

// 고른 상황에 없는 사람이나 자리를 가리키는 말(12-02 사장님: '만나는 사람 있어요' 를 골랐는데 전남친 얘기,
// '전체를 다 봐, 다 이런 식일 거 아니야'). 고민 단위로 써 둔 문장(하나만 여쭤볼게요, 오늘 질문, 쪽지 한마디,
// 이번 달 풀이)이 이 말에 걸리면 그 상황에는 내보내지 않는다. 낱말로 거르니 넉넉하게 잡는 쪽으로 둔다.
// scripts/scan-situation.mts 가 같은 표로 전체를 훑는다.
const NO_JOB = /회사|팀장|동료|출근|퇴근|상사|윗사람|사무실|회의|야근|연봉|부서|업무|직장에서|회식|이직/;
const SITUATION_CLASH: Record<string, RegExp> = {
  'work/rest': NO_JOB,
  'work/start': NO_JOB,
  'work/own': /팀장|상사|윗사람|출근|퇴근|연봉|이직|부서|회식/,
  'work/stay': /쉬는 동안|첫 직장|창업|가게|손님/,
  'love/alone': /그 사람|마음 가는 사람|연인|애인|데이트|두 사람|헤어진|만나는 사람 있어/,
  // 버튼 글 '그런 사람 없어', '만나는 사람 있어' 도 고른 상황과 부딪힌다(누르면 AI 가 앞뒤 안 맞는 답을 썼다, 12-02)
  'love/some': /애인|연인|헤어진|이별|기념일|전 연인|지난 사이|사람 없어|만나는 사람 있어/,
  'love/couple': /고백|마음을 (표현|전하|털어)|사이를 (정|확인)|썸|소개|새로운 사람|첫 만남|마음이 더 분명|헤어진|이별|지난 사이|사람 없어/,
  'love/past': /연락해 보세요|만나자|약속을|데이트|고백|마음 가는 사람에게|연인|애인|기념일|사람 없어|만나는 사람 있어|답장|거리를 두게/,
  'people/new': /오래|오랜|예전|다시 가까|멀어진|몇 년|지난 일|묵혀|쌓인|그동안/,
  'people/family': /회사|동료|팀장|상사|업무|회식|직장/,
  'people/work': /가족|부모님|형제|자매|집안/,
  'people/friend': /회사|동료|팀장|상사|가족|부모님|형제/,
  'health/keep': /아픈 (곳|데)|통증|쉬는 편이|피로가 쌓/,
  'health/ache': /무게를|세게|뛰어|달리기|운동을 시작/,
  'mind/lonely': /사람이 많|모임에서 빠|혼자 있는 시간을 (늘|더)/,
};

export const clashes = (concern: ConcernKey, option: string | null | undefined, ...texts: (string | null | undefined)[]): boolean => {
  const re = option ? SITUATION_CLASH[`${concern}/${option}`] : undefined;
  return !!re && texts.some((t) => !!t && re.test(t));
};

/** 버튼마다 답이 상황과 맞는 것만 남긴다. 남는 버튼이 둘보다 적으면 질문째 뺀다(null) */
export function fitOptions(concern: ConcernKey, option: string | null | undefined, q: string, options: string[], replyOf: (o: string) => string[]): string[] | null {
  if (clashes(concern, option, q)) return null;
  const kept = options.filter((o) => !clashes(concern, option, o, ...replyOf(o)));
  return kept.length >= 2 ? kept : null;
}
