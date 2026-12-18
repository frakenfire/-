import { AdBadge } from '../components/AdNotice.tsx';
import { AppLayout } from '../components/AppLayout.tsx';
import { StampCard, useCountUp } from '../components/StampCard.tsx';
import { FeedbackCard } from '../components/FeedbackCard.tsx';
import { KKACHI } from '../components/Mascot.tsx';
import { todayVibe } from '../lib/dayVibe.ts';
import { todayKey } from '../lib/dateSeed.ts';
import { loadTalk } from '../lib/storage.ts';
import type { Zodiac } from '../data/zodiac.ts';
import { findConcern, type ConcernKey } from '../data/concerns.ts';
import { personaKeyword } from '../data/todayPersona.ts';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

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
  /** 2027 정미년 쪽지 열기 */
  onYear?: () => void;
  /** 내일 쪽지 알림 동의. 못 쓰는 곳이거나 이미 물었으면 없다 */
  onAskNoti?: () => void;
  streak: number;
  zodiac: Zodiac | null;
  /** 쪽지 뽑기 시작 — 주제 고르기(1단계)로 간다 */
  onStart: (concern?: ConcernKey | 'none') => void;
  /** 쪽지를 새로 열면 광고가 나오는 날이면 버튼에 광고 표시(12-11 반려: 예상 못 한 때 광고) */
  adNext?: boolean;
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
  /** 최근 쪽지 몇 장(지난 쪽지 칩에 종이 쪽지로 깐다) */
  recent?: { date: string; name: string; score: number | null; field: string }[];
  onCompat?: () => void;
  /** 오늘 이미 뽑은 쪽지 이름. 있으면 광고 없이 다시 여는 버튼을 단다 */
  todayNoteName?: string | null;
  onReopen?: (key: ConcernKey | null) => void;
  /** 까치에게 나에 대해 물어보기(오늘 대화에서 바로 묻는다) */
  onAskSelf?: () => void;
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
function DaySummary({ days, score, line, label, children, onNoti }: { days: number[]; score: number | null; line: string; label: string; children?: ReactNode; onNoti?: () => void }) {
  const shown = useCountUp(score ?? 0);
  // 12-09 사장님: 첫 화면도 같은 틀. 쪽지 열기 전엔 오늘 점수 자리가 물음표
  const sv = score ?? (days.length ? days[days.length - 1] : 50);
  const [tmr, setTmr] = useState(false);
  const pts = [...days, sv];
  const X = [36, 116, 196, 276];
  // 점수 폭에 맞춰 세로를 늘린다(62~76 처럼 좁으면 선이 납작했다)
  const lo = Math.min(...pts) - 6, hi = Math.max(...pts) + 6;
  const y = (v: number) => 96 - ((v - lo) / (hi - lo)) * 56;
  const P = pts.map((v, i) => [X[i + 3 - pts.length], y(v)] as const);
  const d = P.map(([px, py], i) => (i ? `C${P[i - 1][0] + 40},${P[i - 1][1]} ${px - 40},${py} ${px},${py}` : `M${px},${py}`)).join(' ');
  const last = P[P.length - 1];
  return (
    <section className="hd">
      <h2 className="hd-t">하루 요약</h2>
      {days.length ? <>
      <svg className="hd-g" viewBox="0 0 312 112" aria-hidden>
        <path className="hd-line" d={d} pathLength={1} />
        <path className="hd-next" d={`M${last[0]},${last[1]} L276,${y((lo + hi) / 2)}`} />
        <circle className="hd-tm" cx={276} cy={y((lo + hi) / 2)} r={5} />
        {P.slice(0, -1).map(([px, py], i) => <g key={i} className="hd-p" style={{ animationDelay: `${0.2 + i * 0.15}s` }}><circle cx={px} cy={py} r={5} /><text x={px} y={py - 12}>{pts[i]}</text></g>)}
        <g className="hd-now" style={{ transformOrigin: `${last[0]}px ${last[1]}px` }}>
          <circle cx={last[0]} cy={last[1]} r={7} />
          <rect x={last[0] - 22} y={last[1] - 38} width={44} height={24} rx={12} />
          <text x={last[0]} y={last[1] - 21}>{score ?? '?'}</text>
        </g>
      </svg>
      <div className="hd-x">
        {['그제', '어제', '오늘'].slice(3 - pts.length).map((t) => <span key={t} className={t === '오늘' ? 'hd-x--on' : ''}>{t}</span>)}
        <button type="button" className="hd-q" aria-expanded={tmr} onClick={() => setTmr((v) => !v)}><b>?</b>내일</button>
      </div>
      {tmr ? <div className="hd-tip"><p className="hd-tip__t">내일 오전 10시에 까치가 새 쪽지를 물어 와요.</p>{onNoti ? <button type="button" className="btn btn--weak hd-tip__b" onClick={onNoti}>쪽지 오면 알림 받기</button> : null}</div> : null}
      </> : null}
      <div className="hd-main">
        {score === null ? <b className="hd-n num hd-n--q" aria-label="아직 모름">?</b> : <b className="hd-n num" aria-label={`${score}점`}>{shown}</b>}
        {score === null ? <img className="hd-bird" src={KKACHI.happy} alt="" width={88} height={88} /> : null}
      </div>
      <small className="hd-k">{todayLabel()} {label}</small>
      <Typed text={line} />
      {children}
    </section>
  );
}

// 홈 — '클릭해서 시작'하는 호기심 히어로(물음표)를 중심으로 정리.
export function HomeScreen({
  userName = null,
  streak,
  zodiac,
  onStart,
  adNext = false,
  savedBirth = null,
  onEditBirth,
  onArchive,
  archiveCount = 0,
  recent = [],
  onCompat,
  todayNoteName = null,
  onReopen,
  onAskSelf,
  today: lastCard = null,
  todays = [],
  days = [],
  stamps = [],
  yesterdayDone = 0,
  onAskNoti,
  onYear,
}: Props) {
  // 오늘 이미 뽑았으면 그 결과를 히어로 카드에도 반영한다(잠긴 ?  실제 값).
  // 주간 캘린더는 띠가 있어야 계산된다. 잠금 상태에서도 미리 계산해두면
  // 해금 순간 바로 그려져 '열었는데 빈 화면' 이 없다.
  const vibe = todayVibe(todayKey());
  // 12-08 사장님: 홈 맨 위는 늘 오늘 전체 쪽지. 분야 한 줄은 대화 밖에서 읽으면 뜻이 안 선다
  const today = todays.find((t) => (t.key ?? null) === null) ?? lastCard;
  // 홈 화면 바로가기 안내. 바로가기로 들어온 방문은 자연 유입으로 세서 광고 조건(500명)에 들어간다(12-17).
  // 쪽지를 한 장 본 뒤에 한 번만 보여 준다. 추가는 토스 더보기 메뉴에서만 할 수 있다
  const [tipDone, setTipDone] = useState(() => { try { return !!localStorage.getItem('homeTipDone'); } catch { return true; } });
  const todayKw = personaKeyword(today?.persona);
  // 까치에게 물어보기 칩(12-09). 말은 문장마다 한 줄
  const selfTalked = (loadTalk(`noneSelfAsk:${todayKey()}`) ?? '[]') !== '[]';
  const asks = [
    { k: 'talk', chip: '오늘과 이번 주', say: ['오늘 쪽지와 이번 주 좋은 날을 물어보세요.', '사주로 풀어 드릴게요.'], cta: '까치랑 이야기하기', go: () => onReopen?.(lastCard?.key ?? null) },
    ...(onAskSelf ? [selfTalked
      ? { k: 'self', chip: '나에 대해', say: ['오늘 나눈 성격 이야기가 그대로 있어요.', '이어서 더 물어볼 수 있어요.'], cta: '나에 대해 이어서 이야기하기', go: onAskSelf }
      : { k: 'self', chip: '나에 대해', say: ['오늘 쪽지 말고 타고난 내 성격을 풀어 드려요.', '나도 몰랐던 내 모습이 나올 수 있어요.'], cta: '까치랑 나에 대해 이야기하기', go: onAskSelf }] : []),
    ...(onCompat ? [{ k: 'compat', chip: '우리 궁합', say: ['연인, 썸, 친구, 가족 누구든 괜찮아요.', '누구인지랑 생일만 알려 주면 두 사람 사주로 봐 드릴게요.'], cta: '궁합 보러 가기', go: onCompat }] : []),
    ...(onArchive ? [{ k: 'archive', chip: '나의 기록', say: archiveCount ? ['여기엔 최근 3일 쪽지만 보여 드려요.', `받은 쪽지 ${archiveCount}장과 그날 나눈 대화는 나의 기록에 다 있어요.`] : ['받은 쪽지와 나눈 대화가 날짜별로 여기에 모여요.'], cta: '나의 기록 보기', go: onArchive }] : []),
  ];
  const [askK, setAsk] = useState('talk');
  const pick = asks.find((a) => a.k === askK) ?? asks[0];
  // 칩을 바꾸면 까치가 잠깐 '…' 하고 말한다(12-09 사장님: 밑에도 재미있게)
  const [typing, setTyping] = useState(false);
  useEffect(() => { setTyping(true); const t = window.setTimeout(() => setTyping(false), 450); return () => window.clearTimeout(t); }, [askK]);
  // 지난 쪽지: 누른 쪽지는 뒤집혀 그날 점수가 보인다
  const [flip, setFlip] = useState<string | null>(null);


  return (
    <AppLayout>
      {/* 첫 블록 — 상단 네비에 앱 이름이 이미 있어서, 큰 제목 자리는 앱 이름을
          반복하지 않고 '나에게 건네는 인사'가 차지한다. (예전엔 같은 글자가 두 번) */}
      {/* 12-08 사장님: 인사·날짜·생일 세 줄이 밤티. 점신 이름 줄처럼 이름+생일 한 덩이, 누르면 고치기 */}
      {userName && savedBirth && onEditBirth ? (
        // 12-09 사장님: 위엔 한마디, 그 밑에 '지금은 누구 정보로 보고 있어요'와 변경
        <div className="home-hero">
          <h1 className="h1">오늘의 운세</h1>
          <button type="button" className="home-me" onClick={onEditBirth}>
            <span className="home-me__b">
              <b>지금은 {userName}님 정보로 보고 있어요</b>
              <span>{savedBirth}</span>
            </span>
            <span className="home-me__e">변경<i aria-hidden>›</i></span>
          </button>
        </div>
      ) : (
        <div className="home-hero"><h1 className="h1">오늘의 운세</h1></div>
      )}

      {/* 메인 카드. 점신처럼 위는 그림과 큰 글 한 덩이, 아래는 바로 누를 것.
          문장은 억지 줄바꿈(softBreak 14자)을 걷고 글자 폭에 맞춰 고르게 나눈다.
          '오늘은 손에 / 익은 방식대로' 처럼 낱말 중간이 갈라졌다(사장님 2026-10-22). */}
      {today ? (
        // 12-08 사장님: 점신 하루 요약(날짜별 점수 선+큰 점수+한 줄)과 사주핑 주제 칩을 참고. 전체 쪽지가 먼저, 분야는 대화에서
        <>
          <DaySummary onNoti={onAskNoti} days={days} score={today.score} line={today.q ?? (todayKw && today.persona ? today.persona : '오늘 운세를 봤어요')} label={today.key ? `${findConcern(today.key).shortName} 쪽지` : '전체 쪽지'} />
          {/* 12-09 사장님: 글 목록은 밋밋하다. 아까처럼 칩을 누르면 까치 말풍선이 바로 바뀌고, 버튼으로 이어 간다.
              칩은 분야가 아니라 오늘과 이번 주, 나에 대해, 우리 궁합, 지난 쪽지. 분야는 대화 안에서 고른다 */}
          <section className="hq">
            <h2 className="hq-t">까치에게 물어보기</h2>
            <div className="hq-chips" role="group" aria-label="까치에게 물어볼 것">
              {asks.map((a) => (
                <button key={a.k} type="button" className={`hq-chip${a.k === pick.k ? ' hq-chip--on' : ''}`} aria-pressed={a.k === pick.k} onClick={() => setAsk(a.k)}>{a.chip}</button>
              ))}
            </div>
            <div className="hq-talk">
              <img className="hq-bird" src={KKACHI.base} alt="" width={40} height={40} />
              {typing ? <p className="hq-bub hq-dots" aria-hidden><i /><i /><i /></p> : <p key={pick.k} className="hq-bub">{pick.say.map((t) => <span key={t} className="sent">{t}</span>)}</p>}
            </div>
            {pick.k === 'archive' && recent.length > 0 && !typing ? (
              <div className="hs" role="group" aria-label="최근 쪽지">
                {recent.map((r, i) => {
                  const id = `${r.date}${r.field}${i}`;
                  const [, m, d] = r.date.split('-');
                  return (
                    <button key={id} type="button" className={`hs-note${flip === id ? ' hs-note--on' : ''}`} style={{ '--r': `${i % 2 ? 3 : -3}deg`, animationDelay: `${i * 0.08}s` } as CSSProperties} aria-pressed={flip === id} onClick={() => setFlip(flip === id ? null : id)}>
                      <span className="hs-in">
                        <span className="hs-f"><small>{Number(m)}월 {Number(d)}일</small><b>{r.name}</b></span>
                        <span className="hs-b"><small>{r.field}</small><b className="num">{r.score ?? '-'}<i>점</i></b></span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
            <button type="button" className="btn hq-cta" onClick={pick.go}>{pick.cta}</button>
          </section>
        </>
      ) : (
        // 12-10: 생일을 넣은 사람에게 띠 운세 한 줄('무난한 하루예요')을 미리 보여 주니 열어 본 쪽지(85점 행운)와 말이 달랐다. 내용은 열어서 보게 한다
        // 12-09 사장님: 첫 화면도 쪽지 연 뒤와 같은 하루 요약 틀. 오늘 점수 자리만 물음표, 쪽지를 열면 숫자가 된다
        <DaySummary onNoti={onAskNoti} days={days} score={null} line={zodiac ? '까치가 새 쪽지를 물고 왔어요' : glue(vibe.head)} label={zodiac ? '오늘 쪽지' : '까치의 한마디'}>
          {/* 첫 입구는 하나. 쪽지를 뽑으면 오늘 전체부터 보고 까치와 분야를 고른다(12-07) */}
          <button type="button" className="btn hd-cta" onClick={() => onStart(todayNoteName ? undefined : 'none')}>
            {todayNoteName ? '오늘 대화 이어가기' : adNext ? <><AdBadge label="광고" /> 오늘 쪽지 열기</> : '오늘 쪽지 열기'}
          </button>
        </DaySummary>
      )}



      {onYear ? (
        <section className="sec-card hm-more">
          <button type="button" className="hm-more__row" onClick={onYear}>
            <span className="hm-more__body">
              <span className="hm-more__t">2027 정미년 내 운세</span>
              <span className="hm-more__s"><span className="sent">분야별 점수와 좋은 달, 조심할 달을 봐요.</span><span className="sent">광고 없이 끝까지 볼 수 있어요.</span></span>
            </span>
            <span className="hm-more__c" aria-hidden>›</span>
          </button>
        </section>
      ) : null}

      {/* 모아 둔 쪽지와 친구 궁합. 매일 쌓이는 걸 보러, 친구를 부르러 들어오는 길(12-03) */}
      {!today && (onArchive || onCompat) ? (
        <section className="sec-card hm-more">
          {onArchive ? (
            <button type="button" className="hm-more__row" onClick={onArchive}>
              <span className="hm-more__body">
                <span className="hm-more__t">나의 기록</span>
                <span className="hm-more__s">{archiveCount ? `받은 쪽지 ${archiveCount}장과 그날 나눈 대화, 까치와 정한 일을 모아 봐요.` : '받은 쪽지와 나눈 대화가 날짜별로 여기에 모여요.'}</span>
              </span>
              <span className="hm-more__c" aria-hidden>›</span>
            </button>
          ) : null}
          {onCompat ? (
            <button type="button" className="hm-more__row" onClick={onCompat}>
              <span className="hm-more__body">
                <span className="hm-more__t">오늘 우리 궁합 보기</span>
                <span className="hm-more__s"><span className="sent">연인, 썸, 친구, 가족과 오늘 잘 맞는지 봐요.</span><span className="sent">누구인지랑 생일만 알려 주면 돼요.</span></span>
              </span>
              <span className="hm-more__c" aria-hidden>›</span>
            </button>
          ) : null}
        </section>
      ) : null}



      {today && !tipDone ? (
        <section className="sec-card hm-more">
          <div className="hm-more__row">
            <span className="hm-more__body">
              <span className="hm-more__t">홈 화면에 추가해 두기</span>
              <span className="hm-more__s"><span className="sent">오른쪽 위 더보기를 눌러 추가해 보세요.</span><span className="sent">내일부터 홈 화면에서 바로 열려요.</span></span>
            </span>
            <button type="button" className="hm-tip__x" onClick={() => { try { localStorage.setItem('homeTipDone', '1'); } catch { /* 이번만 닫힘 */ } setTipDone(true); }}>닫기</button>
          </div>
        </section>
      ) : null}

      <StampCard stamps={stamps} streak={streak} yesterdayDone={yesterdayDone} id="home-stamp" />

      {/* 홈 맨 아래 의견 보내기. 누르면 그 자리에서 칸이 열린다 */}
      <FeedbackCard kind="general" />

    </AppLayout>
  );
}
