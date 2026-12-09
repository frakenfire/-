import type { IconName } from '../components/Icon.tsx';
import type { GodGroup } from '../lib/tenGods.ts';

// 고민 상담 — 사람들이 사주 앱에 실제로 묻는 것들.
//
// 성격 풀이는 한 번 보면 끝이다. 돈이 오가는 건 언제냐를 묻는 쪽이다.
// 그래서 주제를 먼저 고르게 하고, 상황을 한 번 더 좁힌 다음, 시기를 답으로 준다.

export type ConcernKey = 'work' | 'money' | 'love' | 'people' | 'health' | 'mind';

export type ConcernOption = {
  key: string;
  label: string;
  /** 이 상황을 고른 사람에게만 붙는 한 줄 */
  line: string;
};

export type Concern = {
  key: ConcernKey;
  label: string;
  /** 목록에서 보일 한 줄 */
  hook: string;
  icon: IconName;
  /** 2단계 질문 */
  question: string;
  questionLead: string;
  options: ConcernOption[];
  /** 결과 화면 제목 */
  resultTitle: string;
  /** 무엇을 보고 답했는지 */
  basis: string;
  /**
   * 문장 가운데서 이 고민을 부를 때 쓰는 짧은 이름.
   *
   * label 을 그대로 쓰면 '몸과 컨디션은 70점이에요 … 몸과 컨디션에 바로 힘이
   * 되는 자리예요' 처럼 무거워진다. 그렇다고 '이 고민' 이라고 쓰면 앱이
   * 아는 것을 일부러 안 말하는 게 된다.
   */
  shortName: string;
  /**
   * 행운 여섯 칸을 이 고민의 말로 풀 때 쓰는 두 구절.
   *
   * 왜 필요한가: 돈을 물은 사람에게 화면 아래쪽이 '서쪽이 오늘 내 자리예요,
   * 중요한 건 늦은 오후에 놓으면 수월해요' 라고만 말했다. 위에서는 촘촘히
   * 돈 얘기를 하다가 내려갈수록 아무 고민에나 똑같이 붙는 말로 바뀌었다.
   * 실제로 돈 화면 361줄 중 돈을 말하는 줄은 49줄(13%)뿐이었고,
   * 아래쪽에는 돈이 한 번도 안 나오는 90줄짜리 구간이 있었다.
   */
  luckyWhere: string;
  /** 같은 이유로, 시각을 말할 때 쓰는 구절 */
  luckyWhen: string;
};

/** 이 고민에 힘이 되는 기운과 버거운 기운 */
export const CONCERN_FAVOR: Record<ConcernKey, { good: GodGroup[]; ok: GodGroup[]; hard: GodGroup[] }> = {
  work: { good: ['authority', 'support'], ok: ['self'], hard: ['output'] },
  money: { good: ['wealth', 'output'], ok: ['self'], hard: ['support'] },
  love: { good: ['wealth'], ok: ['output', 'self'], hard: ['authority'] },
  people: { good: ['self', 'output'], ok: ['support'], hard: ['authority'] },
  health: { good: ['support', 'self'], ok: ['authority'], hard: ['output', 'wealth'] },
  mind: { good: ['support', 'output'], ok: ['self'], hard: ['authority', 'wealth'] },
};

/** 연애는 남녀가 보는 자리가 다르다. 여자는 관성, 남자는 재성을 짝의 자리로 본다. */
export const LOVE_FAVOR_FEMALE = { good: ['authority'], ok: ['wealth', 'support'], hard: ['output'] } as const;

export const CONCERNS: Concern[] = [
  {
    key: 'work',
    shortName: '일',
    luckyWhere: '일 얘기를 꺼내기 좋은 방향',
    luckyWhen: '중요한 일은',
    label: '일과 이직',
    hook: '옮기는 게 좋을지, 조금 더 기다릴지',
    icon: 'briefcase',
    question: '지금 일은 어떤 상황인가요?',
    questionLead: '지금 상황에 맞춰 오늘의 답과 할 일을 알려 드려요.',
    options: [
      { key: 'stay', label: '다니는데 옮기고 싶어요', line: '이미 마음이 떠나 있는 상태예요. 그만두는 날보다 옮겨 갈 곳을 먼저 정해 두는 게 좋아요.' },
      { key: 'rest', label: '지금은 쉬는 중이에요', line: '쉬는 동안에는 조급한 마음에 아무 곳에나 지원하기 쉬워요. 어디로 갈지와 언제 들어갈지를 먼저 정해 보세요.' },
      { key: 'start', label: '첫 직장을 구하고 있어요', line: '첫 직장은 오래 다닐 수 있는지만 보기보다 배울 게 있는지도 함께 보는 게 좋아요.' },
      { key: 'own', label: '내 일을 해볼까 해요', line: '혼자 시작하려면 수입이 없는 동안 얼마나 버틸 수 있는지부터 따져 보는 게 좋아요.' },
    ],
    resultTitle: '일과 이직',
    basis: '직장운은 일과 책임이 언제 늘어나는지 살펴봐요.',
  },
  {
    key: 'money',
    shortName: '돈',
    luckyWhere: '돈 얘기를 꺼내기 좋은 방향',
    luckyWhen: '큰돈이 오가는 일은',
    label: '돈',
    hook: '지금은 모아야 할지, 써도 될지',
    icon: 'coin',
    question: '돈에서 가장 신경 쓰이는 건 무엇인가요?',
    questionLead: '고른 내용에 맞춰 오늘 돈을 어떻게 쓰면 좋을지 알려 드려요.',
    options: [
      { key: 'save', label: '모으고 싶어요', line: '한 번에 크게 넣기보다 월급날 자동이체처럼 저절로 모이게 해 두는 게 오래가요.' },
      { key: 'leak', label: '나가는 게 너무 많아요', line: '돈이 새는 곳이 있는 상태예요. 수입을 늘리기 전에 새는 곳부터 막아 보세요.' },
      { key: 'big', label: '큰돈 쓸 일이 있어요', line: '큰 지출은 날짜를 고를 수 있다면 좋은 날에 맞추는 게 좋아요.' },
      { key: 'invest', label: '투자를 생각 중이에요', line: '넣는 시기와 빼는 시기를 함께 정해 두면 시세에 덜 흔들릴 수 있어요.' },
    ],
    resultTitle: '돈',
    basis: '금전운은 돈이 들어오는 때와 나가는 때를 살펴봐요.',
  },
  {
    key: 'love',
    shortName: '애정',
    luckyWhere: '만날 약속을 잡기 좋은 방향',
    luckyWhen: '만나는 약속은',
    label: '연애와 결혼',
    hook: '썸부터 결혼 생활까지',
    icon: 'heart',
    question: '지금 연애나 결혼은 어떤 상황인가요?',
    questionLead: '지금 관계에 맞춰 오늘의 답을 알려 드려요.',
    options: [
      { key: 'alone', label: '혼자예요', line: '새 사람을 만날 일이 적은 시기도 있어요. 지금 만남이 없다고 너무 마음 쓰지 않아도 괜찮아요.' },
      { key: 'some', label: '썸을 타는 중이에요', line: '서로의 마음을 확인하려면 누군가는 먼저 말을 꺼내야 해요.' },
      { key: 'couple', label: '만나는 사람이 있어요', line: '오래 만날수록 서운한 마음을 쌓아 두지 않고 그때그때 말하는 게 좋아요.' },
      { key: 'past', label: '끝난 사이가 남아 있어요', line: '연락을 해도 될지, 그대로 두는 게 나을지부터 차분히 정해 보세요.' },
      { key: 'wedding', label: '결혼을 준비하고 있어요', line: '결혼 준비는 정할 게 많아서 둘 사이보다 일정과 돈 이야기가 먼저 나오기 쉬워요.' },
      { key: 'married', label: '결혼해서 살고 있어요', line: '함께 사는 사이일수록 고맙다는 말과 서운하다는 말을 그날그날 하는 게 좋아요.' },
    ],
    resultTitle: '연애와 결혼',
    basis: '애정운은 인연이 닿는 때를 살펴보고, 성별에 따라 보는 기준을 달리해요.',
  },
  {
    key: 'people',
    shortName: '사람 사이',
    luckyWhere: '사람을 만나기 좋은 방향',
    luckyWhen: '어려운 말을 꺼낼 일은',
    label: '사람 관계',
    hook: '누구와 가까이 지내고, 누구와 거리를 둘지',
    icon: 'chat',
    question: '누구와의 관계가 고민인가요?',
    questionLead: '상대가 누구인지에 따라 오늘의 답이 달라져요.',
    options: [
      { key: 'work', label: '회사 사람이에요', line: '내가 고를 수 없는 관계라서, 얼마나 가까이 지낼지를 정하는 게 중요해요.' },
      { key: 'friend', label: '친구예요', line: '오래된 사이일수록 말 한마디가 크게 남아요.' },
      { key: 'family', label: '가족이에요', line: '쉽게 끊을 수 없는 사이라서 이기는 것보다 서로 덜 다치는 게 중요해요.' },
      { key: 'new', label: '새로 만난 사람이에요', line: '아직 거리가 정해지지 않은 사이예요. 처음 몇 번 만나는 동안 서로 편한 거리를 찾게 돼요.' },
    ],
    resultTitle: '사람 관계',
    basis: '대인운은 내 편이 되어 주는 사람과 부담을 주는 사람이 언제 늘어나는지 살펴봐요.',
  },
  {
    key: 'health',
    shortName: '건강',
    luckyWhere: '몸을 움직이기 좋은 방향',
    luckyWhen: '몸을 챙기는 일은',
    label: '건강과 컨디션',
    hook: '가장 먼저 챙겨야 할 생활 습관',
    icon: 'leaf',
    question: '요즘 건강은 어떤가요?',
    questionLead: '가장 불편한 부분에 맞춰 오늘 할 일을 알려 드려요.',
    options: [
      { key: 'tired', label: '기운이 없어요', line: '할 일은 많은데 쉴 시간이 부족한 상태예요.' },
      { key: 'sleep', label: '잠을 잘 못 자요', line: '생각이 계속 이어져 잠들기 어려울 수 있어요. 잠자리에 들기 전에는 휴대폰 화면을 일찍 꺼 두는 게 좋아요.' },
      { key: 'ache', label: '아픈 데가 있어요', line: '사주로는 병을 알 수 없어요. 아픈 곳은 병원에서 먼저 확인해 보세요.' },
      { key: 'keep', label: '그냥 관리하고 싶어요', line: '불편해지기 전에 생활 습관과 검진을 챙기는 게 좋아요.' },
    ],
    resultTitle: '몸과 컨디션',
    basis: '건강운은 몸에 힘이 붙는 때와 지치기 쉬운 때를 살펴봐요.',
  },
  {
    key: 'mind',
    shortName: '마음',
    luckyWhere: '마음이 놓이기 쉬운 방향',
    luckyWhen: '마음이 무거워지는 일은',
    label: '마음',
    hook: '지금 결정할지, 조금 더 기다릴지',
    icon: 'balloon',
    question: '마음에서 가장 힘든 부분은 무엇인가요?',
    questionLead: '무엇이 힘든지에 따라 마음을 다독이는 방법이 달라져요.',
    options: [
      { key: 'anxious', label: '불안해요', line: '아직 일어나지 않은 일을 미리 걱정하고 있을 수 있어요.' },
      { key: 'burnt', label: '지쳤어요', line: '쉬는 건 게으름이 아니라 다음을 위한 준비예요.' },
      { key: 'stuck', label: '결정을 못 하겠어요', line: '고르지 못하는 건 정보가 부족해서라기보다 놓치는 것이 보여서일 수 있어요.' },
      { key: 'lonely', label: '외로워요', line: '외로움은 사람이 없어서보다 털어놓을 곳이 없어서 커지기 쉬워요. 한 사람만 있어도 달라져요.' },
    ],
    resultTitle: '마음',
    basis: '마음운은 마음이 편해지는 때와 속마음을 꺼내기 좋은 때를 살펴봐요.',
  },
];

export function findConcern(key: ConcernKey): Concern {
  return CONCERNS.find((c) => c.key === key) ?? CONCERNS[0];
}
