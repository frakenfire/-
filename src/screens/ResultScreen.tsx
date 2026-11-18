import { useEffect, useState } from 'react';
import { MoreConcerns } from '../components/MoreConcerns.tsx';
import { AppLayout } from '../components/AppLayout.tsx';
import { Disclaimer } from '../components/Disclaimer.tsx';
import { GRADE_KO } from '../lib/luck.ts';
import { todayKey } from '../lib/dateSeed.ts';
import { TodayDecisionCard } from '../components/TodayDecisionCard.tsx';
import { scoreWhyOf } from '../lib/scoreWhy.ts';
import { todayVibe } from '../lib/dayVibe.ts';
import { Sentences } from '../components/Sentences.tsx';
import { luckyWhen } from '../lib/luckyWhen.ts';
import type { FortuneResult, Note } from '../types/fortune.ts';
import { CATEGORY_INTERP, band } from '../data/detailContent.ts';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';
import { DeepSections } from '../components/DeepSections.tsx';
import type { Zodiac } from '../data/zodiac.ts';
import { partPassed } from '../lib/dayPart.ts';
import { useDayPart } from '../lib/useDayPart.ts';
import { noteTodayOf, NOTE_KIND } from '../data/noteToday/index.ts';
import { todayAnswerOf } from '../data/todayAnswer.ts';
import { StampCard } from '../components/StampCard.tsx';
import { FeedbackCard } from '../components/FeedbackCard.tsx';
import { Icon } from '../components/Icon.tsx';
import { saveAnswer, loadAnswer } from '../lib/storage.ts';

// 행운 아이템 '시간', '방향' 을 고민에 맞는 일로 풀 때 쓰는 앞말
const TILE_WHEN: Record<ConcernKey | 'none', string> = { work: '중요한 연락과 보고는', money: '결제와 이체는', love: '그 사람에게 연락은', people: '어려운 말은', health: '운동과 산책은', mind: '미뤄 둔 일은', none: '중요한 일은' };
const TILE_WHERE: Record<ConcernKey | 'none', string> = { work: '미팅이나 외근 장소를', money: '장 보러 갈 곳을', love: '만날 장소를', people: '약속 장소를', health: '산책길을', mind: '바람 쐬러 갈 곳을', none: '약속 장소를' };

const NOTE_KIND_CLASS = { 응원: 'cheer', 주의: 'care', 행운: 'chance', 소식: 'news' } as const;
import { findConcern, type ConcernKey } from '../data/concerns.ts';
import { STEMS, BRANCHES } from '../lib/saju.ts';
import { withJosa } from '../lib/josa.ts';
import { OHAENG } from '../data/ohaeng.ts';
import { todayIntroOf } from '../data/todayIntro.ts';
import { mbtiTodayOf } from '../data/mbtiToday.ts';
import type { Element } from '../lib/saju.ts';

// 힘이 되는 요소를 누르는 요소(쇠는 나무를, 물은 불을, 나무는 흙을, 불은 쇠를, 흙은 물을 누른다)
const PRESS_OF: Record<Element, Element> = { wood: 'metal', fire: 'water', earth: 'wood', metal: 'fire', water: 'earth' };
import { BAND_LABEL, personaOf } from '../data/todayPersona.ts';
import { Art, CONCERN_ART } from '../components/Art.tsx';
import { dailyZodiacRanking } from '../lib/saju.ts';
import type { DeepRead } from '../lib/deepRead.ts';
import type { TimingRead } from '../lib/timing.ts';

type Props = {
  result: FortuneResult;
  note: Note;
  busy: boolean;
  onShare: () => void;
  userName: string | null;
  spin?: number;
  /** 고민을 고르고 들어왔으면 그 답을 결과 안에 같이 낸다 */
  deep?: { concernKey: ConcernKey; read: DeepRead; timing: TimingRead } | null;
  /** 출석 도장과 연속 일수. 결과를 다 본 자리에서 '내일 오면 며칠째' 를 보여 준다 */
  stamps?: string[];
  streak?: number;
  /** 어제 날짜. '어제의 답' 을 꺼낼 때 쓴다 */
  yesterdayKey?: string;
  zodiac: Zodiac | null;
  /** 명식에서 계산된 네 가지 운 점수. 생년월일이 없으면 null */
  chartScores?: Record<'love' | 'money' | 'work' | 'health', number> | null;
  /** 오늘 광고로 열어둔 고민들 */
  unlockedConcerns?: string[];
  /** 광고를 보여주고 그 고민을 연다 */
  onUnlockConcern?: (key: ConcernKey) => Promise<boolean>;
  /** 이미 열린 고민으로 간다 */
  onOpenConcern?: (key: ConcernKey) => void;
  /** 내일 알림을 받겠다고 하면 동의 UI 를 띄운다. 없으면 줄이 안 나온다 */
  onAskNoti?: () => void;
  /** 오늘 해보면 좋은 것 체크 */
  checked?: number[];
  onToggleCheck?: (i: number) => void;
  /** 맨 끝 궁합 카드 */
  onOpenCompat?: () => void;
  /** 그제, 어제 점수. 오늘 흐름 곡선에 쓴다 */
  flow?: number[] | null;
  onBack: () => void;
};

export function ResultScreen({ result, note, busy, onShare, userName, deep = null, zodiac, chartScores = null, unlockedConcerns = [], onUnlockConcern, onOpenConcern, onAskNoti, checked, onToggleCheck, onOpenCompat, flow = null, onBack, stamps = [], streak = 0, yesterdayKey }: Props) {
  const [tab, setTab] = useState('rn-sec-today');
  // 지금 보는 구역을 탭에 표시한다. 화면 가운데 줄에 걸친 구역이 지금 구역이다.
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setTab(e.target.id)), { rootMargin: '-45% 0px -50% 0px' });
    TABS.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  const { luck } = result;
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
  const match = result.detail.match;
  const goods = boost
    ? {
        tiles: [
          { k: '색', v: luck.color.name, swatch: luck.color.hex, how: '이 색 옷이나 소품 하나를 걸치고 나가세요.' },
          { k: '음식', v: luck.food.name, how: '점심이나 저녁 메뉴로 고르세요.' },
          { k: '음악', v: boost.music[luck.number % boost.music.length], how: '출근길이나 일할 때 틀어 두세요.' },
          { k: '시간', v: luckyWhen(luck.time, clock.at).label, how: `${TILE_WHEN[deep?.concernKey ?? 'none']} 이때 하세요.` },
          { k: '방향', v: luck.direction, how: `${TILE_WHERE[deep?.concernKey ?? 'none']} 이쪽으로 잡으세요.` },
        ],
        why: '오늘 내 사주에 힘을 보태는 것들로 골랐어요.',
      }
    : undefined;
  const avoids = boost && press
    ? {
        tiles: [
          { k: '색', v: press.colors[0], how: '오늘은 이 색 옷을 피하세요.' },
          { k: '음식', v: `${press.taste}이 강한 음식`, how: '오늘 메뉴에서는 빼세요.' },
          { k: '음악', v: press.music[0], how: '오늘은 조용한 음악이 나아요.' },
        ],
        why: '내 사주에 힘을 보태는 쪽을 약하게 만드는 것들이라 오늘은 멀리하면 좋아요.',
      }
    : undefined;
  // 띠는 내 띠와 사주 지지 관계(삼합, 육합 / 충, 해, 형)로 고른다(detail.ts). 그 까닭을 한 줄로.
  const zodiacWhy = zodiac
    ? `${zodiac.label}인 나와 ${withJosa(match.good.label, '은는')} 서로 힘을 보태는 사이예요. ${withJosa(match.caution.label, '과와')}는 부딪히니 오늘 만나면 말을 한 번 더 고르세요.`
    : '오늘 날짜로 고른 띠예요. 생년월일을 넣으면 내 띠를 기준으로 골라 드려요.';
  // MBTI 는 오늘 힘이 되는 요소에서 고른다. 생년월일이 없어 요소를 모르면 안 그린다.
  const mbti = luck.boost && boost ? mbtiTodayOf(luck.boost, Math.floor(Date.parse(todayKey()) / 86400000)) : null;
  // 맨 위 큰 점수는 오늘 점수다. 다섯 자리 합계(타고난 30%, 십 년, 올해, 이번 달 20%씩, 오늘 10%)를 띄웠더니
  // 다음 날 와도 숫자가 거의 그대로였다(점검 2026-11-18). 합계는 점수 근거 안 계산표에 둔다.
  const todayScore = deep ? deep.read.score.parts.find((p) => p.k === '오늘')?.score : undefined;
  const headScore = todayScore ?? (deep ? deep.read.score.total : luck.total);
  const headGrade = deep ? BAND_LABEL[deep.read.todayAsk.band] : (GRADE_KO[luck.grade] ?? luck.grade);
  // '오늘의 나' 이름표. 고른 고민과 오늘 힘을 받는 무리로 고른다(리뉴얼 2026-10-19).
  const persona = deep ? personaOf(deep.concernKey, deep.read.todayGroup) : null;
  // 오늘 열두 띠 중 내 자리. 같은 날 같은 띠면 누구나 같다(아침 방송 별자리 순위처럼).
  const myRank = zodiac ? dailyZodiacRanking(todayKey()).find((r) => r.animal === zodiac.id)?.rank ?? null : null;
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
    return () => cancelAnimationFrame(raf);
  }, [headScore]);

  // 뽑은 쪽지가 오늘 하는 말. 고민을 골라 들어왔으면 그 고민의 말로.
  const noteMsg = noteTodayOf(note.id, deep ? deep.concernKey : null, deep ? deep.read.optionKey : null);
  // 오늘의 운세 판정 한 줄. 점신처럼 점수 바로 밑에 둔다(사장님 2026-10-26: 판정 먼저, 풀이는 그다음).
  const decision = deep ? deep.read.todayDecision : todayVibe(todayKey()).decision;
  const verdict = decision.overall.headline.split(/(?<=[.!?])\s+/)[0];
  const todayBand = deep ? deep.read.todayAsk.band : 'ok';
  // 오늘의 답. 고른 고민이 묻는 '둘 중 어느 쪽' 에 오늘 밴드로 답한다(사장님 2026-10-26: 결과에 차별점이 없다).
  const answer = deep ? todayAnswerOf(deep.concernKey, deep.read.optionKey) : null;
  const answerPos = { hard: 0, ok: 1, good: 2 }[todayBand];
  const answerKey = deep ? `${deep.concernKey}/${deep.read.optionKey ?? ''}` : '';
  const answerLabel = answer ? answer[todayBand].label : null;
  useEffect(() => { if (answerLabel) saveAnswer(todayKey(), answerKey, answerLabel); }, [answerKey, answerLabel]);
  const yesterdayAnswer = answer && yesterdayKey ? loadAnswer(yesterdayKey, answerKey) : null;


  return (
    <AppLayout
      onBack={onBack}
      title={isMonth ? '이번 달 쪽지' : '오늘의 쪽지'}
      bottom={
        <button type="button" className="btn btn--primary" disabled={busy} onClick={onShare}>
          친구한테 보내기
        </button>
      }
    >
      {/* 1. 한눈 요약 */}
      <div className={`drawn drawn--${note.color} score-hero rn-hero`}>
        {concernLabel || myRank ? (
          <p className="rn-chips">
            {concernLabel ? <span className="rn-chip">{concernLabel}</span> : null}
            {myRank && zodiac ? <span className="rn-chip rn-chip--grey">12띠 중 {zodiac.label} {myRank}위</span> : null}
          </p>
        ) : null}
        {deep ? <Art name={CONCERN_ART[deep.concernKey]} size={64} className="rn-hero__art" /> : null}
        {persona ? (
          <p className="rn-persona">
            <span className="rn-persona__k">오늘의 나</span>
            <strong className="rn-persona__v">{persona}</strong>
          </p>
        ) : null}
        {/* 점신 '오늘의 흐름' 처럼: 날짜, 며칠 흐름 곡선, 가운데 큰 점수, 한 줄. 내일 칸은 물음표로 남겨 둔다. */}
        <div className="rn-flow">
          <p className="rn-flow__date">{dateLabel(todayKey())}{flow ? <span>최근 사흘 점수</span> : null}</p>
          {flow && deep ? <FlowChart past={flow} today={headScore} /> : null}
          <p className="rn-flow__k">
            {userName ? `${userName}님의 ` : ''}
            {concernLabel ? `오늘 ${concernLabel}` : isMonth ? '이번 달' : '오늘'} 점수
          </p>
          {/* 점수와 판정을 한 줄에. 오늘의 답 카드가 첫 화면 안에 들어오게 한 줄을 아낀다. */}
          <div className="rn-flow__row">
            <p className="rn-flow__v"><b className="num">{shownTotal}</b>점</p>
            <p className={`rn-flow__grade rn-band--${todayBand}`}>{headGrade}</p>
          </div>
          {answer ? (
            <div className="rn-ans">
              <p className="rn-ans__k">오늘의 답</p>
              <p className="rn-ans__q">{answer.q}</p>
              {/* 어제 같은 물음에 뭐라고 답했는지. 바로 밑 오늘 답과 나란히 보여야 날마다 바뀌는 게 보이고, 내일 또 연다. */}
              {yesterdayAnswer ? <p className="rn-ans__prev">{yesterdayAnswer === answerLabel ? '어제와 같은 답이에요' : <>어제는 <s>{yesterdayAnswer.replace(/^오늘은 /, '')}</s></>}</p> : null}
              <p className={`rn-ans__a rn-ans__a--${todayBand}`}>{answer[todayBand].label}</p>
              <div className="rn-ans__meter" role="img" aria-label={`${answer.ends[0]}에서 ${answer.ends[1]} 사이, 오늘은 ${answer[todayBand].label}`}>
                <span>{answer.ends[0]}</span>
                <span className="rn-ans__track">{[0, 1, 2].map((i) => <i key={i} className={i === answerPos ? 'rn-ans__dot--on' : undefined} />)}</span>
                <span>{answer.ends[1]}</span>
              </div>
              <p className="rn-ans__line">{answer[todayBand].line}</p>
              {/* 오늘 좋은 시간이 이미 지났으면(라벨이 '내일 ~') 오늘의 답 밑에는 안 붙인다 */}
              {todayBand !== 'hard' && !luckyWhen(luck.time, clock.at).label.startsWith('내일') ? <p className="rn-ans__when">좋은 시간 <b>{luckyWhen(luck.time, clock.at).label}</b></p> : null}
            </div>
          ) : (
            <p className="rn-flow__verdict">{verdict}</p>
          )}
        </div>
      </div>

      {/* 오늘의 쪽지. 뽑기라 사주 풀이와 따로, 짧은 한마디만. 쪽지마다 성격(응원, 주의, 행운, 소식)을 붙인다. */}
      {noteMsg ? (
        <section className="sec-card rn-note" aria-label="오늘의 쪽지">
          <div className="rn-note__top">
            <Art name="envelope" size={48} />
            <span className="rn-note__name">
              <span className={`rn-note__kind rn-note__kind--${NOTE_KIND_CLASS[NOTE_KIND[note.id] ?? '응원']}`}>{NOTE_KIND[note.id] ?? '응원'} 쪽지</span>
              <strong>{note.name}</strong>
            </span>
          </div>
          <Sentences className="rn-note__msg" text={noteMsg} />
        </section>
      ) : null}

      {/* 점신 보고서 탭처럼 구역으로 바로 간다. 순서는 그대로, 긴 화면에서 길을 잃지 않게. */}
      <nav className="rn-tabs" aria-label="결과 구역">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? 'rn-tab rn-tab--on' : 'rn-tab'} onClick={() => { setTab(id); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
            {label}
          </button>
        ))}
      </nav>

      {/* 오늘 전체 종합 → 오늘 할 것과 까닭 → 오늘 하지 말아야 할 것과 까닭.
          고민을 골라 뽑았든 그냥 뽑았든 같은 카드로 그린다. */}
      <TodayDecisionCard
        decision={decision}
        headInHero={!answer}
        scoreWhy={deep ? scoreWhyOf(deep.read, deep.concernKey, findConcern(deep.concernKey).label) : undefined}
        date={dateLabel(todayKey())}
        intro={deep ? todayIntroOf(deep.concernKey, deep.read.todayGroup) : undefined}
        goods={goods}
        avoids={avoids}
        checked={checked}
        onToggle={onToggleCheck}
      />

      {/* 재미로 하나 더 - 미뤄두면 좋은 것 바로 아래에 펼쳐 둔다. 접어 두니 아무도 안 열었고,
          매일 보는 재미는 이쪽에 있다(사장님 2026-10-12). 이번 주 운세는 뺐고, 띠와 MBTI 에는
          왜 그렇게 골랐는지 한두 줄을 붙인다. */}
      {deep ? null : (
      <div className="cat4 sec-card">
        <p className="cat4__head">{isMonth ? '이번 달 네 가지 운' : '오늘 네 가지 운'}</p>
        <ul className="cat4__list">
          {luck.categories.map((c0) => {
            const c = chartScores ? { ...c0, score: chartScores[c0.key as keyof typeof chartScores] ?? c0.score } : c0;
            return (
            <li key={c.key} className="cat4__row cat4__row--rich">
              <span className="cat4__k">{c.label}</span>
              <span className="cat4__bar"><i style={{ width: `${c.score}%` }} /></span>
              <span className="cat4__v num">{c.score}</span>
              <span className="cat4__why"><Sentences text={CATEGORY_INTERP[c.key]?.[band(c.score)] ?? ''} /></span>
            </li>
            );
          })}
        </ul>
      </div>
      )}

      {deep ? <MySaju read={deep.read} /> : null}

      <div className="sec-card fun" id="rn-sec-luck">
        <p className="cat4__head">오늘의 궁합</p>
        <p className="tdc__score-k fun__k">띠 궁합</p>
        <div className="match">
          <div className="match__cell">
            <span className="match__badge">잘 맞는 띠</span>
            <ZodiacBadge zodiac={match.good} size={64} tone="brand" />
            <span className="match__label">{match.good.label}</span>
            <span className="match__hint">{match.goodReason}</span>
          </div>
          <div className="match__cell">
            <span className="match__badge match__badge--bad">조심할 띠</span>
            <ZodiacBadge zodiac={match.caution} size={64} />
            <span className="match__label">{match.caution.label}</span>
            <span className="match__hint">{match.cautionReason}</span>
          </div>
        </div>
        <Sentences className="match__why" text={zodiacWhy} />
      {mbti ? (
        <>
          <p className="tdc__score-k fun__k fun__k--next">MBTI 궁합</p>
          <div className="match">
            <div className="match__cell">
              <span className="match__badge">잘 맞는 유형</span>
              <span className="match__type">{mbti.good.type}</span>
              <span className="match__label">{mbti.good.nick}</span>
              <span className="match__hint">{mbti.good.hint}</span>
            </div>
            <div className="match__cell">
              <span className="match__badge match__badge--bad">조심할 유형</span>
              <span className="match__type match__type--care">{mbti.caution.type}</span>
              <span className="match__label">{mbti.caution.nick}</span>
              <span className="match__hint">{mbti.caution.hint}</span>
            </div>
          </div>
          <Sentences className="match__why" text={mbti.why} />
        </>
      ) : null}
      {/* 띠와 MBTI 는 누구에게나 같은 말이다. 내가 아는 그 사람과의 궁합으로 바로 넘어가게 한다. */}
      {onOpenCompat ? (
        <button type="button" className="btn btn--primary rn-compat__btn" onClick={onOpenCompat}>
          궁합 보기
        </button>
      ) : null}
      </div>

      {/* 내일 또 뽑을 이유. 오늘 쪽지를 다 본 자리에서 내일 무엇이 달라지는지 한 줄,
          그리고 내일 다시 오게 하는 버튼 하나. '내일 대박' 같은 미끼는 안 쓴다.
          알림은 먼저 띄우지 않는다. 결과를 다 본 사람이 누를 때만 동의 창이 뜬다. */}
      <StampCard stamps={stamps} streak={streak} />

      <div className="sec-card tmr" id="rn-sec-tmr">
        <p className="cat4__head">내일의 운세</p>
        {/* 같은 물음의 내일 답은 잠가 둔다. 오늘 답을 본 사람이 내일 답을 보러 다시 온다. */}
        {answer ? (
          <div className="rn-next">
            <p className="rn-ans__k">내일의 답</p>
            <p className="rn-ans__q">{answer.q.replace(/^오늘/, '내일')}</p>
            <p className="rn-next__lock"><Icon name="lock" size={18} /><span>내일 열려요</span></p>
          </div>
        ) : null}
        <p className="rn-left">
          <b className="num">{Math.floor(leftMin / 60)}</b>시간 <b className="num">{leftMin % 60}</b>분 뒤에 열려요
        </p>
        <Sentences
          className="tmr__v"
          text={deep ? deep.read.todayMeet.nextDay : '쪽지는 날마다 새로 뽑아요. 내일은 오늘과 다른 쪽지가 기다리고 있어요.'}
        />
        {onAskNoti ? (
          <button type="button" className="btn btn--primary tmr__btn" onClick={onAskNoti}>
            매일 오전 10시, 새 쪽지 알림 받기
          </button>
        ) : null}
        {/* 알림을 이미 물었으면 버튼을 비운다. 예전엔 여기 공유 버튼을 또 달아서 맨 아래 '친구한테 보내기' 와 같은 버튼이 두 개였다(점검 2026-11-18) */}
      </div>

      {/* 광고는 여기 한 자리뿐이다. 결과를 끝까지 본 사람에게만, 더 볼 것을
          열겠냐고 묻는다. 본문 중간이나 결과 앞에는 두지 않는다. */}
      {deep && onUnlockConcern && onOpenConcern ? (
        <MoreConcerns
          current={deep.concernKey}
          unlocked={unlockedConcerns}
          onUnlock={onUnlockConcern}
          onOpen={onOpenConcern}
        />
      ) : null}

      {/* 고민 답 — 뽑은 쪽지와 오늘 할 일 다음에 온다 */}
      {deep ? (
        <div className="deep-block">
          <DeepSections
            concernKey={deep.concernKey}
            read={deep.read}
            timing={deep.timing}
            userName={userName}
            compact
          />
        </div>
      ) : null}

      {/* 고민 답이 들어온 흐름에서는 아래 네 구역이 그 답과 겹친다.
          같은 말을 두 번 하면 긴 화면만 남고 아무도 안 읽는다. */}
      {deep ? null : (
        <>
        {/* 4.5 오늘 내 사주 — 한 토막 */}
        {result.daily ? (
          <div className="cat4 sec-card">
            <p className="cat4__head">오늘 내 사주</p>
            <p className="qa"><b>{result.daily.reading.title}</b></p>
            <Sentences className="qa qa--sub" text={result.daily.reading.body} />
            <Sentences className="qa qa--sub" text={result.daily.fitLine} />
          </div>
        ) : null}

        {/* 4.7 오늘의 풀이 — 전체·오전·오후·저녁·사람·마음
            시각을 안 보고 세 토막을 늘 함께 띄우고 있었다. 그래서 아침 아홉
            시에 열어도 '오후엔 미뤄둔 답장 하나를 보내봐요' 가 떴고, 밤 아홉
            시에 열어도 '오후 세 시쯤 좋은 소식이 올 수 있어요' 가 떴다.
            지나간 토막은 접고, 지금인 토막에는 표를 단다. 이번 달 풀이는
            초반·중순·월말이라 시각과 상관이 없으니 그대로 다 띄운다. */}
        <div className="cat4 sec-card">
          <p className="cat4__head">{isMonth ? '이번 달 풀이' : '오늘의 풀이'}</p>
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
            <Sentences
              className="mflow__foot"
              text="오늘 시간대별 풀이는 모두 지나갔어요. 내일 아침에 새 쪽지를 뽑아보세요."
            />
          ) : null}
        </div>

        </>
      )}


      {/* 사용자 의견. 결과를 다 본 자리에서 한 번 누르는 평가, 원하면 한 줄 더(사장님 2026-11-18) */}
      <FeedbackCard
        kind="result"
        doneKey={`fb:${todayKey()}:${deep ? deep.concernKey : 'none'}`}
        context={{
          concern: deep ? findConcern(deep.concernKey).label : '고민 없이',
          option: deep ? findConcern(deep.concernKey).options.find((o) => o.key === deep.read.optionKey)?.label ?? null : null,
          band: deep ? headGrade : null,
          note: note.name,
        }}
      />

      <Disclaimer />

    </AppLayout>
  );
}

const TABS = [['rn-sec-today', '운세'], ['rn-sec-do', '할 일'], ['rn-sec-me', '내 사주'], ['rn-sec-luck', '궁합'], ['rn-sec-tmr', '내일']] as const;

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
    <section className="sec-card rn-me" id="rn-sec-me" aria-label="내 사주 한눈에">
      <p className="cat4__head">내 사주 한눈에</p>
      <div className="rn-me__row">
        <p className="rn-me__k">나는</p>
        <p className="rn-me__v">{c.ilgan.name}<span className="rn-me__vs">{c.ilgan.gloss}</span></p>
        {dp ? (
          <>
            <p className="rn-me__sub"><span className="rn-me__star">{dp.name}</span> {dp.nick}</p>
            <Sentences className="rn-me__line" text={`${dp.strong} ${dp.watch}`} />
          </>
        ) : null}
      </div>
      <div className="rn-me__row">
        <p className="rn-me__k">내 사주의 살</p>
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
          <p className="rn-me__line">도화살, 역마살 같은 살은 없어요.</p>
        )}
      </div>
      <div className="rn-me__row">
        <p className="rn-me__k">없는 것과 많은 것</p>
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
          <p className="rn-me__line">한쪽으로 쏠린 글자 없이 고르게 있어요. 어느 일을 맡아도 무난하게 해내요.</p>
        )}
      </div>
      <div className="rn-me__row">
        <p className="rn-me__k">많은 요소와 모자란 요소</p>
        <p className="rn-me__v">{most.el} {most.pct}% 많아요<span className="rn-me__vs">{least.pct ? `${least.el} ${least.pct}% 모자라요` : `${withJosa(least.el, '은는')} 없어요`}</span></p>
        <p className="rn-me__sub">나에게 필요한 요소(용신) <span className="rn-me__star">{c.usefulEl}</span></p>
        <Sentences className="rn-me__line" text={c.useful} />
      </div>
      <div className="rn-me__row">
        <p className="rn-me__k">지금 대운</p>
        <Sentences className="rn-me__line" text={read.daeunLine} />
      </div>
      {read.years.length === 2 ? (
        <div className="rn-me__row">
          <p className="rn-me__k">올해와 내년</p>
          <p className="rn-me__v">{read.years[0].score}점<span className="rn-me__vs">{yearName(read.years[0].label)}</span></p>
          <p className="rn-me__v">{read.years[1].score}점<span className="rn-me__vs">{yearName(read.years[1].label)}</span></p>
          {/* 점수는 바로 위에 있으니 '올해 N점, 내년 N점이에요' 첫 문장은 뺀다 */}
          <Sentences className="rn-me__line" text={read.yearGap.replace(/^올해 \d+점, 내년 \d+점이에요\.\s*/, '')} />
        </div>
      ) : null}
    </section>
  );
}

// 그제, 어제, 오늘 점수를 잇는 곡선. 내일은 점선과 물음표로만 그린다.
function FlowChart({ past, today }: { past: number[]; today: number }) {
  const xs = [40, 120, 200, 280];
  // 사흘 안의 높낮이가 보이게 그 범위로 잡는다(점신 흐름 곡선처럼). 점수 숫자는 아래 큰 글씨가 말한다.
  const all = [...past, today];
  const lo = Math.min(...all) - 12;
  const hi = Math.max(...all) + 12;
  const y = (s: number) => 56 - ((s - lo) / (hi - lo)) * 46;
  const pts = all.map((s, i) => [xs[i], y(s)] as const);
  const curve = pts.map(([x, py], i) => {
    if (!i) return `M${x} ${py}`;
    const [px, ppy] = pts[i - 1];
    const mx = (px + x) / 2;
    return `C${mx} ${ppy} ${mx} ${py} ${x} ${py}`;
  }).join(' ');
  const [tx, ty] = pts[pts.length - 1];
  return (
    <div className="rn-chart">
      <svg viewBox="0 0 320 64" className="rn-chart__svg" aria-hidden>
        <defs>
          <linearGradient id="rnFlowFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--brand)" stopOpacity="0.18" />
            <stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${curve} L${tx} 64 L${xs[0]} 64 Z`} fill="url(#rnFlowFill)" />
        <path d={curve} className="rn-chart__line" />
        <path d={`M${tx} ${ty} C${(tx + xs[3]) / 2} ${ty} ${(tx + xs[3]) / 2} 32 ${xs[3]} 32`} className="rn-chart__next" />
        <circle cx={xs[3]} cy={32} r={11} className="rn-chart__q" />
        <text x={xs[3]} y={37} textAnchor="middle" className="rn-chart__qt">?</text>
        <circle cx={tx} cy={ty} r={6} className="rn-chart__dot" />
      </svg>
      <ol className="rn-chart__days">
        {['그제', '어제', '오늘', '내일'].map((d) => <li key={d} className={d === '오늘' ? 'rn-chart__day rn-chart__day--on' : 'rn-chart__day'}>{d}</li>)}
      </ol>
    </div>
  );
}

// '2026-10-12' → '10월 12일 월요일'
function dateLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const day = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}월 ${d}일 ${day}요일`;
}
