import type { BirthInput, FourPillars } from './fourPillars.ts';
import type { Gender } from './daeun.ts';
import { computeTiming } from './timing.ts';
import { CONCERN_GOD } from '../data/concernReadings.ts';
import type { ConcernKey } from '../data/concerns.ts';

// 2027 정미년 쪽지(12-18 사장님 시안 승인). 앱의 해·달 계산(computeTiming)을 정미년에 맞춰 돌린 것뿐이다.
// 정미년은 입춘(2027-02-04)부터라 2월~다음 해 1월을 열두 달로 본다.

const YEAR_FIELDS: { k: ConcernKey; label: string }[] = [
  { k: 'work', label: '직장' }, { k: 'money', label: '금전' }, { k: 'love', label: '애정' },
  { k: 'people', label: '사람' }, { k: 'health', label: '건강' }, { k: 'mind', label: '마음' },
];

// 정(丁, 촛불)이 일간마다 어떻게 닿는지. 정미년 천간은 하나라 열 줄이면 된다
const DING_ON: string[] = [
  '나무인 갑목 일간이 불을 살려 내 재주가 밖으로 드러나요.',
  '꽃인 을목 일간이 햇빛을 받아 솜씨가 자연스럽게 피어나요.',
  '태양인 병화 일간 곁에 불이 하나 더 붙어 겨룰 상대가 생겨요.',
  '촛불인 정화 일간 곁에 촛불이 하나 더 켜져 같은 편이 생겨요.',
  '산인 무토 일간을 불이 데워 기댈 곳과 도와줄 사람이 생겨요.',
  '논밭인 기토 일간을 불이 말려 새로 배울 거리가 생겨요.',
  '쇠인 경금 일간을 불이 다듬어 쓸모 있게 만들어요.',
  '보석인 신금 일간을 불이 달궈 맡은 일의 무게가 커져요.',
  '큰물인 임수 일간이 불을 만나 손에 쥘 돈이 눈에 보여요.',
  '빗물인 계수 일간이 불을 만나 돈이 바쁘게 오가요.',
];

const GOOD_HEAD: Record<ConcernKey, string> = {
  work: '일이 풀리는 해예요', money: '돈이 붙는 해예요', love: '연애가 풀리는 해예요',
  people: '사람 덕을 보는 해예요', health: '몸이 가벼워지는 해예요', mind: '마음이 편해지는 해예요',
};
const FOCUS_HEAD: Record<ConcernKey, string> = {
  work: '일에 힘을 쏟을 해예요', money: '돈을 다질 해예요', love: '연애를 다질 해예요',
  people: '사람을 챙길 해예요', health: '몸을 챙길 해예요', mind: '마음을 돌볼 해예요',
};

// 문장 한 벌은 '올해' 기준으로 쓰여 있다. 정미년 화면에서는 정미년으로 읽는다
const asJeongmi = (t: string) => t.replace(/올해는/g, '정미년에는').replace(/올해/g, '정미년');

export type YearMonth = { m: number; score: number };
export type YearField = {
  k: ConcernKey; label: string; score: number; months: YearMonth[];
  best: { m: number; score: number; tip: string }; hard: { m: number; score: number; tip: string };
};
export type YearNote = { head: string; why: string; grab: string; care: string; fields: YearField[] };

export function computeYearNote(input: BirthInput, pillars: FourPillars, gender: Gender | null): YearNote {
  const at = new Date(2027, 1, 10);
  const fields: YearField[] = YEAR_FIELDS.map(({ k, label }) => {
    const t = computeTiming(input, pillars, gender, k, at);
    const ms = t.months.map((x) => ({ m: x.month ?? 0, score: x.score, god: x.tenGod, inner: x.branchGod }));
    const best = [...ms].sort((a, b) => b.score - a.score)[0];
    const hard = [...ms].sort((a, b) => a.score - b.score)[0];
    return {
      k, label, score: t.years[0].score, months: ms.map(({ m, score }) => ({ m, score })),
      best: { m: best.m, score: best.score, tip: CONCERN_GOD[k][best.god].goodTip },
      hard: { m: hard.m, score: hard.score, tip: CONCERN_GOD[k][hard.inner].careTip },
    };
  });
  const order = [...fields].sort((a, b) => b.score - a.score);
  const top = order[0], low = order[order.length - 1];
  const yt = computeTiming(input, pillars, gender, top.k, at).years[0];
  const yl = computeTiming(input, pillars, gender, low.k, at).years[0];
  return {
    head: `정미년은 ${top.score >= 84 ? GOOD_HEAD[top.k] : FOCUS_HEAD[top.k]}`,
    why: `정미년의 정은 불이에요. ${DING_ON[pillars.dayStem]}`,
    grab: asJeongmi(CONCERN_GOD[top.k][yt.tenGod].year),
    care: asJeongmi(CONCERN_GOD[low.k][yl.branchGod].yearCare),
    fields: order,
  };
}
