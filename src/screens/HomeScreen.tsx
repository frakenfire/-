import { AppLayout } from '../components/AppLayout.tsx';
import { StampCard, useCountUp } from '../components/StampCard.tsx';
import { FeedbackCard } from '../components/FeedbackCard.tsx';
import { KKACHI } from '../components/Mascot.tsx';
import { todayVibe } from '../lib/dayVibe.ts';
import { todayKey } from '../lib/dateSeed.ts';
import { sajuToday } from '../lib/saju.ts';
import type { Zodiac } from '../data/zodiac.ts';
import { findConcern, CONCERNS, type ConcernKey } from '../data/concerns.ts';
import { recentPlan } from '../lib/kkachiTalk.ts';
import { personaKeyword } from '../data/todayPersona.ts';
import { useEffect, useState } from 'react';

// 앞말에 붙어야 하는 말(대로, 것, 수, 때 ...) 앞의 띄어쓰기를 줄이 안 바뀌는 칸으로 바꾼다.
// 글자 폭으로 줄을 나누니 '오늘은 늘 하던 / 대로 할수록' 처럼 갈라졌다.
function glue(t: string): string {
  return t.replace(/ (대로|것|수|때|만큼|데|줄|뿐|듯|척|걸|게)(?=[\s이가은는을를도에의로만.]|$)/g, ' $1');
}



function todayLabel(): string {
  const d = new Date();
  const week = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${week}요일`;
}


type Props = {
  streak: number;
  zodiac: Zodiac | null;
  /** 쪽지 뽑기 시작 — 주제 고르기(1단계)로 간다 */
  onStart: (concern?: ConcernKey | 'none') => void;
  /** 저장된 이름·생년월일·성별 한 줄. 없으면 아직 안 넣은 것 */
  savedBirth?: string | null;
  /** 넣어 둔 이름. 있으면 맨 위 인사에 부른다(사주핑처럼 '○○님, 반가워요') */
  userName?: string | null;
  /** 저장된 값을 고치러 가는 길 */
  onEditBirth?: () => void;
  /** 회전 값 — 겉 문구가 열 때마다 돌아간다 */
  spin?: number;
  /** 쪽지 보관함과 궁합 입구(12-03) */
  onArchive?: () => void;
  archiveCount?: number;
  onCompat?: () => void;
  /** 오늘 이미 뽑은 쪽지 이름. 있으면 광고 없이 다시 여는 버튼을 단다 */
  todayNoteName?: string | null;
  onReopen?: (key: ConcernKey | null) => void;
  /** 아직 안 본 분야를 홈에서 고르면 오늘 대화에서 그 분야 상황부터 묻는다 */
  onPickField?: (key: ConcernKey) => void;
  /** 오늘 받은 한 장 요약. 있으면 홈 맨 위가 '이어서 보기' 카드가 된다 */
  today?: TodayCard | null;
  /** 오늘 본 쪽지 전부(전체와 분야) */
  todays?: TodayCard[];
  /** 그제·어제 점수(하루 요약 그래프) */
  days?: number[];
  /** 쪽지를 뽑은 날들 */
  stamps?: string[];
  /** 어제 해본 것 개수 */
  yesterdayDone?: number;
};

type TodayCard = { key?: ConcernKey | null; score: number; grade: string; persona: string | null; concern: string | null; total: number; done: number; q?: string; pre?: string; ck?: string };

// 까치 말풍선 글자가 타닥타닥 찍힌다(12-08 B안)
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => setN((v) => (v >= text.length ? (clearInterval(id), v) : v + 1)), 40);
    return () => clearInterval(id);
  }, [text]);
  return <span className="wh-text" aria-label={text}><span aria-hidden>{text.slice(0, n)}</span>{n < text.length ? <i className="wh-caret" aria-hidden /> : null}</span>;
}

// 하루 요약(12-08 점신 참고). 그제·어제·오늘 점수를 선으로 잇고, 내일은 물음표(미래 점수는 말하지 않는다. 내일 쪽지가 열리는 때만)
function DaySummary({ days, score, line, label, onOpen }: { days: number[]; score: number; line: string; label: string; onOpen?: () => void }) {
  const shown = useCountUp(score);
  const [tmr, setTmr] = useState(false);
  const pts = [...days, score];
  const X = [36, 116, 196, 276];
  // 점수 폭에 맞춰 세로를 늘린다(62~76 처럼 좁으면 선이 납작했다)
  const lo = Math.min(...days, score) - 6, hi = Math.max(...days, score) + 6;
  const y = (v: number) => 96 - ((v - lo) / (hi - lo)) * 56;
  const P = pts.map((v, i) => [X[i + 3 - pts.length], y(v)] as const);
  const d = P.map(([px, py], i) => (i ? `C${P[i - 1][0] + 40},${P[i - 1][1]} ${px - 40},${py} ${px},${py}` : `M${px},${py}`)).join(' ');
  const last = P[P.length - 1];
  return (
    <section className="hd">
      <small className="hd-k">하루 요약</small>
      <svg className="hd-g" viewBox="0 0 312 112" aria-hidden>
        <path className="hd-line" d={d} pathLength={1} />
        <path className="hd-next" d={`M${last[0]},${last[1]} L276,${y((lo + hi) / 2)}`} />
        <circle className="hd-tm" cx={276} cy={y((lo + hi) / 2)} r={5} />
        {P.slice(0, -1).map(([px, py], i) => <g key={i} className="hd-p" style={{ animationDelay: `${0.2 + i * 0.15}s` }}><circle cx={px} cy={py} r={5} /><text x={px} y={py - 12}>{pts[i]}</text></g>)}
        <g className="hd-now" style={{ transformOrigin: `${last[0]}px ${last[1]}px` }}>
          <circle cx={last[0]} cy={last[1]} r={7} />
          <rect x={last[0] - 22} y={last[1] - 38} width={44} height={24} rx={12} />
          <text x={last[0]} y={last[1] - 21}>{score}</text>
        </g>
      </svg>
      <div className="hd-x">
        {['그제', '어제', '오늘'].slice(3 - pts.length).map((t) => <span key={t} className={t === '오늘' ? 'hd-x--on' : ''}>{t}</span>)}
        <button type="button" className="hd-q" aria-expanded={tmr} onClick={() => setTmr((v) => !v)}><b>?</b>내일</button>
      </div>
      {tmr ? <p className="hd-tip">내일 오전 10시에 까치가 새 쪽지를 물어 와요.</p> : null}
      <div className="hd-main">
        <b className="hd-n num" aria-label={`${score}점`}>{shown}</b>
        <img className="hd-bird" src={score >= 73 ? KKACHI.happy : KKACHI.base} alt="" width={88} height={88} />
      </div>
      <small className="hd-k">{todayLabel()} {label}</small>
      <Typed text={line} />
      {onOpen ? <button type="button" className="hd-more" onClick={onOpen}>오늘 대화 이어가기<i aria-hidden>›</i></button> : null}
    </section>
  );
}

// 홈 — '클릭해서 시작'하는 호기심 히어로(물음표)를 중심으로 정리.
export function HomeScreen({
  userName = null,
  streak,
  zodiac,
  onStart,
  savedBirth = null,
  onEditBirth,
  onArchive,
  archiveCount = 0,
  onCompat,
  todayNoteName = null,
  onReopen,
  onPickField,
  today: lastCard = null,
  todays = [],
  days = [],
  stamps = [],
  yesterdayDone = 0,
}: Props) {
  // 오늘 이미 뽑았으면 그 결과를 히어로 카드에도 반영한다(잠긴 ?  실제 값).
  // 주간 캘린더는 띠가 있어야 계산된다. 잠금 상태에서도 미리 계산해두면
  // 해금 순간 바로 그려져 '열었는데 빈 화면' 이 없다.
  const vibe = todayVibe(todayKey());
  const saju = zodiac ? sajuToday(todayKey(), zodiac.id) : null;
  // 12-08 사장님: 홈 맨 위는 늘 오늘 전체 쪽지. 분야 한 줄은 대화 밖에서 읽으면 뜻이 안 선다
  const today = todays.find((t) => (t.key ?? null) === null) ?? lastCard;
  // 까치에게 물어보기 칩. 처음엔 아직 이야기 안 한 첫 분야
  const [ask, setAsk] = useState<ConcernKey>(() => (CONCERNS.find((c) => !todays.some((t) => t.key === c.key)) ?? CONCERNS[0]).key);
  const asked = todays.find((t) => t.key === ask);
  const todayKw = personaKeyword(today?.persona);
  // 오늘 까치 대화를 끝냈는지(마무리 선택을 했거나 그만하기를 눌렀는지)
  const dk = todayKey(new Date());
  // 끝까지 갔는지: 궁금한 것까지 '이제 됐어' 를 눌렀거나 그만하기를 눌렀는지(할 일만 정한 건 아직 덜 끝난 것)
  const follow = today ? null : recentPlan(dk);
  // 12-07부터 오늘 전체만 본 날은 까치가 분야를 묻고 기다리는 중이라 덜 끝난 것이다(이어 보기)


  return (
    <AppLayout>
      {/* 첫 블록 — 상단 네비에 앱 이름이 이미 있어서, 큰 제목 자리는 앱 이름을
          반복하지 않고 '나에게 건네는 인사'가 차지한다. (예전엔 같은 글자가 두 번) */}
      {/* 12-08 사장님: 인사·날짜·생일 세 줄이 밤티. 점신 이름 줄처럼 이름+생일 한 덩이, 누르면 고치기 */}
      {userName && savedBirth && onEditBirth ? (
        <button type="button" className="home-hero home-me" onClick={onEditBirth}>
          <span className="home-me__b">
            <b>{userName}님</b>
            <span>{savedBirth}</span>
          </span>
          <span className="home-me__e">변경<i aria-hidden>›</i></span>
        </button>
      ) : (
        <div className="home-hero"><h1 className="h1">오늘의 운세</h1></div>
      )}

      {/* 메인 카드. 점신처럼 위는 그림과 큰 글 한 덩이, 아래는 바로 누를 것.
          문장은 억지 줄바꿈(softBreak 14자)을 걷고 글자 폭에 맞춰 고르게 나눈다.
          '오늘은 손에 / 익은 방식대로' 처럼 낱말 중간이 갈라졌다(사장님 2026-10-22). */}
      {today ? (
        // 12-08 사장님: 점신 하루 요약(날짜별 점수 선+큰 점수+한 줄)과 사주핑 주제 칩을 참고. 전체 쪽지가 먼저, 분야는 대화에서
        <>
          <DaySummary days={days} score={today.score} line={today.q ?? (todayKw && today.persona ? today.persona : '오늘 운세를 봤어요')} label={today.key ? `${findConcern(today.key).shortName} 쪽지` : '전체 쪽지'} onOpen={onReopen ? () => onReopen(lastCard?.key ?? null) : undefined} />
          <section className="hq">
            <h2 className="hq-t">까치에게 물어보기</h2>
            <div className="hq-chips" role="group" aria-label="분야">
              {CONCERNS.map((c) => {
                const seen = todays.find((t) => t.key === c.key);
                return (
                  <button key={c.key} type="button" className={`hq-chip${c.key === ask ? ' hq-chip--on' : ''}`} aria-pressed={c.key === ask} onClick={() => setAsk(c.key)}>
                    {c.shortName}{seen ? <span className="num">{seen.score}</span> : null}
                  </button>
                );
              })}
            </div>
            <div className="hq-talk">
              <img className="hq-bird" src={KKACHI.base} alt="" width={40} height={40} />
              <p key={ask} className="hq-bub">{asked ? `아까 나눈 ${findConcern(ask).label} 이야기를 이어 갈까요?` : findConcern(ask).question}</p>
            </div>
            <button type="button" className="btn hq-cta" onClick={() => (asked ? onReopen?.(ask) : onPickField?.(ask))}>
              까치랑 {findConcern(ask).shortName} 이야기하기
            </button>
          </section>
        </>
      ) : (
        // 첫 화면도 A-2 화이트톤(12-08). 점수 자리에 큰 물음표, 그 앞에 까치. 쪽지를 열면 이 자리가 점수가 된다
        <section className="wh">
          <div className="wh-stage" aria-hidden>
            <b className="wh-big wh-big--q">?</b>
            <img className="wh-bird" src={KKACHI.happy} alt="" width={240} height={240} />
          </div>
          <div className="wh-copy">
            <small>{todayLabel()} {zodiac && saju ? `${zodiac.label} 운세` : '까치의 한마디'}</small>
            <span className="wh-text wh-text--one">{glue(zodiac && saju ? saju.title : vibe.head)}</span>
            {/* 까치와 정한 일이 남아 있으면 까치가 먼저 묻는다. 쪽지를 열면 그 고민 대화에서 이어진다(12-02) */}
            {follow ? (
              <p className="wh-hint"><span className="sent">{follow.when} {findConcern(follow.concern).label} 고민에서 {follow.did} 했죠.</span><span className="sent">해 보니 어땠는지 오늘 쪽지에서 들려주세요.</span></p>
            ) : (
              <p className="wh-hint">{glue(zodiac && saju ? saju.headline.split(/(?<=\.)\s+/)[0] : vibe.line)}</p>
            )}
          </div>
          {/* 첫 입구는 하나. 쪽지를 뽑으면 오늘 전체부터 보고 까치와 분야를 고른다(12-07). 어제 정한 일이 있으면 그 고민 대화로 */}
          <button type="button" className="btn wh-cta" onClick={() => onStart(todayNoteName || follow ? undefined : 'none')}>
            {todayNoteName ? '오늘 대화 이어가기' : '오늘 쪽지 열기'}
          </button>
        </section>
      )}



      <StampCard stamps={stamps} streak={streak} yesterdayDone={yesterdayDone} id="home-stamp" />

      {/* 모아 둔 쪽지와 친구 궁합. 매일 쌓이는 걸 보러, 친구를 부르러 들어오는 길(12-03) */}
      {onArchive || onCompat ? (
        <section className="sec-card hm-more">
          {onArchive ? <span className="hm-more__g">나에 대해</span> : null}
          {onArchive ? (
            <button type="button" className="hm-more__row" onClick={onArchive}>
              <span className="hm-more__body">
                <span className="hm-more__t">쪽지 보관함</span>
                <span className="hm-more__s">{archiveCount ? `지금까지 받은 쪽지 ${archiveCount}장과 까치와 정한 일을 모아 봐요.` : '받은 쪽지가 날짜별로 여기에 모여요.'}</span>
              </span>
              <span className="hm-more__c" aria-hidden>›</span>
            </button>
          ) : null}
          {onCompat ? <span className="hm-more__g">관계에 대해</span> : null}
          {onCompat ? (
            <button type="button" className="hm-more__row" onClick={onCompat}>
              <span className="hm-more__body">
                <span className="hm-more__t">친구랑 오늘 궁합 보기</span>
                <span className="hm-more__s"><span className="sent">띠만 고르면 오늘 우리 사이 점수가 나와요.</span><span className="sent">링크로 친구도 불러 보세요.</span></span>
              </span>
              <span className="hm-more__c" aria-hidden>›</span>
            </button>
          ) : null}
        </section>
      ) : null}



      {/* 홈 맨 아래 의견 보내기. 누르면 그 자리에서 칸이 열린다 */}
      <FeedbackCard kind="general" />

    </AppLayout>
  );
}
