import type { GodGroup } from '../lib/tenGods.ts';
import type { NotiAgreement } from '../lib/toss.ts';
import { useEffect, useMemo, useState } from 'react';
import { Mascot, kkachiFor } from '../components/Mascot.tsx';
import { KkachiChat, NextChat, Arriving, PastThreads, loadThread } from '../components/KkachiChat.tsx';
import { MoreConcerns } from '../components/MoreConcerns.tsx';
import { AppLayout } from '../components/AppLayout.tsx';
import { Disclaimer } from '../components/Disclaimer.tsx';
import { GRADE_KO } from '../lib/luck.ts';
import { todayKey } from '../lib/dateSeed.ts';
import { TodayDecisionCard } from '../components/TodayDecisionCard.tsx';
import { scoreWhyOf } from '../lib/scoreWhy.ts';
import { todayVibe } from '../lib/dayVibe.ts';
import { Sentences } from '../components/Sentences.tsx';
import { splitSentences } from '../lib/sentences.ts';
import type { FortuneResult, Note } from '../types/fortune.ts';
import { CATEGORY_INTERP, band } from '../data/detailContent.ts';
import { DeepSections } from '../components/DeepSections.tsx';
import { partPassed } from '../lib/dayPart.ts';
import { useDayPart } from '../lib/useDayPart.ts';
import { noteTodayOf, NOTE_KIND } from '../data/noteToday/index.ts';
import { todayAnswerOf } from '../data/todayAnswer.ts';
import { TEN_GOD_DAY } from '../data/tenGodDay.ts';
import { FeedbackCard } from '../components/FeedbackCard.tsx';
import { Icon } from '../components/Icon.tsx';
import { saveAnswer, loadAnswer, loadHistory } from '../lib/storage.ts';
import { pickDays, dayLabel } from '../lib/kkachiTalk.ts';

// 행운의 아이템 '시간', '방향' 을 고민에 맞는 일로 푸는 문장. 값(시간, 방향)을 문장 안에 넣는다
// 고른 상황과 오늘 답을 모르는 줄이라 '~이 있다면' 으로 쓴다(11-30: 혼자인 사람에게 '마음이 가는 사람에게 연락', 쉬라는 날에 '운동은')
const TILE_WHEN: Record<ConcernKey | 'none', (t: string) => string> = {
  work: (t) => `중요한 연락이나 보고는 ${t}에 하는 게 좋아요.`,
  money: (t) => `결제나 이체할 일이 있다면 ${t}에 하는 게 좋아요.`,
  love: (t) => `마음 쓰이는 연락이 있다면 ${t}에 해 보세요.`,
  people: (t) => `꺼내기 어려운 이야기는 ${t}에 해 보세요.`,
  health: (t) => `몸을 움직인다면 ${t}에 해 보세요.`,
  mind: (t) => `미뤄 둔 일을 한다면 ${t}에 시작해 보세요.`,
  none: (t) => `중요한 일은 ${t}에 하는 게 좋아요.`,
};
const TILE_WHERE: Record<ConcernKey | 'none', (d: string) => string> = {
  work: (d) => `미팅이나 외근 장소는 ${d}으로 잡아 보세요.`,
  money: (d) => `장을 보러 갈 때는 ${d}에 있는 가게를 골라 보세요.`,
  love: (d) => `만날 약속이 있다면 장소는 ${d}으로 정해 보세요.`,
  people: (d) => `약속이 있다면 장소는 ${d}으로 잡아 보세요.`,
  health: (d) => `산책할 때는 ${d}으로 걸어 보세요.`,
  mind: (d) => `바람을 쐬러 갈 때는 ${d}으로 가 보세요.`,
  none: (d) => `약속 장소는 ${d}으로 잡아 보세요.`,
};
// '동쪽' → '동쪽 방향'. 흙의 방향 '가운데' 는 방향이 아니라서 가까운 곳으로 푼다
const placeOf = (dir: string) => (dir === '가운데' ? '가까운 곳' : `${dir} 방향`);
// 오행 표의 색 이름('빨강', '검정')을 옷 색 이름으로
const COLOR_WORD: Record<string, string> = { 빨강: '빨간색', 노랑: '노란색', 검정: '검은색', 초록: '초록색', 연두: '연두색', 주황: '주황색', 베이지: '베이지색' };
const colorWord = (c: string) => COLOR_WORD[c] ?? (c.endsWith('색') ? c : `${c}색`);

const NOTE_KIND_CLASS = { 응원: 'cheer', 주의: 'care', 행운: 'chance', 소식: 'news' } as const;
import { findConcern, type ConcernKey } from '../data/concerns.ts';
import { STEMS, BRANCHES } from '../lib/saju.ts';
import { withJosa, hasBatchim } from '../lib/josa.ts';
import { ELEMENT_KO, ganzhiIndexFromDateKey } from '../lib/saju.ts';
import { findZodiac } from '../data/zodiac.ts';
import { DAY_MASTER_BY_INDEX } from '../data/dayMaster.ts';
import { OHAENG } from '../data/ohaeng.ts';
import { todayIntroOf } from '../data/todayIntro.ts';
import type { Element } from '../lib/saju.ts';

// 오늘 들어오는 기운이 나한테 모자란 쪽인지 넘치는 쪽인지, 대화로 하는 말
const FIT_TALK: Record<'needed' | 'excess' | 'neutral', string> = {
  needed: '오늘 들어오는 기운은 내 사주에 모자란 쪽이라 점수가 올랐어요. 쪽지에 적은 할 일이 평소보다 수월하게 풀려요.',
  excess: '오늘 들어오는 기운은 내 사주에 이미 많은 쪽이라 점수가 조금 내려갔어요. 새 일을 벌이기보다 어제까지 하던 일을 먼저 끝내는 게 좋아요.',
  neutral: '오늘 들어오는 기운은 내 사주에 많지도 적지도 않아서 점수는 보통이에요. 쪽지에 적은 할 일 하나만 챙겨도 충분해요.',
};

// 힘이 되는 요소를 누르는 요소(쇠는 나무를, 물은 불을, 나무는 흙을, 불은 쇠를, 흙은 물을 누른다)
const PRESS_OF: Record<Element, Element> = { wood: 'metal', fire: 'water', earth: 'wood', metal: 'fire', water: 'earth' };
import { BAND_LABEL } from '../data/todayPersona.ts';
import { LUCK_NAME } from '../data/scoreWhyCopy.ts';
import type { DeepRead } from '../lib/deepRead.ts';
import type { TimingRead } from '../lib/timing.ts';

type Props = {
  /** 까치 대화 끝에서 다른 분야 쪽지로 이어 갈 때 */
  onNext?: (key: ConcernKey, option: string | null) => void;
  drawn?: string[];
  /** 까치가 쪽지를 물어 오는 중(광고 앞). 대화창에 그 말풍선만 띄운다 */
  arriving?: boolean;
  /** 다음 분야로 넘어갈 때 광고가 나오는지 */
  adNext?: boolean;
  /** 홈 '까치에게 나에 대해 물어보기'로 들어왔으면 그 질문을 바로 묻는다 */
  selfAsk?: boolean;
  /** 오늘부터 30일 전체 운(사랑, 일, 돈 평균). 오늘 대화가 앞으로 이야기도 섞게 */
  ahead?: { date: string; score: number }[];
  result: FortuneResult;
  note: Note;
  busy: boolean;
  /** 첫 쪽지면 화면에 보이는 쪽지 한 줄을 넘겨 친구가 같은 말을 받게 한다 */
  onShare: (noteLine?: string) => void;
  userName: string | null;
  spin?: number;
  /** 고민을 고르고 들어왔으면 그 답을 결과 안에 같이 낸다 */
  deep?: { concernKey: ConcernKey; read: DeepRead; timing: TimingRead } | null;
  /** 연속 일수. 맨 위 'N일째 도장' 칩 */
  streak?: number;
  /** 어제 날짜. '어제의 답' 을 꺼낼 때 쓴다 */
  yesterdayKey?: string;
  /** 명식에서 계산된 네 가지 운 점수. 생년월일이 없으면 null */
  chartScores?: Record<'love' | 'money' | 'work' | 'health', number> | null;
  /** 오늘 광고로 열어둔 고민들 */
  unlockedConcerns?: string[];
  /** 광고를 보여주고 그 고민을 연다 */
  onUnlockConcern?: (key: ConcernKey) => Promise<boolean>;
  /** 이미 열린 고민으로 간다 */
  onOpenConcern?: (key: ConcernKey) => void;
  /** 내일 알림을 받겠다고 하면 동의 UI 를 띄운다. 없으면 줄이 안 나온다 */
  onAskNoti?: (quiet?: boolean) => Promise<NotiAgreement>;
  /** 오늘 해보면 좋은 것 체크 */
  checked?: number[];
  onToggleCheck?: (i: number) => void;
  /** 까치 대화에 쓰는 과거 맞히기 해와 앞으로 좋은 날 */
  talk?: { yGroup?: GodGroup; tomorrowScore?: number; clash: { past: number[]; next: number } | null; days: { good: string[]; bad: string | null }; week: { best: { date: string; score: number } | null; next: string[] } | null } | null;
  /** 그제, 어제 점수. 오늘 흐름 곡선에 쓴다 */
  flow?: number[] | null;
  onBack: () => void;
};

export function ResultScreen({ result, note, busy, onShare, userName, deep = null, chartScores = null, unlockedConcerns = [], onUnlockConcern, onOpenConcern, onAskNoti, checked, onToggleCheck, flow = null, talk = null, onBack, streak = 0, yesterdayKey, onNext, drawn, arriving = false, adNext = false, selfAsk = false, ahead = [] }: Props) {
  const { luck } = result;
  // 까치 대화 모드. 대화가 끝나야(마지막 질문에 답해야) 아래 내용을 연다
  // 끝난 대화를 대화마다 따로 센다. 같은 창에서 분야를 바꾸면 앞 대화가 끝났다고 아래 내용이 미리 열리지 않게(12-07)
  const [doneCk, setDoneCk] = useState<string | null>(null);
  const isMonth = result.reading.scale === 'month';
  // 지금이 하루의 어느 토막인지. 지나간 토막은 오늘의 풀이에서 접는다.
  // 켜둔 채 시간이 흘러도 따라가도록 시계를 구독한다.
  const clock = useDayPart();
  const nowPart = clock.part;
  const allPartsPassed = (['morning', 'afternoon', 'evening'] as const).every((p) =>
    partPassed(p, clock.at));
  // 고민을 골라 들어왔으면 맨 위 점수는 그 고민의 점수다. 명식에서 계산된 값이라
  // 오늘 점수(날짜 seed 기반)보다 이 화면이 하는 말과 더 붙는다.
  const concernLabel = deep ? findConcern(deep.concernKey).label : null;
  // 할 것 아래 '오늘 곁에 두면 좋은 것', 미룰 것 아래 '오늘 멀리하면 좋은 것'. 바로 실천할 수 있게
  // 빛깔, 음식, 음악, 친구를 붙인다(사장님 2026-10-12). 오늘 나한테 힘이 되는 요소(boost)에 드는 것과,
  // 그 요소를 누르는 요소에 드는 것이다. 생년월일이 없어 근거가 없으면 안 그린다.
  const boost = luck.boost ? OHAENG[luck.boost] : null;
  const press = luck.boost ? OHAENG[PRESS_OF[luck.boost]] : null;
  // 행운의 시간은 용신으로 정해져 날마다 같다. '오늘의 행운' 칸에 '내일' 을 붙이면 어색해서 시간대 이름만 둔다(11-24).
  const music = boost ? boost.music[luck.number % boost.music.length] : '';
  const goods = boost
    ? {
        tiles: [
          { k: '색', v: luck.color.name, swatch: luck.color.hex, how: `${luck.color.name} 옷을 입거나 ${luck.color.name} 소품을 하나 챙겨 보세요.` },
          { k: '음식', v: luck.food.name, how: `점심이나 저녁 메뉴로 ${withJosa(luck.food.name, '을를')} 골라 보세요.` },
          { k: '음악', v: music, how: `출근길이나 일할 때 ${withJosa(music, '을를')} 틀어 두면 좋아요.` },
          { k: '시간', v: luck.time, how: TILE_WHEN[deep?.concernKey ?? 'none'](luck.time) },
          { k: '방향', v: luck.direction, how: TILE_WHERE[deep?.concernKey ?? 'none'](placeOf(luck.direction)) },
        ],
        why: `모두 나에게 필요한 오행인 ${withJosa(boost.ko, '과와')} 통하는 것들이에요.`,
      }
    : undefined;
  const avoids = boost && press
    ? {
        tiles: [
          { k: '색', v: press.colors[0], how: `오늘은 ${colorWord(press.colors[0])} 옷은 피하는 게 좋아요.` },
          { k: '음식', v: `${press.taste}이 강한 음식`, how: `오늘은 ${press.taste}이 강한 음식보다 순한 메뉴를 골라 보세요.` },
          { k: '음악', v: press.music[0], how: `오늘은 ${withJosa(press.music[0], '은는')} 잠시 쉬고 다른 음악을 들어 보세요.` },
        ],
        why: `나에게 필요한 오행인 ${withJosa(boost.ko, '을를')} 약하게 만드는 것들이라 오늘은 멀리하는 게 좋아요.`,
      }
    : undefined;
  // 맨 위 큰 점수는 오늘 점수다. 다섯 자리 합계(타고난 30%, 십 년, 올해, 이번 달 20%씩, 오늘 10%)를 띄웠더니
  // 다음 날 와도 숫자가 거의 그대로였다(점검 2026-11-18). 합계는 점수 근거 안 계산표에 둔다.
  const todayScore = deep ? deep.read.score.parts.find((p) => p.k === '오늘')?.score : undefined;
  // 고민 없이 본 날의 전체 운은 바로 아래 연애·직장·금전 세 점수의 평균이다. 따로 계산하던 총점은 94점인데 세 분야가 69~73점이라 어긋났다(12-07)
  const avg3 = !deep && chartScores ? Math.round((chartScores.love + chartScores.work + chartScores.money) / 3) : null;
  const headScore = todayScore ?? (deep ? deep.read.score.total : avg3 ?? luck.total);
  const headGrade = deep ? BAND_LABEL[deep.read.todayAsk.band] : (GRADE_KO[luck.grade] ?? luck.grade);
  // 내일 새 쪽지까지 남은 시간. 분 단위로만 바꾼다.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const leftMin = 24 * 60 - (now.getHours() * 60 + now.getMinutes());

  // 점수 카운트업 — 0에서 차오르며 '뽑힌' 느낌
  const [shownTotal, setShownTotal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const dur = 900;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShownTotal(Math.round(eased * headScore));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // 웹뷰가 rAF 를 멈추면 0점에 남는다 -> 끝날 시간에 최종 점수를 박는다
    const done = window.setTimeout(() => setShownTotal(headScore), dur + 100);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(done); };
  }, [headScore]);

  // 뽑은 쪽지가 오늘 하는 말. 고민을 골라 들어왔으면 그 고민의 말로.
  // 어제 같은 고민으로 같은 쪽지를 뽑았으면 한마디를 바꾸고, 까치가 같은 쪽지라고 알려 준다(12-03)
  const again = !!yesterdayKey && loadHistory().some((h) => h.date === yesterdayKey && h.noteId === note.id && (h.concernKey ?? null) === (deep ? deep.concernKey : null));
  const noteMsg = noteTodayOf(note.id, deep ? deep.concernKey : null, deep ? deep.read.optionKey : null, again);
  // 오늘의 운세 판정 한 줄. 점신처럼 점수 바로 밑에 둔다(사장님 2026-10-26: 판정 먼저, 풀이는 그다음).
  const decision = deep ? deep.read.todayDecision : todayVibe(todayKey()).decision;
  const verdict = decision.overall.headline.split(/(?<=[.!?])\s+/)[0];
  const todayBand = deep ? deep.read.todayAsk.band : 'ok';
  // 오늘의 답. 고른 고민이 묻는 '둘 중 어느 쪽' 에 오늘 밴드로 답한다(사장님 2026-10-26: 결과에 차별점이 없다).
  const answer = deep ? todayAnswerOf(deep.concernKey, deep.read.optionKey) : null;
  const answerKey = deep ? `${deep.concernKey}/${deep.read.optionKey ?? ''}` : '';
  const answerLabel = answer ? answer[todayBand].label : null;
  useEffect(() => { if (answerLabel) saveAnswer(todayKey(), answerKey, answerLabel); }, [answerKey, answerLabel]);
  const yesterdayAnswer = answer && yesterdayKey ? loadAnswer(yesterdayKey, answerKey) : null;


  // 쪽지 한마디. 첫 문장을 크게, 나머지는 밑에 작게.
  const [msgHead, ...msgTail] = (noteMsg ?? verdict).split(/(?<=[.!?])\s+/);
  const msgRest = msgTail.join(' ');
  // 어제 점수(flow 의 마지막 칸)와 비교한 변화. 어제 기록이 없으면 안 그린다.
  const yesterday = flow && flow.length ? flow[flow.length - 1] : null;
  const delta = yesterday === null ? null : headScore - yesterday;
  // 연애, 일, 돈 세 줄. 명식 점수가 있으면 그걸, 없으면 오늘 점수로.
  const three = (['love', 'work', 'money'] as const).map((k) => {
    const c0 = luck.categories.find((c) => c.key === k);
    // 고른 고민 칸은 맨 위 점수와 같은 숫자여야 한다. 82점 밑에 연애 75 가 뜨면 어느 게 맞는지 모른다.
    const score = deep?.concernKey === k ? headScore : chartScores?.[k] ?? c0?.score ?? headScore;
    const line = (CATEGORY_INTERP[k]?.[band(score)] ?? '').split(/(?<=[.!?])\s+/)[0];
    return { k, label: c0?.label ?? k, score, line };
  });

  const chatMode = !!(deep && answer && talk);
  // 고민 없이 연 날의 첫 대화. 까치가 쪽지를 건네고 오늘 전체를 말한 뒤 분야를 묻는다(12-07)
  const noneChat = !deep && !isMonth && !!onNext;
  // 첫 쪽지의 할 일과 미룰 일 다섯 개씩. 오늘 일진이 내 일간에 무슨 기운인지(일간·일지 십신)에서 뽑고 그날 문장으로 채운다(12-08)
  const godDay = result.daily ? [TEN_GOD_DAY[result.daily.dayGod], TEN_GOD_DAY[result.daily.branchGod]] : [];
  const noteDos = [...new Set([...(result.daily ? [result.daily.reading.doThis] : []), ...godDay.flatMap((g) => g.doThis), decision.do.action, ...(decision.more?.dos ?? []).map((d) => d.action)])].filter(Boolean).slice(0, 5);
  const noteDonts = [...new Set([...(result.daily ? [result.daily.reading.avoid] : []), ...godDay.flatMap((g) => g.avoid), decision.dont.action, ...(decision.more?.donts ?? []).map((d) => d.action)])].filter(Boolean).slice(0, 5);
  // 항목마다 왜 그런지 한 줄(12-09 사장님: 하라는 것, 하지 말라는 것 이유를 말해 줘야 알지)
  const whyOf = (t: string, no: boolean): string => {
    for (const g of Object.values(TEN_GOD_DAY)) {
      const i = (no ? g.avoid : g.doThis).indexOf(t);
      if (i >= 0) return (no ? g.avoidWhy : g.doWhy)[i] ?? '';
    }
    const d = no ? [decision.dont, ...(decision.more?.donts ?? [])] : [decision.do, ...(decision.more?.dos ?? [])];
    return d.find((x) => x.action === t)?.why ?? '';
  };
  // 오늘은 왜 이런 날인지: 들어오는 기운 → 내 사주로 보면 → 점수 이유 → 분야(12-09 사장님: 오늘은 이래서 이래요)
  const dd = result.daily;
  const byScore = [...three].sort((a, b) => b.score - a.score);
  const dayWhy = dd
    ? `오늘은 ${ELEMENT_KO[dd.iljin.stemEl]} 기운이 들어오는 ${(findZodiac(BRANCHES[ganzhiIndexFromDateKey(todayKey()) % 12].animal)?.label ?? '').replace(/띠$/, '')}의 날이에요. ${userName ? `${userName}님 ` : ''}사주로 보면 ${dd.reading.title}${hasBatchim(dd.reading.title) ? '이에요' : '예요'}. ${dd.reading.body} ${FIT_TALK[dd.fit]} 분야별로는 ${byScore[0].label} ${byScore[0].score}점이 가장 높고, ${byScore[2].label} ${byScore[2].score}점이 가장 낮아요.`
    : '';
  const kind = NOTE_KIND[note.id] ?? '응원';
  const card = (
    <>
      <p className="kc-note__top"><span><span className={`rn-note__kind rn-note__kind--${NOTE_KIND_CLASS[kind]}`}>{kind}</span> {note.name} 쪽지</span><span>{dateLabel(todayKey())}</span></p>
      {/* 쪽지는 점수 → 결론 → 할 일 다섯 → 미룰 일 다섯 순서로 다 보여 준다(10-12 규칙, 12-08 사장님: 쪽지 내용을 왜 생략하냐) */}
      <p className="kc-note__score kc-note__score--top">오늘 전체 운 <b className="num">{headScore}점</b>{delta ? <span>어제보다 {Math.abs(delta)}점 {delta > 0 ? '상승' : '하락'}</span> : null}</p>
      <p className="kc-note__ans">{msgHead}</p>
      {msgRest ? <Sentences className="kc-note__v" text={msgRest} /> : null}
      {dayWhy ? (
        <div className="kc-note__sec">
          <p className="kc-note__k">오늘은 이런 날이에요</p>
          <Sentences className="kc-note__v" text={dayWhy} />
        </div>
      ) : null}
      <div className="kc-note__sec">
        <p className="kc-note__k">오늘 할 일</p>
        <ul className="kc-note__list">{noteDos.map((t) => <li key={t}>{t}{whyOf(t, false) ? <span className="kc-note__why">{splitSentences(whyOf(t, false)).map((s) => <span key={s} className="kc-s">{s}</span>)}</span> : null}</li>)}</ul>
      </div>
      <div className="kc-note__sec">
        <p className="kc-note__k">오늘 하지 말아야 할 일</p>
        <ul className="kc-note__list kc-note__list--no">{noteDonts.map((t) => <li key={t}>{t}{whyOf(t, true) ? <span className="kc-note__why">{splitSentences(whyOf(t, true)).map((s) => <span key={s} className="kc-s">{s}</span>)}</span> : null}</li>)}</ul>
      </div>
    </>
  );
  // 오늘 전체 운이 왜 그런지. 오늘 들어오는 기운 → 내 사주로 보면 무슨 날 → 나한테 모자란 기운인지 → 점수와 분야(12-07 사장님: 전체 운은 무슨 기운인지 더 이야기)
  const daily = result.daily;
  const dayAnimal = (findZodiac(BRANCHES[ganzhiIndexFromDateKey(todayKey()) % 12].animal)?.label ?? '').replace(/띠$/, '');
  // 쪽지를 먼저 주고, 궁금한 걸 눌러 물으면 까치가 답한다(12-08 사장님: 카드 먼저, 그다음 질문 티키타카)
  // '어떤 날·왜 이 점수' 는 쪽지 '오늘은 이런 날이에요' 칸으로 옮겼다. 대화 질문으로 또 묻지 않는다(같은 말 두 번 금지, 12-09)
  const overallTalk: { q: string; a: string[] }[] = daily
    ? []
    : [{ q: '오늘 어떤 날이에요?', a: [result.reading.overall] }];
  // AI 에 넘기는 오늘 쪽지 내용. 이름과 생일은 넘기지 않는다
  const dayOf = (k: string) => `${dayLabel(k)}(${'일월화수목금토'[new Date(`${k}T12:00:00`).getDay()]})`;
  const goodBad = pickDays(ahead);
  const noneCtx = [
    `오늘 날짜: ${dateLabel(todayKey())}`,
    '고민: 아직 안 고름(오늘 전체 운을 묻는 중이다. 특정 분야나 관계를 지어내지 않는다)',
    daily ? `내 타고난 성질(일간, 오늘과 상관없이 늘 같은 것): ${DAY_MASTER_BY_INDEX[daily.myStem].name}. ${DAY_MASTER_BY_INDEX[daily.myStem].nature}` : '',
    daily ? `오늘 들어오는 기운: ${ELEMENT_KO[daily.iljin.stemEl]} 기운, ${dayAnimal}의 날` : '',
    daily ? `내 사주로 본 오늘: ${daily.reading.title}. ${daily.reading.body}` : `오늘 풀이: ${result.reading.overall}`,
    daily ? `점수 이유: ${FIT_TALK[daily.fit]}` : '',
    `오늘 전체 운: ${headScore}점. 분야별 ${three.map((t) => `${t.label} ${t.score}점`).join(', ')}`,
    `쪽지 결론: ${msgHead}${msgRest ? ` ${msgRest}` : ''}`,
    `오늘 할 일: ${noteDos.join(' / ')}`,
    `하지 말아야 할 일: ${noteDonts.join(' / ')}`,
    ahead.length > 7 ? `앞으로 일주일 전체 운: ${ahead.slice(1, 8).map((d) => `${dayOf(d.date)} ${d.score}점`).join(', ')}` : '',
    goodBad.good.length === 2 ? `앞으로 한 달 좋은 날: ${dayOf(goodBad.good[0])}, ${dayOf(goodBad.good[1])}${goodBad.bad ? `, 조심할 날: ${dayOf(goodBad.bad)}` : ''}` : '',
    ahead.length > 7 ? '타고난 성격을 묻는 질문은 일간으로 본 성격 이야기만 한다. 왜 그런 성격인지 물으면 일간 글자와 오행으로 근거를 쉽게 푼다. 오늘의 나를 물으면 그 성격이 오늘 같은 날 어떤 말과 행동으로 나오는지 말한다. 그 밖의 질문은 오늘 이야기로 답한다. 앞으로 날짜 자료는 질문이 앞날을 묻거나 앞 답에서 아직 한 번도 안 썼을 때만 한 문장 붙인다. 앞 답에서 말한 점수와 날짜는 다시 쓰지 않는다. 자료에 없는 날짜와 점수는 지어내지 않는다' : '',
  ].filter(Boolean).join('\n');
  // 오늘 앞에서 본 다른 분야 대화(지금 대화는 빼고). 분야를 바꾸면 그 대화 위에 그대로 붙는다
  const nowCk = deep ? `${deep.concernKey}/${deep.read.optionKey ?? ''}/${note.id}` : '';
  const past = useMemo(() => (chatMode ? loadThread(todayKey()).filter((t) => t.ck !== nowCk) : []), [chatMode, nowCk]);
  const chatDone = doneCk === nowCk;
  // 오늘 평가. 까치 대화가 끝나면('이제 됐어' 든 '오늘은 그만할래' 든) 대화 바로 아래에서 묻는다(12-01 사장님)
  const feedback = (
    <FeedbackCard
      kind="result"
      doneKey={`fb:${todayKey()}`}
      context={{
        concern: deep ? findConcern(deep.concernKey).label : '고민 없이',
        option: deep ? findConcern(deep.concernKey).options.find((o) => o.key === deep.read.optionKey)?.label ?? null : null,
        band: deep ? headGrade : null,
        note: note.name,
      }}
    />
  );

  return (
    <AppLayout
      onBack={onBack}
      title={isMonth ? '이번 달 쪽지' : '오늘의 쪽지'}
      // 까치와 대화하는 동안은 아래 버튼을 숨긴다. 대화를 가리고 눈을 뺏는다(11-24)
      bottom={(chatMode && !chatDone) || arriving ? undefined : (
        <button type="button" className="btn btn--primary" disabled={busy} onClick={() => onShare(noneChat ? msgHead : undefined)}>
          친구한테 보내기
        </button>
      )}
    >
      {/* 고민을 골라 들어왔으면 까치가 먼저 말을 거는 대화로 연다(11-24). 아니면 예전 첫 화면 */}
      {arriving ? <Arriving name={userName} ad={adNext} /> : chatMode ? (
        <>
        {/* 오늘 앞에서 본 분야 대화. 같은 대화창에 이어 붙인다(12-07 사장님: 대화하면서 분야별로) */}
        <PastThreads past={past} onOpen={onNext ? (k) => onNext(k, null) : undefined} />
        <KkachiChat
          key={`${deep.concernKey}/${deep.read.optionKey ?? ''}/${note.id}/${todayKey()}`}
          name={userName}
          concernKey={deep.concernKey}
          concernLabel={concernLabel ?? ''}
          read={deep.read}
          answer={answer}
          band={todayBand}
          score={headScore}
          delta={delta}
          goods={boost && luck.boost ? { color: luck.color.name, direction: luck.direction, el: ELEMENT_KO[luck.boost] } : null}
          clash={talk.clash}
          days={talk.days}
          week={talk.week}
          yGroup={talk.yGroup}
          tomorrowScore={talk.tomorrowScore}
          dateKey={todayKey()}
          yesterdayKey={yesterdayKey ?? ''}
          bird={kkachiFor(headScore, todayBand, deep.concernKey)}
          note={{ id: note.id, name: note.name, kind: NOTE_KIND[note.id] ?? '응원', kindClass: NOTE_KIND_CLASS[NOTE_KIND[note.id] ?? '응원'], msg: noteMsg, again }}
          onDone={() => setDoneCk(nowCk)}
          onAskNoti={onAskNoti ? () => onAskNoti(true) : undefined}
          onNext={onNext}
          drawn={drawn}
          cont={past.length > 0}
          seen={past.some((t) => t.ck.includes('/'))}
          adNext={adNext}
        />
        </>
      ) : noneChat && onNext ? (
        <NextChat card={card} talk={overallTalk} ctx={noneCtx} dateKey={todayKey()} drawn={drawn ?? []} adNext={adNext} onNext={onNext} name={userName} selfAsk={selfAsk} top={[byScore[0].k, byScore[2].k]} onAskNoti={onAskNoti ? () => onAskNoti(true) : undefined} />
      ) : (
      <>
      {/* 첫 화면은 눈 갈 곳 하나. 코스타처럼 큰 한 줄, 해볼 것과 참을 것은 상자 없이 두 칸.
          뽑기 앱(타로)처럼 뽑은 쪽지가 먼저 나온다(11-23 개편, 앱스토어 화면 참고) */}
      <section className="kk-top" aria-label="오늘의 쪽지">
        <p className="kk-top__date">{dateLabel(todayKey())}</p>
        <Mascot src={kkachiFor(headScore, todayBand, deep?.concernKey ?? null)} size={148} />
        <p className="kk-top__from">
          <span className={`rn-note__kind rn-note__kind--${NOTE_KIND_CLASS[NOTE_KIND[note.id] ?? '응원']}`}>{NOTE_KIND[note.id] ?? '응원'}</span>
          {note.name} 쪽지
        </p>
        <h2 className="kk-top__line">{msgHead}</h2>
        {msgRest ? <p className="kk-top__rest">{msgRest}</p> : null}
        <div className="kk-dd">
          <div className="kk-dd__col">
            <p className="kk-dd__k">하면 좋은 것</p>
            <p className="kk-dd__v">{decision.do.action}</p>
          </div>
          <div className="kk-dd__col">
            <p className="kk-dd__k">주의할 것</p>
            <p className="kk-dd__v">{decision.dont.action}</p>
          </div>
        </div>
      </section>

      {/* 점수와 오늘의 답은 카드 한 장(헬로우봇 결과 카드처럼 이름표, 동그라미 점수, 한 줄) */}
      <section className="kk-card" aria-label="오늘 점수">
        <p className="kk-card__pill">
          {userName ? `${userName}님의 ` : ''}{deep ? `오늘 ${LUCK_NAME[deep.concernKey]}` : isMonth ? '이번 달 운세' : '오늘 운세'}
        </p>
        <span className="hx__ring kk-card__ring" style={{ ['--p' as string]: `${headScore}%` }} aria-hidden>
          <b className="num">{shownTotal}</b>
          <i>점</i>
        </span>
        <p className="kk-card__sub">
          {streak > 0 ? <span><b className="num">{streak}</b>일째 도장</span> : null}
          {delta !== null && delta !== 0 ? <span className={delta > 0 ? 'kk-delta--up' : undefined}>어제보다 {delta > 0 ? '+' : ''}{delta}</span> : null}
        </p>
        {answer ? (
          <>
            <p className="kk-card__q">{answer.q}</p>
            <p className="kk-card__a">{answer[todayBand].label}</p>
            <Sentences className="kk-card__line" text={answer[todayBand].line} />
            {yesterdayAnswer && yesterdayAnswer !== answerLabel ? <p className="rn-ans__prev">어제는 <s>{yesterdayAnswer.replace(/^오늘은 /, '')}</s></p> : null}
          </>
        ) : (
          <p className="kk-card__a">{verdict}</p>
        )}
      </section>

      </>
      )}

      {chatMode || noneChat || arriving ? null : (
      <section className="sec-card kk-three" aria-label="연애, 일, 돈">
        {three.map((r) => (
          <div key={r.k} className="kk-three__row">
            <span className="kk-three__k">{r.label}</span>
            <span className="kk-three__v num">{r.score}</span>
            <span className="kk-three__line">{r.line}</span>
          </div>
        ))}
      </section>
      )}

      {(chatMode && !chatDone) || arriving ? null : (
      <>
      {/* 대화가 끝나면 바로 '오늘의 운세는 어땠나요?'. 대화 화면엔 '더 자세히 보기' 접은 칸을 두지 않는다(12-09 사장님) */}
      {chatMode ? feedback : null}
      {chatMode || noneChat ? null : (
      <div className="kk-more">
        {/* 첫 쪽지는 카드에 할 일과 미룰 일을 다 보여 주니 접힌 칸을 또 두지 않는다 */}
        {noneChat ? null : (
        <details className="kk-fold">
          <summary>할 일 더 보기</summary>
          <TodayDecisionCard
            decision={decision}
            headInHero={!answer}
            noVerdict={chatMode}
            scoreWhy={deep ? scoreWhyOf(deep.read, deep.concernKey, findConcern(deep.concernKey).label) : undefined}
            date={dateLabel(todayKey())}
            intro={deep && !chatMode ? todayIntroOf(deep.concernKey, deep.read.todayGroup) : undefined}
            goods={goods}
            avoids={avoids}
            checked={checked}
            onToggle={onToggleCheck}
          />
        </details>
        )}


        {deep ? (
          <details className="kk-fold">
            <summary>나의 사주 풀이</summary>
            <MySaju read={deep.read} />
          </details>
        ) : null}

        {deep ? (
          <details className="kk-fold">
            <summary>{LUCK_NAME[deep.concernKey]} 자세히 보기</summary>
            <div className="deep-block">
              <DeepSections concernKey={deep.concernKey} read={deep.read} timing={deep.timing} userName={userName} compact />
            </div>
          </details>
        ) : null}

        {deep ? null : (
          <details className="kk-fold">
            <summary>{isMonth ? '이번 달 운세' : '오늘의 운세'}</summary>
            <div className="cat4">
              {result.daily ? (
                <>
                  <p className="qa"><b>{result.daily.reading.title}</b></p>
                  <Sentences className="qa qa--sub" text={result.daily.reading.body} />
                </>
              ) : null}
              <ul className="read6">
                {[
                  { k: '전체', v: result.reading.overall, part: null },
                  { k: isMonth ? '초반' : '오전', v: result.reading.morning, part: 'morning' as const },
                  { k: isMonth ? '중순' : '오후', v: result.reading.afternoon, part: 'afternoon' as const },
                  { k: isMonth ? '월말' : '저녁', v: result.reading.evening, part: 'evening' as const },
                  { k: '사람', v: result.reading.people, part: null },
                  { k: '마음', v: result.reading.mind, part: null },
                ]
                  .filter((r) => isMonth || !r.part || !partPassed(r.part, clock.at))
                  .map(({ k, v, part }) => (
                    <li key={k} className="read6__row">
                      <span className="read6__k">
                        {k}
                        {!isMonth && part && part === nowPart ? <i className="read6__now">지금</i> : null}
                      </span>
                      <Sentences className="read6__v" text={String(v)} />
                    </li>
                  ))}
              </ul>
              {!isMonth && allPartsPassed ? (
                <Sentences className="mflow__foot" text="오늘 시간대별 운세는 모두 지나갔어요. 내일 아침에 새 쪽지를 뽑아 보세요." />
              ) : null}
            </div>
          </details>
        )}
      </div>
      )}

      {/* 광고는 여기 한 자리뿐이다. 결과를 끝까지 본 사람에게만, 더 볼 것을
          열겠냐고 묻는다. 본문 중간이나 결과 앞에는 두지 않는다. */}
      {deep && !chatMode && onUnlockConcern && onOpenConcern ? (
        <MoreConcerns
          current={deep.concernKey}
          unlocked={unlockedConcerns}
          onUnlock={onUnlockConcern}
          onOpen={onOpenConcern}
        />
      ) : null}

      {/* 내일 또 올 이유. 내일의 답은 잠가 두고, 알림은 누를 때만 묻는다 */}
      <div className="sec-card tmr">
        <p className="cat4__head">내일의 운세</p>
        {answer ? <p className="rn-ans__q">{answer.q.replace(/^오늘/, '내일').replace(/까\?$/, '까요?')}</p> : null}
        <p className="rn-left">
          <Icon name="lock" size={16} /> <b className="num">{Math.floor(leftMin / 60)}</b>시간 <b className="num">{leftMin % 60}</b>분 뒤에 열려요
        </p>
        {/* 12-11: 대화 안에서 까치가 알림을 따로 묻는다. 아래에 같은 버튼을 또 두지 않는다 */}
        {onAskNoti && !chatMode && !noneChat ? (
          <button type="button" className="btn btn--weak tmr__btn" onClick={() => void onAskNoti()}>
            매일 오전 10시, 새 쪽지 알림 받기
          </button>
        ) : null}
      </div>

      {chatMode || noneChat ? null : feedback}

      <Disclaimer />
      </>
      )}
    </AppLayout>
  );
}

// 내 사주 한눈에. 스레드에서 사람들이 묻는 것(무슨 일주인지, 도화살이 있는지, 무슨 기운이 많은지,
// 지금 대운이 어떤지, 올해 병오년이 어떤지)을 접힌 상세 풀이에서 꺼내 한 장에 둔다(사장님 2026-10-28).
function MySaju({ read }: { read: DeepRead }) {
  const c = read.chart;
  const dp = c.dayPillar;
  const els = [...c.elements].sort((a, b) => b.pct - a.pct);
  const most = els[0];
  const least = els[els.length - 1];
  // '무인성', '식상 많음' 처럼 스레드에서 부르는 이름(deepRead 가 치우친 무리만 싣는다)
  const odd = c.groups;
  const stars = [...c.sinsal.map((x) => ({ name: x.name, v: x.v })), ...c.dayStars];
  const yearName = (label: string) => {
    const y = Number.parseInt(label, 10);
    return Number.isFinite(y) ? `${label} ${STEMS[(y - 4) % 10].kor}${BRANCHES[(y - 4) % 12].kor}년` : label;
  };
  return (
    <section className="sec-card rn-me" id="rn-sec-me" aria-label="나의 사주 풀이">
      <div className="rn-me__row">
        <p className="rn-me__k">타고난 성향</p>
        <p className="rn-me__v">{c.ilgan.name}<span className="rn-me__vs">{c.ilgan.gloss}</span></p>
        {dp ? (
          <>
            <p className="rn-me__sub"><span className="rn-me__star">{dp.name}</span> {dp.nick}</p>
            <Sentences className="rn-me__line" text={`${dp.strong} ${dp.watch}`} />
          </>
        ) : null}
      </div>
      <div className="rn-me__row">
        <p className="rn-me__k">타고난 살</p>
        {stars.length ? (
          <ul className="rn-me__stars">
            {stars.map((x) => (
              <li key={x.name}>
                <span className="rn-me__star">{x.name}</span>
                <Sentences className="rn-me__line" text={x.v} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rn-me__line">도화살이나 역마살처럼 눈에 띄는 살은 없어요.</p>
        )}
      </div>
      <div className="rn-me__row">
        <p className="rn-me__k">많은 성향과 부족한 성향</p>
        {odd.length ? (
          <ul className="rn-me__stars">
            {odd.map((g) => (
              <li key={g.name}>
                <span className="rn-me__star">{g.name}</span>
                <Sentences className="rn-me__line" text={g.v} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rn-me__line">한쪽으로 치우친 성향 없이 고르게 갖춘 사주예요. 어떤 일을 맡아도 무난하게 해낼 수 있어요.</p>
        )}
      </div>
      <div className="rn-me__row">
        <p className="rn-me__k">나의 오행</p>
        <p className="rn-me__v">{most.el} {most.pct}%로 가장 많아요<span className="rn-me__vs">{least.pct ? `${least.el} ${least.pct}%로 가장 적어요` : `${withJosa(least.el, '은는')} 없어요`}</span></p>
        <p className="rn-me__sub">나에게 필요한 기운(용신) <span className="rn-me__star">{c.usefulEl}</span></p>
        <Sentences className="rn-me__line" text={c.useful} />
      </div>
      <div className="rn-me__row">
        <p className="rn-me__k">지금의 대운</p>
        <Sentences className="rn-me__line" text={read.daeunLine} />
      </div>
      {read.years.length === 2 ? (
        <div className="rn-me__row">
          <p className="rn-me__k">올해와 내년의 운세</p>
          <p className="rn-me__v">{read.years[0].score}점<span className="rn-me__vs">{yearName(read.years[0].label)}</span></p>
          <p className="rn-me__v">{read.years[1].score}점<span className="rn-me__vs">{yearName(read.years[1].label)}</span></p>
          {/* 점수는 바로 위에 있으니 '올해 N점, 내년 N점이에요' 첫 문장은 뺀다 */}
          <Sentences className="rn-me__line" text={read.yearGap.replace(/^올해 \d+점, 내년 \d+점이에요\.\s*/, '')} />
        </div>
      ) : null}
    </section>
  );
}

// '2026-10-12' → '10월 12일 월요일'
function dateLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const day = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}월 ${d}일 ${day}요일`;
}
