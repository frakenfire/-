import type { IconName } from '../components/Icon.tsx';
// 일간(日干) 10종 — 사주에서 '나' 그 자체.
//
// 명리를 모르는 사람에게 "당신은 壬水입니다" 는 아무 말도 아니다.
// 한때는 이걸 '큰 물', '보석' 같은 상(象)으로 옮겼다. 그런데 비유는 한 번 더
// 풀어야 뜻이 닿는다. '큰 물인 사람' 이 어떤 사람인지 각자 다르게 읽었다.
// 그래서 비유를 걷고 사람을 바로 가리키는 말로 바꿨다 — 넓은 사람, 곧은 사람.
// 읽는 즉시 뜻이 서고, 그대로 남에게 옮겨 말할 수 있다.
//
// 원칙:
//  - 좋은 말만 하지 않는다. 그림자를 함께 적어야 '나를 봤다' 는 느낌이 생긴다.
//  - 단정하되 규정하지 않는다. "당신은 ~다" 가 아니라 "~하는 쪽" 으로 쓴다.
//  - 운세가 아니라 성질을 말한다. 오늘의 운은 일진과 만나야 나온다.

export type DayMasterId =
  | 'gap' | 'eul' | 'byeong' | 'jeong' | 'mu'
  | 'gi' | 'gyeong' | 'sin' | 'im' | 'gye';

export type DayMasterInfo = {
  id: DayMasterId;
  hanja: string;
  kor: string;
  /** 상(象) — 이 일간을 한 장면으로 */
  icon: IconName;
  /** 별명. 공유될 때 이 이름이 돌아다닌다 */
  name: string;
  /** 한 줄 요약 — 카드 맨 위에 크게 */
  tagline: string;
  /** 성격 2~3문장 */
  nature: string;
  /** 잘하는 것 3개 (칩으로 표시) */
  strengths: string[];
  /** 조심할 것 — 하나만. 여러 개면 잔소리가 된다 */
  shadow: string;
  /** 이 사람이 살아나는 순간 */
  shines: string;
  /** 대표 색 — 배경 틴트·테두리 등 장식용 (TDS 값) */
  hue: string;
  /** 같은 계열의 글자용 색 — 밝은 값을 글자에 쓰면 흰 배경에서 AA 를 못 넘는다.
      실제로 戊(토)의 노랑을 한자에 그대로 썼다가 대비 1.79 가 나왔다. */
  hueText: string;
};

const DAY_MASTERS: Record<DayMasterId, DayMasterInfo> = {
  gap: {
    id: 'gap', hanja: '甲', kor: '갑목', icon: 'tree', name: '큰 나무처럼 곧은 사람',
    tagline: '한번 정하면 끝까지 밀고 가요',
    nature:
      '한번 방향을 정하면 곧게 밀고 나가는 편이에요. 눈치보다 원칙을 먼저 따져서 믿음직하다는 말을 자주 들어요. 다만 정한 길을 바꾸는 데는 남들보다 시간이 걸려요.',
    strengths: ['추진력', '책임감', '리더 기질'],
    shadow: '아니다 싶어도 이미 세운 계획이라며 끝까지 밀고 갈 때가 있어요.',
    shines: '아무도 나서지 않는 회의에서 먼저 맡겠다고 할 때 가장 나다운 모습이 나와요.',
    hue: '#03b26c',
    hueText: '#027648',
  },
  eul: {
    id: 'eul', hanja: '乙', kor: '을목', icon: 'leaf', name: '풀꽃처럼 유연한 사람',
    tagline: '막히면 다른 길을 찾아요',
    nature:
      '정면으로 부딪히기보다 돌아갈 방법을 잘 찾는 편이에요. 이사나 이직으로 환경이 바뀌어도 금방 익숙해져요. 쉽게 휘는 것 같아도 끝까지 포기하지 않아요.',
    strengths: ['적응력', '섬세함', '끈기'],
    shadow: '남에게 맞추는 게 익숙해서 정작 내가 뭘 원하는지 놓칠 때가 있어요.',
    shines: '다들 막혔다고 할 때 다른 방법을 찾아내면 가장 신이 나요.',
    hue: '#15c47e',
    hueText: '#027648',
  },
  byeong: {
    id: 'byeong', hanja: '丙', kor: '병화', icon: 'sun', name: '햇살처럼 밝은 사람',
    tagline: '함께 있으면 분위기가 밝아져요',
    nature:
      '감정을 숨기기보다 솔직하게 드러내는 편이에요. 좋고 싫은 마음이 얼굴에 바로 보여요. 그 솔직함 덕분에 곁에 있는 사람도 마음 편히 말을 꺼내요.',
    strengths: ['밝음', '솔직함', '분위기 메이커'],
    shadow: '기분이 얼굴에 그대로 드러나서 주변이 눈치를 볼 때가 있어요.',
    shines: '어색한 자리에서 먼저 말을 걸어 분위기가 풀릴 때 가장 신이 나요.',
    hue: '#f57800',
    hueText: '#e45600',
  },
  jeong: {
    id: 'jeong', hanja: '丁', kor: '정화', icon: 'candle', name: '촛불처럼 은은한 사람',
    tagline: '티 내지 않고 끝까지 해내요',
    nature:
      '크게 나서지는 않지만 필요한 일을 빠짐없이 챙기는 편이에요. 상대의 표정이 바뀌거나 말끝이 흐려지는 걸 금방 알아채요. 한 가지를 오래 깊이 파고들어요.',
    strengths: ['집중력', '눈치', '깊이'],
    shadow: '너무 잘 알아채서 혼자 마음을 앓을 때가 많아요.',
    shines: '남들이 놓친 작은 실수를 찾아내 일을 바로잡을 때 가장 힘이 나요.',
    hue: '#ffa927',
    hueText: '#e45600',
  },
  mu: {
    id: 'mu', hanja: '戊', kor: '무토', icon: 'mountain', name: '큰 산처럼 듬직한 사람',
    tagline: '쉽게 흔들리지 않고 맡은 일을 지켜요',
    nature:
      '급하게 움직이기보다 충분히 따져 본 뒤에 움직이는 편이에요. 한번 맡은 일은 끝까지 책임져서 주변에서 믿고 기대요. 결정이 느려 보여도 그만큼 신중해요.',
    strengths: ['안정감', '포용력', '신뢰'],
    shadow: '바꿔야 할 때도 하던 방식을 그대로 붙들 때가 있어요.',
    shines: '다들 허둥댈 때 할 일의 순서를 정리해 줄 때 가장 나다운 모습이 나와요.',
    hue: '#ffb331',
    hueText: '#9c5d00',
  },
  gi: {
    id: 'gi', hanja: '己', kor: '기토', icon: 'field', name: '기름진 땅처럼 잘 돌보는 사람',
    tagline: '곁에 있는 사람을 잘 챙겨요',
    nature:
      '앞에 나서기보다 뒤에서 필요한 것을 챙겨 주는 게 편한 편이에요. 사람이든 일이든 세심하게 돌보고, 말보다 실제로 도움이 되는 일을 해 줘요.',
    strengths: ['살뜰함', '현실 감각', '뒷심'],
    shadow: '남 걱정을 먼저 하다 정작 내 일을 미뤄둘 때가 있어요.',
    shines: '내 덕분에 잘됐다는 말을 들을 때 가장 힘이 나요.',
    hue: '#ffb331',
    hueText: '#9c5d00',
  },
  gyeong: {
    id: 'gyeong', hanja: '庚', kor: '경금', icon: 'blade', name: '바위처럼 단호한 사람',
    tagline: '아닌 건 빨리 정리해요',
    nature:
      '애매한 상황을 오래 두지 않고 맞다 아니다를 빨리 정하는 편이에요. 정한 뒤에는 뒤돌아보지 않아요. 의리가 있어서 한 약속은 꼭 지켜요.',
    strengths: ['결단력', '의리', '추진력'],
    shadow: '돌려 말하지 않아서 상대가 상처받을 때가 있어요.',
    shines: '아무도 결정하지 못하는 자리에서 갈 길을 분명히 정할 때 가장 나다운 모습이 나와요.',
    hue: '#8b95a1',
    hueText: '#4e5968',
  },
  sin: {
    id: 'sin', hanja: '辛', kor: '신금', icon: 'gem', name: '보석처럼 섬세한 사람',
    tagline: '작은 차이까지 눈에 들어와요',
    nature:
      '대충 넘기기보다 작은 차이까지 꼼꼼히 살피는 편이에요. 눈이 예민해서 남들이 지나치는 부분도 잘 보여요. 그만큼 내가 만든 것에 자부심이 있고, 다듬을수록 나아지는 걸 즐겨요.',
    strengths: ['안목', '섬세함', '자부심'],
    shadow: '기준이 높아 스스로를 지나치게 낮게 평가하기 쉬워요.',
    shines: '내가 고른 것이 결국 옳았다고 밝혀질 때 가장 뿌듯해요.',
    hue: '#b0b8c1',
    hueText: '#4e5968',
  },
  im: {
    id: 'im', hanja: '壬', kor: '임수', icon: 'wave', name: '큰 강처럼 너그러운 사람',
    tagline: '웬만한 일은 너그럽게 받아 줘요',
    nature:
      '나와 다른 생각도 일단 들어 보고, 처음 보는 사람과도 잘 어울리는 편이에요. 판단이 빨라서 일이 어떻게 흘러갈지 먼저 내다봐요.',
    strengths: ['포용력', '순발력', '내다보는 눈'],
    shadow: '관심이 넓어 한 군데 오래 머무는 게 어려워요.',
    shines: '여러 사람의 말이 엉킨 자리를 한 번에 정리해 줄 때 가장 나다운 모습이 나와요.',
    hue: '#3182f6',
    hueText: '#1b64da',
  },
  gye: {
    id: 'gye', hanja: '癸', kor: '계수', icon: 'drop', name: '빗물처럼 조용히 스며드는 사람',
    tagline: '말 안 해도 마음을 알아채요',
    nature:
      '크게 나서지 않아도 맡은 일을 조용히 정리해 두는 편이에요. 상대가 말하지 않은 속마음도 잘 알아채요.',
    strengths: ['공감력', '직관', '차분함'],
    shadow: '남의 감정까지 내 일처럼 받아들여 혼자 지치기 쉬워요.',
    shines: '누군가 나에게만 속마음을 털어놓을 때 가장 힘이 나요.',
    hue: '#4593fc',
    hueText: '#1b64da',
  },
};

/** 천간 인덱스(0=甲) → 일간 정보 */
export const DAY_MASTER_BY_INDEX: DayMasterInfo[] = [
  DAY_MASTERS.gap, DAY_MASTERS.eul, DAY_MASTERS.byeong, DAY_MASTERS.jeong, DAY_MASTERS.mu,
  DAY_MASTERS.gi, DAY_MASTERS.gyeong, DAY_MASTERS.sin, DAY_MASTERS.im, DAY_MASTERS.gye,
];
