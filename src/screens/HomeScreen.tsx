import { AppLayout } from '../components/AppLayout.tsx';
import { StampCard } from '../components/StampCard.tsx';
import { FeedbackCard } from '../components/FeedbackCard.tsx';
import { KKACHI } from '../components/Mascot.tsx';
import { todayVibe } from '../lib/dayVibe.ts';
import { todayKey } from '../lib/dateSeed.ts';
import { sajuToday, dailyZodiacRanking } from '../lib/saju.ts';
import type { BranchRelation } from '../lib/saju.ts';
import { buildRankingShareText } from '../lib/share.ts';
import { findZodiac, type Zodiac } from '../data/zodiac.ts';
import { findConcern, CONCERNS, type ConcernKey } from '../data/concerns.ts';
import { AdBadge } from '../components/AdNotice.tsx';
import { recentPlan } from '../lib/kkachiTalk.ts';
import { personaKeyword } from '../data/todayPersona.ts';
import { useEffect, useState } from 'react';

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



function todayLabel(): string {
  const d = new Date();
  const week = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${week})`;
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
  /** 띠 서열을 단톡방에 던진다. 주간 카드와 같은 자리, 같은 모양 */
  onShareRanking?: (text: string) => void;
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
  return <span className="hb-text" aria-label={text}><span aria-hidden>{text.slice(0, n)}</span>{n < text.length ? <i className="hb-caret" aria-hidden /> : null}</span>;
}

// 홈 — '클릭해서 시작'하는 호기심 히어로(물음표)를 중심으로 정리.
export function HomeScreen({
  userName = null,
  streak,
  zodiac,
  onStart,
  savedBirth = null,
  onEditBirth,
  onShareRanking,
  onArchive,
  archiveCount = 0,
  onCompat,
  todayNoteName = null,
  onReopen,
  onPickField,
  today: lastCard = null,
  todays = [],
  stamps = [],
  yesterdayDone = 0,
}: Props) {
  // 오늘 이미 뽑았으면 그 결과를 히어로 카드에도 반영한다(잠긴 ?  실제 값).
  // 주간 캘린더는 띠가 있어야 계산된다. 잠금 상태에서도 미리 계산해두면
  // 해금 순간 바로 그려져 '열었는데 빈 화면' 이 없다.
  const vibe = todayVibe(todayKey());
  const saju = zodiac ? sajuToday(todayKey(), zodiac.id) : null;
  const ranking = dailyZodiacRanking(todayKey());
  const myRank = zodiac ? ranking.find((r) => r.animal === zodiac.id)?.rank ?? null : null;
  const [rankOpen, setRankOpen] = useState(false);
  // 홈 카드의 키워드 칩. 예전 저장분('~하는 사람')은 키워드가 없어 한 줄도 감춘다
  const [selKey, setSelKey] = useState<ConcernKey | null | undefined>(undefined);
  const today = (selKey === undefined ? null : todays.find((t) => (t.key ?? null) === selKey)) ?? lastCard;
  const curKey = today?.key ?? null;
  const todayKw = personaKeyword(today?.persona);
  // 점수가 0부터 차오른다. 분야 칸을 바꿀 때마다 다시
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const to = today?.score ?? 0;
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 700); setShown(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [today?.score, curKey]);
  // 오늘 까치 대화를 끝냈는지(마무리 선택을 했거나 그만하기를 눌렀는지)
  const dk = todayKey(new Date());
  // 끝까지 갔는지: 궁금한 것까지 '이제 됐어' 를 눌렀거나 그만하기를 눌렀는지(할 일만 정한 건 아직 덜 끝난 것)
  const follow = today ? null : recentPlan(dk);
  // 12-07부터 오늘 전체만 본 날은 까치가 분야를 묻고 기다리는 중이라 덜 끝난 것이다(이어 보기)
  // 순위는 그 띠와 오늘 날짜(일진)의 사이로 매긴다. '찰떡 사이' 만 적으면 누구와
  // 찰떡인지가 없다. 오늘 날의 띠는 순위에서 자기 자신(비화·자형)인 띠다.
  const dayAnimal = findZodiac(ranking.find((r) => r.relation === 'self' || r.relation === 'selfPunish')?.animal ?? '');
  const dayName = dayAnimal ? `${dayAnimal.label.replace(/띠$/, '')}날` : '오늘';
  const pairGloss = (gloss: string) => `${dayName}과 ${gloss}`;
  const shareRanking = () =>
    onShareRanking?.(
      buildRankingShareText({
        dateLabel: todayLabel(),
        top3: ranking.slice(0, 3).map((r) => ({ label: findZodiac(r.animal)?.label ?? '', toneWord: pairGloss(r.relationGloss) })),
        last: { label: findZodiac(ranking[11].animal)?.label ?? '', toneWord: pairGloss(ranking[11].relationGloss) },
        me: zodiac && myRank
          ? { label: zodiac.label, rank: myRank, gloss: pairGloss(ranking.find((r) => r.animal === zodiac.id)?.relationGloss ?? '') }
          : null,
      }),
    );


  return (
    <AppLayout>
      {/* 첫 블록 — 상단 네비에 앱 이름이 이미 있어서, 큰 제목 자리는 앱 이름을
          반복하지 않고 '나에게 건네는 인사'가 차지한다. (예전엔 같은 글자가 두 번) */}
      <div className="home-hero">
        {/* 인사말을 걷고 점신처럼 이름표 하나로 시작한다. 인사말이 AI 가 쓴 말처럼 읽혔다(사장님 2026-10-22). */}
        <h1 className="h1">{userName ? `${userName}님, 반가워요` : '오늘의 운세'}</h1>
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
        // 오늘 쪽지를 이미 본 사람의 첫 화면도 같은 하늘빛 카드와 둥실 까치로(11-26: 다시 온 사람은 옛 디자인이 그대로였다)
        <section className="ih ih--done hb">
          {/* 12-08 사장님 B안: 까치가 말풍선으로 오늘 쪽지를 읽어 주고, 아래 분야 막대가 차오른다. 빈 막대는 '+ 받기' */}
          <div className="hb-talk">
            <img key={`b${curKey ?? ''}`} className="hb-bird" src={today.score >= 73 ? KKACHI.happy : KKACHI.base} alt="" width={92} height={92} />
            <div key={`m${curKey ?? ''}`} className="hb-bub">
              <small>{today.concern ? `오늘의 ${today.concern}` : '오늘 전체 운'} <b className="num">{shown}</b>점</small>
              <span className="hb-ask">{today.pre ?? '오늘 쪽지'}</span>
              <Typed text={today.q ?? (todayKw && today.persona ? today.persona : '오늘 운세를 봤어요')} />
            </div>
          </div>
          {/* 전체는 맨 위 한 줄로 따로, 분야는 그 아래. 게이지는 칸이 하나씩 찬다(12-08 사장님) */}
          {(() => {
            const all = todays.find((t) => (t.key ?? null) === null);
            const blocks = (score: number | null) => (
              <span className="hb-gauge" aria-hidden>
                {Array.from({ length: 10 }, (_, i) => <i key={i} className={score !== null && i < Math.round(score / 10) ? 'hb-on' : ''} style={{ animationDelay: `${0.15 + i * 0.07}s` }} />)}
              </span>
            );
            return (
              <>
                {all ? (
                  <button type="button" className={`hb-all${curKey === null ? ' hb-all--on' : ''}`} aria-pressed={curKey === null} onClick={() => setSelKey(null)}>
                    <span className="hb-all__t">오늘 전체 운</span>
                    {blocks(all.score)}
                    <b className="num">{all.score}<i>점</i></b>
                  </button>
                ) : null}
                <div className="hb-sum"><b>분야별 오늘 점수</b><span>6분야 중 {todays.filter((t) => t.key).length}개 받았어요</span></div>
                <div className="hb-rows" role="group" aria-label="분야별 쪽지">
                  {CONCERNS.map((c) => {
                    const seen = todays.find((t) => t.key === c.key);
                    const on = c.key === curKey;
                    return (
                      <button key={`${c.key}${on ? '-on' : ''}`} type="button" className={`hb-row${on ? ' hb-row--on' : ''}${seen ? '' : ' hb-row--new'}`} aria-pressed={on}
                        onClick={() => (seen ? setSelKey(c.key) : onPickField?.(c.key))}>
                        <em>{c.shortName}</em>
                        {blocks(seen ? seen.score : null)}
                        {seen ? <b className="num">{seen.score}</b> : <span className="hb-get"><AdBadge label="받기" /></span>}
                      </button>
                    );
                  })}
                </div>
              </>
            );
          })()}
          {onReopen ? (
            <button type="button" className="btn btn--primary hx__cta" onClick={() => onReopen(curKey)}>
              {curKey ? `${findConcern(curKey).shortName} 대화 이어가기` : '오늘 대화 이어가기'}
            </button>
          ) : null}
        </section>
      ) : (
        // 첫 화면(11-26 사장님: 세련되고 귀엽게, 모션도). 까치가 쪽지를 물고 날아와 둥실 떠 있고, 말풍선이 톡 튄다
        <section className="ih">
          <div className="ih__stage" aria-hidden>
            <i className="ih__star ih__star--1" /><i className="ih__star ih__star--2" /><i className="ih__star ih__star--3" /><i className="ih__star ih__star--4" />
            <span className="ih__bubble">{follow ? `${follow.when === '어제' ? '어제' : '지난번'} 일 어땠어요?` : '오늘 쪽지 왔어요!'}</span>
            <span className="ih__fly"><img className="ih__bird" src={KKACHI.happy} alt="" width={148} height={148} /></span>
            <i className="ih__shadow" />
          </div>
          <span className="ih__kw">{zodiac && saju ? `오늘의 ${zodiac.label} 운세` : '까치가 물고 온 오늘의 한마디'}</span>
          <p className="ih__line">{glue(zodiac && saju ? saju.title : vibe.head)}</p>
          {/* 까치와 정한 일이 남아 있으면 까치가 먼저 묻는다. 쪽지를 열면 그 고민 대화에서 이어진다(12-02) */}
          {follow ? (
            <p className="ih__follow"><span>{follow.when} {findConcern(follow.concern).label} 고민에서 {follow.did} 했죠.</span><span>해 보니 어땠는지 오늘 쪽지에서 들려주세요.</span></p>
          ) : (
            <p className="ih__hint">{glue(zodiac && saju ? saju.headline.split(/(?<=\.)\s+/)[0] : vibe.line)}</p>
          )}
          {/* 첫 입구는 하나. 쪽지를 뽑으면 오늘 전체부터 보고 까치와 분야를 고른다(12-07). 어제 정한 일이 있으면 그 고민 대화로 */}
          <button type="button" className="btn btn--primary hx__cta ih__cta" onClick={() => onStart(todayNoteName || follow ? undefined : 'none')}>
            {todayNoteName ? '오늘 대화 이어가기' : '오늘 쪽지 열기'}
          </button>
          {!todayNoteName ? (
            <ol className="ih__steps">
              <li><b>1</b>생일 넣기</li>
              <li><b>2</b>쪽지 받기</li>
              <li><b>3</b>까치랑 이야기</li>
            </ol>
          ) : null}
        </section>
      )}



      <StampCard stamps={stamps} streak={streak} yesterdayDone={yesterdayDone} id="home-stamp" />

      {/* 모아 둔 쪽지와 친구 궁합. 매일 쌓이는 걸 보러, 친구를 부르러 들어오는 길(12-03) */}
      {onArchive || onCompat ? (
        <section className="sec-card hm-more">
          {onArchive ? (
            <button type="button" className="hm-more__row" onClick={onArchive}>
              <span className="hm-more__body">
                <span className="hm-more__t">쪽지 보관함</span>
                <span className="hm-more__s">{archiveCount ? `지금까지 받은 쪽지 ${archiveCount}장과 까치와 정한 일을 모아 봐요.` : '받은 쪽지가 날짜별로 여기에 모여요.'}</span>
              </span>
              <span className="hm-more__c" aria-hidden>›</span>
            </button>
          ) : null}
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


      {/* 오늘의 띠 서열. 아무것도 안 넣은 사람도 볼 수 있는 콘텐츠라 '내 띠' 를
          아는 척하지 않는다. 펼치면 같은 카드 안에서 1~3위 단상이 열두 줄 목록으로
          바뀐다. 예전에는 아래에 '띠별 순위' 카드를 하나 더 열어 제목과 1~3위가 두 번 나왔다. */}
      <section className="sec-card rk" id="home-rank">
        <div className="rk__head">
          <p className="cat4__head">띠별 순위</p>
          <span className="rk__date">{todayLabel()} {dayName}</span>
        </div>
        {!rankOpen ? (
        <ol className="rk__top">
          {ranking.slice(0, 3).map((r) => {
            const z = findZodiac(r.animal);
            return (
              <li key={r.animal} className={`rk__pod rk__pod--${r.rank}`}>
                <span className="rk__no num">{r.rank}위</span>
                <strong className="rk__name">{z?.label}</strong>
                <span className="rk__gloss">{pairGloss(r.relationGloss)}</span>
              </li>
            );
          })}
        </ol>
        ) : null}
        {myRank && zodiac && myRank > 3 && !rankOpen ? (
          <p className="rk__me">내 띠 {zodiac.label}는 오늘 <b className="num">{myRank}</b>위</p>
        ) : null}
        {rankOpen ? (
          <ol className="rank-list hm-rank-rest">
            {/* 색은 점수가 아니라 글자(relation)를 따라간다. 같은 말이 두 색으로 보이지 않게.
                '찰떡 사이' 만 적으면 누구와인지가 없어서 줄마다 오늘 날의 띠를 붙인다 */}
            {ranking.map((r) => {
              const z = findZodiac(r.animal);
              return (
                <li key={r.animal} className="rank-row">
                  <span className={`rank-row__no num${r.rank === 1 ? ' rank-row__no--first' : ''}`}>{r.rank}</span>
                  <span className="rank-row__name">{z?.label}</span>
                  <span className={`rank-row__tone rank-row__tone--${relTone(r.relation)}`}>
                    {pairGloss(r.relationGloss)}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : null}
        <button type="button" className="btn btn--weak rk__all" aria-expanded={rankOpen} onClick={() => setRankOpen((v) => !v)}>
          {rankOpen ? '접기' : '열두 띠 전체 보기'}
        </button>
        {onShareRanking && ranking.length >= 12 ? (
          <button type="button" className="btn btn--weak rk__all" onClick={shareRanking}>
            순위 공유하기
          </button>
        ) : null}
      </section>

      {/* 홈 맨 아래 의견 보내기. 누르면 그 자리에서 칸이 열린다 */}
      <FeedbackCard kind="general" />

    </AppLayout>
  );
}
