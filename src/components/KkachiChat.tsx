import { useLayoutEffect, useEffect, useRef, useState, type ReactNode } from 'react';
import { Mascot, KKACHI } from './Mascot.tsx';
import type { DeepRead } from '../lib/deepRead.ts';
import type { TodayAnswer } from '../data/todayAnswer.ts';
import { dayLabel, readLog, writeLog, weekAgo, recentPlan, lastOption } from '../lib/kkachiTalk.ts';
import { loadTalk, saveTalk } from '../lib/storage.ts';
import { hasBatchim, withJosa } from '../lib/josa.ts';
import { CONCERNS, findConcern, type ConcernKey, type Concern } from '../data/concerns.ts';
import { BIG_MOVE, QUIET_DO } from '../lib/todayDecision.ts';
import { clashes, fitOptions } from '../data/situationClash.ts';
import { KKACHI_ASK } from '../data/kkachiAsk.ts';
import { FACT_LINE } from '../data/kkachiFacts.ts';
import { ANSWER_ALT } from '../data/todayAnswerAlt.ts';
import { KKACHI_TODAY } from '../data/kkachiToday.ts';
import { KKACHI_TODAY_G } from '../data/kkachiTodayGemini.ts';
import { KKACHI_CLOSE } from '../data/kkachiClose.ts';
import { CONCERN_TODAY } from '../data/scoreWhyCopy.ts';
import { WHY_CHANGE } from '../data/whyChange.ts';
import { SCENE_BY_OPTION } from '../data/sceneByOption.ts';
import type { GodGroup } from '../lib/tenGods.ts';
import { splitSentences } from '../lib/sentences.ts';
import { askKkachi, AI_FREE, AI_PER_AD, MAX_ADS, type AiTurn } from '../lib/kkachiAI.ts';
import { showRewardAd, adsLive } from '../lib/ads.ts';
import { AdBadge } from './AdNotice.tsx';
import { promoOn, type NotiAgreement } from '../lib/toss.ts';
import { POINT_CHAT } from '../lib/pointPolicy.ts';


const LUCK_NAME: Record<ConcernKey, string> = { love: '애정운', work: '직장운', money: '금전운', people: '대인운', health: '건강운', mind: '마음운' };
// 오늘 들어온 기운이 나에게 무슨 날인지, 쉬운 말로(왜 그런가요 칸)
const GROUP_DAY: Record<GodGroup, string> = {
  self: '친구나 동료처럼 가까운 사람들이 자꾸 눈에 들어오는',
  output: '하고 싶은 말과 솜씨를 드러내고 싶어지는',
  wealth: '눈앞에 보이는 것을 먼저 챙기고 싶어지는',
  authority: '책임감과 남의 시선을 더 의식하게 되는',
  support: '생각이 깊어지고 주변의 도움을 받기 쉬운',
};
// '왜 그런가요' 끝 문장. 점수 구간으로 결론과 같은 쪽을 가리킨다(숫자는 아래 점수 줄에 있으니 말로만)
// '왜 그런가요'(11-26 사장님: '무오일주인 ○○님에게 책임감과 남의 시선을…' 은 무슨 말인지 모르겠다).
// 일주 이름 같은 용어 대신, 오늘 들어온 글자가 무슨 자리인지 → 그래서 오늘 어떤지 → 점수 순서로 쉬운 말로 쓴다.
const GROUP_WHY: Record<GodGroup, [string, string]> = {
  self: ['친구와 경쟁자', '주변 사람이 자꾸 눈에 들어오기 쉬워요'],
  output: ['나를 표현하는 힘', '마음먹은 걸 밖으로 드러내고 싶어지기 쉬워요'],
  wealth: ['돈과 실속', '눈앞의 것을 먼저 챙기고 싶어지기 쉬워요'],
  // 고민마다 같이 쓰는 줄이라 '해야 할 일' 처럼 일 고민에만 맞는 말은 쓰지 않는다(11-30 연애 쪽지에 '해야 할 일이 무겁게')
  authority: ['책임과 규칙', '지켜야 할 것과 남의 눈이 평소보다 크게 느껴지기 쉬워요'],
  support: ['도움과 쉼', '잠시 기대고 쉬고 싶어지기 쉬워요'],
};
const WHY_TAIL: Record<'good' | 'ok' | 'hard', string> = {
  good: '좋은 편이라 마음먹은 일을 해 보기 좋아요.',
  ok: '무난한 편이라 하던 일을 차분히 이어 가면 충분해요.',
  hard: '조금 약한 편이라 오늘은 무리하지 않는 게 좋아요.',
};
// 상황마다 '좋은 날' 이 가리키는 일이 다르다(첫 직장을 찾는 사람에게 '이직 준비', 혼자인 사람에게 '마음을 전하기' 는 안 맞는다)
const WHEN_OPT: Record<string, [string, string]> = {
  'work/rest': ['지원서를 내기 좋은 날', '지원서는 언제 내면 좋아?'],
  'work/start': ['지원서를 내기 좋은 날', '지원서는 언제 내면 좋아?'],
  'work/own': ['내 일을 시작하기 좋은 날', '내 일은 언제 시작하면 좋아?'],
  'love/alone': ['새로운 사람을 만나기 좋은 날', '새로운 사람은 언제 만나면 좋아?'],
  'love/past': ['연락하기 좋은 날', '연락은 언제 하면 좋아?'],
  'health/ache': ['몸을 챙기기 좋은 날', '몸은 언제 챙기면 좋아?'],
  'health/sleep': ['생활 습관을 바꾸기 좋은 날', '습관은 언제 바꾸면 좋아?'],
  'mind/burnt': ['다시 시작하기 좋은 날', '언제 다시 시작하면 좋아?'],
  'mind/lonely': ['사람을 만나기 좋은 날', '사람은 언제 만나면 좋아?'],
};
const WHEN_Q: Record<ConcernKey, string> = {
  love: '마음을 전하기 좋은 날은 언제야?',
  work: '이직 준비는 언제 하면 좋아?',
  money: '돈 쓰는 결정은 언제가 좋아?',
  people: '사람 만나기 좋은 날은 언제야?',
  health: '운동하기 좋은 날은 언제야?',
  mind: '결정은 언제 내리면 좋아?',
};
const DAY_TITLE: Record<ConcernKey, string> = {
  love: '마음을 전하기 좋은 날',
  work: '이직 준비에 좋은 날',
  money: '금전 결정에 좋은 날',
  people: '사람을 만나기 좋은 날',
  health: '운동하기 좋은 날',
  mind: '중요한 결정을 내리기 좋은 날',
};

// 결과를 까치가 먼저 말을 거는 대화로 보여 준다(11-24, 사주핑 리뷰 분석).
// 사람들이 '소름' 이라고 쓴 세 가지를 순서대로 놓는다:
//   과거를 맞힌다(충이 든 해) → 나를 한마디로 정의한다(일주, 살, 없는 글자) → '언제' 를 날짜로 찍는다.
// 대사를 지어 주지 않고, 문장마다 누구에게 무엇을 할지 쓴다(사장님 11-24).
type Props = {
  name: string | null;
  concernKey: ConcernKey;
  concernLabel: string;
  read: DeepRead;
  answer: TodayAnswer;
  band: 'good' | 'ok' | 'hard';
  score: number;
  delta: number | null;
  /** el: 그 색이 띠는 기운(사주에 꼭 필요한 기운, 용신). 왜 그 색인지 말해 준다(12-09 사장님: 왜 남색을 챙기냐) */
  goods: { color: string; direction: string; el?: string } | null;
  clash: { past: number[]; next: number } | null;
  days: { good: string[]; bad: string | null };
  /** 7일 출석을 채운 주에만 온다. 출석 선물 '까치의 한 주 정리' */
  /** 어제 날의 성격. '어제보다 왜 올랐어?' 이유에 쓴다 */
  yGroup?: GodGroup;
  /** 내일 같은 고민의 점수. '내일은 어때?' 에 쓴다 */
  tomorrowScore?: number;
  week?: { best: { date: string; score: number } | null; next: string[] } | null;
  dateKey: string;
  yesterdayKey: string;
  bird: string;
  /** 뽑은 쪽지(11-30 사장님: 쪽지 고르는 것도 운이다. 다른 장을 뽑으면 다른 쪽지가 나와야 한다) */
  note: { id: string; name: string; kind: string; kindClass: string; msg: string | null; again?: boolean };
  /** 마지막 질문에 답하면 부른다. 결과 화면은 그때 아래 내용을 연다 */
  onDone?: () => void;
  /** 알림을 아직 안 물었을 때만 온다. 대화 끝에 까치가 직접 묻는다(12-02 사장님: 계속 들어올 수 있는 통로) */
  onAskNoti?: () => Promise<NotiAgreement>;
  /** 대화 끝에 다른 분야 쪽지로 이어 갈 때(12-07 사장님: 쪽지 하나로 끝내지 말고 대화하면서 분야별로 보게). 오늘 이미 본 분야면 option 은 null */
  onNext?: (key: ConcernKey, option: string | null) => void;
  /** 오늘 이미 쪽지를 받은 분야. 고르면 상황을 다시 묻지 않고 그 쪽지를 연다 */
  drawn?: string[];
  /** 오늘 쪽지를 이미 위 대화에서 물어 왔다. 쪽지를 또 물어 온 것처럼 보이지 않게 이 분야 풀이로 잇는다(12-07) */
  cont?: boolean;
  /** 오늘 다른 분야 쪽지를 이미 봤다. 날 전체에 같은 말(왜 그런가요 앞 두 줄, 행운의 아이템)은 되풀이하지 않는다(12-11 사장님: 본 걸 또 보여 준다) */
  seen?: boolean;
  /** 다음 분야로 넘어갈 때 광고가 나오는지. 나오면 넘어가기 전에 말풍선으로 먼저 알린다 */
  adNext?: boolean;
};

/** 오늘 하루 대화를 한 줄로 잇는다. 다른 분야로 넘어갈 때 지금 대화를 그대로 떠 두고, 다음 쪽지 위에 붙인다 */
const threadKey = (dateKey: string) => `thread:${dateKey}`;
export function loadThread(dateKey: string): { ck: string; html: string }[] {
  try { return JSON.parse(localStorage.getItem(threadKey(dateKey)) ?? '[]'); } catch { return []; }
}
// 화면이 가려지거나(앱 닫기, 다른 앱) 이 화면을 떠날 때 지금 대화를 떠 둔다
function useSaveOnHide(save: () => void) {
  const ref = useRef(save);
  ref.current = save;
  useEffect(() => {
    const s = () => ref.current();
    const h = () => { if (document.visibilityState === 'hidden') s(); };
    document.addEventListener('visibilitychange', h);
    window.addEventListener('pagehide', s);
    return () => { document.removeEventListener('visibilitychange', h); window.removeEventListener('pagehide', s); s(); };
  }, []);
}
// 화면을 떠날 때 대화를 떠 둔다. 다음 쪽지 위에 그대로 붙는다(누를 버튼과 '쓰는 중' 은 뺀다)
function saveThread(dateKey: string, ck: string, el: HTMLElement | null) {
  if (!el) return;
  try {
    const c = el.cloneNode(true) as HTMLElement;
    c.querySelectorAll('.kc-picks, .kc-mem, .kc-end, .kc-left').forEach((x) => x.remove());
    c.querySelectorAll('.kc-typing').forEach((x) => x.closest('.kc-row')?.parentElement?.remove());
    // 버튼을 뺀 자리의 빈 칸도 지운다. 남기면 다시 볼 때 대화 사이가 휑하게 빈다
    c.querySelectorAll(':scope > div').forEach((d) => { if (!d.textContent?.trim()) d.remove(); });
    const list = loadThread(dateKey).filter((x) => x.ck !== ck);
    localStorage.setItem(threadKey(dateKey), JSON.stringify([...list, { ck, html: c.innerHTML }].slice(-20)));
    const old = new Date(`${dateKey}T12:00:00`); old.setDate(old.getDate() - 60);
    const cut = `thread:${old.toISOString().slice(0, 10)}`;
    for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k?.startsWith('thread:') && k < cut) localStorage.removeItem(k); }
  } catch { /* 저장이 막혀도 대화는 그대로 */ }
}

const PROMO_LINE = POINT_CHAT;
const STOP_LABEL = '다른 고민 이야기할래';
const GO_TALK = '고민 이야기할래';
// 첫 대화 버튼은 쪽지에서 짚은 가장 높은·낮은 분야를 바로 꺼낸다. '고민 이야기할래' 뒤에 숨어 분야별 이야기를 못 찾았다(12-14 사장님)
const OTHER_FIELD = '다른 분야 볼래';
const fieldBtn = (k: ConcernKey) => `${LUCK_NAME[k]} 더 볼래`;
// 첫 쪽지 대화의 AI 질문 무료 수. 원래 2번(AI 값이 영업이익 40% 안에 들게)이었다
const NONE_FREE = 5; // 3번 묻고 바로 광고는 너무 짧다(12-14 사장님): 분야 대화와 같은 5번
// claude.ai 아티팩트 미리보기는 바깥 서버로 나가는 요청을 막는다. 거기서는 다시 눌러도 소용없으니 사실대로 말한다(12-09)
const FAIL_LINES = (globalThis as { __TN_PREVIEW?: number }).__TN_PREVIEW
  ? ['미리보기 화면에서는 AI 답을 받아 올 수 없어요.', '토스 앱에서 열면 바로 답해요.']
  : ['지금은 답을 못 가져왔어요.', '같은 질문을 한 번 더 눌러 주세요.'];
const NONE_SEED = ['타고난 내 성격은 어때요?', '오늘 할 일 중 하나만 고르면요?', '오늘 기분 전환은 뭘로 하면 좋아요?', '오늘 누구한테 먼저 연락하면 좋아요?', '이번 주에 신경 쓸 일이 있을까요?'];
// 질문이 남았는데 버튼이 '끝내기' 하나만 남지 않게, 분야마다 물어볼 거리를 채워 둔다(12-09 사장님: 남은 질문 3번인데 이제 됐어밖에 없다)
const FIELD_SEED: Record<string, string[]> = {
  work: ['오늘 상사한테 말 꺼내도 될까요?', '오늘 지원서 넣어도 될까요?', '오늘 일하면서 조심할 사람이 있을까요?', '일이 안 풀릴 때 오늘 뭐부터 하면 좋아요?'],
  money: ['오늘 큰 물건 사도 될까요?', '요즘 돈이 새는 곳은 어디일까요?', '오늘 돈 빌려 달라는 말을 들으면요?', '저축은 어떻게 시작하면 좋아요?'],
  love: ['오늘 먼저 연락해도 될까요?', '요즘 그 사람 마음은 어떨까요?', '오늘 소개팅 나가도 될까요?', '다투면 오늘 어떻게 풀면 좋아요?'],
  people: ['오늘 불편한 사람을 만나면요?', '먼저 사과해도 될까요?', '오늘 부탁을 거절해도 될까요?', '멀어진 사람한테 연락해도 될까요?'],
  health: ['오늘 운동해도 될까요?', '요즘 잠이 안 오는 건 왜일까요?', '오늘 뭘 먹으면 좋아요?', '피곤할 때 오늘 뭐부터 줄이면 좋아요?'],
  mind: ['요즘 왜 이렇게 마음이 무거울까요?', '오늘 기분 전환은 뭘로 하면 좋아요?', '걱정이 많을 때 오늘 뭘 하면 좋아요?', '혼자 있고 싶은 마음은 괜찮은 걸까요?'],
};
const SELF_Q = NONE_SEED[0];
// '나에 대해'는 정해진 순서로 간다: 타고난 성격 → 왜 그런지(사주 근거) → 그래서 오늘의 나 → 분야(12-15 사장님: 원초적인 것부터, 그다음 분야)
const SELF_STEPS = ['왜 그런 성격이에요?', '그래서 오늘의 나는 어때요?'];
const NOTI_YES = '응, 알려 줘';
const NOTI_NO = '괜찮아';
// '괜찮아' 는 토스 동의 창을 띄우기 전이라 한 번 더 묻는다. 사흘 뒤에 한 번만(두 번 거절하면 더 안 묻는다)
const notiReply = (r: string) => (r === 'newAgreement' || r === 'alreadyAgreed' ? '좋아요. 내일 아침 10시에 새 쪽지 물고 갈게요.'
  : r === 'agreementRejected' ? '알겠어요. 알림 없어도 내일 들어오면 새 쪽지가 와 있을 거예요.'
    : r === 'no' ? '알겠어요. 내일 들어오면 새 쪽지가 와 있을 거예요.'
      : '지금은 여기서 알림을 켤 수 없어요. 내일 들어오면 새 쪽지가 와 있을 거예요.');
const notiNoOk = (today: string) => {
  const [d, n] = (loadTalk('notiNo') ?? '|0').split('|');
  return Number(n) < 2 && (!d || d <= shiftDay(today, -3));
};

export function Bot({ children, face }: { children: ReactNode; face?: string }) {
  return (
    <div className="kc-row">
      {face ? <Mascot src={face} size={36} className="kc-face" /> : <span className="kc-face kc-face--blank" />}
      <div className="kc-bub">{children}</div>
    </div>
  );
}

// 문장마다 줄을 바꾼다
// stagger: 막 받은 AI 답은 한 문장씩 0.7초마다 보여 준다. 투명하게 시작하는 CSS 대신 타이머로 하나씩 그린다
//   (11-30 웹뷰가 애니메이션을 멈추면 투명한 채로 남던 문제를 고치며 한 번에 뜨게 됐다는 지적)
function Lines({ text, stagger = false }: { text: string; stagger?: boolean }) {
  const all = splitSentences(text);
  const [n, setN] = useState(stagger ? 1 : all.length);
  useEffect(() => {
    if (n >= all.length) return;
    const t = window.setTimeout(() => setN((x) => x + 1), 700);
    return () => window.clearTimeout(t);
  }, [n, all.length]);
  return <>{all.slice(0, n).map((l) => <span key={l} className={stagger ? 'kc-s kc-s--late' : 'kc-s'}>{l}</span>)}</>;
}
// 쪽지 한 장. 쪽지를 열면 이것부터 보이고, 대화는 그 아래에서 한다
// (사장님 11-24: 쪽지를 열어 보면 쪽지를 알려 주고 그다음에 대화를 해야지)
function Note({ children }: { children: ReactNode }) {
  return <div className="kc-note">{children}</div>;
}

// 메신저처럼 따라 내려간다(12-09 사장님: 대화가 나오면 자연스럽게 아래로).
// 버튼을 눌렀거나 맨 끝을 보고 있으면 새 말풍선으로 내려 주고, 쪽지처럼 긴 칸은 머리에 맞춰 읽게 둔다.
// 위로 올려 읽는 중이면 끌고 가지 않는다. 떠 있는 '맨 아래로' 버튼은 쪽지 글을 가려 반려돼 뺐다(12-14, 76 반려)
function useFollow(boxRef: { current: HTMLElement | null }, endRef: { current: HTMLDivElement | null }, live: boolean, deps: unknown[]) {
  const pressed = useRef(live);
  const atEnd = useRef(false);
  const reading = useRef(false);
  const lastTop = useRef<number | null>(null);
  useEffect(() => {
    const box = boxRef.current;
    const tap = (e: Event) => { if ((e.target as Element | null)?.closest?.('button')) { pressed.current = true; reading.current = false; } };
    const look = () => {
      const top = endRef.current?.getBoundingClientRect().top;
      if (top === undefined) return;
      if (lastTop.current !== null && top > lastTop.current + 4) pressed.current = false; // 사용자가 위로 올려 읽는 중
      lastTop.current = top;
      atEnd.current = top <= window.innerHeight + 24;
      if (atEnd.current) reading.current = false;
    };
    look();
    box?.addEventListener('click', tap, true);
    document.addEventListener('scroll', look, { capture: true, passive: true });
    return () => { box?.removeEventListener('click', tap, true); document.removeEventListener('scroll', look, true); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const items = boxRef.current?.querySelectorAll<HTMLElement>(':scope > .kc-item:not(.kc-wait)');
    const last = items?.[items.length - 1];
    const end = endRef.current;
    if (!last || !end) return;
    lastTop.current = end.getBoundingClientRect().top; // 글이 늘어난 건 사용자가 올린 게 아니다
    if (!(pressed.current || atEnd.current) || reading.current) return;
    if (last.getBoundingClientRect().height > window.innerHeight * 0.55) {
      last.scrollIntoView({ behavior: 'smooth', block: 'start' });
      reading.current = true;
      pressed.current = false;
      return;
    }
    const el = end.previousElementSibling as HTMLElement | null;
    if (el && el.getBoundingClientRect().bottom > window.innerHeight - 120) el.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

// 오늘 앞에서 나눈 대화. 같은 대화창 위에 그대로 붙이고, 바로 위로 돌아가는 버튼을 둔다(12-09 사장님: 전 대화로 이동).
// 분야 대화의 버튼을 누르면 그 대화를 다시 열어 이어서 고를 수 있다
export function PastThreads({ past, onOpen }: { past: { ck: string; html: string }[]; onOpen?: (k: ConcernKey) => void }) {
  if (!past.length) return null;
  const keyOf = (ck: string) => CONCERNS.find((c) => c.key === ck.split('/')[0])?.key ?? null;
  const lastKey = keyOf(past[past.length - 1].ck);
  const label = lastKey ? findConcern(lastKey).label : '오늘 쪽지';
  return (
    <>
      {past.map((t) => {
        const k = keyOf(t.ck);
        const open = k && onOpen ? (e: { target: EventTarget }) => { if ((e.target as Element).closest('.kc-pick')) onOpen(k); } : undefined;
        return <section key={t.ck} className={open ? 'kc kc--past kc--back' : 'kc kc--past'} aria-label="앞에서 본 쪽지 대화" onClick={open} dangerouslySetInnerHTML={{ __html: t.html }} />;
      })}
      <button type="button" className="kc-prev" onClick={(e) => (e.currentTarget.previousElementSibling as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
        앞에서 나눈 {label} 이야기 다시 보기
      </button>
    </>
  );
}

function Typing() {
  return (
    <div className="kc-row">
      <Mascot src={KKACHI.base} size={36} className="kc-face" />
      <div className="kc-bub kc-typing" aria-label="까치가 쓰는 중"><i /><i /><i /></div>
    </div>
  );
}

export function Me({ text }: { text: string }) {
  return (
    <div className="kc-row kc-row--me">
      <div className="kc-bub kc-bub--me">{text}</div>
    </div>
  );
}

// 고를 버튼과, 언제든 대화를 끝낼 수 있는 '오늘은 그만할래'(사장님 11-25: 그만하고 싶을 때 중단할 수 있어야)
// 이 글자로 시작하는 버튼은 광고를 보는 버튼이다(버튼에 '광고' 표시를 단다).
// ad: 누르면 쪽지 광고가 이어지는 버튼에도 같은 표시를 단다. true 면 전부, 글자면 그 버튼만(12-11 반려: 예상 못 한 때 광고)
const AD_MARK = '광고 보고 ';
const NONE_MORE = `${AD_MARK}계속 물어보기`;

export function Pick({ options, onPick, onStop, ad }: { options: string[]; onPick: (v: string) => void; onStop: (() => void) | null; ad?: boolean | string }) {
  return (
    <div className="kc-picks">
      {options.map((o) => (
        <button key={o} type="button" className="kc-pick" onClick={() => onPick(o)}>
          {o.startsWith(AD_MARK) ? <><AdBadge label="광고" /> {o.slice(AD_MARK.length)}</> : ad === true || ad === o ? <><AdBadge label="광고" /> {o}</> : o}
        </button>
      ))}
      {/* 대화 중에 다른 고민으로 가는 길(12-07 사장님: 다른 내용 하려면 어떻게 하냐). 그만두기보다 넘어가기가 하고 싶은 일이다 */}
      {onStop ? <button type="button" className="kc-stop" onClick={onStop}>{STOP_LABEL}</button> : null}
    </div>
  );
}

// 조심할 날 할 일이 모자랄 때 채우는, 크게 움직이지 않는 일(상황 가리지 않게 씀)

function shiftDay(k: string, n: number): string {
  const d = new Date(`${k}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function KkachiChat(p: Props) {
  const [past, setPast] = useState(() => loadTalk('pastHit'));
  // 고민·상황 열쇠. 대화 기록은 모두 이 열쇠를 붙여 따로 둔다
  // 같은 고민이라도 다른 쪽지를 뽑으면 새 대화다(11-30). 어제 정한 일은 sameConcern 으로 고민 단위로 잇는다
  const ck = `${p.concernKey}/${p.read.optionKey ?? ''}/${p.note.id}`;
  const [plan, setPlan] = useState(() => loadTalk(`plan:${p.dateKey}:${ck}`));
  const [steps, setSteps] = useState<string[]>(() => { try { return JSON.parse(loadTalk(`steps:${p.dateKey}:${ck}`) ?? '[]') as string[]; } catch { return []; } });
  // 어제만이 아니라 7일 안에 이 고민으로 정한 일 가운데 가장 최근 것을 묻는다(하루 건너뛰고 와도 이어지게, 11-25)
  //   같은 고민, 같은 상황일 때만 잇는다(12-03 지인 피드백: 어제 '끝난 사이' 이야기가 오늘 '만나는 사람 있어요' 에 따라와
  //   전 연인 설정이 굳었다). 쪽지는 달라도 된다
  const sameConcern = (c?: string) => (c ?? '').startsWith(`${p.concernKey}/${p.read.optionKey ?? ''}/`);
  // 이미 어땠는지 답한 할 일은 다시 묻지 않는다. 오늘 답한 것만 남겨 오늘 대화에 그대로 보이게 한다(12-03 점검: 며칠 뒤 같은 체크인이 또 나왔다)
  const lastRow = readLog().filter((r) => sameConcern(r.c) && r.plan && (!r.how || r.hd === p.dateKey) && r.d < p.dateKey && r.d >= weekAgo(p.dateKey)).sort((a, b) => (a.d !== b.d ? (a.d < b.d ? 1 : -1) : a.c === ck ? -1 : b.c === ck ? 1 : 0))[0];
  const lastKey = lastRow?.d ?? p.yesterdayKey;
  const lastCk = lastRow?.c ?? ck;
  const lastWhen = lastKey === p.yesterdayKey ? '어제' : `${dayLabel(lastKey)}에`;
  // 지난번 할 일은 묻지 않고 그대로 이어 묻는다. 오늘 새 쪽지가 먼저고, 지난 이야기는 참고로 얹는다(12-03 사장님).
  // 같은 고민, 같은 상황일 때만 이어서 다른 상황 이야기가 따라오지 않는다
  const yPlanSaved = loadTalk(`plan:${lastKey}:${lastCk}`);
  const yPlan = yPlanSaved;
  const [ended, setEnded] = useState(() => loadTalk(`end:${p.dateKey}:${ck}`) === '1');
  // 대화 끝에서 고른 다음 분야와 상황(다른 분야 쪽지로 이어 가기)
  const [nextKey, setNextKey] = useState<ConcernKey | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  // 오늘 까치가 알림을 물었을 때 고른 답. 고민마다가 아니라 하루에 한 번 묻는다
  const [notiPick, setNotiPick] = useState(() => loadTalk(`noti:${p.dateKey}`));
  // 알림은 하루에 한 번, 물은 대화에서만 보여 준다. 다른 대화 끝에 이미 눌린 답이 따라 나오지 않게(12-03 점검)
  const notiCk = loadTalk(`notiCk:${p.dateKey}`);
  const notiElsewhere = !!notiPick && !!notiCk && notiCk !== ck;
  // AI 답: 질문 열쇠 → 답. 직접 물은 질문 목록. 광고로 늘린 횟수. 기다리는 질문
  const readJson = <T,>(k: string, d: T): T => { try { return (JSON.parse(loadTalk(k) ?? 'null') as T) ?? d; } catch { return d; } };
  const [ai, setAi] = useState<Record<string, string>>(() => readJson(`ai:${p.dateKey}:${ck}`, {}));
  const [frees, setFrees] = useState<string[]>(() => readJson(`aiq:${p.dateKey}:${ck}`, []));
  // 질문 한도는 쪽지가 아니라 고민 하나에 하루로 센다(11-30: 쪽지를 다시 뽑으면 한도가 처음부터 다시 생겼다)
  const [bonus, setBonus] = useState(() => Number(loadTalk(`aibonus:${p.dateKey}:${p.concernKey}`) ?? 0));
  const [pending, setPending] = useState<string | null>(null);
  const [nexts, setNexts] = useState<string[]>(() => readJson(`ainext:${p.dateKey}:${ck}`, []));
  const [failQ, setFailQ] = useState<string | null>(null);
  const fresh = useRef(new Set<string>());
  // 버튼을 누르면 AI 가 그 답을 받아 이어 말한다(12-02 사장님: AI가 다 개입하게, 똑같은 얘기만 하지 않게).
  // 미리 써 둔 말은 AI 가 못 줄 때만 쓴다. 이 답은 무료 질문 횟수에 안 센다
  const [reacts] = useState<Record<string, string>>(() => readJson(`react:${p.dateKey}:${ck}`, {}));
  const reacting = null as string | null;
  const freshReact = useRef(new Set<string>());
  const [yHow, setYHow] = useState(() => loadTalk(`how:${lastKey}:${lastCk}`));
  // 내 이야기: '답|날짜' 로 둔다. 오늘 전에 답한 것만 기억 목록에 꺼낸다
  // 고른 상황과 겹치거나 맞지 않는 질문은 뺀다(사장님 11-24: 선택해 놓고 또 묻지 말 것)
  const opt = p.read.optionKey ?? '';
  // 고른 상황과 어긋나는 답 버튼은 빼고, 남는 버튼이 둘보다 적으면 질문째 뺀다(12-02, situationClash.ts)
  const asks = KKACHI_ASK[p.concernKey].filter((a) => !a.skip?.includes(opt))
    .map((a) => ({ ...a, options: fitOptions(p.concernKey, opt, a.q, a.options, (o) => Object.values(FACT_LINE[p.concernKey]?.[a.id]?.[o] ?? {})) }))
    .filter((a): a is typeof a & { options: string[] } => a.options !== null);
  const [todayQ, setTodayQ] = useState(() => loadTalk(`todayQ:${p.dateKey}:${ck}`));
  // 사람 관계는 상황마다 '그 사람' 이 다르다. 회사 사람에게 한 답이 가족 대화로 넘어가지 않게 상황까지 키에 넣는다(12-03 점검)
  const askKey = (id: string) => `ask:${p.concernKey === 'people' ? `people/${opt}` : p.concernKey}:${id}`;
  const [answers, setAnswers] = useState(() => Object.fromEntries(asks.map((a) => [a.id, loadTalk(askKey(a.id))])));
  const [memOpen, setMemOpen] = useState(false);
  const [forgot, setForgot] = useState(false);
  // 잊기: 저장된 답을 비운다. 다음 말부터 AI 에도 안 넘어간다
  // 잊기: '-|' 로 남겨 같은 질문을 오늘 바로 다시 묻지 않게 한다. 오늘 이미 나온 기억 말풍선은 그대로 둔다(fact0)
  const forget = (id: string) => { saveTalk(askKey(id), '-|'); setAnswers((m) => ({ ...m, [id]: '-|' })); setForgot(true); };
  const known = asks.filter((a) => answers[a.id] && !answers[a.id]!.startsWith('-|') && answers[a.id]!.split('|')[1] < p.dateKey);
  // 오늘 꺼낼 기억 한마디는 열 때 정해 둔다. 대화 중에 칩을 지워도 이미 나온 말풍선이 바뀌거나 사라지지 않게(12-03 점검)
  const [fact0] = useState(() => { const f = known[Number(p.dateKey.slice(8)) % Math.max(1, known.length)]; return f ? { id: f.id, ans: answers[f.id]!.split('|')[0] } : null; });
  // 답한 내용은 고민 전체에서 기억하지만, '이미 답한 질문' 으로 다시 보여 주는 건 그 질문을 받은 대화에서만 한다.
  // 다른 상황이나 고민을 열었는데 앞에서 한 답이 미리 눌린 채로 나오던 문제(11-25 사장님: 저절로 친구가 눌러지냐)
  const askedHere = loadTalk(`askedIn:${p.dateKey}:${ck}`);
  const askedToday = asks.find((a) => a.id === askedHere && answers[a.id]?.split('|')[1] === p.dateKey);
  const nextAsk = asks.find((a) => !answers[a.id]);
  const log = readLog().filter((r) => r.d < p.dateKey);
  const pastAskedToday = loadTalk('pastHitDate') === p.dateKey && (loadTalk('pastHitCk') ?? ck) === ck;
  // 과거 맞히기와 일주 이름표는 처음 만난 날만 길게 한다. 다음 날부터는 '기억하고 있어요' 한 줄
  // 일주 소개와 과거 맞히기는 오늘 처음 연 분야 대화에서만 한다. 답을 안 하고 다른 분야로 넘어가도 같은 말을 또 하지 않는다(12-07 퍼널 점검)
  const [introHere] = useState(() => { const k = `introCk:${p.dateKey}`; const c = loadTalk(k); if (!c) saveTalk(k, ck); return !c || c === ck; });
  const firstDay = !log.length && (!past || pastAskedToday) && introHere;
  const month0 = p.read.now.rows.find((r) => r.k === '이번 달' || r.k === '이번 달 운세');
  const month = month0 && !clashes(p.concernKey, opt, month0.v) ? month0 : undefined;
  const [thisYear, nextYear] = p.read.years;
  const pillar = p.read.chart.dayPillar;
  // 오늘의 답은 같은 구간이어도 날마다 다른 벌(원래 1벌 + 4벌). 같은 날엔 같은 답
  const alts = [p.answer[p.band], ...(ANSWER_ALT[p.concernKey]?.[p.read.optionKey ?? '']?.[p.band] ?? [])];
  const seed = [...`${p.dateKey}${p.concernKey}${p.read.optionKey}${p.note.id}`].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const pick = alts[seed % alts.length];

  // 말풍선을 차례로 쌓다가, 아직 답하지 않은 질문에서 멈춘다. 답을 눌러야 다음 말이 나온다.
  const items: ReactNode[] = [];
  let stopped = false;
  // 까치 말에는 늘 까치 얼굴을 붙인다(사장님 11-24: 까치가 한 번밖에 안 나온다)
  const bot = (node: ReactNode, face: string = KKACHI.base) => { if (!stopped) items.push(<Bot face={face}>{node}</Bot>); };
  const note = (node: ReactNode) => { if (!stopped) items.push(<Note>{node}</Note>); };
  const me = (t: string) => { if (!stopped) items.push(<Me text={t} />); };
  const acted = useRef(false);
  // 그만하기를 누른 날은 다음 질문 자리에서 대화를 끊고 인사로 끝낸다
  let cut = false;
  const stop = () => { saveTalk(`end:${p.dateKey}:${ck}`, '1'); setEnded(true); };
  const ask = (options: string[], onPick: (v: string) => void, noStop = false) => {
    if (stopped) return;
    if (ended) { stopped = true; cut = true; return; }
    items.push(<Pick options={options} onPick={(v) => { acted.current = true; onPick(v); }} onStop={noStop ? null : () => { acted.current = true; stop(); }} />);
    stopped = true;
  };

  const luckName = LUCK_NAME[p.concernKey];
  const close = KKACHI_CLOSE[p.concernKey]?.[p.read.optionKey ?? ''] ?? null;
  // 저장은 '버튼|다음 날 받는 말'. 예전 값(버튼만)도 읽는다
  const didOf = (v: string) => v.split('|')[1] ?? `${v} 쪽으로`;
  const btnOf = (v: string) => v.split('|')[0];

  // 채팅으로 쪽지를 안내한다(사장님 11-24: 채팅으로 먼저 쪽지를 안내하고, 물어보면서 얘기하고,
  // 어느 선에서 끊고 나머지는 내일 보자). 사용자는 버튼으로 묻고 까치는 한두 줄로 답한다.
  const dec = p.read.todayDecision;
  const bandWord = p.band === 'good' ? '좋은 편이에요' : p.band === 'ok' ? '무난한 편이에요' : '조금 약한 편이에요';
  // '왜?' 는 결론과 같은 쪽을 가리켜야 한다. 답은 점수 구간으로 정해지니 이유도 점수로 댄다
  // (사장님 11-24: '고백보다 대화' 라고 해 놓고 이유는 '주도적으로 움직이기 좋은 날' 이라 흐름이 이상했다)
  const BAND_WHY = {
    good: '이런 날은 마음먹은 일을 행동으로 옮겨도 결과가 잘 따라오는 편이에요.',
    ok: '이런 날은 크게 움직이기보다 지금 하던 걸 차분히 이어 가는 게 안전해요.',
    hard: '이런 날은 크게 벌이기보다 할 일을 하나씩 가볍게 해 보는 게 좋아요.',
  } as const;
  // 쪽지 세 덩이(사장님 11-24 선택: 오늘 생길 일 → 왜 → 오늘 할 일)
  // 상황에 따로 쓴 문장이 있으면 그걸 먼저(혼자인 사람에게 '그 사람', 쉬는 사람에게 '회의' 가 나가던 문제, 11-25 점검)
  const sceneKey = p.concernKey === 'love' && (opt === 'married' || opt === 'wedding') ? 'love/couple' : `${p.concernKey}/${opt}`;
  const optScene0 = SCENE_BY_OPTION[sceneKey]?.[p.read.todayGroup];
  const toSpouse = (t?: string | null) => t?.replace(/연인(으로|과|을|은)/g, (_m, j: string) => `배우자${({ 으로: '로', 과: '와', 을: '를', 은: '는' } as Record<string, string>)[j]}`).replace(/연인이(?=\s)/g, '배우자가').replace(/연인/g, '배우자') ?? null;
  const optScene = optScene0 && opt === 'married' ? { ...optScene0, head: toSpouse(optScene0.head), scene: toSpouse(optScene0.scene), act: toSpouse(optScene0.act) } : optScene0;
  const base0 = CONCERN_TODAY[p.concernKey][p.read.todayGroup];
  const scene = { head: optScene?.head ?? base0.head, scene: optScene?.scene ?? base0.scene, act: optScene?.act ?? base0.act };
  const ansSents = splitSentences(pick.line);
  const ansActs = ansSents.slice(1).filter((t) => /(보세요|두세요|좋아요|괜찮아요)\.?$/.test(t));
  const ansWhy = ansSents.slice(1).filter((t) => !ansActs.includes(t));
  const restDay = p.band === 'hard' && ansActs.length > 0;
  // 조심할 날: 쪽지 답의 행동 문장 먼저, 모자라면 오늘 할 일 가운데 크게 움직이지 않는 것으로 3개를 채운다(11-25 점검: 1개만 나왔다)
  // 쪽지 답 문장('~해 보세요.')을 목록 말투('~해 보기')로 맞춘다
  const asItem = (t: string) => t.replace(/ 보세요\.$/, ' 보기').replace(/ 두세요\.$/, ' 두기').replace(/(어|아) 보세요\.$/, '$1 보기');
  const decDos = [dec.do, ...(dec.more?.dos ?? [])];
  const doItems = restDay
    ? [...ansActs.map((t) => ({ action: asItem(t), why: '' })), ...decDos.filter((x) => !BIG_MOVE.test(x.action)), ...QUIET_DO[p.concernKey].map((t) => ({ action: t, why: '' }))].slice(0, 3)
    : [...decDos, ...QUIET_DO[p.concernKey].map((t) => ({ action: t, why: '' }))].slice(0, 3); // 보통 날도 3개(11-26 점검: 이직 2개)
  const dontItems = [dec.dont, ...(dec.more?.donts ?? [])].slice(0, 3);
  const doList = doItems.map((x) => x.action);
  const dontList = dontItems.map((x) => x.action);
  const [whyRole, whyEffect] = GROUP_WHY[p.read.todayGroup];
  const why = `오늘은 사주로 보면 ${withJosa(whyRole, '이가')} 들어오는 날이에요. 그래서 ${whyEffect}. ${withJosa(luckName, '은는')} ${p.score}점으로 ${WHY_TAIL[p.band]}`;

  // 어제보다 왜 오르고 떨어졌는지: 어제와 오늘 날의 성격을 대고, 그 성격이 이 고민에서 만드는 장면을 말한다.
  // 장면 문장은 제미나이가 미리 여러 벌 뽑아 둔 것(whyChange.ts)을 날짜로 돌려 같은 말이 잘 안 겹친다(사장님 11-25)
  // 같은 성격의 날이 이어졌는데 점수가 바뀐 건, 오늘 들어온 글자가 내 사주 글자와 맞거나 부딪혀서다. 그 자리를 이름으로 댄다
  const sameWhy = (dir: 'up' | 'down') => {
    // 오른 날엔 잘 맞는 자리, 떨어진 날엔 부딪히는 자리만 댄다. 방향이 맞는 자리가 없으면 자리 얘기는 하지 않는다(11-25: '어긋나서 올랐어요' 사고)
    const row = p.read.todayMeet.rows.find((r: { k: string; rel: string }) => (dir === 'up') === /잘 맞는|힘이 모이는/.test(r.rel));
    if (!row) return '';
    const spot = row.k.replace(/[과와] 오늘$/, '');
    return `다만 오늘은 내 사주의 ${spot} 글자와 ${row.rel.split(', ')[0]}이라 점수가 ${dir === 'up' ? '올랐어요' : '내려갔어요'}.`;
  };
  const changeWhy = (dir: 'up' | 'down') => {
    const g = p.read.todayGroup;
    const same = p.yGroup === g;
    const optPool = SCENE_BY_OPTION[`${p.concernKey}/${opt}`]?.[g]?.[dir] ?? [];
    const pool = !same && optPool.length ? optPool : WHY_CHANGE[p.concernKey]?.[same ? 'same' : g]?.[dir] ?? [];
    const line = pool.length ? pool[Number(p.dateKey.replace(/-/g, '')) % pool.length] : BAND_WHY[p.band];
    const head = !p.yGroup ? `오늘은 ${GROUP_DAY[g]} 날이에요.`
      : same ? `어제도 오늘도 ${GROUP_DAY[g]} 날이에요.`
      : `어제는 ${GROUP_DAY[p.yGroup]} 날이었는데, 오늘은 ${GROUP_DAY[g]} 날로 바뀌었어요.`;
    // 같은 날이 이어진 경우엔 맞고 부딪히는 자리 설명이 더 구체적이라 그걸로 끝낸다
    // 같은 성격이 이어진 날: 맞거나 부딪히는 자리를 대고, 장면은 이 고민에 맞는 문장으로(일반 문장 '답장은~' 이 돈 고민에 붙던 문제)
    const spot = same ? sameWhy(dir) : '';
    const scenePool = optPool.length ? optPool : WHY_CHANGE[p.concernKey]?.[g]?.[dir] ?? [];
    const sceneLine = scenePool.length ? scenePool[Number(p.dateKey.replace(/-/g, '')) % scenePool.length] : line;
    // 같은 날 두 번째 분야부터는 날 이야기(head)를 빼고 이 분야 이유만. 분야마다 같은 첫 줄이 되풀이됐다(12-11)
    const h = p.seen ? '' : `${head} `;
    return spot ? `${h}${spot} ${sceneLine}` : `${h}${line}`;
  };

  // 쪽지 아래 '이어서 물어보기 좋은 질문'. 사주핑처럼 답 내용에 붙은 구체적인 질문을 띄우고,
  // 사용자가 '이제 됐어' 를 누르거나 다 물으면 다음으로 넘어간다(사장님 11-24: '왜 그래/다른 건' 이 뭐냐).
  const whenOpt = WHEN_OPT[`${p.concernKey}/${opt}`];
  const turns: { k: string; btn: string; say: ReactNode }[] = [
    ...(p.delta && Math.abs(p.delta) >= 5 ? [{
      k: 'delta', btn: `어제보다 ${withJosa(luckName, '이가')} 왜 ${p.delta > 0 ? '올랐어' : '떨어졌어'}?`,
      say: <Lines text={changeWhy(p.delta > 0 ? 'up' : 'down')} />,
    }] : []), // 점수만 묻는 질문은 뺐다. 쪽지 '왜 그런가요' 끝 줄과 같은 답이었다(12-11)
    // 쪽지에 적은 할 일·하지 말 일의 이유를 묻는다
    { k: 'do', btn: '할 일은 왜 그거야?', say: restDay
      ? <><span className="kc-s">오늘 {luckName}이 {p.score}점으로 {bandWord}.</span><Lines text={[...ansWhy, '이런 날은 무리하지 않고 쉬어 가는 게 좋아요.'].join(' ')} /></>
      : <>{doItems.map((x) => <span key={x.action} className="kc-s kc-why"><span className="kc-k">{x.action}</span>{x.why}</span>)}</> },
    { k: 'dont', btn: '하지 말라는 건 왜 그래?', say: <>{dontItems.map((x) => <span key={x.action} className="kc-s kc-why"><span className="kc-k">{x.action}</span>{x.why}</span>)}</> },
    ...(p.days.good.length === 2 ? [{ k: 'when', btn: whenOpt?.[1] ?? WHEN_Q[p.concernKey], say: <><span className="kc-s">앞으로 한 달 사이에는 {dayLabel(p.days.good[0])}과 {dayLabel(p.days.good[1])}이 {whenOpt?.[0] ?? DAY_TITLE[p.concernKey]}이에요.</span><span className="kc-s">{`그 사이 ${luckName}이 가장 높게 나오는 두 날이라서 그래요.`}</span>{p.days.bad ? <span className="kc-s">{`${dayLabel(p.days.bad)}은 ${luckName}이 가장 낮게 나와서 피하는 게 좋아요.`}</span> : null}</> }] : []),
    ...(month ? [{ k: 'month', btn: `이번 달 ${luckName}은?`, say: <Lines text={month.v} /> }] : []),
    // 앞날이 궁금할 때: 내일 점수와 내일 쪽지 예고(11-25 사장님: 앞으로가 더 궁금하면)
    ...(p.tomorrowScore ? [{ k: 'tomorrow', btn: '내일은 어때?', say: <Lines text={`내일 ${luckName}은 ${p.tomorrowScore}점으로 ${p.tomorrowScore > p.score + 4 ? `오늘보다 ${p.tomorrowScore - p.score}점 높아요. 오늘 미룬 일이 있으면 내일 하세요.` : p.tomorrowScore < p.score - 4 ? `오늘보다 ${p.score - p.tomorrowScore}점 낮아요. 꼭 할 일은 내일 말고 오늘 해 두세요.` : '오늘이랑 비슷해요. 오늘 하던 대로 내일도 하면 돼요.'} 자세한 건 내일 쪽지에 적어 올게요.`} /> }] : []),
  ];
  const DONE = '오늘은 여기까지 할게요';

  // 1) 쪽지부터: 질문, 답, 점수, 하면 좋은 것과 주의할 것, 행운의 아이템
  note(<>
    <p className="kc-note__top">{p.cont ? <span>{p.concernLabel} 풀이</span> : <span><span className={`rn-note__kind rn-note__kind--${p.note.kindClass}`}>{p.note.kind}</span> {p.note.name} 쪽지</span>}<span>{dayLabel(p.dateKey)}</span></p>
    <p className="kc-note__score kc-note__score--top">{luckName} <b className="num">{p.score}점</b>{p.delta ? <span>어제보다 {Math.abs(p.delta)}점 {p.delta > 0 ? '상승' : '하락'}</span> : null}</p>
    <div className="kc-note__sec">
      <p className="kc-note__k">오늘의 질문</p>
      <p className="kc-note__q">{p.answer.q.replace(/까\?$/, '까요?')}</p>
    </div>
    <div className="kc-note__sec">
      <p className="kc-note__k">까치의 답</p>
      <p className="kc-note__ans"><Lines text={splitSentences(pick.line).slice(0, 2).join(' ')} /></p>
    </div>
    <div className="kc-note__sec">
      <p className="kc-note__k">오늘 생길 일</p>
      <p className="kc-note__v"><Lines text={`${scene.head} ${scene.scene}`} /></p>
    </div>
    <div className="kc-note__sec">
      <p className="kc-note__k">왜 그런가요</p>
      <p className="kc-note__v"><Lines text={p.seen ? `${withJosa(luckName, '은는')} ${p.score}점으로 ${WHY_TAIL[p.band]}` : why} /></p>
    </div>
    {/* 사장님 11-24: 오늘 할 일과 하지 말아야 할 일을 쪽지에서 말해 주고, 대화는 그다음 */}
    <div className="kc-note__sec">
      <p className="kc-note__k">오늘 할 일</p>
      <ul className="kc-note__list">{doItems.map((x) => <li key={x.action}>{x.action}{x.why ? <span className="kc-note__why">{splitSentences(x.why).map((s) => <span key={s} className="kc-s">{s}</span>)}</span> : null}</li>)}</ul>
    </div>
    <div className="kc-note__sec">
      <p className="kc-note__k">오늘 하지 말아야 할 일</p>
      <ul className="kc-note__list kc-note__list--no">{dontItems.map((x) => <li key={x.action}>{x.action}{x.why ? <span className="kc-note__why">{splitSentences(x.why).map((s) => <span key={s} className="kc-s">{s}</span>)}</span> : null}</li>)}</ul>
    </div>
    {p.goods && !p.seen ? <p className="kc-note__lucky">행운의 아이템 <b>{p.goods.color} 소품, {p.goods.direction === '가운데' ? '가운데 자리' : `${p.goods.direction} 방향의 자리`}</b>{p.goods.el ? <span className="kc-note__why"><span className="kc-s">{`${p.goods.color}${hasBatchim(p.goods.color) ? '은' : '는'} 오행으로 ${p.goods.el}에 드는 색이에요.`}</span><span className="kc-s">{`${p.name ? `${p.name}님 ` : ''}사주에 꼭 필요한 게 ${p.goods.el}${hasBatchim(p.goods.el) ? '이라' : '라'} 곁에 두면 모자란 쪽을 채워 줘요.`}</span></span> : null}</p> : null}
  </>);

  // 하루 흐름(11-26 순서 바꿈): 쪽지 → 어제 정한 일 확인 → 까치 질문 하나 → 오늘 할 일 정하기 → 궁금한 것(AI) → '이제 됐어' 면 바로 끝인사.
  // 어느 질문에서든 '오늘은 그만할래' 로 끝낼 수 있다.
  // 쪽지 내용을 먼저 다 보여 주고, 묻는 건 그다음에 한다(사장님 11-24: 쪽지를 뽑았는데 질문부터 나오면 말이 안 된다)
  // 뽑은 쪽지를 까치가 받아 준다. 다시 뽑아도 어떤 쪽지가 왔는지 대화가 먼저 짚는다(11-30)
  if (!p.cont) bot(p.note.again ? <><span className="kc-s">{`어제랑 같은 ${p.note.name} 쪽지가 또 왔네요.`}</span><span className="kc-s">그래도 한마디랑 할 일은 오늘 걸로 새로 적었어요.</span></> : `오늘 쪽지는 ${p.note.name}${hasBatchim(p.note.name) ? '이에요' : '예요'}.`, KKACHI.happy);

  // AI 가 이어 말한 답(없으면 미리 써 둔 말). 받는 중이면 '쓰는 중' 에서 멈춘다
  // 미리 써 둔 말 가운데 오늘 화면에 나온 것. AI 에 넘겨서 같은 말을 되풀이하거나 거꾸로 말하지 않게 한다(12-04)
  const spoken: string[] = [];
  const said = (key: string, fallback: string, face?: string) => {
    spoken.push(reacts[key] ?? fallback);
    if (reacting === key) { if (!stopped) { items.push(<Typing />); stopped = true; } return; }
    bot(<Lines text={reacts[key] ?? fallback} stagger={freshReact.current.has(key)} />, face);
  };
  // 버튼 답에 이유가 없으면 오늘 운으로 이유를 붙인다(12-04 사장님: 대답만 하고 이유를 안 말한다).
  // '~다면,' 은 가정이라 이유로 치지 않는다. 숫자는 '오늘 정하기' 답에서 말하니 여기선 말로만
  const HAS_WHY = /라서|이라|라 |니까|이니|거든요|때문|점이|점으로|날이(니|라|어서|에요)|해서|어서 |아서 |으니|날엔|날에는/;
  const dayWhy = `${luckName}이 ${p.band === 'good' ? '좋은' : p.band === 'ok' ? '무난한' : '조금 약한'} 편이라서 그래요.`;
  const withWhy = (t: string) => (HAS_WHY.test(t.replace(/^[^,]*다면,\s*/, '')) ? t : `${t} ${dayWhy}`);
  const noTip = `알겠어요. 기억해 둘게요. 오늘은 ${luckName}이 ${p.band === 'hard' ? '조금 약한 날이라 쪽지에 적은 하지 말아야 할 일만 피해도 충분해요' : `${p.band === 'good' ? '좋은' : '무난한'} 날이라 쪽지에 적은 할 일 하나부터 해 보면 좋아요`}.`;
  // 버튼 답은 미리 써 둔 문장으로 한다(12-03 영업이익 40%: 버튼 답마다 AI 를 부르면 하루 광고 수익보다 AI 비용이 컸다).
  // 오늘 이미 AI 가 써 둔 답(reacts)은 그대로 보여 준다

  // 첫 대화에서 이미 어땠는지 묻고 답했으면 분야 쪽지에서 또 묻지 않는다(12-11 사장님: 본 걸 또 묻는다)
  const howInFirst = loadTalk(`howFirst:${p.dateKey}`) === `${lastKey}:${lastCk}`;
  if (yPlan && !howInFirst) {
    bot(<>{lastWhen} {didOf(yPlan).replace(/^이번엔\s*/, '')} 한 거, 해 보니 어땠어요?</>, KKACHI.base);
    if (yHow) {
      me(yHow);
      const prev = lastWhen === '어제' ? '어제' : '지난번';
      said('how', yHow === '잘 됐어'
        ? (p.band === 'hard' ? `잘했어요. 다만 오늘은 ${luckName}이 ${p.score}점으로 좀 약해서 ${prev}보다 가볍게 하는 게 좋겠어요.` : (p.band === 'good' ? `잘했네요. 오늘은 ${luckName}이 ${p.score}점이라 ${prev} 하던 대로 이어 가면 돼요.` : `잘했네요. 오늘은 ${luckName}이 ${p.score}점이라 ${prev}처럼만 해도 충분해요.`))
        : (p.band === 'good' ? `아쉬웠겠어요. 그래도 오늘은 ${luckName}이 ${p.score}점이라 ${prev}보다는 나은 날이에요.` : `그런 날도 있죠. 오늘은 ${luckName}이 ${p.band === 'ok' ? '무난한' : '조금 약한'} 날이라 쪽지에 적은 하지 말아야 할 일만 피해도 충분해요.`));
    } else ask(['잘 됐어', '별로였어'], (v) => { saveTalk(`how:${lastKey}:${lastCk}`, v); writeLog(readLog().map((r) => (r.d === lastKey && (r.c ?? ck) === lastCk ? { ...r, how: v, hd: p.dateKey } : r))); setYHow(v); });
  }

  const yearTalk = thisYear && nextYear
    ? `${nextYear.label} ${luckName}은 ${nextYear.score}점이에요. ${nextYear.score > thisYear.score + 2 ? `올해 ${thisYear.score}점보다 높아요. 올해 못 한 계획은 내년에 시작해도 늦지 않아요.` : nextYear.score < thisYear.score - 2 ? `올해 ${thisYear.score}점보다 조금 낮아요. 올해 안에 끝낼 수 있는 일은 올해 끝내 두세요.` : `올해 ${thisYear.score}점이랑 비슷해요. 지금 하던 걸 그대로 이어 가면 돼요.`}`
    : '';
  // 어제 끝에서 '내년 이야기는 내일' 이라고 한 날만 꺼낸다. 어제가 그런 날이었는지는 그제 기록이 없었는지로 안다
  const dayBefore = (() => { const d = new Date(`${p.yesterdayKey}T12:00:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  // 내년 이야기는 이 고민으로 처음 온 날 끝에 '내일' 로 미뤘다. 그 날이 지난번이었으면 지금 꺼낸다
  const promised = !readLog().some((r) => sameConcern(r.c) && r.d < lastKey) && dayBefore.length > 0;
  if (yPlan && (yHow || howInFirst) && yearTalk && promised) bot(<><span className="kc-s">{lastWhen === '어제' ? '어제' : '지난번에'} 말한 내년 얘기도 마저 할게요.</span><Lines text={yearTalk} /></>, KKACHI.base);


  // 기억한 내 이야기 하나를 오늘 운과 엮는다. 여럿이면 날마다 돌아가며 하나
  if (fact0) {
    const line = FACT_LINE[p.concernKey]?.[fact0.id]?.[fact0.ans]?.[p.band];
    if (line && !clashes(p.concernKey, opt, line)) bot(<Lines text={line} />, KKACHI.base);
  }

  // 7일 출석 선물
  if (p.week) {
    const thisWeek = readLog().filter((r) => r.d >= weekAgo(p.dateKey));
    bot(<>
      <span className="kc-s">7일 연속 와 줘서 이번 주를 정리해 봤어요.</span>
      <span className="kc-s"><span className="kc-k">까치와 정한 날</span> {thisWeek.length}번, 잘 됐다고 한 날 {thisWeek.filter((r) => r.how === '잘 됐어').length}번</span>
      {p.week.best ? <span className="kc-s"><span className="kc-k">가장 좋았던 날</span> {dayLabel(p.week.best.date)}({p.week.best.score}점)</span> : null}
      {p.week.next.length === 2 ? <span className="kc-s"><span className="kc-k">다음 주 좋은 날</span> {dayLabel(p.week.next[0])}, {dayLabel(p.week.next[1])}</span> : null}
    </>, KKACHI.happy);
  }

  // 일주 소개는 맞히기 앞에 둔다(11-30 끝인사 바로 앞에 끼어 있어 흐름이 끊겼다)
  if (firstDay && pillar) {
    bot(<><span className="kc-s">{p.name ? `${p.name}님은 ` : ''}{pillar.name}예요.</span><span className="kc-s">{withJosa(p.read.chart.ilgan.gloss, '을를')} 닮아 {pillar.nick}이에요.</span></>, KKACHI.base);
  }

  if (firstDay && p.clash && p.clash.past.length) {
    bot(<>사주를 보니 {p.clash.past.join('년이나 ')}년쯤 이사나 이직, 이별처럼 크게 바뀐 일이 있었을 것 같은데, 맞아요?</>);
    if (past) {
      me(past);
      // 틀렸으면 둘러대지 않고 인정한다(11-30 사장님: '아니'라고 했는데 마음속 결심이 바뀌었을 거라며 우김)
      bot(<Lines text={past === '맞아'
        ? `역시 그랬군요. ${p.clash.past.length > 1 ? '그 두 해' : '그해'}엔 사주와 정면으로 부딪히는 글자가 들어와서 큰 변화가 생기기 쉬워요. 이런 해는 ${p.clash.next}년에 다시 와요.`
        : '아, 아니었군요. 제가 잘못 봤네요.'} />);
    } else ask(['맞아', '아니'], (v) => { saveTalk('pastHit', v); saveTalk('pastHitDate', p.dateKey); saveTalk('pastHitCk', ck); setPast(v); });
  }

  // 하루에 하나씩 나에 대해 묻는다. 과거 맞히기를 한 날은 건너뛴다(질문이 몰리면 귀찮다)
  const pastDone = !p.clash?.past.length || !introHere || (!!past && !pastAskedToday);
  const today = askedToday ?? (pastDone ? nextAsk : undefined);
  if (today) {
    bot(<>궁금한 게 하나 있어요.<br /><b>{today.q}</b></>, KKACHI.base);
    if (answers[today.id]) {
      me(answers[today.id]!.split('|')[0]);
      // 다음 날 '~라고 하셨죠' 로 쓰는 한마디에서 앞 문장만 빼면 오늘 바로 해 줄 조언이 된다
      const picked = answers[today.id]!.split('|')[0];
      const tip = FACT_LINE[p.concernKey]?.[today.id]?.[picked]?.[p.band];
      said(`ask:${today.id}`, tip && !clashes(p.concernKey, opt, tip) ? withWhy(tip.replace(/^[^.]*하셨죠\.\s*/, '')) : noTip);
    } else {
      ask(today.options, (v) => {
        const val = `${v}|${p.dateKey}`;
        saveTalk(askKey(today.id), val);
        saveTalk(`askedIn:${p.dateKey}:${ck}`, today.id);
        setAnswers((m) => ({ ...m, [today.id]: val }));
      });
    }
  }

  // 나에 대해 물을 게 다 떨어지면 오늘 질문
  if (!today && pastDone) {
    // 사람이 쓴 질문과 제미나이 초안을 다듬은 질문을 섞는다. 날짜로 돌려서 한 달 가까이 겹치지 않는다
    const pool = [...(KKACHI_TODAY[p.concernKey] ?? []), ...(KKACHI_TODAY_G[p.concernKey] ?? [])].filter((q) => !q.skip?.includes(opt))
      // 답은 AI 가 상황을 알고 쓰니 질문과 버튼 글만 상황에 맞으면 된다(못 받으면 위에서 어긋나는 미리 쓴 답은 안 쓴다)
      .map((q) => ({ ...q, options: fitOptions(p.concernKey, opt, q.q, q.options, () => []) }))
      .filter((q): q is typeof q & { options: string[] } => q.options !== null);
    const dayNo = Math.floor(Date.parse(`${p.dateKey}T12:00:00Z`) / 86400000);
    const tq = pool.length ? pool[dayNo % pool.length] : null;
    if (tq) {
      bot(tq.q, KKACHI.base);
      if (todayQ) {
        me(todayQ);
        const reply = tq.reply[todayQ]?.[p.band];
        said(`tq:${tq.id}`, reply && !clashes(p.concernKey, opt, reply) ? withWhy(reply) : noTip);
      } else {
        ask(tq.options, (v) => { saveTalk(`todayQ:${p.dateKey}:${ck}`, v); setTodayQ(v); });
      }
    }
  }

  // 끝인사는 궁금한 것까지 다 물은 뒤에 한다(오늘 할 일 정하기 → 궁금한 것 → 끝)
  let closing = '';
  // 끝인사에 행운의 한마디(11-26 사장님: 이제 됐다고 하면 행운을 주는 한마디로 끝나게)
  // 왜 이 색인지는 위 쪽지에 이미 있다. 끝인사는 챙길 것만 말한다(12-11)
  const luckyBye = p.goods && !p.seen ? `나갈 때 ${p.goods.color} 소품 하나 챙겨 가세요.` : '';
  const closeQ = close?.q ?? `오늘은 ${p.answer.ends[1]} 쪽으로 해 볼까요, 아니면 ${p.answer.ends[0]} 쪽으로 갈까요?`;
  const closeOpts = close ? close.opts : [{ btn: p.answer.ends[1], did: `${p.answer.ends[1]} 쪽으로`, then: '' }, { btn: p.answer.ends[0], did: `${p.answer.ends[0]} 쪽으로`, then: '' }];
  bot(`그럼 ${closeQ}`, KKACHI.love);
  if (plan) {
    me(btnOf(plan));
    const k = closeOpts.findIndex((o) => o.btn === btnOf(plan));
    // 쪽지 결론이 정말로 '미루라/하지 말라' 일 때만 반대 선택에 짚어 준다('짐작하는 시간을 줄이라' 는 연락과 안 부딪힌다)
    const holdBack = p.band === 'hard';
    // 쪽지 결론 첫 문장을 '~라고 했어요' 로 돌려 말한다
    const noteSaid = ansSents[0].endsWith('좋아요.') ? ansSents[0].replace(/좋아요\.$/, '좋다고 했어요.')
      : /(이에요|예요)\.$/.test(ansSents[0]) ? ansSents[0].replace(/이에요\.$/, '이라고 했어요.').replace(/예요\.$/, '라고 했어요.')
      : /괜찮아요\.$/.test(ansSents[0]) ? ansSents[0].replace(/괜찮아요\.$/, '괜찮다고 했어요.')
      : /해요\.$/.test(ansSents[0]) ? ansSents[0].replace(/해요\.$/, '하다고 했어요.')
      : `${ansSents[0].replace(/\.$/, '')}라고 했어요.`;
    // 지난번과 같은 쪽을 고르면 같은 말을 되풀이하지 않고 오늘 쪽지의 할 일로 이어 준다(12-03: 버튼 답을 미리 쓴 문장으로 되돌리며)
    const again = !!yPlanSaved && btnOf(yPlanSaved) === btnOf(plan);
    const then = again
      ? `${lastWhen === '어제' ? '어제랑' : '지난번이랑'} 같은 쪽이네요. ${(closeOpts[k]?.then ?? '').replace(/^좋아요\.\s*/, '').replace(/^오늘은\s*/, '')}`.trim()
      : (closeOpts[k]?.then ?? '').replace(/^좋아요\.\s*/, '').replace(/^오늘은\s*/, '');
    // 고른 쪽이 오늘 운과 맞는지 한마디 붙인다. 0 은 적극적인 쪽, 1 은 조심하는 쪽
    // 고른 쪽에 맞장구만 치지 않고 늘 이유(오늘 점수와 날의 결)를 같이 말한다(12-04 사장님: 대답만 하고 이유 설명을 안 한다)
    const fit = k === 0
      ? (holdBack ? `오늘은 ${luckName}이 ${p.score}점으로 조금 약한 날이라 쪽지에서는 ${noteSaid.replace(/^오늘은\s*/, '')} 그래도 해 보기로 했으면 이렇게 해 보세요.` : p.band === 'good' ? `좋아요. 오늘은 ${luckName}이 ${p.score}점이라 해 볼 만해요.` : `좋아요. ${luckName}이 ${p.score}점으로 무난한 날이라 해 봐도 돼요. 쪽지에서는 ${noteSaid.replace(/^오늘은\s*/, '')} 그 선만 지키면 돼요.`)
      : (p.band === 'good' ? `좋아요. ${luckName}이 ${p.score}점으로 좋은 날이지만, 먼저 살펴보고 움직이면 실수할 일이 더 줄어요.` : p.band === 'ok' ? `좋아요. ${luckName}이 ${p.score}점으로 무난한 날이라 한 번 더 살펴보고 정해도 늦지 않아요.` : `좋아요. ${luckName}이 ${p.score}점으로 조금 약한 날이라 오늘은 그게 맞아요.`);
    // 같은 쪽을 또 고른 날은 운 한마디를 빼고 바로 할 일로 잇는다(앞뒤 말이 따로 놀았다)
    // 같은 쪽이어도 오늘 이유는 말한다(12-04): 좋아요. 어제랑 같은 쪽이네요. + 오늘 점수 이유 + 할 일
    const [sameLine, ...thenRest] = then.split(/(?<=\.)\s+/);
    said('plan', again ? `좋아요. ${sameLine} ${fit.replace(/^좋아요\.\s*/, '')} ${thenRest.join(' ')}`.trim() : then ? `${fit} ${then}` : fit, KKACHI.happy);
    // 내년 이야기는 아직 안 한 날만 내일로 미룬다(오늘 이미 했으면 또 미루지 않는다)
    const yearDone = !!yPlanSaved; // 어제 기록이 없는 날(처음이거나 쉬었다 온 날)만 내년 이야기를 내일로 미룬다
    // 내일 어땠는지는 하나만 묻는다. 약속도 그날 첫 분야에서만 한다(12-11: 분야마다 같은 끝인사)
    closing = `오늘은 여기까지예요. ${luckyBye}${p.seen ? '' : ' 오늘 정한 거 해 보고, 내일 쪽지 받을 때 어땠는지 알려 주세요.'}${nextYear && !yearDone ? ` ${nextYear.label} ${luckName} 얘기는 내일 이어서 할게요.` : ''}`.replace(/\s+/g, ' ');
  } else ask(closeOpts.map((o) => o.btn), (v) => {
    const o = closeOpts.find((x) => x.btn === v)!;
    const val = `${o.btn}|${o.did}`;
    saveTalk(`plan:${p.dateKey}:${ck}`, val);
    writeLog([...readLog().filter((r) => !(r.d === p.dateKey && r.c === ck)), { d: p.dateKey, c: ck, plan: val }]);
    setPlan(val);
  });

  // 3) 쪽지에서 궁금한 것. 답은 AI가 그 자리에서 쓴다(같은 말 반복 방지, 11-25). 실패하면 미리 써 둔 답.
  //    고민 하나에 하루 3번 무료, 광고 한 번에 2번 더(사주핑의 '핑' 자리를 보상형 광고가 맡는다).
  const yKey = shiftDay(p.dateKey, -1);
  const yFrees = readJson<string[]>(`aiq:${yKey}:${ck}`, []);
  const yAsked = readJson<string[]>(`steps:${yKey}:${ck}`, [])
    .filter((k) => k !== 'done')
    .map((k) => (k.startsWith('f') ? yFrees[Number(k.slice(1))] ?? '' : turns.find((x) => x.k === k)?.btn ?? ''))
    .filter(Boolean);
  const ctx = [
    `오늘 날짜: ${dayLabel(p.dateKey)} (내일은 ${dayLabel(shiftDay(p.dateKey, 1))}, 모레는 ${dayLabel(shiftDay(p.dateKey, 2))}). 자료의 날짜는 모두 오늘 이후다`,
    `고민: ${p.concernLabel}`,
    // 고른 상황을 꼭 넘긴다. 없으면 사귀는 사람에게 썸처럼, 헤어진 사람에게 연애 중처럼 답했다(12-02)
    `고른 상황: ${findConcern(p.concernKey).options.find((o) => o.key === p.read.optionKey)?.label ?? '안 고름'} (이 상황에 맞는 말만 한다. 다른 관계를 지어내지 않는다)`,
    p.concernKey === 'love' && opt === 'past' ? '끝난 사이다. 다시 연락하거나 만나라고 권하지 않는다. 답장 이야기도 하지 않는다' : '',
    `뽑은 쪽지: ${p.note.name}(${p.note.kind})${p.note.msg ? `, 쪽지 한마디: ${p.note.msg}` : ''}`,
    `오늘 쪽지 질문: ${p.answer.q}`,
    `쪽지 결론과 풀이: ${pick.line}`,
    `오늘 ${luckName}: ${p.score}점(${bandWord.replace(/이에요$/, '')})${p.delta ? `, 어제 ${luckName} ${p.score - p.delta}점에서 ${Math.abs(p.delta)}점 ${p.delta > 0 ? '상승' : '하락'}` : ''}`,
    `오늘 날의 성격: ${GROUP_DAY[p.read.todayGroup]} 날${p.yGroup ? `(어제는 ${GROUP_DAY[p.yGroup]} 날)` : ''}`,
    pillar ? `타고난 일주(성향, 오늘 날 아님): ${pillar.name}, ${pillar.nick}` : '',
    `오늘 생길 일: ${scene.head} ${scene.scene}`,
    `오늘 할 일: ${doItems.map((x) => `${x.action}${x.why ? `(${x.why})` : ''}`).join(' / ')}`,
    `하지 말아야 할 일: ${dontItems.map((x) => `${x.action}${x.why ? `(${x.why})` : ''}`).join(' / ')}`,
    p.goods ? `행운의 아이템: ${p.goods.color} 소품, ${p.goods.direction} 방향` : '',
    month ? `이번 달: ${month.v}` : '',
    p.days.good.length === 2 ? `앞으로 한 달 좋은 날: ${dayLabel(p.days.good[0])}, ${dayLabel(p.days.good[1])}${p.days.bad ? `, 피할 날: ${dayLabel(p.days.bad)}` : ''}` : '',
    p.tomorrowScore ? `내일 ${luckName}: ${p.tomorrowScore}점` : '',
    yearTalk ? `내년: ${yearTalk}` : '',
    spoken.length ? `까치가 오늘 이미 한 말: ${spoken.join(' ')}` : '',
    known.length ? `사용자가 전에 알려 준 것: ${known.map((a) => `${a.k} ${answers[a.id]!.split('|')[0]}`).join(', ')}` : '',
    plan ? `오늘 사용자가 까치와 정한 일: ${didOf(plan)}(이 선택을 존중하고 반대로 권하지 않는다)` : '',
    yPlan ? `지난번 까치와 정한 일: ${didOf(yPlan)}${yHow ? `(결과: ${yHow})` : ''}` : '',
    yAsked.length ? `어제 사용자가 까치에게 물었던 것: ${yAsked.join(' / ')}` : '',
  ].filter(Boolean).join('\n');
  const MORE = NONE_MORE;
  const qOf = (k: string) => (k.startsWith('f') ? frees[Number(k.slice(1))] ?? '' : turns.find((x) => x.k === k)?.btn ?? '');
  // 버튼 답(reacts)도 넘겨야 같은 말(일주 소개 같은)을 되풀이하지 않는다(12-02)
  const history = (): AiTurn[] => [...Object.values(reacts).map((a) => ({ q: '(까치가 물은 것에 버튼으로 답함)', a })), ...steps.filter((k) => ai[k]).map((k) => ({ q: qOf(k), a: ai[k] }))];
  const askAI = async (k: string, q: string) => {
    setPending(k);
    setFailQ(null);
    // 답이 빨리 와도 '쓰는 중' 을 잠깐은 보여 준다(11-30: 고민도 없이 바로 뜬다)
    let [r] = await Promise.all([askKkachi(q, ctx, history()), new Promise((res) => window.setTimeout(res, 1200))]);
    if (!r) r = await askKkachi(q, ctx, history());
    if (r) {
      fresh.current.add(k);
      setAi((m) => { const nx = { ...m, [k]: r.a }; saveTalk(`ai:${p.dateKey}:${ck}`, JSON.stringify(nx)); return nx; });
      setNexts((n) => { const nx = [...r.next, ...n.filter((x) => !r.next.includes(x))].slice(0, 6); saveTalk(`ainext:${p.dateKey}:${ck}`, JSON.stringify(nx)); return nx; });
    } else if (k.startsWith('f')) {
      // 직접 물은 질문은 기록에서 빼고 버튼으로 돌려준다
      setSteps((st) => { const nx = st.filter((x) => x !== k); saveTalk(`steps:${p.dateKey}:${ck}`, JSON.stringify(nx)); return nx; });
      setFrees((f) => { const nx = f[f.length - 1] === q ? f.slice(0, -1) : f; saveTalk(`aiq:${p.dateKey}:${ck}`, JSON.stringify(nx)); return nx; });
      setFailQ(q);
    }
    setPending(null);
  };
  useEffect(() => {
    const last = steps[steps.length - 1];
    if (!last?.startsWith('f') || ai[last]) return;
    const ns = steps.slice(0, -1); saveTalk(`steps:${p.dateKey}:${ck}`, JSON.stringify(ns)); setSteps(ns);
    if (Number(last.slice(1)) === frees.length - 1) { const nf = frees.slice(0, -1); saveTalk(`aiq:${p.dateKey}:${ck}`, JSON.stringify(nf)); setFrees(nf); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pushStep = (k: string) => { const nx = [...steps, k]; saveTalk(`steps:${p.dateKey}:${ck}`, JSON.stringify(nx)); setSteps(nx); };

  const countKey = `aicount:${p.dateKey}:${p.concernKey}`;
  const counts = readJson<Record<string, number>>(countKey, {});
  bot(<><span className="kc-s">{p.name ? `${p.name}님, ` : ''}더 궁금한 거 있으면 아래에서 골라 보세요.</span><span className="kc-s kc-hint">질문에는 AI가 답해요</span></>, p.bird);
  const qSteps = steps.filter((k) => k !== 'done');
  // 알림은 '내일은 어때?' 답 바로 뒤에서 먼저 묻는다. 내일이 궁금한 그 순간이 받겠다고 하기 제일 좋은 때다(12-18 사장님: 알림 받고 싶다 이렇게 떠야지)
  let notiShown = false;
  for (const k of qSteps) {
    // 답을 못 받은 직접 질문(예전 기록)은 물음만 덩그러니 남기지 않는다
    if (k.startsWith('f') && !ai[k] && pending !== k) continue;
    me(qOf(k));
    const t = turns.find((x) => x.k === k);
    const names = k === 'do' ? doList : k === 'dont' ? dontList : null;
    // 할 일 목록은 바로 위 쪽지에 있고 AI 답이 항목마다 이름을 짚어 설명한다. 목록을 다시 늘어놓지 않는다(12-11 사장님: 본 걸 또 보여 준다)
    if (t && names && !ai[k] && pending !== k) bot(t.say);
    if (pending === k) { if (!stopped) { items.push(<Typing />); stopped = true; } break; }
    if (ai[k]) bot(<Lines text={ai[k]} stagger={fresh.current.has(k)} />);
    else if (t && !names) bot(t.say);
    if (k === 'tomorrow') { notiTalk(); if (stopped) break; }
  }
  if (failQ && !pending) bot(<>{FAIL_LINES.map((t) => <span key={t} className="kc-s">{t}</span>)}</>);
  if (steps.includes('done')) me(DONE);
  // 답을 못 받은 직접 질문은 횟수에서 뺀다(서버가 실패했는데 한도만 깎이지 않게)
  const usedHere = qSteps.filter((k) => k !== 'tomorrow' && (ai[k] || turns.some((x) => x.k === k))).length;
  // 같은 고민의 다른 쪽지에서 물은 것까지 더한다. 대화마다 쓴 수를 적어 두고 합친다
  if (usedHere > 0 && counts[ck] !== usedHere) saveTalk(countKey, JSON.stringify({ ...counts, [ck]: usedHere }));
  const used = usedHere + Object.entries(counts).reduce((a, [c, n]) => a + (c === ck ? 0 : n), 0);
  const limit = AI_FREE + bonus * AI_PER_AD;
  const left = turns.filter((x) => !steps.includes(x.k));
  // 보여 줄 질문: AI 가 제안한 것 + 앞의 질문 + '내일은 어때?'
  const fut = left.find((x) => x.k === 'tomorrow');
  // '내일은 어때?' 버튼이 있으면 내일 묻는 제안은 겹치니 뺀다
  const fixedN = left.filter((x) => x.k !== 'tomorrow').length + (fut ? 1 : 0);
  const aiNext = [...(failQ ? [failQ] : []), ...nexts, ...(FIELD_SEED[p.concernKey] ?? [])]
    .filter((q, i, a) => a.indexOf(q) === i && (q === failQ || (!frees.includes(q) && !turns.some((x) => x.btn === q) && !(fut && /내일/.test(q)))))
    .slice(0, Math.max(2, 3 - fixedN));
  const offer = [...left.filter((x) => x.k !== 'tomorrow').slice(0, Math.max(0, (fut ? 2 : 3) - aiNext.length)), ...(fut ? [fut] : [])];
  const askFree = (q: string) => {
    acted.current = true;
    const k = `f${frees.length}`;
    const nf = [...frees, q];
    saveTalk(`aiq:${p.dateKey}:${ck}`, JSON.stringify(nf));
    setFrees(nf); pushStep(k); void askAI(k, q);
  };
  if (!steps.includes('done') && !pending) {
    if (used < limit) {
      if (used && !stopped && !ended) items.push(<p className="kc-left">남은 질문 <b className="num">{limit - used}</b>번</p>);
      ask([...aiNext, ...offer.map((x) => x.btn), ...(used ? [DONE] : [])], (v) => {
        if (v === DONE) return pushStep('done');
        if (aiNext.includes(v)) return askFree(v);
        const t = turns.find((x) => x.btn === v)!;
        // 점수가 왜 바뀌었는지·좋은 날·내일은 사주 계산으로 정해진 답이라 AI 에 맡기지 않는다
        // (12-04 점검: AI 가 '53점으로 낮아졌거든요' 처럼 질문을 되풀이하는 걸 이유라고 댔다)
        pushStep(t.k);
        const names = t.k === 'do' ? doList : t.k === 'dont' ? dontList : null;
        if (!['tomorrow', 'delta', 'when'].includes(t.k)) void askAI(t.k, names ? `${t.btn} (${names.join(', ')}. 하나씩 왜 오늘 ${t.k === 'do' ? '그 일을 하라는지' : '그 일을 하지 말라는지'} 이유를 대 줘)` : t.btn);
      }, used > 0);
    } else if (bonus >= MAX_ADS) {
      bot(<><span className="kc-s">오늘 {luckName} 질문은 여기까지예요.</span><span className="kc-s">내일 새 쪽지가 오면 다시 {AI_FREE}번 물어볼 수 있어요.</span></>);
      ask([DONE], () => pushStep('done'), true);
    } else {
      if (adsLive()) bot(<><span className="kc-s">여기서부터는 질문 {AI_PER_AD}번마다 짧은 광고가 한 번 나와요.</span><span className="kc-s">광고를 바로 닫아도 이야기는 이어져요.</span></>);
      ask([MORE, DONE], async (v) => {
        if (v === DONE) return pushStep('done');
        await showRewardAd('concern');
        const nb = bonus + 1; saveTalk(`aibonus:${p.dateKey}:${p.concernKey}`, String(nb)); setBonus(nb);
      }, true);
    }
  }

  // 끝인사 뒤에 까치가 내일 알림을 묻는다. 결과를 다 본 자리라 받겠다는 사람이 많다(조사: 가치 본 뒤 묻기).
  // '응' 이면 토스 동의 창이 뜬다. 오늘 이미 답했으면 그 답을 그대로 다시 보여 준다
  function notiTalk() {
    if (notiShown || stopped || notiElsewhere || (!notiPick && (!p.onAskNoti || !notiNoOk(p.dateKey)))) return;
    notiShown = true;
    bot(<Lines text="내일 아침 10시에 새 쪽지 물고 오면 알림 보내 드릴까요?" />, KKACHI.happy);
    if (!notiPick) {
      items.push(<Pick options={[NOTI_YES, NOTI_NO]} onStop={null} onPick={(v) => {
        acted.current = true;
        if (v === NOTI_NO) {
          const n = Number((loadTalk('notiNo') ?? '|0').split('|')[1]) + 1;
          saveTalk('notiNo', `${p.dateKey}|${n}`);
          saveTalk(`noti:${p.dateKey}`, 'no'); saveTalk(`notiCk:${p.dateKey}`, ck); setNotiPick('no');
          return;
        }
        setNotiPick('wait');
        saveTalk(`notiCk:${p.dateKey}`, ck);
        void p.onAskNoti?.().then((r) => { saveTalk(`noti:${p.dateKey}`, r); setNotiPick(r); });
      }} />);
      stopped = true;
      return;
    }
    me(notiPick === 'no' ? NOTI_NO : NOTI_YES);
    if (notiPick === 'wait') { items.push(<Typing />); stopped = true; return; }
    bot(<Lines text={notiReply(notiPick)} />, KKACHI.happy);
  }

  // 끝인사 다음, 같은 대화창에서 다른 분야 쪽지로 잇는다(12-07). 고르기 버튼이 떠 있어도 이 쪽지 대화는 끝난 것으로 본다
  let waitingNext = false;
  function nextTalk() {
    if (stopped || !p.onNext) return;
    const others = CONCERNS.filter((c) => c.key !== p.concernKey);
    bot('다른 분야도 이야기해 볼까요?', KKACHI.base);
    if (!nextKey) {
      items.push(<Pick options={others.map((c) => c.label)} onPick={(v) => {
        acted.current = true;
        const c = others.find((x) => x.label === v)!;
        setNextKey(c.key);
        if (p.drawn?.includes(c.key)) setLeaving(v);
      }} onStop={null} />);
      stopped = true; waitingNext = true;
      return;
    }
    const c = findConcern(nextKey);
    me(c.label);
    if (p.drawn?.includes(nextKey)) {
      bot(`아까 나눈 ${c.label} 이야기를 다시 꺼낼게요.`, KKACHI.happy);
      stopped = true; waitingNext = true;
      return;
    }
    const oa = optionAsk(c, p.dateKey);
    bot(oa.text, KKACHI.base);
    if (leaving) { me(leaving); bot(<GoOn label={c.label} ad={!!p.adNext} />, KKACHI.happy); stopped = true; waitingNext = true; return; }
    items.push(<Pick options={oa.options} ad={!!p.adNext} onPick={(v) => { acted.current = true; setLeaving(v); }} onStop={null} />);
    stopped = true; waitingNext = true;
  }

  // '이제 됐어' 를 누르면 더 묻지 않고 바로 끝인사(11-26 사장님: 이제 됐어 눌렀는데 왜 또 질문이 나와)
  if (plan && steps.includes('done')) {
    bot(<Lines text={closing} />);
    // 내일 다시 올 이유(12-03 하루 첫 쪽지 토스 포인트). '쌓여요' 는 보장처럼 읽혀서 조건과 횟수를 같이 말한다
    // 포인트 안내는 하루 처음 끝낸 대화에서만. 분야마다 붙어 한 화면에 여섯 번 쌓였다(12-10 퍼널 점검)
    const promoAt = loadTalk(`promo:${p.dateKey}`);
    if (promoOn() && (!promoAt || promoAt === ck)) { if (!promoAt) saveTalk(`promo:${p.dateKey}`, ck); bot(<Lines text={PROMO_LINE} />, KKACHI.happy); }
    notiTalk();
    nextTalk();
  }

  if (cut) {
    stopped = false;
    me(STOP_LABEL);
    // 넘어가려는 사람에게 알림·포인트 안내를 끼우지 않는다. 바로 분야를 묻는다(그건 대화를 끝까지 한 자리에서)
    bot(<Lines text={`좋아요. 이 이야기는 여기까지 할게요. 쪽지에 적은 할 일 하나만 해 보세요. ${luckyBye}`.replace(/\s+/g, ' ')} />, KKACHI.happy);
    nextTalk();
    stopped = true;
  }

  // 이미 다 답한 날 다시 열면 한 번에 보여 준다. 처음이면 0.7초마다 한 칸씩.
  const doneAtMount = useRef(!stopped || cut);
  // 오늘 이미 한 번이라도 답한 대화를 '다시 보기' 로 열면, 본 데까지는 바로 펼치고 멈춘 질문부터 잇는다(11-25)
  // 아무것도 안 누르고 나갔다 와도 이미 본 대화다. 나갈 때 떠 둔 대화가 있으면 처음부터 다시 치지 않는다(12-07 사장님: 이어 보기는 이어진 데서부터)
  const resumed = useRef(steps.length > 0 || !!plan || !!todayQ || !!askedToday || pastAskedToday || (!!yPlan && !!yHow) || loadThread(p.dateKey).some((t) => t.ck === ck));
  const [shown, setShown] = useState(() => (doneAtMount.current || resumed.current ? items.length : 1));
  const total = items.length;
  // 다음 말풍선은 앞 말풍선 길이만큼 기다렸다가 올린다(읽을 틈 없이 '막 나온다' 는 지적, 11-25). 쪽지 다음은 가장 오래 기다린다
  const boxRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (shown >= total) return;
    const last = boxRef.current?.querySelectorAll(':scope > div')[shown - 1]?.textContent?.length ?? 0;
    const t = window.setTimeout(() => setShown((n) => n + 1), Math.min(2600, Math.max(900, 500 + last * 22)));
    return () => window.clearTimeout(t);
  }, [shown, total]);
  const finished = (!stopped || cut || waitingNext) && shown >= total;
  // 다음 분야를 골랐으면 그 말풍선까지 바로 보여 주고 잠깐 뒤에 넘어간다
  useEffect(() => {
    if (!leaving || !nextKey || !p.onNext) return;
    setShown(total);
    const opt = p.drawn?.includes(nextKey) ? null : findConcern(nextKey).options.find((o) => o.label === leaving)?.key ?? null;
    const go = p.onNext;
    // 넘어가기 전에 지금 대화를 떠 둔다. 다음 분야 대화 위에 그대로 붙는다
    const t = window.setTimeout(() => { saveThread(p.dateKey, ck, boxRef.current); go(nextKey, opt); }, 900);
    return () => window.clearTimeout(t);
  }, [leaving]); // eslint-disable-line react-hooks/exhaustive-deps
  // 이 화면을 떠나거나 앱이 가려질 때 지금 대화를 떠 둔다. 다음 쪽지 위에 그대로 붙는다
  const boxEl = useRef<HTMLElement | null>(null);
  useEffect(() => { boxEl.current = boxRef.current; });
  useSaveOnHide(() => saveThread(p.dateKey, ck, boxEl.current));
  const { onDone } = p;
  useEffect(() => { if (finished) onDone?.(); }, [finished, onDone]);
  const endRef = useRef<HTMLDivElement>(null);
  // 오늘 이미 나눈 대화를 다시 열면 그리기 전에 대화 끝(멈춘 질문)에 놓는다(11-25, 12-09: 0.3초 뒤 툭 내려가던 것)
  const [still] = useState(() => (shown >= total ? total : 0));
  useLayoutEffect(() => { if (still) endRef.current?.scrollIntoView({ block: 'end' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 새로 열면 쪽지 머리로 부드럽게 내려가 읽게 두고, 누른 뒤엔 새 말풍선을 따라간다
  // 처음 쪽지를 다 펼친 뒤로는 아래 '더 자세히 보기' 를 다시 감추지 않는다. 질문마다 감췄다 보였다 하면 깜박인다(12-09 사장님)
  const grown = useRef(false);
  if (shown >= total) grown.current = true;
  useFollow(boxRef, endRef, !still, [shown, total]);

  return (
    <section ref={boxRef} className={shown < total && !still && !grown.current ? 'kc kc--growing' : 'kc'} aria-label="까치가 전하는 오늘의 쪽지" aria-live="polite">
      {/* 까치가 기억하는 것(12-03). 펼쳐서 하나씩 잊게 할 수 있다. div 가 아니라 aside 라 말풍선 순서 계산에 안 섞인다 */}
      {known.length || forgot ? (
        <aside className="kc-mem">
          <button type="button" className="kc-mem__h" aria-expanded={memOpen} onClick={() => setMemOpen((v) => !v)}>
            까치가 기억하는 것{known.length ? <> <b className="num">{known.length}</b>개</> : null} <span aria-hidden>{memOpen ? '접기' : '펼치기'}</span>
          </button>
          {memOpen ? (
            <span className="kc-mem__chips">
              {known.map((a) => (
                <span key={a.id} className="kc-mem__chip">
                  {a.k} {answers[a.id]!.split('|')[0]}
                  <button type="button" className="kc-mem__x" aria-label={`${a.k} 잊기`} onClick={() => forget(a.id)}>×</button>
                </span>
              ))}
            </span>
          ) : null}
          {forgot ? <span className="kc-mem__done">까치가 이 내용을 잊었어요.</span> : null}
        </aside>
      ) : null}
      {items.slice(0, shown).map((node, k) => <div key={k} className={k < still ? 'kc-item kc-still' : 'kc-item'}>{node}</div>)}
      {shown < total ? (
        <div className="kc-item kc-wait">
          <div className="kc-row">
            <span className="kc-face kc-face--blank" />
            <div className="kc-bub kc-typing" aria-label="까치가 쓰는 중"><i /><i /><i /></div>
          </div>
        </div>
      ) : null}
      <div ref={endRef} className="kc-end" />
    </section>
  );
}

// 분야를 고르면 같은 대화창에서 이어 간다. 쪽지는 하루 한 장이라 새로 물어 오지 않고, 그 쪽지를 이 분야로 풀어 준다(12-07 사장님)
function GoOn({ label, ad }: { label: string; ad: boolean }) {
  return (
    <>
      <span className="kc-s">좋아요.</span>
      <span className="kc-s">오늘 쪽지를 {label} 쪽으로 풀어 볼게요.</span>
      {ad ? <span className="kc-s"><AdBadge label="광고" /> 짧은 광고가 한 번 나온 뒤 이어서 이야기해요.</span> : null}
    </>
  );
}

// 까치가 쪽지를 물어 오는 동안. 광고가 나오면 여기서 먼저 알린다(예고 없이 뜨면 이상하다는 실기기 지적)
export function Arriving({ name, ad }: { name: string | null; ad: boolean }) {
  return (
    <section className="kc" aria-label="까치가 쪽지를 물어 오는 중">
      <Bot face={KKACHI.happy}>
        <span className="kc-s">{name ? `${name}님, ` : ''}오늘 쪽지 물어 올게요.</span>
        {ad ? <span className="kc-s"><AdBadge label="광고" /> 쪽지를 건네기 전에 짧은 광고가 한 번 나와요.</span> : null}
      </Bot>
      <Typing />
    </section>
  );
}

// 하루 첫 대화. 까치가 물어 온 쪽지를 건네고, 오늘 전체 운이 왜 그런지 말한 뒤, 분야를 물어 같은 창에서 잇는다
// (12-07 사장님: 쪽지 고르기 없이 까치가 물어 오고, 전체 운은 무슨 기운인지 더 이야기하고, 대화창 위주로)
// 분야를 고르면 상황을 묻는다. 지난 7일 안에 같은 분야를 봤으면 그때 고른 걸 먼저 꺼내고 맨 앞에 둔다.
// 같으면 이어서, 새로운 거면 새로 고르면 된다(12-10 사장님)
function optionAsk(c: Concern, today: string): { text: ReactNode; options: string[] } {
  const last = lastOption(c.key, today);
  const label = last ? c.options.find((o) => o.key === last.option)?.label : undefined;
  if (!last || !label) return { text: c.question, options: c.options.map((o) => o.label) };
  return {
    text: <><span className="kc-s">{`${last.when}는 ${c.label} 이야기에서 '${label}' 쪽이었죠.`}</span><span className="kc-s">오늘도 그 얘기인가요?</span><span className="kc-s">새로운 고민이면 다른 걸 골라도 돼요.</span></>,
    options: [label, ...c.options.filter((o) => o.label !== label).map((o) => o.label)],
  };
}

export function NextChat({ card, talk, ctx = '', dateKey, drawn, adNext, onNext, name = null, selfAsk = false, top = [], onAskNoti }: { card: ReactNode; talk: { q: string; a: string[] }[]; ctx?: string; dateKey: string; drawn: string[]; adNext: boolean; onNext: (key: ConcernKey, option: string | null) => void; name?: string | null; selfAsk?: boolean; top?: ConcernKey[]; onAskNoti?: () => Promise<NotiAgreement> }) {
  // 첫 쪽지에서 궁금한 걸 하나 물어 답을 받은 뒤에 내일 알림을 묻는다. 첫 쪽지만 보고 나가는 사람도 듣게(12-10 사장님).
  // 하루 한 번. 분야 대화 끝에서 이미 물었으면 여기서는 안 묻고, 여기서 물었으면 분야 대화에서 안 묻는다(같은 noti 키)
  const [notiPick, setNotiPick] = useState(() => loadTalk(`noti:${dateKey}`));
  const notiHere = notiPick ? loadTalk(`notiCk:${dateKey}`) === 'none' : !!onAskNoti && notiNoOk(dateKey);
  const [key, setKey] = useState<ConcernKey | null>(() => {
    if (selfAsk || loadTalk(`followGo:${dateKey}`) !== 'talk') return null;
    // 그 분야를 이미 다녀왔으면 되살리지 않는다(되살리면 열자마자 그 분야로 다시 넘어간다)
    try { const k = (JSON.parse(loadTalk(`follow:${dateKey}`) ?? 'null') as { concern: ConcernKey } | null)?.concern ?? null; return k && !drawn.includes(k) ? k : null; } catch { return null; }
  });
  const [opt, setOpt] = useState<string | null>(null);
  const boxRef = useRef<HTMLElement>(null);
  // 오늘 이미 분야 이야기를 했으면(홈 '다른 고민도 보기') 쪽지를 또 물어 오지 않는다.
  // 오늘 나눈 대화를 그대로 위에 두고, 맨 밑에서 다음 분야만 묻는다(12-07 사장님: 쪽지 두 번 물어 오면 안 된다)
  const [more] = useState(() => drawn.length > 0 && loadThread(dateKey).length > 0);
  // 오늘 대화는 위에 떠 둔 것 말고 저장된 질문과 답으로 다시 그린다. 그래야 분야를 다녀와도 남은 질문이 그대로 이어진다
  const [past] = useState(() => (more ? loadThread(dateKey).filter((t) => !['more', 'none', 'self'].includes(t.ck)) : []));
  const seenKey = `noneSeen:${dateKey}`;
  // 쪽지 카드를 먼저 주고, 궁금한 걸 눌러 물으면 까치가 답한다. 고민 이야기로 넘어가면 분야를 묻는다(12-08 사장님: 질문 티키타카)
  const askKey = selfAsk ? `noneSelfAsk:${dateKey}` : `noneAsk:${dateKey}`;
  const otherAsked = (): string[] => { try { return JSON.parse(loadTalk(selfAsk ? `noneAsk:${dateKey}` : `noneSelfAsk:${dateKey}`) ?? '[]') as string[]; } catch { return []; } };
  // 답을 못 받고 남은 AI 질문(쓰는 중에 나간 것)은 빼고 시작한다. 버튼으로 다시 나온다(12-15 점검)
  const [asked, setAsked] = useState<string[]>(() => {
    let a: string[] = []; let got: Record<string, string> = {};
    try { a = JSON.parse(loadTalk(askKey) ?? '[]') as string[]; } catch { /* 빈 값 */ }
    try { got = (JSON.parse(loadTalk(`noneAi:${dateKey}`) ?? '{}') as Record<string, string>) ?? {}; } catch { /* 빈 값 */ }
    return a.filter((q) => got[q] || q === SELF_Q || q === GO_TALK || q === OTHER_FIELD || top.some((k) => fieldBtn(k) === q) || talk.some((x) => x.q === q));
  });
  const [base] = useState(() => (more ? asked.length : 0));
  // 오늘 이미 나에 대해 이야기했으면 다시 열 때 이어 보기라고 먼저 말한다
  const [selfAgain] = useState(() => selfAsk && asked.includes(SELF_Q));
  const fresh = asked.slice(base);
  // 정해 둔 답이 없는 질문은 AI 가 쓴다. 하루 NONE_FREE 번 무료, 그다음은 광고 한 번에 AI_PER_AD 번씩 MAX_ADS 번까지(12-08 사장님: 광고 유도하되 한도)
  const readJson = <T,>(k: string, d: T): T => { try { return (JSON.parse(loadTalk(k) ?? 'null') as T) ?? d; } catch { return d; } };
  const [ai, setAi] = useState<Record<string, string>>(() => readJson(`noneAi:${dateKey}`, {}));
  const [nexts, setNexts] = useState<string[]>(() => readJson(`noneAiNext:${dateKey}`, []));
  const [bonus, setBonus] = useState(() => Number(loadTalk(`aibonus:${dateKey}:none`) ?? '0') || 0);
  const [pending, setPending] = useState<string | null>(null);
  const [fail, setFail] = useState<string | null>(null);
  const acted = useRef(selfAsk);
  const goBtns = top.length ? [...top.map(fieldBtn), OTHER_FIELD] : [GO_TALK];
  const isGo = (q: string) => q === GO_TALK || q === OTHER_FIELD || top.some((k) => fieldBtn(k) === q);
  const isFixed = (q: string) => isGo(q) || talk.some((x) => x.q === q);
  const direct = fresh.find((q) => top.some((k) => fieldBtn(k) === q)) ?? null;
  const curKey = key ?? top.find((k) => fieldBtn(k) === direct) ?? null;
  const c = curKey ? findConcern(curKey) : null;
  const again = !!curKey && drawn.includes(curKey);
  const askAI = async (q: string, hist: string[]) => {
    setPending(q);
    const history: AiTurn[] = hist.filter((x) => ai[x]).map((x) => ({ q: x, a: ai[x] }));
    setFail(null);
    // 성격과 그 근거를 물을 때는 타고난 것만 넘긴다. 오늘 점수와 날짜를 주면 그 얘기로 샌다(12-15 사장님: 원초적인 것부터)
    const qc = q === SELF_Q || q === SELF_STEPS[0] ? ctx.split('\n').filter((l) => /^(오늘 날짜|고민|내 타고난)/.test(l)).join('\n') : ctx;
    let [r] = await Promise.all([askKkachi(q, qc, history), new Promise((res) => window.setTimeout(res, 1200))]);
    if (!r) r = await askKkachi(q, qc, history);
    if (!r) {
      setAsked((a) => { const nx = a.filter((x) => x !== q); saveTalk(askKey, JSON.stringify(nx)); return nx; });
      setFail(q);
    }
    if (r) {
      setAi((m) => { const nx = { ...m, [q]: r.a }; saveTalk(`noneAi:${dateKey}`, JSON.stringify(nx)); return nx; });
      saveTalk(`noneAiNext:${dateKey}`, JSON.stringify(r.next));
      setNexts(r.next);
    }
    setPending(null);
  };
  const ask = (q: string) => {
    if (q === NONE_MORE) {
      void showRewardAd('concern').then(() => { const nb = bonus + 1; saveTalk(`aibonus:${dateKey}:none`, String(nb)); setBonus(nb); });
      return;
    }
    acted.current = true;
    const next = [...asked, q]; setAsked(next); saveTalk(askKey, JSON.stringify(next));
    if (!isFixed(q)) void askAI(q, asked);
  };
  useEffect(() => {
    if (!selfAsk || pending) return;
    const next = asked.includes(SELF_Q) ? asked : [...asked, SELF_Q];
    if (next !== asked) { setAsked(next); saveTalk(askKey, JSON.stringify(next)); }
    if (!ai[SELF_Q]) void askAI(SELF_Q, asked);
  }, [selfAsk]); // eslint-disable-line react-hooks/exhaustive-deps
  const failBot = <Bot face={KKACHI.base}>{FAIL_LINES.map((t) => <span key={t} className="kc-s">{t}</span>)}</Bot>;
  const go = fresh.some(isGo);
  // 답하고 나면 recentPlan 이 비므로, 오늘 처음 꺼낸 걸 적어 두고 다시 열어도 같은 대화가 보이게 한다
  const [follow] = useState(() => { const sv = readJson<ReturnType<typeof recentPlan>>(`follow:${dateKey}`, null); if (sv) return sv; const f = recentPlan(dateKey); if (f) saveTalk(`follow:${dateKey}`, JSON.stringify(f)); return f; });
  // '나에 대해'로 들어오면 어제 이야기는 묻지 않는다(12-15 사장님: 나에 대해 눌렀는데 왜 오늘 쪽지야)
  const fw = selfAsk ? null : follow;
  const [followHow, setFollowHow] = useState(() => (follow ? loadTalk(`how:${follow.d}:${follow.c}`) : null));
  // 어땠는지 들은 뒤에 그 이야기를 오늘도 이어 갈지 묻는다. 'talk' 면 그 분야로 바로, 'note' 면 오늘 쪽지 질문으로(12-10 사장님: 돈 얘기하다 갑자기 다른 걸 고르라고 해서 주제가 들락날락)
  const [followGo, setFollowGo] = useState<string | null>(() => loadTalk(`followGo:${dateKey}`));
  const fg = selfAsk ? null : followGo;
  const followLabel = follow ? findConcern(follow.concern).label : '';
  const followOpt = follow ? findConcern(follow.concern).options.find((o) => o.key === follow.option)?.label ?? null : null;
  const intro = <Bot face={KKACHI.base}><span className="kc-s">{name ? `${name}님 ` : ''}사주랑 오늘 쪽지를 같이 보고 있어요.</span><span className="kc-s">궁금한 걸 고르면 제가 바로 풀어 드릴게요.</span>{ctx ? <span className="kc-s kc-hint">질문에는 AI가 답해요</span> : null}</Bot>;
  const items: ReactNode[] = more
    ? selfAsk ? [<Bot face={KKACHI.base}>{selfAgain ? <><span className="kc-s">아까 나눈 성격 이야기예요.</span><span className="kc-s">여기서 이어서 더 물어볼 수 있어요.</span></> : '타고난 사주로 성격부터 이야기해 볼게요.'}</Bot>] : [<Bot face={KKACHI.base}>오늘 쪽지 이야기를 이어서 할게요.</Bot>, <Note>{card}</Note>]
    : selfAsk
      ? [<Bot face={KKACHI.happy}><span className="kc-s">{name ? `${name}님 ` : ''}{selfAgain ? '아까 나눈 성격 이야기예요.' : '타고난 사주로 성격부터 이야기해 볼게요.'}</span>{selfAgain ? <span className="kc-s">여기서 이어서 더 물어볼 수 있어요.</span> : null}{ctx ? <span className="kc-s kc-hint">질문에는 AI가 답해요</span> : null}</Bot>]
      : [
        <Bot face={KKACHI.happy}>오늘 쪽지 물어 왔어요!</Bot>,
        <Note>{card}</Note>,
        ...(follow ? [] : [intro]),
      ];
  if (!more && fw) {
    items.push(<Bot face={KKACHI.base}><span className="kc-s">{`${fw.when} ${findConcern(fw.concern).label} 이야기에서 ${fw.did} 했죠.`}</span><span className="kc-s">해 보니 어땠어요?</span></Bot>);
    if (followHow) {
      items.push(<Me text={followHow} />);
      items.push(<Bot face={KKACHI.happy}>{followHow === '잘 됐어' ? <><span className="kc-s">잘했어요.</span><span className="kc-s">나의 기록에 잘 된 일로 남겨 둘게요.</span></> : <><span className="kc-s">그런 날도 있죠.</span><span className="kc-s">나의 기록에 그대로 남겨 둘게요.</span></>}</Bot>);
      items.push(<Bot face={KKACHI.base}>{`오늘도 ${followLabel} 이야기 이어서 해 볼까요?`}</Bot>);
    }
    if (followGo) {
      items.push(<Me text={followGo === 'talk' ? `${followLabel} 이야기 이어서 할래` : '다른 거 물어볼래'} />);
      if (followGo === 'note') items.push(intro);
    }
  }
  if (!more && fw && !followHow && !go) {
    items.push(<Pick options={['잘 됐어', '별로였어']} onStop={null} onPick={(v) => {
      acted.current = true;
      saveTalk(`how:${fw.d}:${fw.c}`, v);
      saveTalk(`howFirst:${dateKey}`, `${fw.d}:${fw.c}`);
      writeLog(readLog().map((r) => (r.d === fw.d && (r.c ?? '') === fw.c ? { ...r, how: v, hd: dateKey } : r)));
      setFollowHow(v);
    }} />);
  } else if (!more && fw && !followGo && !go) {
    items.push(<Pick options={[`${followLabel} 이야기 이어서 할래`, '다른 거 물어볼래']} ad={adNext && followOpt ? `${followLabel} 이야기 이어서 할래` : undefined} onStop={null} onPick={(v) => {
      acted.current = true;
      const g = v === '다른 거 물어볼래' ? 'note' : 'talk';
      saveTalk(`followGo:${dateKey}`, g); setFollowGo(g);
      if (g === 'talk') { const next = [...asked, GO_TALK]; setAsked(next); saveTalk(askKey, JSON.stringify(next)); setKey(fw.concern); if (followOpt) setOpt(followOpt); }
    }} />);
  } else if (more || fg !== 'talk') {
    let waiting = false;
    let notiDone = false;
    for (const q of asked) {
      if (isGo(q)) continue;
      const t = talk.find((x) => x.q === q);
      // 예전에 답을 못 받은 질문은 대화에 남기지 않는다(다시 누를 수 있게 버튼으로 돌아간다)
      if (!t && pending !== q && !ai[q]) continue;
      items.push(q === SELF_Q ? <div data-self><Me text={q} /></div> : <Me text={q} />);
      if (t) items.push(...t.a.map((a) => <Bot face={KKACHI.base}><Lines text={a} /></Bot>));
      else if (pending === q) { items.push(<Typing />); waiting = true; break; }
      else items.push(<Bot face={KKACHI.base}><Lines text={ai[q]} /></Bot>);
      if (notiHere && !more && !notiDone) {
        notiDone = true;
        items.push(<Bot face={KKACHI.happy}>내일 아침 10시에 새 쪽지 물고 오면 알림 보내 드릴까요?</Bot>);
        if (!notiPick) {
          items.push(<Pick options={[NOTI_YES, NOTI_NO]} onStop={null} onPick={(v) => {
            acted.current = true;
            saveTalk(`notiCk:${dateKey}`, 'none');
            if (v === NOTI_NO) {
              const n = Number((loadTalk('notiNo') ?? '|0').split('|')[1]) + 1;
              saveTalk('notiNo', `${dateKey}|${n}`); saveTalk(`noti:${dateKey}`, 'no'); setNotiPick('no');
              return;
            }
            setNotiPick('wait');
            void onAskNoti?.().then((r) => { saveTalk(`noti:${dateKey}`, r); setNotiPick(r); });
          }} />);
          waiting = true; break;
        }
        items.push(<Me text={notiPick === 'no' ? NOTI_NO : NOTI_YES} />);
        if (notiPick === 'wait') { items.push(<Typing />); waiting = true; break; }
        items.push(<Bot face={KKACHI.happy}><Lines text={notiReply(notiPick)} /></Bot>);
      }
    }
    if (fail && !waiting) items.push(failBot);
    const used = [...new Set([...asked, ...otherAsked()])].filter((q) => !isFixed(q) && ai[q] && q !== SELF_Q && !SELF_STEPS.includes(q)).length;
    const limit = NONE_FREE + bonus * AI_PER_AD;
    const fixedLeft = talk.map((x) => x.q).filter((q) => !asked.includes(q));
    const selfNext = selfAsk && !fail ? SELF_STEPS.find((q) => !asked.includes(q)) : undefined;
    const aiLeft = selfNext ? [selfNext] : [...(fail ? [fail] : []), ...nexts, ...NONE_SEED].filter((q, i, a) => a.indexOf(q) === i && !asked.includes(q) && !talk.some((x) => x.q === q)).slice(0, Math.max(0, 3 - fixedLeft.length));
    if (waiting) { /* 까치가 쓰는 중 */ } else if (!go) {
      if (used < limit) {
        if (used && ctx) items.push(<p className="kc-left">남은 질문 <b className="num">{limit - used}</b>번</p>);
        if (selfAsk && !selfNext && ai[SELF_STEPS[SELF_STEPS.length - 1]]) items.push(<Bot face={KKACHI.happy}>이제 분야별로 나를 볼까요?</Bot>);
        items.push(<Pick options={selfNext ? [selfNext] : selfAsk ? [...goBtns, ...(ctx ? aiLeft : [])] : [...fixedLeft, ...(ctx ? aiLeft : []), ...goBtns]} onStop={null} onPick={ask} />);
      } else if (bonus >= MAX_ADS) {
        items.push(<Bot face={KKACHI.base}><span className="kc-s">오늘 쪽지 질문은 여기까지예요.</span><span className="kc-s">고민 이야기는 분야를 고르면 이어서 할 수 있어요.</span></Bot>);
        items.push(<Pick options={[...fixedLeft, ...goBtns]} onStop={null} onPick={ask} />);
      } else {
        if (adsLive()) items.push(<Bot face={KKACHI.base}><span className="kc-s">여기서부터는 질문 {AI_PER_AD}번마다 짧은 광고가 한 번 나와요.</span><span className="kc-s">광고를 바로 닫아도 이야기는 이어져요.</span></Bot>);
        items.push(<Pick options={[...fixedLeft, NONE_MORE, ...goBtns]} onStop={null} onPick={ask} />);
      }
    } else if (direct) items.push(<Me text={direct} />);
    else items.push(<Bot face={KKACHI.base}>어떤 분야부터 이야기해 볼까요?</Bot>);
  }
  if (!go) { /* 궁금한 것을 묻는 중 */ } else if (!c) items.push(<Pick options={CONCERNS.map((x) => x.label)} onStop={null} onPick={(v) => { acted.current = true; setKey(CONCERNS.find((x) => x.label === v)!.key); }} />);
  else if (fg === 'talk' && !more) {
    // 이어 가기를 골랐으면 분야 이름을 다시 말하지 않는다. 지난번 상황이 남아 있으면 그대로 잇는다
    if (!opt) items.push(<Bot face={KKACHI.base}>{optionAsk(c, dateKey).text}</Bot>, <Pick options={optionAsk(c, dateKey).options} ad={adNext} onStop={null} onPick={(v) => { acted.current = true; setOpt(v); }} />);
    else items.push(<Bot face={KKACHI.happy}><GoOn label={c.label} ad={adNext} /></Bot>);
  } else {
    if (!direct) items.push(<Me text={c.label} />);
    if (again) items.push(<Bot face={KKACHI.happy}>아까 나눈 {c.label} 이야기를 다시 꺼낼게요.</Bot>);
    else {
      const oa = optionAsk(c, dateKey);
      items.push(<Bot face={KKACHI.base}>{oa.text}</Bot>);
      if (!opt) items.push(<Pick options={oa.options} ad={adNext} onStop={null} onPick={(v) => { acted.current = true; setOpt(v); }} />);
      else items.push(<Me text={opt} />, <Bot face={KKACHI.happy}><GoOn label={c.label} ad={adNext} /></Bot>);
    }
  }
  // 말풍선은 한 칸씩 올린다. 고른 뒤에 생긴 칸은 바로 보여 준다.
  // 오늘 이미 끝까지 본 대화면 처음부터 다시 치지 않고 한 번에 펼친다(12-07 사장님: 이어 보기는 이어진 데서부터)
  const [shown, setShown] = useState(() => (more || selfAsk || loadTalk(seenKey) === '1' ? items.length : 1));
  const total = items.length;
  useEffect(() => {
    if (shown >= total) { if (!more && !selfAsk) saveTalk(seenKey, '1'); return; }
    const t = window.setTimeout(() => setShown((n) => n + 1), curKey ? 500 : 1100);
    return () => window.clearTimeout(t);
  }, [shown, total, curKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!c || (!again && !opt)) return;
    const o = again ? null : c.options.find((x) => x.label === opt)?.key ?? null;
    // 다시 열어도 오늘 대화 전체를 그리므로 'none'(나에 대해는 'self') 하나를 새것으로 덮는다
    const t = window.setTimeout(() => { saveThread(dateKey, selfAsk ? 'self' : 'none', boxRef.current); onNext(c.key, o); }, 1400);
    return () => window.clearTimeout(t);
  }, [curKey, opt]); // eslint-disable-line react-hooks/exhaustive-deps
  const endRef = useRef<HTMLDivElement>(null);
  const boxEl = useRef<HTMLElement | null>(null);
  useEffect(() => { boxEl.current = boxRef.current; });
  useSaveOnHide(() => saveThread(dateKey, selfAsk ? 'self' : 'none', boxEl.current));
  const [still] = useState(() => (shown >= total ? total : 0));
  useLayoutEffect(() => {
    if (!still) return;
    const self = selfAsk ? [...(boxRef.current?.querySelectorAll('[data-self]') ?? [])].pop() : null;
    if (self) self.scrollIntoView({ block: 'start' });
    else endRef.current?.scrollIntoView({ block: 'end' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 처음 쪽지를 다 펼친 뒤로는 아래 '더 자세히 보기' 를 다시 감추지 않는다. 질문마다 감췄다 보였다 하면 깜박인다(12-09 사장님)
  const grown = useRef(false);
  if (shown >= total) grown.current = true;
  useFollow(boxRef, endRef, !still, [shown, pending, fail, key, opt, asked.length, ai]);
  return (
    <>
      <PastThreads past={past} onOpen={(k) => onNext(k, null)} />
      <section ref={boxRef} className={shown < total && !still && !grown.current ? 'kc kc--next kc--growing' : 'kc kc--next'} aria-label="까치가 전하는 오늘 쪽지">
        {items.slice(0, shown).map((node, k) => <div key={k} className={k < still ? 'kc-item kc-still' : 'kc-item'}>{node}</div>)}
        {shown < total ? <div className="kc-item kc-wait"><Typing /></div> : null}
        <div ref={endRef} className="kc-end" />
      </section>
    </>
  );
}
