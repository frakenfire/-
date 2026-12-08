import { DAY_MASTER_BY_INDEX } from '../data/dayMaster.ts';
import { findConcern, type ConcernKey } from '../data/concerns.ts';
import { TEN_GOD_TRAIT } from './tenGods.ts';
import { bandLabel, monthsAway, type Band, type TimingRead, type TimingSlot } from './timing.ts';
import { REFRESH_NOTE } from '../data/concernReadings.ts';
import { godLineOf } from '../data/concernGodOverride.ts';
import { CONCERN_TODAY, LUCK_NAME } from '../data/scoreWhyCopy.ts';
import { computeConcernScore, scoreVerdictLine, type ConcernScore } from './concernScore.ts';
import { withJosa } from './josa.ts';
import { NATAL_SHAPE, SHAPE_LABELS, type ShapeRow } from '../data/natalShape.ts';
import { composeTodayDecision } from './todayDecision.ts';
import { asDo, asDont } from './polite.ts';
import { feelingOf } from '../data/feeling.ts';
import { todayAskOf } from '../data/todayVerdict.ts';
import { verdictTwoOf } from '../data/verdictBySituation.ts';
import { CONCERN_NOW, NOW_HEAD } from '../data/concernNow.ts';
import { DECADE_AREAS, type DecadeAreas } from '../data/decadeAreas.ts';
import { STANCE_WORD, WHEN_ACT, type Stance } from '../data/decision.ts';
import { planOf } from '../data/situationPlan.ts';
import { NATAL_REASON } from '../data/natalReason.ts';
import { dayPillarOf, dayPillarKey } from '../data/dayPillar.ts';
import type { TodayDecision } from '../types/fortune.ts';
import { NEEDED_MONTH } from '../data/tenGodDay.ts';
import { needFit } from './dailySaju.ts';
import { GOD_GROUP_OF, analyzeSaju, tenGodOf, mainHiddenStem, hiddenStemsOf, type TenGod, type GodGroup } from './tenGods.ts';
import { ELEMENT_KO, STEMS, BRANCHES, type Element } from './saju.ts';
import {
  unseongOf, UNSEONG_KO, branchRelations, RELATION_KO, sinsalOf, SINSAL_KO, gongmangOf,
} from './sinsal.ts';
import { readNameSound, FLOW_KO } from './nameSound.ts';
import { computeFourPillars, type FourPillars } from './fourPillars.ts';
import { findZodiac } from '../data/zodiac.ts';
import { clashes } from '../data/situationClash.ts';


// 고민 하나에 대한 심층 답 — 결론, 시기, 근거, 할 일.
// 모든 문장은 규칙에서 나온다. 같은 생년월일과 같은 고민이면 언제 봐도 같은 답이다.

export type Verdict = 'now' | 'soon' | 'wait';

export type DeepRead = {
  /** 고른 상황. 쪽지 한 줄처럼 상황을 다시 봐야 하는 화면이 쓴다 */
  optionKey: string | null;
  verdict: Verdict;
  /** 명식에서 계산된 이 고민의 점수 — 날짜 seed 가 아니라 여덟 글자에서 나온다 */
  score: ConcernScore;
  /** 점수와 결론을 한 문장으로 묶은 줄 */
  scoreLine: string;
  /** 평생 안 바뀌는 바탕 — 나는 원래 어떤 사람인가 */
  shape: ShapeRow & { head: string; rows: { k: string; v: string }[] };
  /** 오늘 하루의 행동. 고른 주제에 일진을 대어 뽑는다 */
  /** 결과 맨 위 결론 - 오늘 전체 종합, 오늘 할 것과 까닭, 하지 말 것과 까닭 */
  todayDecision: TodayDecision;
  /** 오늘 십신 무리. 할 것과 미룰 것 위 설명을 고른다 */
  todayGroup: GodGroup;
  /** 결정 카드 — 지금 어느 상태이고, 뭘 하고 뭘 하지 말 것인가 */
  decision: { stance: Stance; stanceWord: string; verdict: string; dos: string[]; doWhys: string[]; donts: string[]; dontWhys: string[] };
  /** 왜 지금 이 고민이 커졌는지 — 십 년, 올해, 이번 달을 겹쳐 본다 */
  now: { head: string; situation: string; rows: { k: string; label: string; v: string }[] };
  headline: string;
  sub: string;
  situationLine: string;
  /** 시기 표 */
  when: { k: string; v: string; band?: string; bandKey?: Band; act?: string }[];
  /** 왜 그렇게 봤는지 */
  why: { k: string; v: string }[];
  /** 내 명식 여덟 글자 — 근거를 그대로 펼쳐 보인다 */
  chart: {
    pillars: { k: string; stem: string; branch: string; trait: string; me: boolean }[];
    dayMaster: string;
    elements: { el: string; pct: number; mine: boolean }[];
    strength: string;
    season: string;
    useful: string;
    /** 오늘 날이 속한 다섯 요소(나무, 불, 흙, 쇠, 물) */
    todayEl: string;
    /** 내 사주에 가장 모자란 요소 */
    usefulEl: string;
    /** 이 주제에서 실제로 본 자리 */
    focus: string;
    /** 타고난 별 — 조견표로 대조한 것만 */
    /** name 은 '도화살' 처럼 사람들이 검색하는 이름. 스레드에서 이 이름으로 묻는다 */
    sinsal: { k: string; at: string; v: string; name: string }[];
    /** 비어 있는 두 글자 */
    gongmang: string;
    /** 일주 예순 가지 중 내 것. 사주에서 '나' 를 가리키는 최소 단위다 */
    dayPillar: { name: string; nick: string; line: string; strong: string; watch: string } | null;
    /** 일간. 스레드에서 '난 을목이고 엄마 계수야' 처럼 자기소개로 쓴다 */
    ilgan: { name: string; gloss: string };
    /** 일간을 뺀 일곱 자리(본기 기준)에 십신 무리가 몇 번 나오는지. 0 이면 '무인성' 처럼 부른다 */
    groups: { name: string; v: string }[];
    /** 백호살, 괴강살처럼 일주 하나로 정해지는 살 */
    dayStars: { name: string; v: string }[];
  };
  /** 이름이 실어 나르는 기운. 이름을 안 넣었으면 null */
  name: {
    letters: { ch: string; el: string }[];
    flow: string;
    /** 이름의 기운이 내 명식에 어떻게 닿는가 */
    verdict: string;
    fills: boolean;
  } | null;
  /** 오늘 글자가 내 글자와 어떻게 만나는가 — 날마다 바뀌는 자리 */
  todayMeet: {
    pillar: string;
    step: string;
    stepLine: string;
    /** 원국 각 자리와의 관계 */
    rows: { k: string; rel: string; v: string }[];
    /** 아무 관계도 없을 때 쓸 한 줄 */
    quiet: string | null;
    /** 내일은 무엇이 달라지는가. 실제로 내일 일진을 계산해서 적는다 */
    nextDay: string;
  };
  actions: string[];
  caution: string;
  daeunLine: string;
  /** 지금 지나는 십 년을 체감되는 자리로 쪼갠 것 */
  decade: { span: string; head: string; rows: { k: string; v: string }[]; next: string | null } | null;
  /** 올해와 내년을 맞대 놓은 표 */
  yearCompare: { k: string; thisYear: string; nextYear: string }[];
  /** 두 해의 차이를 한 문장으로 */
  yearGap: string;
  /** 올해와 내년 점수. 내 사주 한눈에 카드가 '2027년 정미년' 줄로 쓴다 */
  years: { label: string; score: number }[];
  basis: string;
  /** 달마다 한 덩이씩 — 이번 달, 좋은 달, 피할 달 */
  slots: { k: string; label: string; band: string; bandKey: Band; outer: string; good: string; care: string }[];
  /** 열두 달 전부. 막대를 눌렀을 때 그 달의 풀이를 바로 펴 준다 */
  monthSlots: { label: string; month: number; band: string; bandKey: Band; outer: string; good: string; care: string }[];
  /** 올해와 내년 */
  yearLines: { k: string; label: string; band: string; bandKey: Band; v: string }[];
  /**
   * 네 가지 나 — 오늘의 나 · 가까운 미래의 나 · 먼 미래의 나 · 타고난 나.
   *
   * 오늘이 맨 앞이다. 이 앱은 매일 쪽지를 뽑는 앱인데, 화면은 올해와 십 년
   * 얘기로 가득 차 있고 '오늘 어떻게 하라는 건데' 에 답하는 자리가 없었다.
   *
   * 줄마다 기운 이름 대신 그 기운이 이 고민에서 무슨 일을 일으키는지를
   * 적는다(CONCERN_GOD 의 pull). '겨루는 기운' 이 아니라 '같은 자리를 두고
   * 겹치는 사람이 생기는' 이다. 그리고 타고난 나와 견줘 위인지 아래인지.
   */
  selves: { k: string; label: string; score: number; line: string; vs: string | null }[];
  /** 오늘 하나만 놓고 바로 하는 답. 덩이 제목이 이미 묻고 있어서 또 묻지 않는다 */
  todayAsk: { head: string; sum: string; band: Band };
  /** 올해·이번 달 판정. 큰 글씨가 오늘을 맡게 되면서 '언제' 칸으로 내려왔다 */
  whenVerdict: { head: string; sub: string };
  /** 이 답이 언제 다시 계산되는지 */
  refresh: string;
};


const ACTIONS: Record<ConcernKey, Record<Verdict, string[]>> = {
  work: {
    now: [
      '나를 보여줄 자료를 오늘 손봐요. 숫자로 설명할 수 있는 성과부터 적어요',
      '가고 싶은 곳 세 군데를 적고 아는 사람이 있는지 먼저 확인해요',
      '일을 옮긴다면 퇴사 날짜보다 다음 곳에서 일을 시작할 날짜를 먼저 받아둬요. 그래야 월급이 끊기는 달이 안 생겨요',
    ],
    soon: [
      '준비하는 일은 정해질 때까지 주변에 말하지 말아요. 소문이 먼저 나면 조건을 고르기 어려워져요',
      '면접에서 쓸 이야기 세 개를 미리 만들어둬요',
      '연봉 기준선을 숫자로 정해두면 흔들릴 일이 줄어요',
    ],
    wait: [
      '올해는 기록을 남기는 해로 써요. 한 일을 문서로 모아둬요',
      '자격증이나 공부처럼 내가 할 수 있는 일을 보여줄 근거를 하나 준비해요',
      '지금 회사에서 직접 결정할 수 있는 일을 하나 맡아요',
    ],
  },
  money: {
    now: [
      '들어오는 돈을 쓰기 전에 떼어서 따로 옮겨요',
      '미뤄둔 정산이나 받을 돈을 이번 달에 정리해요',
      '큰 지출은 이 달 안에 몰아서 끝내요',
    ],
    soon: [
      '지금은 고정비부터 줄여요. 늘리는 건 그다음이에요',
      '한 달 동안 쓴 돈을 전부 적어봐요. 불필요한 지출이 바로 보여요',
      '계약이나 서명은 점수가 높은 달로 미뤄요',
    ],
    wait: [
      '부업이나 새 투자는 미뤄요. 지금은 있는 돈을 지키는 편이 나아요',
      '빌려주는 돈은 만들지 말아요. 돌려받기 어려운 달이에요',
      '보험이나 구독처럼 조용히 나가는 걸 점검해요',
    ],
  },
  love: {
    now: [
      '아는 사람에게 소개를 부탁해요. 낯선 모임에 나가는 것보다 자연스럽게 이어지기 쉬워요',
      '먼저 연락해보세요. 지금은 먼저 말을 거는 편이 나아요',
      '만났을 때 다음 약속을 바로 잡아요',
    ],
    soon: [
      '답을 재촉하지 말아요. 중요한 얘기는 점수가 높은 달로 미뤄요',
      '일주일에 하루는 연애 말고 운동이나 취미에 써요',
      '연락은 짧은 안부 정도로만 이어가요',
    ],
    wait: [
      '관계에 대한 큰 결론은 미뤄둬요. 지금 정하면 나중에 후회하기 쉬워요',
      '운동이나 배우는 일을 하나 시작해요. 연애 말고도 마음 둘 곳이 생겨요',
      '끝난 사이라면 이번 달엔 연락하지 말아요',
    ],
  },
  people: {
    now: [
      '먼저 연락해요. 지금은 내가 먼저 관계를 시작하는 편이 나아요',
      '막힌 일은 이번 달에 아는 사람에게 도움을 청해요. 들어주는 사람이 많은 달이에요',
      '고마웠던 사람에게 짧은 인사나 작은 선물을 보내요. 오래 기억돼요',
    ],
    soon: [
      '오해가 있으면 지금 풀지 말고 사실만 정리해둬요',
      '모임에는 나가되 말을 줄여요. 내가 말하기보다 상대 얘기를 듣는 편이 나아요',
      '중요한 대화는 점수가 높은 달로 옮겨요',
    ],
    wait: [
      '새로운 사람을 더 만나기보다 지금 아는 사람 중 오래 볼 사람을 골라봐요',
      '부탁을 거절해도 되는 때예요. 다 들어주면 내 일이 밀려요',
      '단톡방이나 모임을 하나만 줄여도 저녁 시간이 생겨요',
    ],
  },
  health: {
    now: [
      '미뤄둔 검진을 이번 달에 잡아요',
      '운동을 시작하기 좋은 때예요. 하루 20분 걷기부터 꾸준히 이어가요',
      '자는 시간을 먼저 고정해요. 밥때와 운동 시간도 맞추기 쉬워져요',
    ],
    soon: [
      '운동량을 늘리지 말고 잠부터 채워요',
      '카페인을 한 잔 줄이고 물을 한 잔 늘려요',
      '무리한 일정은 점수가 높은 달로 미뤄요',
    ],
    wait: [
      '이 달에는 밤을 새우기보다 자정 전에 눕는 게 나아요. 다음 날 컨디션이 바로 떨어질 수 있어요',
      '아픈 데가 있으면 참지 말고 병원에 가요. 사주는 병을 못 봐요',
      '약속을 하나 줄이고 그 시간에 누워요',
    ],
  },
  mind: {
    now: [
      '하고 싶었던 말을 가까운 사람에게 한 번 꺼내봐요. 지금은 말하기 괜찮은 때예요',
      '요즘 마음을 하루 세 줄씩 적어요. 나중에 이 달과 비교해 볼 수 있어요',
      '미뤄둔 결정을 이번에 하나만 끝내요',
    ],
    soon: [
      '지금은 답을 정하지 말고 떠오르는 생각을 적어만 둬요',
      '생각이 많을 땐 20분쯤 걸어요. 머리가 조금 덜 복잡해질 수 있어요',
      '속마음은 믿는 사람 한 명한테만 말해요',
    ],
    wait: [
      '큰 결정은 미뤄요. 지금 내린 답은 나중에 바뀌기 쉬워요',
      '잘 자고 잘 먹는 것만 해도 이 달은 충분해요',
      '혼자 견디지 말아요. 힘들면 전문가를 찾아도 돼요',
    ],
  },
};

const CAUTION: Record<ConcernKey, string> = {
  work: '힘든 달에 급하게 퇴사하면 다음 직장을 조건도 안 보고 정하게 돼요. 그래서 사직서는 그 달을 넘긴 다음 달에 내도 늦지 않아요.',
  money: '버거운 달엔 큰 계약과 보증을 피해요. 한 달만 미뤄도 조건을 다시 따져볼 수 있어요.',
  love: '버거운 달엔 말이 세게 나가요. 중요한 얘기는 그 달을 넘겨요.',
  people: '버거운 달엔 오해가 잘 생겨요. 말보다 글로 남기면 덜 꼬여요.',
  health: '버거운 달에는 무리하면 컨디션이 바로 떨어질 수 있어요. 일정을 미리 줄여두면 좋아요.',
  mind: '버거운 달엔 혼자 결론 내지 말아요. 하루만 자고 다시 봐요.',
};


/**
 * 고른 상황에서 '큰 한 걸음' 이 무엇인가. 판정 한 줄이 이걸 목적어로 쓴다.
 * '새로 벌이면 손해예요' 처럼 무엇을 벌이는지 없는 판정은 판정이 아니다(사장님 지적).
 */
const BIG_MOVE: Record<ConcernKey, Record<string, string>> = {
  work: { stay: '이직 지원서와 퇴사 통보', rest: '입사 지원서', start: '입사 지원서', own: '가게 계약과 장비 결제' },
  money: { save: '적금 해지와 새 투자', leak: '새 구독과 할부 결제', big: '100만 원 넘는 결제', invest: '새로 넣는 투자금' },
  love: { alone: '소개팅과 새 만남 약속', some: '고백', couple: '결혼이나 동거 같은 큰 약속', past: '다시 연락하는 것', wedding: '예식장 계약과 날짜 확정', married: '이사나 큰 지출 같은 집안의 큰 결정' },
  people: { work: '동료와 따지는 대화', friend: '오래된 서운함을 꺼내는 대화', family: '집안 돈 문제를 정하는 대화', new: '돈이나 일을 같이 섞는 약속' },
  health: { tired: '운동량 늘리기', sleep: '수면 습관을 한꺼번에 바꾸기', ache: '아픈 부위를 쓰는 운동', keep: '새 운동 등록' },
  mind: { anxious: '이직이나 이사 같은 결정', burnt: '새로 일을 맡는 것', stuck: '두 선택지 중 최종 선택', lonely: '새 모임 가입' },
};

// 일간 이름과 뜻. 갑목은 큰 나무, 계수는 비와 이슬처럼 명리에서 흔히 쓰는 그림이다.
// 올해와 내년 줄에서 '~과 관련된 결정' 앞에 쓰는 주제 이름
const YEAR_TOPIC: Record<ConcernKey, string> = { work: '일', money: '돈', love: '연애', people: '인간관계', health: '건강', mind: '마음' };
const ELEMENT_SHORT: Record<Element, string> = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
const ILGAN_GLOSS = ['큰 나무', '풀과 꽃', '태양', '촛불', '큰 산', '논밭', '바위와 쇠', '보석', '큰 강과 바다', '비와 이슬'];
// 십신 무리 이름과, 없을 때('무인성')와 많을 때 오늘 바로 쓰는 한 줄
const GROUP_NAME: Record<GodGroup, string> = { self: '비겁', output: '식상', wealth: '재성', authority: '관성', support: '인성' };
const GROUP_READ: Record<GodGroup, { none: string; many: string }> = {
  // 첫 문장이 이름의 뜻을 푼다(무인성만 보고는 무슨 말인지 모른다, 점검 2026-11-18).
  self: {
    none: '나와 같은 편이 되어 주는 기운(비겁)이 없어요. 남에게 맞추느라 내 것을 잘 챙기지 못하기 쉬우니, 원하는 것이 있다면 먼저 말해 보세요.',
    many: '나와 같은 편이 되어 주는 기운(비겁)이 많아요. 내 방식대로 하려는 고집이 센 편이라, 함께하는 일은 누가 무엇을 맡을지부터 정해 두는 게 좋아요.',
  },
  output: {
    none: '말과 표현을 맡는 기운(식상)이 없어요. 생각은 많은데 겉으로 잘 꺼내지 않는 편이라, 떠오른 생각은 그날 바로 적어 두거나 말해 보세요.',
    many: '말과 표현을 맡는 기운(식상)이 많아요. 말과 아이디어가 넘치는 편이라, 중요한 이야기는 하루쯤 생각해 본 뒤에 꺼내는 게 좋아요.',
  },
  wealth: {
    none: '돈과 실속을 맡는 기운(재성)이 없어요. 돈 계산보다 사람을 먼저 보는 편이라, 저축은 자동이체로 정해 두는 게 좋아요.',
    many: '돈과 실속을 맡는 기운(재성)이 많아요. 여러 일을 한꺼번에 벌이면 몸이 먼저 지치기 쉬우니, 하나씩 끝내 보세요.',
  },
  authority: {
    none: '책임과 규칙을 맡는 기운(관성)이 없어요. 남이 정한 틀을 답답해하는 편이라, 마감과 약속은 내가 먼저 정해 두는 게 좋아요.',
    many: '책임과 규칙을 맡는 기운(관성)이 많아요. 남의 기대에 맞추다 지치기 쉬우니, 어려운 부탁은 그날 바로 정중하게 거절해 보세요.',
  },
  support: {
    none: '나를 받쳐 주는 도움과 배움의 기운(인성)이 없어요. 도움을 청하는 게 서툰 편이라, 막힐 때 물어볼 사람을 한 명 정해 두면 좋아요.',
    many: '나를 받쳐 주는 도움과 배움의 기운(인성)이 많아요. 생각과 걱정이 많아 시작이 늦어지기 쉬우니, 다 알아보기 전에 작게 먼저 시작해 보세요.',
  },
};
// 일주 하나로 정해지는 살. 백호는 갑진 을미 병술 정축 무진 임술 계축, 괴강은 경진 경술 임진 임술 무술(조견표).
const BAEKHO = { name: '백호살', v: '한번 마음먹으면 끝까지 밀어붙이는 편이에요. 급한 마음이 들수록 운전이나 칼을 쓰는 일, 큰돈이 드는 일은 한 번 더 확인해 보세요.' };
const GOEGANG = { name: '괴강살', v: '기운이 세고 결단이 빠른 편이에요. 주변 사람이 내 속도를 따라오기 어려워하면 이유를 한 번 더 설명해 주는 게 좋아요.' };
const DAY_STARS: Record<string, { name: string; v: string }[]> = {
  갑진: [BAEKHO], 을미: [BAEKHO], 병술: [BAEKHO], 정축: [BAEKHO], 무진: [BAEKHO], 계축: [BAEKHO],
  임술: [BAEKHO, GOEGANG], 경진: [GOEGANG], 경술: [GOEGANG], 임진: [GOEGANG], 무술: [GOEGANG],
};

export function bigMoveOf(concern: ConcernKey, optionKey: string | null): string {
  const t = BIG_MOVE[concern];
  return (optionKey && t[optionKey]) || Object.values(t)[0];
}

/**
 * 이번 달 판정 한 줄. 점수와 달 이름과 무엇을 하라는지를 박는다.
 * '크게 좋지도 나쁘지도 않아요' 는 판정이 아니다. 보통 점수대도 뭘 하라고 말한다.
 */
export function stanceLead(stance: Stance, timing: TimingRead, move: string): string {
  const m = timing.thisMonth;
  const best = timing.bestMonth;
  const later = best.label !== m.label;
  // 행동만 말하면 왜 그 달인지가 빠진다. 열두 달 안에서 이 달이 어디쯤인지를 이유로 붙인다.
  const goodCount = timing.months.filter((x) => x.band === 'good').length;
  const bestWhy = `${best.label}이 ${best.score}점으로 앞으로 열두 달 중 가장 높아요.`;
  switch (stance) {
    case 'run':
      return `이번 달은 ${m.score}점이라 ${withJosa(move, '을를')} 해도 되는 달이에요. 앞으로 열두 달 중 이만한 달이 ${goodCount}번뿐이라 ${m.label} 안에 하는 게 좋아요.`;
    case 'prep':
      return `이번 달은 ${m.score}점이라 ${withJosa(move, '은는')} 아직 일러요. ${bestWhy} 그때 바로 할 수 있게 이번 달엔 준비만 해두면 돼요.`;
    case 'hold':
      return later
        ? `이번 달은 ${m.score}점이라 ${withJosa(move, '은는')} 이번 달보다 ${best.label}에 하는 게 나아요. ${bestWhy} 같은 일도 그달에 하면 결과가 달라요.`
        : `이번 달은 ${m.score}점이라 ${withJosa(move, '은는')} 이번 달엔 쉬어 가는 게 나아요. 다음 달 점수가 나오면 그때 다시 정해도 늦지 않아요.`;
    default:
      return later
        ? `이번 달은 ${m.score}점이라 ${withJosa(move, '은는')} ${best.label}에 해도 늦지 않아요. ${bestWhy} 그래서 이번 달은 아래 할 일만 해두면 돼요.`
        // 이번 달이 열두 달 중 가장 높은데 '다음 달 점수를 보고' 라고 하면 앞뒤가 안 맞는다
        : `이번 달은 ${m.score}점으로 앞으로 열두 달 중 가장 높아요. 다만 ${withJosa(move, '은는')} 한 번에 정하기보다 아래 할 일을 먼저 해두고 이번 달 말에 정해도 늦지 않아요.`;
  }
}

/**
 * 오늘 해보면 좋은 것과 미뤄두면 좋은 것을 뽑을 십신 다섯. 모두 오늘 날의 사주에서 나온다.
 * 오늘 천간 십신 → 같은 무리의 짝 → 오늘 지지 속 글자들의 십신(무거운 것부터) → 그 짝.
 * 다섯이 안 되면 나머지 십신으로 채운다(하루가 같은 무리에 몰린 날).
 * 하나씩만 두니 너무 적다는 말을 들었다(2026-10-12, 사장님: 다섯 개씩).
 */
function todayGodsOf(myDayStem: number, dayGod: TenGod, branch: number): TenGod[] {
  const all = Object.keys(GOD_GROUP_OF) as TenGod[];
  const mate = (g: TenGod) => all.filter((x) => x !== g && GOD_GROUP_OF[x] === GOD_GROUP_OF[g]);
  const hidden = [...hiddenStemsOf(branch)].sort((x, y) => y.weight - x.weight).map((h) => tenGodOf(myDayStem, h.stem) as TenGod);
  const order = [dayGod, ...mate(dayGod), ...hidden, ...hidden.flatMap(mate), ...all];
  return [...new Set(order)].slice(0, 5);
}

export function buildDeepRead(
  pillars: FourPillars,
  timing: TimingRead,
  concernKey: ConcernKey,
  optionKey: string | null,
  dateKey: string,
  userName?: string | null,
): DeepRead {
  const concern = findConcern(concernKey);
  // 고민 x 십신 풀이. 고른 상황과 부딪히는 칸은 덮어서 가져온다.
  const G = (god: TenGod) => godLineOf(concernKey, optionKey, god);
  const dm = DAY_MASTER_BY_INDEX[pillars.dayStem];
  const away = monthsAway(timing.bestMonth, timing.months);

  const score = computeConcernScore(pillars, timing, dateKey);

  // 결론과 점수가 따로 놀면 둘 다 못 믿을 말이 된다.
  // 62점인데 '지금 움직여도 돼요' 가 뜨면 그 화면은 그걸로 끝이다.
  // 그래서 '지금' 은 이번 달이 열려 있고 총점도 받쳐줄 때만 쓴다.
  let verdict: Verdict;
  if (timing.thisMonth.band === 'good' && score.total >= 74) verdict = 'now';
  // away 가 0 이면 가장 좋은 달이 이번 달이다. '곧 와요' 라고 할 수 없고
  // stance 쪽도 away > 0 일 때만 '지금 준비하기' 로 간다. 조건을 맞춘다.
  else if (timing.bestMonth.band === 'good' && away >= 1 && away <= 3) verdict = 'soon';
  else verdict = 'wait';

  const option = concern.options.find((o) => o.key === optionKey) ?? null;
  // 맨 위 쪽지 카드 두 줄. 고른 상황까지 보고 고른다. 전에는 고민만 봐서
  // '지금은 쉬는 중이에요' 를 고른 사람에게 '자리를 지키는 해예요' 가 나갔다.
  const verdictTwo = verdictTwoOf(concernKey, optionKey, verdict);

  const shapeRow = NATAL_SHAPE[concernKey][GOD_GROUP_OF[score.natalTopGod]];
  const lab = SHAPE_LABELS[concernKey];
  // 지금 어느 상태인가. 이번 달 판정과 가장 좋은 달까지의 거리로 정한다.
  // verdict 와 같은 재료를 쓰되 네 갈래로 나눠야 '실행' 과 '유지' 가 안 섞인다.
  let stance: Stance;
  if (timing.thisMonth.band === 'good' && score.total >= 74) stance = 'run';
  else if (timing.thisMonth.band === 'hard') stance = 'hold';
  else if (timing.bestMonth.band === 'good' && away > 0 && away <= 3) stance = 'prep';
  else stance = 'keep';

  // 결정 카드는 판정과 상황을 둘 다 본다. 판정은 '지금 움직일 때인가' 만
  // 말하고, 무엇을 할지는 고른 상황이 말한다. 전에는 판정만 봐서 '일과 이직'
  // 을 고른 네 사람이 상황과 무관하게 같은 할 일을 받았다.
  const plan = planOf(concernKey, optionKey);
  const decision = {
    stance,
    stanceWord: STANCE_WORD[stance],
    // 판정(이번 달) + 할 일(고른 상황) 뒤에 '왜 나한테 그런가' 를 붙인다.
    // 앞의 두 줄은 내가 입력한 것에서만 나와서, 생년월일이 다른 사람도
    // 글자 하나까지 같은 답을 받고 있었다. 이 줄이 여덟 글자를 본다.
    verdict: `${stanceLead(stance, timing, bigMoveOf(concernKey, optionKey))} ${plan.focus} ${NATAL_REASON[concernKey][GOD_GROUP_OF[score.natalTopGod]]}`,
    dos: [...plan.dos],
    doWhys: [...plan.doWhys],
    donts: [...plan.donts],
    dontWhys: [...plan.dontWhys],
  };


  // 지금 이 고민이 왜 커졌는지. 십 년이 배경을 깔고, 올해가 방향을 정하고,
  // 이번 달이 눈앞에 밀어놓는다. 세 칸을 따로 두면 사용자가 제 상황을 짚어 읽는다.
  const nowRows = [
    timing.daeunSlot
      ? {
          k: '지금 지나는 십 년',
          label: timing.daeun.current ? `${timing.daeun.current.startAge}세부터` : '',
          v: CONCERN_NOW[concernKey][timing.daeunSlot.tenGod].decade,
        }
      : null,
    {
      k: '올해',
      label: timing.years[0].label,
      v: CONCERN_NOW[concernKey][timing.years[0].tenGod].year,
    },
    {
      k: '이번 달',
      label: timing.thisMonth.label,
      v: CONCERN_NOW[concernKey][timing.thisMonth.tenGod].month,
    },
  ].filter((r): r is { k: string; label: string; v: string } => r !== null)
    // 고른 상황에 없는 자리를 말하는 줄은 뺀다(쉬는 사람에게 '팀장에게', 혼자인 사람에게 '데이트 약속', 12-02)
    .filter((r) => !clashes(concernKey, optionKey, r.v));

  const now = {
    head: NOW_HEAD[concernKey],
    situation: option?.line ?? '',
    rows: nowRows,
  };

  const shape = {
    ...shapeRow,
    head: lab.head,
    rows: [
      { k: lab.inflow, v: shapeRow.inflow },
      { k: lab.grow, v: shapeRow.grow },
      { k: lab.rise, v: shapeRow.rise },
      { k: lab.leak, v: shapeRow.leak },
      { k: lab.trap, v: shapeRow.trap },
    ],
  };

  const act = WHEN_ACT[concernKey];
  const when: { k: string; v: string; band?: string; bandKey?: Band; act?: string }[] = [
    {
      k: '이번 달',
      v: timing.thisMonth.label,
      band: bandLabel(timing.thisMonth),
      bandKey: timing.thisMonth.band,
      // 맨 위 카드에서 내려온 줄. 이번 달 글자를 보는 말이라 여기가 제자리다.
      act: G(timing.thisMonth.tenGod).decide,
    },
    {
      k: '가장 좋은 때',
      v: away === 0
        ? `${timing.bestMonth.label}, 바로 이번 달이에요`
        : away === 1
          ? `${timing.bestMonth.label}, 다음 달이에요`
          : `${timing.bestMonth.label}, ${away}달 뒤`,
      band: bandLabel(timing.bestMonth),
      bandKey: timing.bestMonth.band,
      act: act.best,
    },
    {
      k: '피할 때',
      v: `${timing.hardMonth.label}`,
      band: bandLabel(timing.hardMonth),
      bandKey: timing.hardMonth.band,
      act: act.hard,
    },
    {
      k: '좋은 해',
      v: `${timing.bestYear.label}`,
      band: bandLabel(timing.bestYear),
      bandKey: timing.bestYear.band,
      act: act.year,
    },
  ];

  const [cy, cm, cd] = dateKey.split('-').map((n) => Number.parseInt(n, 10));
  const todayPillar = computeFourPillars({ year: cy, month: cm, day: cd, hour: 12 }).day;
  const todayGod = tenGodOf(pillars.dayStem, todayPillar.stem) as TenGod;

  // 근거 줄은 이름만 대면 아무 뜻이 없다. 이름 옆에 그게 무슨 뜻인지 한 문장을 붙인다.
  //
  // 시기가 달라도 십성이 같으면 읽는 말도 같다. 줄을 따로 세우면 같은 문장이 두 번
  // 나가므로, 같은 기운이 겹친 층은 한 줄로 묶는다. 겹쳤다는 것 자체가 정보다.
  const layers: { k: string; god: TenGod | null }[] = [
    { k: '십 년', god: timing.daeunSlot ? timing.daeunSlot.tenGod : null },
    { k: '올해', god: timing.years[0].tenGod },
    { k: '이번 달', god: timing.thisMonth.tenGod },
    // 오늘 층은 '오늘 글자와 내 글자' 카드가 통째로 맡는다. 여기 또 넣으면
    // 같은 pull 이 한 화면에 두 번 나온다.

  ];
  const grouped = new Map<TenGod, string[]>();
  for (const l of layers) {
    if (!l.god) continue;
    grouped.set(l.god, [...(grouped.get(l.god) ?? []), l.k]);
  }
  const why: { k: string; v: string }[] = [
    // tagline 은 명식 카드의 '나를 뜻하는 글자' 줄이 이미 쓴다. 여기서 또 쓰면
    // 같은 문장이 한 화면에 두 번 나온다. 이 줄은 '왜 이렇게 봤나' 자리이므로
    // 그 성격이 어디서 드러나는지(shines)를 적는다.
    { k: '나의 성향', v: `${dm.name}이에요. ${dm.shines.replace(/\.?$/, '.')}` },
    ...[...grouped.entries()].map(([god, ks]) => ({
      k: ks.join(', '),
      v:
        ks.length > 1
          // 여기가 pull 의 집이다. 다른 자리에서 pull 을 또 쓰면 한 화면에
          // 같은 문장이 두 번 나온다. 층마다 말하는 자리는 하나씩만 둔다.
          //   십 년 → 십 년 카드 · 올해 → 올해내년 줄 · 이번 달 → 열두 달 차트
          //   오늘 → 오늘 글자 카드 · 왜 그렇게 읽었나 → 이 줄
          ? `${G(god).pull} 때예요. 같은 뜻의 시기가 겹쳐 있어서 이 특징이 더 뚜렷해요.`
          : `${G(god).pull} 때예요.`,
    })),
    ...(timing.daeunSlot
      ? []
      : [{ k: '대운', v: '아직 첫 대운이 시작되기 전이라 타고난 사주의 성향이 그대로 드러나요.' }]),
  ];

  // 명식을 그대로 펼친다. 용어가 나오면 바로 옆에 뜻을 붙인다.
  const prof = analyzeSaju(pillars);
  const chartPillars = [
    { k: '태어난 해', p: pillars.year, me: false },
    { k: '태어난 달', p: pillars.month, me: false },
    { k: '태어난 날', p: pillars.day, me: true },
    ...(pillars.hour ? [{ k: '태어난 시각', p: pillars.hour, me: false }] : []),
  ].map(({ k, p, me }) => ({
    k,
    stem: STEMS[p.stem].kor,
    branch: BRANCHES[p.branch].kor,
    trait: TEN_GOD_TRAIT[tenGodOf(pillars.dayStem, mainHiddenStem(p.branch)) as TenGod],
    me,
  }));

  const myEl = pillars.dayMaster.el;
  const elements = (Object.keys(prof.balance) as Element[]).map((el) => ({
    el: ELEMENT_KO[el],
    pct: Math.round(prof.balance[el] * 100),
    mine: el === myEl,
  }));

  // 이 주제에서 실제로 본 자리 — 원국 여덟 글자 중 몇 개가 그 자리인지 센다.
  // '~을 중심으로 봐요' 처럼 앱이 계산법을 설명하는 말은 뺐다(COPY_STUDY_v7 ⑩). 사주에서 본 사실만 말한다.
  const focusCount = prof.gods.filter((g) => timing.favor.good.includes(GOD_GROUP_OF[g.god])).length;
  const luckName = withJosa(LUCK_NAME[concernKey], '과와');
  const focus =
    focusCount > 0
      ? `내 사주에는 ${luckName} 관련된 기운이 ${focusCount >= 3 ? '여러 곳에서' : '조금'} 보여요.`
      : `내 사주에는 ${luckName} 관련된 기운이 따로 보이지 않아서, 올해나 이번 달에 그런 일이 생기면 더 크게 느껴질 수 있어요.`;


  // 조견표로 대조만 하는 것들. 해석을 고르지 않으니 누가 계산해도 같다.
  const stars = sinsalOf(pillars).map((x) => ({
    k: SINSAL_KO[x.key].word,
    name: ({ 천을귀인: '천을귀인', 문창귀인: '문창귀인', 도화: '도화살', 역마: '역마살', 화개: '화개살' } as const)[x.key],
    at: x.at,
    v: SINSAL_KO[x.key].line,
  }));
  const [g1, g2] = gongmangOf(pillars.day.ganzhi);
  // 전에는 '오와 미가 비어 있어요' 라고 적었다. 오·미 는 지지 이름이라
  // 읽는 사람은 그게 언제 오는 해인지 알 길이 없다. 지지 차례와 띠 차례가
  // 같으니 띠 이름으로 적는다. 달은 뺐다 - 띠로는 달을 가리킬 수 없다.
  const gongmangZodiac = (b: number) => findZodiac(BRANCHES[b].animal)?.label ?? BRANCHES[b].kor;
  const gongmang = `${gongmangZodiac(g1)} 해와 ${gongmangZodiac(g2)} 해는 공들인 만큼 결과가 남지 않기 쉬운 해예요. 그런 해에는 큰돈이 드는 계약을 서두르기보다 충분히 살펴본 뒤에 정하는 게 좋아요.`;

  const myElKo = ELEMENT_KO[myEl];
  const chart = {
    pillars: chartPillars,
    dayMaster: `나를 나타내는 기운은 ${myElKo}${withJosa(myElKo, '이가').endsWith('이') ? '이에요' : '예요'}. ${dm.nature.split(/(?<=[.])\s+/)[0]}`,
    elements,
    strength:
      prof.strength === 'strong'
        ? '스스로 주도하려는 성향이 강한 편이에요. 그래서 일정과 순서를 직접 정할 때 편하고, 단체 대화방에서 의견이 너무 많이 오가면 답답하게 느끼기 쉬워요.'
        : '주변의 도움을 받을 때 강점을 더 잘 살리는 편이에요. 혼자 밀어붙이기보다 배우고 도움을 받을 때 결과가 좋아요.',
    season: prof.hasSeasonalSupport
      ? '태어난 계절의 기운이 나와 잘 맞아서 힘든 시기도 비교적 잘 견디는 편이에요.'
      : '태어난 계절의 기운이 나를 직접 돕지는 않아요. 그래서 무엇을 하느냐만큼 이사나 계약 날짜를 언제로 잡느냐도 중요해요.',
    todayEl: ELEMENT_KO[STEMS[todayPillar.stem].el],
    usefulEl: ELEMENT_KO[prof.usefulElement],
    useful: `사주에서 균형을 맞추는 데 가장 필요한 기운이라, ${ELEMENT_KO[prof.usefulElement]} 기운이 강한 해와 달에는 막혀 있던 일이 한결 수월하게 풀릴 수 있어요.`,
    focus,
    sinsal: stars,
    ilgan: { name: STEMS[pillars.dayStem].kor + ELEMENT_SHORT[myEl], gloss: ILGAN_GLOSS[pillars.dayStem] },
    // 일곱 자리 중 0 이면 '무인성', 3 이상이면 '인성 많음'. 고른 무리는 싣지 않는다.
    groups: (['self', 'output', 'wealth', 'authority', 'support'] as GodGroup[]).flatMap((g) => {
      const n = Math.round(prof.groupWeights[g] * prof.gods.length);
      return n === 0 ? [{ name: `무${GROUP_NAME[g]}`, v: GROUP_READ[g].none }]
        : n >= 3 ? [{ name: `${GROUP_NAME[g]} 많음`, v: GROUP_READ[g].many }] : [];
    }),
    dayStars: DAY_STARS[STEMS[pillars.day.stem].kor + BRANCHES[pillars.day.branch].kor] ?? [],
    gongmang,
    dayPillar: (() => {
      const read = dayPillarOf(pillars.day.stem, pillars.day.branch);
      if (!read) return null;
      return { name: dayPillarKey(pillars.day.stem, pillars.day.branch) + '일주', ...read };
    })(),
  };

  // 이름도 계산에 들어간다. 한글 소리를 다섯 기운으로 갈라, 그 기운이 명식에서
  // 모자란 자리를 채우는지 본다. 한자를 안 받으므로 획수는 세지 않는다.
  const sound = userName ? readNameSound(userName) : null;
  const nameRead = sound
    ? (() => {
        // 실린 기운과 배열을 따로 말하면 '되돌려줘요' 뒤에 '실어 나르지 않아요' 가
        // 붙는다. 한 문장으로 묶어야 앞뒤가 안 어긋난다.
        const fills = sound.elements.includes(prof.usefulElement);
        const smooth = sound.flow === 'smooth';
        const blocked = sound.flow === 'blocked';
        const need = ELEMENT_KO[prof.usefulElement];
        let verdict: string;
        if (fills && smooth) {
          verdict = `이름 소리에 ${need} 기운이 담겨 있고 소리도 자연스럽게 이어져요. 사주에 부족한 기운을 이름이 잘 보완해 줘요.`;
        } else if (fills && blocked) {
          verdict = `이름 소리에 ${need} 기운이 담겨 있어요. 다만 소리끼리 부딪히는 편이라 부족한 기운을 크게 보완하지는 못해요.`;
        } else if (fills) {
          verdict = `이름 소리에 ${need} 기운이 담겨 있어요. 잘 이어지는 소리와 부딪히는 소리가 함께 있어서 전체적으로는 무난한 편이에요.`;
        } else if (smooth) {
          verdict = `이름 소리는 자연스럽게 이어져요. 다만 사주에 부족한 ${need} 기운이 이름에는 없어서 그 부분을 보완해 주지는 못해요.`;
        } else {
          verdict = `이름에는 ${ELEMENT_KO[sound.lead]} 기운의 소리가 가장 많아서 사주에 부족한 ${need} 기운과는 달라요. 그래서 이름보다는 언제 무엇을 하느냐가 더 중요해요.`;
        }
        return {
          letters: sound.letters.map((l) => ({ ch: l.ch, el: ELEMENT_KO[l.el] })),
          flow: FLOW_KO[sound.flow],
          verdict,
          fills,
        };
      })()
    : null;

  // 오늘 글자가 내 글자와 어떻게 만나는가. 매일 바뀌는 자리라 다시 볼 이유가 된다.
  const meetSpots: { k: string; b: number }[] = [
    { k: '태어난 해와 오늘', b: pillars.year.branch },
    { k: '태어난 달과 오늘', b: pillars.month.branch },
    { k: '태어난 날과 오늘', b: pillars.day.branch },
    ...(pillars.hour ? [{ k: '태어난 시각과 오늘', b: pillars.hour.branch }] : []),
  ];
  // 한 자리에 관계가 여럿 걸릴 수 있다. 인신(寅申)은 충이면서 형이라 같은 자리가
  // 두 번 잡힌다. 줄을 따로 세우면 '태어난 달과 부딪혀요' 밑에 '태어난 달과
  // 어긋나요' 가 또 붙어 화면에 같은 자리가 쌓인다. 한 자리는 한 줄로 묶는다.
  const meetRows: { k: string; rel: string; v: string }[] = [];
  for (const spot of meetSpots) {
    const rels = branchRelations(todayPillar.branch, spot.b);
    if (rels.length === 0) continue;
    meetRows.push({
      k: spot.k,
      rel: rels.map((r) => RELATION_KO[r].word).join(', '),
      v: rels.map((r) => RELATION_KO[r].line).join(' '),
    });
  }
  // 내일 한 줄.
  //
  // 왜 넣나: 이 앱의 답은 실제로 매일 바뀐다 (일진이 점수의 10% 고, 오늘 층이
  // 따로 읽힌다). 그런데 그 사실을 아무 데서도 말하지 않아서, 한 번 보고 끝내는
  // 화면이 됐다. 다시 올 이유를 만들어야 한다.
  //
  // 무엇을 넣지 않나: '내일 대박' 같은 미끼는 안 쓴다. 지어낸 기대를 걸면
  // 다음 날 한 번 속고 다시는 안 온다. 내일 일진을 실제로 계산해서, 오늘과
  // 무엇이 달라지는지만 적는다. 틀릴 수 없는 말이다.
  const tomorrow = new Date(Date.UTC(cy, cm - 1, cd) + 86400000);
  const tomorrowPillar = computeFourPillars({
    year: tomorrow.getUTCFullYear(),
    month: tomorrow.getUTCMonth() + 1,
    day: tomorrow.getUTCDate(),
    hour: 12,
  }).day;
  const tomorrowGod = tenGodOf(pillars.dayStem, tomorrowPillar.stem) as TenGod;
  const tomorrowRels = meetSpots.flatMap((spot) =>
    branchRelations(tomorrowPillar.branch, spot.b).length > 0 ? [spot.k] : [],
  );
  const nextDay =
    tomorrowGod === todayGod && tomorrowRels.length === meetRows.length
      ? '내일도 오늘과 비슷하게 흘러가요.'
      : tomorrowGod === todayGod
        ? '내일은 오늘과 비슷하지만 다른 일이 하나 끼어들어요.'
        : GOD_GROUP_OF[tomorrowGod] === GOD_GROUP_OF[todayGod]
          ? CONCERN_TODAY[concernKey][GOD_GROUP_OF[tomorrowGod]].head.replace(/^오늘은/, '내일도')
          : `${CONCERN_TODAY[concernKey][GOD_GROUP_OF[tomorrowGod]].head.replace(/^오늘은/, '내일은')}`;

  const todayStep = unseongOf(pillars.dayStem, todayPillar.branch);
  // 네 가지 나. 다섯 칸을 사람이 자기를 생각하는 말로 다시 묶는다.
  // 가까운 미래는 올해와 이번 달을 반씩 섞는다 - 둘 다 몫이 20 으로 같아서
  // 한쪽만 고르면 나머지 하나를 버리게 된다. 섞은 값이라고 화면에 적는다.
  const partOf = (k: string) => score.parts.find((x) => x.k === k)!;
  const natal = partOf('타고난 성향');
  const thisYear = partOf('올해');
  const thisMonthPart = partOf('이번 달');
  const todayPart = partOf('오늘');
  const daeunPart = partOf('지금의 대운');
  const near = Math.round((thisYear.score + thisMonthPart.score) / 2);
  // 평소(타고난 점수)와 견줘 어느 쪽인가. 5점 안쪽이면 비슷한 것으로 본다.
  //
  // '타고난 73점과 비슷해요' 로 끝내면 두 번 막힌다. 타고난 점수가 뭔지
  // 모르고, 비슷하면 뭘 하라는 건지도 모른다. '평소' 라고 부르고, 그래서
  // 오늘 어떻게 하라는지까지 붙인다.
  // 네 줄 중 셋이 이 말을 쓴다. 뒷문장을 한 벌로 두면 '평소와 비슷해요.
  // 하던 만큼만 하면 돼요.' 가 한 화면에 두 번 그대로 나온다. 실제로 열두
  // 화면에서 그러고 있었다. 줄마다 가리키는 기간이 다르니 뒷문장도 그
  // 기간으로 말한다. 그러면 안 겹치고, 무엇을 언제 하라는지도 분명해진다.
  // 점수만 말하고 '하던 만큼만 하면 돼요' 로 끝내면 판정이 없다. 기간마다
  // 실제 할 일 하나(고른 상황의 할 것/하지 말 것, 십 년 숙제)를 박는다.
  const areas: DecadeAreas | null = timing.daeunSlot ? DECADE_AREAS[timing.daeunSlot.tenGod] : null;
  const bestLater = timing.bestMonth.label !== timing.thisMonth.label;
  const SPAN = {
    today: {
      same: `오늘은 ${asDo(plan.dos[0])} ${withJosa(bigMoveOf(concernKey, optionKey), '은는')} 점수가 더 높은 날로 미뤄두는 게 나아요.`,
      up: `오늘은 ${asDo(plan.dos[0])}`,
      down: `오늘은 ${asDont(plan.donts[0])}`,
    },
    near: {
      same: bestLater
        ? `이번 달은 ${asDo(plan.dos[1])} 결정은 ${timing.bestMonth.label}에 해도 늦지 않아요.`
        : `이번 달은 ${asDo(plan.dos[1])}`,
      up: `이번 달 안에 ${asDo(plan.dos[1])}`,
      // dos/donts 는 '~하기' 로 끝나는 목록이다. 동사를 그대로 붙이면 '안 하기 하지 마세요',
      // '모아두기예요' 가 된다. polite.ts 가 '~는 게 좋아요', '~는 건 피하는 게 나아요' 로 바꾼다.
      down: bestLater
        ? `이번 달은 ${asDont(plan.donts[1])} 결정은 ${timing.bestMonth.label}에 해도 늦지 않아요.`
        : `이번 달은 ${asDont(plan.donts[1])}`,
    },
    far: {
      same: areas ? areas.task : '이번 대운은 점수 차이가 작아서 올해와 이번 달 점수를 보고 정해도 괜찮아요.',
      up: areas ? areas.task : '이번 대운 동안에는 하고 싶던 일을 꾸준히 밀고 나가도 좋아요.',
      down: areas ? areas.task : `이번 대운에는 ${withJosa(bigMoveOf(concernKey, optionKey), '을를')} 한 해에 하나씩만 하는 게 좋아요.`,
    },
  } as const;
  const vsNatal = (n: number, span: keyof typeof SPAN): string | null => {
    const gap = n - natal.score;
    const w = SPAN[span];
    if (Math.abs(gap) <= 5) return `평소와 비슷한 ${n}점이에요. ${w.same}`;
    return gap > 0
      ? `평소보다 ${gap}점 높아요. ${w.up}`
      : `평소보다 ${-gap}점 낮아요. ${w.down}`;
  };
  // 기운 이름 대신 그 기운이 이 고민에서 일으키는 일을 적는다.
  // pull 은 '-는' 으로 끝나는 말이라 시간 단위를 뒤에 붙이면 문장이 된다.
  const pullOf = (god: TenGod | null) => (god ? G(god).pull : null);
  const selves = [
    {
      k: '오늘의 나',
      label: todayPart.label,
      score: todayPart.score,
      line: `${pullOf(todayPart.god)} 날이에요.`,
      vs: vsNatal(todayPart.score, 'today'),
    },
    {
      k: '가까운 미래의 나',
      label: '올해와 이번 달',
      score: near,
      line: thisMonthPart.god === todayPart.god
        ? '오늘 겪는 일이 이번 달 내내 이어져요.'
        : `${pullOf(thisMonthPart.god)} 때예요.`,
      vs: vsNatal(near, 'near'),
    },
    {
      k: '먼 미래의 나',
      label: daeunPart.label,
      score: daeunPart.score,
      // 오늘 온 글자와 이 십 년의 글자가 같은 날이 있다. 그때 '{같은 말} 날이에요'
      // 와 '{같은 말} 십 년이에요' 가 한 화면에 나란히 서서, 두 줄이 같은 말을
      // 두 번 한다. 겹친다는 사실 자체가 알려줄 만한 것이라 그렇게 적는다.
      line: !daeunPart.god
        ? '아직 첫 대운이 시작되기 전이에요.'
        : daeunPart.god === todayPart.god
          ? '오늘 겪는 일이 이번 대운 전체에도 깔려 있어서, 앞으로 비슷한 일이 자주 반복되기 쉬워요.'
          : `${pullOf(daeunPart.god)} 시기예요.`,
      vs: vsNatal(daeunPart.score, 'far'),
    },
    {
      k: '타고난 나',
      label: natal.label,
      score: natal.score,
      // 원국 모양(NATAL_SHAPE)을 여기 쓰면 '왜 그렇게 해야 할까요' 덩이의
      // 카드와 글자 하나까지 같은 문장이 한 화면에 두 번 나온다. 접는 것을
      // 걷어내면서 둘 다 보이게 됐고, 거기서 드러났다.
      // 여기서는 원국에서 이 고민 자리가 몇 글자인지를 말한다. 그건 다른
      // 어디서도 숫자로는 안 나오고, '기준' 이라는 역할과도 맞는다.
      // '2개가 일을 맡고 있어요. 적은 편이라 때를 더 타요' 는 사주 말을 옮긴
      // 것이라 무슨 뜻인지 안 남았다. 그래서 어떻다는 건지까지 풀어 적는다.
      line: (score.natalCount === 0
        ? `내 사주에는 ${withJosa(concern.shortName, '과와')} 관련된 특징이 따로 보이지 않아요. `
        : `${withJosa(concern.shortName, '과와')} 관련된 특징이 내 사주 여덟 자리 중 ${score.natalCount}곳에서 보여요. `)
        + `${score.natalCount >= 3
          ? '타고난 성향이 받쳐줘서 운이 나쁜 해에도 크게 흔들리지 않아요.'
          : '타고난 성향보다 언제 움직이느냐가 결과를 더 크게 바꿔요.'}`,
      // 견줄 대상이 없는 줄이다. '이 점수가 기준' 이라는 설명은 누구에게나
      // 같은 화면 글이라 DeepSections 가 붙인다.
      vs: null,
    },
  ];

  // 오늘 하나만 놓고 답하는 줄. 오늘 점수 밴드로 고른다.
  // 고른 상황까지 보고 묻는다. '쉬는 중' 인 사람에게 '이직 얘기를 꺼내도
  // 될까요' 라고 물으면 꺼낼 자리가 없는 사람에게 묻는 말이 된다.
  // 오늘 풀이는 오늘 십신 무리로 고른다. 날짜 순번으로 고르면 그날 사주와 상관없는
  // 글이 나왔다(도움이 들어오는 날에 헤드헌터 전화 얘기). 할 것과 미룰 것도 같은
  // 십신에서 뽑아, 한 화면이 한 가지 주제를 말하게 한다.
  const todayGroup = GOD_GROUP_OF[score.dayGod];
  const todayAsk = todayAskOf(concernKey, optionKey, todayPart.band, todayGroup);

  // 결과 맨 위 결론. 조립은 todayDecision.ts 한 곳에서만 한다.
  // 맨 위 결론이 매일 바뀌어도, 왜 오늘 이렇게 나왔는지가 안 보이면 사주를 본
  // 느낌이 안 난다(사장님 지적). 오늘 날의 글자가 내 사주와 만나 무슨 날이 됐는지를
  // 결론 카드 첫 줄에 박는다. 할 것이 이 글자에서 나오므로 두 줄이 같은 근거를 쓴다.
  // '물에 드는 소띠 날' 같은 간지 풀이는 사주를 모르는 사람에게 뜻이 없다(토스 원칙:
  // 누구나 아는 말). 그 날이 나에게 무슨 날인지만 말하고, 그 앞에 지금 마음을 읽어준다.
  const feeling = feelingOf(concernKey, optionKey ?? '');
  const todayDecision = {
    ...composeTodayDecision(concernKey, optionKey, todayPart.band, score.dayGod, score.dayGod, todayGroup, todayGodsOf(pillars.dayStem, score.dayGod, todayPillar.branch).slice(1, 5)),
    ...(feeling ? { feeling } : {}),
    basis: `오늘 ${cm}월 ${cd}일은 내 사주로 보면 ${G(score.dayGod).pull} 날이에요.`,
  };

  const todayMeet = {
    // '무술날' 이라고 적어 놓고 있었다. 간지 이름은 읽는 사람에게 아무것도
    // 아니고, 하필 무술은 운동으로 읽힌다. 오행과 띠로 풀어 적는다.
    pillar: `${ELEMENT_KO[STEMS[todayPillar.stem].el]}에 드는 ${
      findZodiac(BRANCHES[todayPillar.branch].animal)?.label ?? BRANCHES[todayPillar.branch].kor
    }`,
    step: UNSEONG_KO[todayStep].word,
    stepLine: UNSEONG_KO[todayStep].line,
    rows: meetRows,
    quiet:
      meetRows.length === 0
        ? '오늘 들어오는 기운은 내 사주와 부딪히거나 겹치는 곳이 없어요. 크게 흔들릴 일이 적으니 평소처럼 지내도 괜찮아요.'
        : null,
    nextDay,
  };

  const cur = timing.daeun.current;
  const left = timing.daeun.yearsToNext;
  // 대운 이름(기묘 같은 것)을 그대로 쓰면 아무 뜻이 없다. 무슨 기운인지로 말한다.
  const daeunLine = cur
    ? `지금의 대운은 ${cur.startAge}세부터 ${cur.endAge}세까지예요.` +
      (timing.daeunSlot
        // 예전에는 고민을 안 보는 GOD_SCALE 문장에 고민별 line 을 덧붙여
        // 구체성을 벌충했다. daeun 이 고민을 보고 쓰였으니 line 은 뺀다.
        // 안 빼면 '빌려주는 돈은 못 돌아오기 쉬워요' 가 한 문단에 두 번 나온다.
        ? ` ${G(timing.daeunSlot.tenGod).daeun}`
        : '') +
      (left !== null && left > 0 ? ` 다음 대운으로 바뀌기까지 ${left}년 남았어요.` : '')
    : `${timing.daeun.startAge}세부터 첫 대운이 시작돼요. 그전까지는 타고난 사주의 성향이 그대로 드러나요.`;

  // 십 년을 자리별로 쪼갠다. '틀을 깨는 십 년입니다' 로 끝내면 아무것도 안 남는다.
  const decade =
    cur && areas
      ? {
          span: `${cur.startAge}세부터 ${cur.endAge}세까지`,
          head: areas.head,
          rows: [
            { k: '일', v: areas.work },
            { k: '돈', v: areas.money },
            { k: '사람', v: areas.people },
            { k: '몸', v: areas.body },
            { k: '이번 대운에 기억할 것', v: areas.task },
          ],
          next:
            left !== null && left > 0
              ? `${left}년 뒤에 다음 대운으로 바뀌면 일과 돈, 사람에 관한 이야기도 새로 바뀌어요.`
              : null,
        }
      : null;

  // 올해와 내년은 따로 설명만 하면 뭐가 다른지 안 보인다. 같은 줄에 맞대 놓는다.
  const [y0, y1] = timing.years;
  // '이 해에 할 일' 줄에 '사람과 기회 늘리기' 같은 한 단어를 넣고 있었다.
  // 한 칸에 들어갈 만큼 짧게 쓰면 결국 무슨 기회인지 못 적는다. 바로 밑
  // '유리하게 쓰는 법' 줄이 같은 말을 구체적으로 하고 있어서 그 줄을 없앴다.
  // 해 단위 문장 한 벌을 올해 줄과 내년 줄이 같이 쓴다. '올해' 라고 적힌 말이
  // 내년 줄에 그대로 가지 않게 그 줄 기준으로 바꿔 읽는다. 해 중간에 읽으면
  // '연초에' 는 이미 지난 때라 뺀다.
  const asYear = (t: string, next: boolean) => {
    const u = t.replace(/연초에 /g, '');
    if (!next) return u;
    // 조사까지 같이 바꾼다. '올해는' 을 '내년' 으로만 바꾸면 '내년는' 이 된다.
    return u
      .replace(/내년에는|내년은/g, '그다음 해에는').replace(/내년이/g, '그다음 해가').replace(/내년과/g, '그다음 해와').replace(/내년/g, '그다음 해')
      .replace(/올해는/g, '내년에는').replace(/올해가/g, '내년이').replace(/올해와/g, '내년과').replace(/올해/g, '내년');
  };
  const yearCompare = [
    // good/care 는 달 단위 문장이다. 여기에 그대로 쓰면 그 해와 같은 기운을 가진
    // 달이 아래 차트에 뜰 때 글자 하나까지 같은 문장이 두 번 나온다.
    {
      k: '유리하게 쓰는 법',
      thisYear: asYear(G(y0.tenGod).yearGood, false),
      nextYear: asYear(G(y1.tenGod).yearGood, true),
    },
    {
      k: '조심할 것',
      thisYear: asYear(G(y0.branchGod).yearCare, false),
      nextYear: asYear(G(y1.branchGod).yearCare, true),
    },
  ];
  // 첫 문장 '올해 N점, 내년 N점이에요.' 는 결과 화면(MySaju)이 정규식으로 떼어 낸다. 꼴을 바꾸지 않는다.
  const topic = withJosa(YEAR_TOPIC[concernKey], '과와');
  const yearGap =
    y0.score >= y1.score
      ? `올해 ${y0.score}점, 내년 ${y1.score}점이에요. ${topic} 관련된 중요한 결정은 올해 안에 마무리하고, 내년에는 이룬 것을 지키는 데 힘을 쓰는 게 좋아요.`
      : `올해 ${y0.score}점, 내년 ${y1.score}점이에요. 올해는 차근차근 준비하고, ${topic} 관련된 큰 결정이나 새로운 시작은 내년에 해도 늦지 않아요.`;

  // 달 한 덩이 — 겉(천간)과 속(지지)을 따로 대야 열두 달이 전부 다른 얼굴이 된다
  // 같은 달이 누구에게나 같은 문장이면 표만 열둘이고 말은 하나다. 십신이 열,
  // 달이 열둘이라 사람마다 열 문장을 다 받고 있었다. 그 달의 글자가 내 여덟
  // 글자에 모자란 쪽인지 이미 많은 쪽인지를 붙인다. 신강·신약이 갈리면 같은
  // 달도 다르게 읽힌다 - 실제로 사주를 볼 때 그렇게 읽는다.
  const monthFit = (god: TenGod) => NEEDED_MONTH[needFit(prof, GOD_GROUP_OF[god])];

  const slotBlock = (k: string, slot: TimingSlot) => ({
    k,
    label: slot.label,
    band: bandLabel(slot),
    bandKey: slot.band,
    // GOD_SCALE 은 고민을 안 본다. 돈을 물었는데 '안으로 파고드는 달'
    // 같은 문장이 나오던 자리다. 고민별로 쓴 문장을 쓴다.
    outer: `${G(slot.tenGod).month} ${monthFit(slot.tenGod)}`,
    good: G(slot.tenGod).goodTip,
    care: G(slot.branchGod).careTip,
  });

  const slots = [
    slotBlock('이번 달', timing.thisMonth),
    ...(timing.bestMonth.label !== timing.thisMonth.label ? [slotBlock('가장 좋은 달', timing.bestMonth)] : []),
    ...(timing.hardMonth.label !== timing.thisMonth.label ? [slotBlock('조심할 달', timing.hardMonth)] : []),
  ];

  const monthSlots = timing.months.map((m) => ({
    label: m.label,
    month: m.month ?? 0,
    band: bandLabel(m),
    bandKey: m.band,
    outer: `${G(m.tenGod).month} ${monthFit(m.tenGod)}`,
    good: G(m.tenGod).goodTip,
    care: G(m.branchGod).careTip,
  }));

  const yearLines = timing.years.slice(0, 2).map((y, i) => ({
    k: i === 0 ? '올해' : '내년',
    label: y.label,
    band: bandLabel(y),
    bandKey: y.band,
    // year 가 고민을 보고 쓰였으니 line 은 뺀다. 안 빼면 한 줄 안에서
    // '연봉과 조건을 따지기' 가 두 번 나온다. 십 년 줄과 같은 이유다.
    v: asYear(G(y.tenGod).year, i === 1),
  }));

  // 할 일 셋 중 하나는 이번 달 글자에서, 하나는 가장 좋은 달 글자에서 뽑는다.
  // 그래야 같은 고민이라도 달이 바뀌면 할 일이 바뀐다.
  const actions = [
    G(timing.thisMonth.tenGod).act,
    G(timing.bestMonth.branchGod).act,
    ACTIONS[concernKey][verdict][0],
  ].filter((a, i, arr) => arr.indexOf(a) === i);
  while (actions.length < 3) {
    const extra = ACTIONS[concernKey][verdict].find((a) => !actions.includes(a));
    if (!extra) break;
    actions.push(extra);
  }

  return {
    verdict,
    score,
    scoreLine: scoreVerdictLine(score, concernKey, optionKey),
    shape,
    decision,
    now,
    // 제일 큰 글자는 오늘 이야기여야 한다.
    //
    // 여기는 오랫동안 '올해는 옮기기보다 자리를 지키는 해예요' 같은 올해
    // 판정이었다. 매일 쪽지를 뽑으러 들어온 사람이 제일 먼저 보는 가장 큰
    // 글자가 올해 얘기였던 것이다. 결과 화면 스물네 장을 뽑아 세어보니 오늘
    // 이야기가 9%, 이번 달 이상이 17% 였다.
    //
    // 그래서 오늘 답을 위로 올리고, 올해·이번 달 판정은 아래 '언제' 칸으로
    // 내렸다(whenVerdict). 오늘 답은 두 줄이라 첫 줄이 큰 글씨, 둘째 줄이
    // 그 아래 줄이 된다.
    headline: todayAsk.head,
    // month 를 쓰면 아래 '앞으로 열두 달'의 이번 달 칸과 글자 하나까지 같은
    // 문장이 된다. 결정 카드는 같은 기운을 '무엇을 정할 때인가'로 읽는다.
    // 큰 글씨와 이 줄은 둘 다 판정에서 나와야 한 목소리가 된다.
    //
    // 예전에는 이 줄 앞에 이번 달 기운(decide)을 붙였는데, 그건 다른 층에서
    // 나온 말이라 큰 글씨와 반대로 갈 수 있었다. 실제로 연애에서
    //   큰 글씨  지금은 상대보다 나를 먼저 채울 때예요
    //   이 줄    상대를 먼저 챙겨줄 때예요
    // 가 붙어 있었다. 정반대다. decide 는 아래 행동 칸으로 옮겼다.
    sub: todayAsk.sum,
    // 올해·이번 달 판정. 큰 글씨 자리에서 내려온 말이라 '언제' 칸이 맡는다.
    whenVerdict: {
      head: verdictTwo.head.replace('{when}', away === 1 ? '다음 달에' : `${away}달 뒤에`),
      sub: verdictTwo.sub,
    },
    optionKey,
    todayDecision,
    todayGroup,
    slots,
    monthSlots,
    yearLines,
    refresh: REFRESH_NOTE,
    situationLine: option?.line ?? '',
    when,
    why,
    actions: actions.slice(0, 3),
    caution: CAUTION[concernKey],
    chart,
    name: nameRead,
    todayMeet,
    selves,
    todayAsk,
    daeunLine,
    decade,
    yearCompare,
    yearGap,
    years: [y0, y1].map((y) => ({ label: y.label, score: y.score })),
    basis: concern.basis,
  };
}
