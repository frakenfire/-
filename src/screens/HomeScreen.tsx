import { AppLayout } from '../components/AppLayout.tsx';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';
import { Icon } from '../components/Icon.tsx';
import { Mascot } from '../components/Mascot.tsx';
import { Chapter } from '../components/Chapter.tsx';
import { type DayPart } from '../lib/dayPart.ts';
import { useDayPart } from '../lib/useDayPart.ts';
import { GREETINGS } from '../data/copy.ts';
import { HOW_ROWS, HOW_HEAD, HOW_LEAD, HOW_FOOT } from '../data/howItWorks.ts';
import { todayVibe } from '../lib/dayVibe.ts';
import { todayKey, hashSeed } from '../lib/dateSeed.ts';
import { sajuToday, dailyZodiacRanking } from '../lib/saju.ts';
import type { BranchRelation } from '../lib/saju.ts';
import { softBreak } from '../lib/softBreak.ts';
import { buildRankingShareText } from '../lib/share.ts';
import { findZodiac, type Zodiac } from '../data/zodiac.ts';
import { Sentences } from '../components/Sentences.tsx';
import { useState } from 'react';

// 글자를 세 갈래로 묶는다. 같은 글자는 언제나 같은 색이 되도록, 점수가 아니라
// 관계 자체로 가른다. 합(찰떡·짝꿍)은 파랑, 부딪히는 쪽은 진한 회색, 나머지는 회색.
function relTone(rel: BranchRelation): 'bond' | 'rough' | 'plain' {
  if (rel === 'trine' || rel === 'union') return 'bond';
  if (rel === 'clash' || rel === 'punish' || rel === 'selfPunish'
    || rel === 'harm' || rel === 'break') return 'rough';
  return 'plain';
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

// 시간대를 고르고, 그 안에서 날짜 seed 로 문구를 골라 매일 다른 인사를 건넨다.
// 토막을 가르는 자는 dayPart.ts 하나뿐이다. 전에는 여기서 따로 재고 결과
// 화면은 아예 안 재서, 두 화면이 지금이 언제인지를 다르게 말할 수 있었다.
function greeting(dateKey: string, spin: number, slot: DayPart): string {
  const pool = GREETINGS[slot];
  return pool[hashSeed(`greet|${dateKey}|${slot}` + '|' + spin) % pool.length];
}

type Props = {
  streak: number;
  zodiac: Zodiac | null;
  /** 쪽지 뽑기 시작 — 주제 고르기(1단계)로 간다 */
  onStart: () => void;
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
  spin = 0,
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
  // 인사말은 하루 토막을 따라간다. 한 번만 재고 끝내면 두 시에 열어둔 앱이
  // 일곱 시에도 '오후' 라고 인사한다.
  const clock = useDayPart();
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
  const first = findZodiac(ranking[0]?.animal ?? '')?.label;


  return (
    <AppLayout>
      {/* 첫 블록 — 상단 네비에 앱 이름이 이미 있어서, 큰 제목 자리는 앱 이름을
          반복하지 않고 '나에게 건네는 인사'가 차지한다. (예전엔 같은 글자가 두 번) */}
      <div className="home-hero">
        <h1 className="h1">{softBreak(greeting(todayKey(), spin, clock.part))}</h1>
        {/* 날짜와 연속 기록은 제목 위 알약 두 개가 아니라 제목 밑 보조 한 줄이다.
            제목 위에 뭔가 있으면 헤더가 둘로 읽힌다. */}
        <p className="home-hero__sub">
          {todayLabel()}
          {' · '}
          {streak >= 7
            ? `${streak}일째!`
            : streak >= 2
              ? `${streak}일째 쪽지`
              : '오늘의 첫 쪽지'}
        </p>
        {/* 넣어둔 값을 보여주고 고칠 길을 낸다.
            뽑을 때마다 생년월일 화면을 거치던 걸 없앴으므로, 여기가 아니면
            고칠 데가 없다. 보여주는 일도 한다 - 뭐로 계산하고 있는지 모르면
            '내 걸로 보고 있는 게 맞나' 가 남는다. */}
        {savedBirth && onEditBirth ? (
          <p className="home-hero__who">
            <span className="home-hero__who-v">{savedBirth}</span>
            <button type="button" className="home-hero__who-edit" onClick={onEditBirth}>
              고치기
            </button>
          </p>
        ) : null}
      </div>

      {/*  메인 focal — '오늘의 나'훅 카드
          사주 일진(日辰) 기반: 오늘 일진과 내 띠의 전통 관계(삼합·육합·상충 등)로
          '오늘 기운'을 결정적으로 계산해 개인화. 띠 미설정 시 일진+오늘 기운만 노출.
          잠긴 결과(?점·?)로 궁금증/FOMO 유발 뽑아야 전부 열림 */}
      {/* 메인 카드 — 글은 왼쪽, 마스코트는 오른쪽 크게, 버튼은 한 줄 꽉 채워서.
          물음표 세 칸으로 궁금하게 만들던 방식은 걷었다. 누를 게 하나여야 누르고 싶어진다. */}
      {today ? (
        <div className="today-hook rn-today">
          <div className="today-hook__head">
            <div className="today-hook__txt">
              <span className="today-hook__kw">
                오늘 받은 한 장
                {today.concern ? <i className="rn-chip">{today.concern}</i> : null}
              </span>
              {today.persona ? (
                <p className="today-hook__line">
                  <span className="rn-today__pre">오늘의 나는</span>
                  {today.persona}
                </p>
              ) : (
                <p className="today-hook__line">오늘 한 장을 받았어요</p>
              )}
              <p className="rn-today__score">
                <b className="num">{today.score}</b>점
                <span className="rn-today__grade">{today.grade}</span>
              </p>
            </div>
            <span className="today-hook__art" aria-hidden>
              <Mascot size={88} score={today.score} bare />
            </span>
          </div>
          <div className="rn-progress">
            <p className="rn-progress__k">
              해보면 좋은 것 {today.total}개 중 <b className="num">{today.done}</b>개 했어요
            </p>
            <span className="rn-progress__bar" aria-hidden>
              <i style={{ width: `${Math.round((today.done / today.total) * 100)}%` }} />
            </span>
          </div>
          {onReopen ? (
            <button type="button" className="btn btn--primary today-hook__cta" onClick={onReopen}>
              오늘 한 장 이어서 보기
            </button>
          ) : null}
          <button type="button" className="btn btn--weak today-hook__cta" onClick={onStart}>
            새 쪽지 뽑기
          </button>
        </div>
      ) : (
      <div className="today-hook">
        <div className="today-hook__head">
          <div className="today-hook__txt">
            <span className="today-hook__kw">{zodiac && saju ? "오늘 내 사주로 보면" : "오늘의 한마디"}</span>
            {zodiac && saju ? (
              <>
                <p className="today-hook__line">{softBreak(saju.title, 14)}</p>
                <p className="today-hook__hint">{saju.headline}</p>
              </>
            ) : (
              <>
                {/* '오늘은 [낱말]이 어울리는 날이에요' 틀을 걷었다. 낱말을 끼우는
                    틀은 낱말마다 문법이 달라 '다정이 어울리는 날' 처럼 문장이
                    안 되는 게 나왔다. 이제 한 문장씩 손으로 쓴 것을 그대로 쓴다. */}
                <p className="today-hook__line">{softBreak(vibe.head, 14)}</p>
                <p className="today-hook__hint">{vibe.line}</p>
              </>
            )}
          </div>
          <span className="today-hook__art" aria-hidden>
            <Mascot size={96} score={streak >= 3 ? 90 : 80} bare />
          </span>
        </div>
        <button type="button" className="btn btn--primary today-hook__cta" onClick={onStart}>
          {todayNoteName ? '새 쪽지 뽑기' : '오늘 쪽지 열기'}
        </button>
        {/* 오늘 이미 광고를 보고 연 쪽지는 광고 없이 다시 연다(노출 가이드: 광고를 한 번
            본 뒤에는 결과를 바로 보여주세요). 새 쪽지를 뽑을 때만 광고가 붙는다. */}
        {todayNoteName && onReopen ? (
          <button type="button" className="btn btn--weak today-hook__cta" onClick={onReopen}>
            오늘 뽑은 {todayNoteName} 쪽지 다시 보기
          </button>
        ) : null}
      </div>
      )}

      {/* 7일 도장. 연속으로 온 날이 눈에 보여야 내일 또 온다(조사: 출석형 리텐션). */}
      <section className="sec-card rn-stamps" aria-label="7일 도장">
        {/* 연속 일수를 크게. 잃기 아까운 숫자가 눈에 보여야 내일 또 연다(듀오링고 연속 기록). */}
        <div className="rn-stamps__head">
          <p className="rn-streak">
            <b className="num rn-streak__n">{drawnToday ? streak : Math.max(streak, 0)}</b>
            <span className="rn-streak__u">일째</span>
          </p>
          <span className="rn-stamps__run">이번 주 <b className="num">{weekOn}</b>/7</span>
        </div>
        <p className="rn-streak__sub">
          {drawnToday
            ? '오늘 도장을 찍었어요. 내일 또 만나요.'
            : streak > 0
              ? `오늘 한 장이면 ${streak + 1}일째예요.`
              : '오늘 첫 도장을 찍어볼까요.'}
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
          <span className="rn-gift__icon" aria-hidden><Icon name="heartSpark" size={18} /></span>
          {!gift
            ? '이번 주 광고 없이 열리는 날은 다 받았어요.'
            : left === 1 && !drawnToday
              ? '오늘 쪽지는 광고 없이 열려요.'
              : `광고 없이 열리는 날까지 ${left}번 남았어요.`}
        </p>
        {yesterdayDone > 0 ? <p className="rn-stamps__hint">어제는 해볼 것 {yesterdayDone}개를 해봤어요.</p> : null}
      </section>

      {/* 둘이 보는 것과 모두가 보는 것. 궁합은 친구를 부르는 자리라 홈 첫 화면에 둔다. */}
      <div className="rn-tiles">
        {onCompat ? (
          <button type="button" className="rn-tile" onClick={onCompat}>
            <span className="rn-tile__icon" aria-hidden><Icon name="heartPair" size={22} /></span>
            <strong className="rn-tile__k">나랑 궁합 보기</strong>
            <span className="rn-tile__v">띠와 별자리로 오늘 궁합</span>
          </button>
        ) : null}
        <button type="button" className="rn-tile" aria-expanded={rankOpen} onClick={() => setRankOpen((v) => !v)}>
          <span className="rn-tile__icon" aria-hidden><Icon name="rank" size={22} /></span>
          <strong className="rn-tile__k">오늘의 띠 서열</strong>
          <span className="rn-tile__v">{myRank ? `내 띠는 ${myRank}위` : first ? `오늘 1위는 ${first}` : '열두 띠 순위 보기'}</span>
        </button>
      </div>

      {/* 오늘의 띠 서열 — 매일 갈리는 열두 띠 순위. 아직 아무것도 안 넣은 사람도
          볼 수 있는 유일한 콘텐츠라 '내 띠' 를 아는 척하지 않는다. 순위만 보여준다. */}
      {rankOpen ? (
      <section className="sec">
        <div className="sec__head">
          <h2 className="sec__title">오늘의 띠 서열</h2>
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

      {/* 이 답은 이렇게 나와요 — 찍는 게 아니라 계산한다는 걸 밝히는 자리.
          적중률 같은 숫자는 쓰지 않는다. 증명할 수 없는 숫자 한 줄이 나머지 전부의 신뢰를 깎는다.
          전에는 접어뒀다. 매일 오는 사람에게는 지나갈 길이라서. 그런데 접는
          것을 화면에서 전부 걷어내기로 해서 여기도 폈다. 매일 오는 사람이
          여섯 문단을 지나쳐야 하는 건 그대로 남는 값이다. */}
      <section className="sec how">
        <Chapter title={HOW_HEAD} fold>
          <Sentences className="chap__hint" text={HOW_LEAD} />
          <ol className="how__list">
            {HOW_ROWS.map((r, i) => (
              <li key={r.title} className="how__row">
                <span className="how__no num" aria-hidden>{i + 1}</span>
                <span className="how__icon" aria-hidden><Icon name={r.icon} size={18} /></span>
                <span className="how__body">
                  <strong className="how__title">{r.title}</strong>
                  <Sentences className="how__text" text={r.body} />
                </span>
              </li>
            ))}
          </ol>
          <Sentences className="how__foot" text={HOW_FOOT} />
        </Chapter>
      </section>

    </AppLayout>
  );
}
