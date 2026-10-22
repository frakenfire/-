import { AppLayout } from '../components/AppLayout.tsx';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';
import { Icon } from '../components/Icon.tsx';
import { Art, CONCERN_ART } from '../components/Art.tsx';
import { todayVibe } from '../lib/dayVibe.ts';
import { todayKey } from '../lib/dateSeed.ts';
import { sajuToday, dailyZodiacRanking } from '../lib/saju.ts';
import type { BranchRelation } from '../lib/saju.ts';
import { buildRankingShareText } from '../lib/share.ts';
import { findZodiac, type Zodiac } from '../data/zodiac.ts';
import { CONCERNS, type ConcernKey } from '../data/concerns.ts';
import { useState } from 'react';

// 글자를 세 갈래로 묶는다. 같은 글자는 언제나 같은 색이 되도록, 점수가 아니라
// 관계 자체로 가른다. 합(찰떡·짝꿍)은 파랑, 부딪히는 쪽은 진한 회색, 나머지는 회색.
function relTone(rel: BranchRelation): 'bond' | 'rough' | 'plain' {
  if (rel === 'trine' || rel === 'union') return 'bond';
  if (rel === 'clash' || rel === 'punish' || rel === 'selfPunish'
    || rel === 'harm' || rel === 'break') return 'rough';
  return 'plain';
}

// 앞말에 붙어야 하는 말(대로, 것, 수, 때 ...) 앞의 띄어쓰기를 줄이 안 바뀌는 칸으로 바꾼다.
// 글자 폭으로 줄을 나누니 '오늘은 늘 하던 / 대로 할수록' 처럼 갈라졌다.
function glue(t: string): string {
  return t.replace(/ (대로|것|수|때|만큼|데|줄|뿐|듯|척|걸|게)(?=[\s이가은는을를도에의로만.]|$)/g, ' $1');
}

// 오늘까지 7일. 도장 줄에 쓴다.
function lastWeek(today: string): { key: string; label: string }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${today}T12:00:00`);
    d.setDate(d.getDate() - (6 - i));
    return { key: todayKey(d), label: i === 6 ? '오늘' : ['일', '월', '화', '수', '목', '금', '토'][d.getDay()] };
  });
}


function todayLabel(): string {
  const d = new Date();
  const week = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${week})`;
}


type Props = {
  streak: number;
  zodiac: Zodiac | null;
  /** 쪽지 뽑기 시작 — 주제 고르기(1단계)로 간다 */
  onStart: (concern?: ConcernKey) => void;
  /** 저장된 이름·생년월일·성별 한 줄. 없으면 아직 안 넣은 것 */
  savedBirth?: string | null;
  /** 저장된 값을 고치러 가는 길 */
  onEditBirth?: () => void;
  /** 회전 값 — 겉 문구가 열 때마다 돌아간다 */
  spin?: number;
  /** 띠 서열을 단톡방에 던진다. 주간 카드와 같은 자리, 같은 모양 */
  onShareRanking?: (text: string) => void;
  /** 오늘 이미 뽑은 쪽지 이름. 있으면 광고 없이 다시 여는 버튼을 단다 */
  todayNoteName?: string | null;
  onReopen?: () => void;
  /** 오늘 받은 한 장 요약. 있으면 홈 맨 위가 '이어서 보기' 카드가 된다 */
  today?: { score: number; grade: string; persona: string | null; concern: string | null; total: number; done: number } | null;
  /** 쪽지를 뽑은 날들 */
  stamps?: string[];
  /** 어제 해본 것 개수 */
  yesterdayDone?: number;
  onCompat?: () => void;
};

// 홈 — '클릭해서 시작'하는 호기심 히어로(물음표)를 중심으로 정리.
export function HomeScreen({
  streak,
  zodiac,
  onStart,
  savedBirth = null,
  onEditBirth,
  onShareRanking,
  todayNoteName = null,
  onReopen,
  today = null,
  stamps = [],
  yesterdayDone = 0,
  onCompat,
}: Props) {
  // 오늘 이미 뽑았으면 그 결과를 히어로 카드에도 반영한다(잠긴 ?  실제 값).
  // 주간 캘린더는 띠가 있어야 계산된다. 잠금 상태에서도 미리 계산해두면
  // 해금 순간 바로 그려져 '열었는데 빈 화면' 이 없다.
  const vibe = todayVibe(todayKey());
  const saju = zodiac ? sajuToday(todayKey(), zodiac.id) : null;
  const ranking = dailyZodiacRanking(todayKey());
  const myRank = zodiac ? ranking.find((r) => r.animal === zodiac.id)?.rank ?? null : null;
  const [rankOpen, setRankOpen] = useState(false);
  const week = lastWeek(todayKey());
  const weekOn = week.filter((d) => stamps.includes(d.key)).length;
  const drawnToday = stamps.includes(todayKey());
  // 다음 '광고 없이' 까지 남은 번 수. 가까울수록 더 자주 온다(도장 카드 실험).
  const gift = [3, 7].find((n) => n > weekOn);
  const left = gift ? gift - weekOn : 0;


  return (
    <AppLayout>
      {/* 첫 블록 — 상단 네비에 앱 이름이 이미 있어서, 큰 제목 자리는 앱 이름을
          반복하지 않고 '나에게 건네는 인사'가 차지한다. (예전엔 같은 글자가 두 번) */}
      <div className="home-hero">
        {/* 인사말을 걷고 점신처럼 이름표 하나로 시작한다. 인사말이 AI 가 쓴 말처럼 읽혔다(사장님 2026-10-22). */}
        <h1 className="h1">오늘의 운세</h1>
        <p className="home-hero__sub">{todayLabel()}</p>
        {/* 넣어둔 값을 보여주고 고칠 길을 낸다.
            뽑을 때마다 생년월일 화면을 거치던 걸 없앴으므로, 여기가 아니면
            고칠 데가 없다. 보여주는 일도 한다 - 뭐로 계산하고 있는지 모르면
            '내 걸로 보고 있는 게 맞나' 가 남는다. */}
        {savedBirth && onEditBirth ? (
          <p className="home-hero__who">
            <span className="home-hero__who-v">{savedBirth}</span>
            <button type="button" className="home-hero__who-edit" onClick={onEditBirth}>
              변경
            </button>
          </p>
        ) : null}
      </div>

      {/* 메인 카드. 점신처럼 위는 그림과 큰 글 한 덩이, 아래는 바로 누를 것.
          문장은 억지 줄바꿈(softBreak 14자)을 걷고 글자 폭에 맞춰 고르게 나눈다.
          '오늘은 손에 / 익은 방식대로' 처럼 낱말 중간이 갈라졌다(사장님 2026-10-22). */}
      {today ? (
        <section className="hx hx--done">
          <Art name={today.concern ? CONCERN_ART[(CONCERNS.find((c) => c.label === today.concern)?.key ?? 'love')] : 'crystal'} size={64} className="hx__orb hx__orb--done" />
          <div className="hx__top">
            <span className="hx__kw">{today.concern ? `${today.concern} 운세` : '오늘 본 운세'}</span>
            <span className="hx__grade">{today.grade}</span>
          </div>
          <div className="hx__score">
            <span className="hx__ring" style={{ ['--p' as string]: `${today.score}%` }} aria-hidden>
              <b className="num">{today.score}</b>
              <i>점</i>
            </span>
            <span className="hx__who">
              <span className="hx__pre">오늘의 나</span>
              <strong className="hx__persona">{today.persona ?? '오늘 운세를 봤어요'}</strong>
            </span>
          </div>
          <div className="rn-progress">
            <p className="rn-progress__k">
              오늘 할 일 <b className="num">{today.done}</b>/{today.total}
            </p>
            <span className="rn-progress__bar" aria-hidden>
              <i style={{ width: `${Math.round((today.done / today.total) * 100)}%` }} />
            </span>
          </div>
          {onReopen ? (
            <button type="button" className="btn btn--primary hx__cta" onClick={onReopen}>
              오늘 운세 다시 보기
            </button>
          ) : null}
          <button type="button" className="btn btn--weak hx__cta hx__cta--sub" onClick={() => onStart()}>
            새 쪽지 뽑기
          </button>
        </section>
      ) : (
        <section className="hx">
          <Art name="crystal" size={84} className="hx__orb" />
          <span className="hx__kw">{zodiac && saju ? `오늘 ${zodiac.label}` : '오늘의 한마디'}</span>
          <p className="hx__line">{glue(zodiac && saju ? saju.title : vibe.head)}</p>
          <p className="hx__hint">{glue(zodiac && saju ? saju.headline.split(/(?<=\.)\s+/)[0] : vibe.line)}</p>
          <p className="hx__ask">어떤 고민이 있나요?</p>
          <div className="hx__chips">
            {CONCERNS.map((c) => (
              <button key={c.key} type="button" className="hx__chip" onClick={() => onStart(c.key)}>
                <Art name={CONCERN_ART[c.key]} size={26} />
                {c.label}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--primary hx__cta" onClick={() => onStart()}>
            {todayNoteName ? '새 쪽지 뽑기' : '오늘의 운세 보기'}
          </button>
          {todayNoteName && onReopen ? (
            <button type="button" className="btn btn--weak hx__cta hx__cta--sub" onClick={onReopen}>
              오늘 뽑은 {todayNoteName} 쪽지 다시 보기
            </button>
          ) : null}
        </section>
      )}

      {/* 바로가기. 점신 첫 화면의 아이콘 줄처럼 자주 가는 곳 넷. */}
      <nav className="qm" aria-label="바로가기">
        {onCompat ? (
          <button type="button" className="qm__item" onClick={onCompat}>
            <span className="qm__orb" aria-hidden><Art name="hearts" size={38} /></span>짝궁합
          </button>
        ) : null}
        <button type="button" className="qm__item" onClick={() => document.getElementById('home-rank')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          <span className="qm__orb" aria-hidden><Art name="trophy" size={38} /></span>띠별 순위
        </button>
        <button type="button" className="qm__item" onClick={() => document.getElementById('home-stamp')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          <span className="qm__orb" aria-hidden><Art name="calendar" size={38} /></span>출석체크
        </button>
        <button type="button" className="qm__item" onClick={onEditBirth ?? (() => onStart())}>
          <span className="qm__orb" aria-hidden><Art name="id" size={38} /></span>내 정보
        </button>
      </nav>

      {/* 7일 도장. 연속으로 온 날이 눈에 보여야 내일 또 온다(조사: 출석형 리텐션). */}
      <section className="sec-card rn-stamps" id="home-stamp" aria-label="출석체크">
        {/* 연속 일수를 크게. 잃기 아까운 숫자가 눈에 보여야 내일 또 연다(듀오링고 연속 기록). */}
        <p className="cat4__head">출석체크</p>
        <div className="rn-stamps__head">
          <p className="rn-streak">
            <b className="num rn-streak__n">{drawnToday ? streak : Math.max(streak, 0)}</b>
            <span className="rn-streak__u">일째</span>
          </p>
          <span className="rn-stamps__run">이번 주 <b className="num">{weekOn}</b>/7</span>
        </div>
        <p className="rn-streak__sub">
          {drawnToday
            ? '오늘 출석했어요.'
            : streak > 0
              ? `오늘 보면 ${streak + 1}일째예요.`
              : '운세를 보면 출석 도장이 찍혀요.'}
        </p>
        <ol className="rn-stamps__row">
          {week.map((d) => {
            const on = stamps.includes(d.key);
            return (
              <li key={d.key} className={on ? (d.key === todayKey() ? 'rn-stamp rn-stamp--on rn-stamp--new' : 'rn-stamp rn-stamp--on') : d.key === todayKey() ? 'rn-stamp rn-stamp--today' : 'rn-stamp'}>
                <span className="rn-stamp__dot">{on ? <Icon name="check" size={16} /> : null}</span>
                <span className="rn-stamp__d">{d.label}</span>
              </li>
            );
          })}
        </ol>
        <p className="rn-gift">
          <span className="rn-gift__icon" aria-hidden><Art name="gift" size={22} /></span>
          {!gift
            ? '이번 주 광고 없이 열리는 날은 다 받았어요.'
            : left === 1 && !drawnToday
              ? '오늘 쪽지는 광고 없이 열려요.'
              : `광고 없이 열리는 날까지 ${left}번 남았어요.`}
        </p>
        {yesterdayDone > 0 ? <p className="rn-stamps__hint">어제는 해볼 것 {yesterdayDone}개를 해봤어요.</p> : null}
      </section>

      <div className="rn-tiles">
        {onCompat ? (
          <button type="button" className="rn-promo" onClick={onCompat}>
            <span className="rn-promo__txt">
              <span className="rn-promo__k">짝궁합</span>
              <strong className="rn-promo__v">좋아하는 사람과 잘 맞을까?</strong>
            </span>
            <span className="rn-promo__art" aria-hidden><Art name="hearts" size={52} /></span>
          </button>
        ) : null}
      </div>

      <section className="sec-card rk" id="home-rank">
        <div className="rk__head">
          <p className="cat4__head">띠별 순위</p>
          <span className="rk__date">{todayLabel()}</span>
        </div>
        <ol className="rk__top">
          {ranking.slice(0, 3).map((r) => {
            const z = findZodiac(r.animal);
            return (
              <li key={r.animal} className={`rk__pod rk__pod--${r.rank}`}>
                <span className="rk__no num">{r.rank}위</span>
                {z ? <ZodiacBadge zodiac={z} size={44} tone={r.rank === 1 ? 'brand' : undefined} /> : null}
                <strong className="rk__name">{z?.label}</strong>
                <span className="rk__gloss">{r.relationGloss}</span>
              </li>
            );
          })}
        </ol>
        {myRank && zodiac && myRank > 3 ? (
          <p className="rk__me">내 띠 {zodiac.label}는 오늘 <b className="num">{myRank}</b>위</p>
        ) : null}
        <button type="button" className="btn btn--weak rk__all" aria-expanded={rankOpen} onClick={() => setRankOpen((v) => !v)}>
          {rankOpen ? '접기' : '열두 띠 전체 보기'}
        </button>
      </section>

      {/* 오늘의 띠 서열 — 매일 갈리는 열두 띠 순위. 아직 아무것도 안 넣은 사람도
          볼 수 있는 유일한 콘텐츠라 '내 띠' 를 아는 척하지 않는다. 순위만 보여준다. */}
      {rankOpen ? (
      <section className="sec">
        <div className="sec__head">
          <h2 className="sec__title">띠별 순위</h2>
          {/* 서열표를 만드는 코드는 있었는데 누르는 자리가 없었다.
              주간 카드와 같은 자리, 같은 모양으로 붙인다. */}
          {onShareRanking && ranking.length >= 12 ? (
            <button
              type="button"
              className="sec__action"
              onClick={() =>
                onShareRanking(
                  buildRankingShareText({
                    dateLabel: todayLabel(),
                    top3: ranking.slice(0, 3).map((r) => ({
                      label: findZodiac(r.animal)?.label ?? '',
                      emoji: '',
                      toneWord: r.relationGloss,
                    })),
                    last: {
                      label: findZodiac(ranking[11].animal)?.label ?? '',
                      emoji: '',
                      toneWord: ranking[11].relationGloss,
                    },
                    me: zodiac
                      ? (() => {
                          const mine = ranking.find((r) => r.animal === zodiac.id);
                          return mine
                            ? { label: zodiac.label, emoji: '', rank: mine.rank, gloss: mine.relationGloss }
                            : null;
                        })()
                      : null,
                  }),
                )
              }
            >
              공유
            </button>
          ) : null}
        </div>
        {/* 열둘을 다 보여준다. 다섯만 보여주면 6위 아래인 사람은 제 자리를
            영영 못 본다 - '서열' 이라고 이름을 붙여놓고 반도 안 보여주는 셈이고,
            공유 글은 이미 1~3위와 꼴찌를 같이 적고 있었다. 이 카드는 아무것도
            안 넣은 사람이 볼 수 있는 유일한 콘텐츠라, 제 띠를 찾는 재미가
            그대로 다시 올 이유가 된다. */}
        <div className="rank-card">
          <ol className="rank-list">
            {ranking.map((r) => {
              const z = findZodiac(r.animal);
              return (
                <li key={r.animal} className="rank-row">
                  <span className={`rank-row__no num${r.rank === 1 ? ' rank-row__no--first' : ''}`}>{r.rank}</span>
                  {z ? <ZodiacBadge zodiac={z} size={32} /> : null}
                  <span className="rank-row__name">{z?.label}</span>
                  {/* 등급 말을 붙이면 1~3위가 전부 '아주 좋아요' 로 뭉쳐서
                      서열이라는 말이 무색해진다. 순서는 왼쪽 숫자가 이미 말한다.
                      여기는 왜 그 자리인지를 적는다 — 주간 표가 쓰는 같은 어휘다.
                      색은 점수(tone)가 아니라 글자(relation)를 따라간다. 점수를
                      따라가면 4위와 9위가 똑같이 '무난한 사이' 인데 하나는 파랑,
                      하나는 회색이 된다 - 한 목록 안에서 같은 말이 두 색으로
                      보이는 것만큼 읽는 사람을 헷갈리게 하는 게 없다. */}
                  <span className={`rank-row__tone rank-row__tone--${relTone(r.relation)}`}>
                    {r.relationGloss}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
      ) : null}


    </AppLayout>
  );
}
