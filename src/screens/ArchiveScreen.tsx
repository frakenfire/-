import { useState } from 'react';
import { AppLayout } from '../components/AppLayout.tsx';
import { NOTES } from '../data/notes.ts';
import { findConcern, type ConcernKey } from '../data/concerns.ts';
import { dayLabel, readLog } from '../lib/kkachiTalk.ts';
import type { TodayDraw } from '../lib/storage.ts';
import { loadThread } from '../components/KkachiChat.tsx';
import { promoOn, pointTotal } from '../lib/toss.ts';
import { nextPoint } from '../lib/pointPolicy.ts';

// 지난 쪽지 보관함(12-03 사장님: 계속 보고 싶게). 받은 쪽지를 날짜별로 모아 두고,
// 그날 까치와 정한 일과 다음 날 답한 결과를 함께 붙인다. 오늘 쪽지만 다시 열 수 있다.
// 광고는 넣지 않는다.
type Props = {
  history: TodayDraw[];
  today: string;
  onOpenToday: (concern: string | null) => void;
  onStart: () => void;
  onBack: () => void;
  /** 연속으로 온 날. 받을 포인트를 기록 위에서도 보여 준다 */
  streak?: number;
};

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
// 예전에 '해볼 만한 날·무난한 날·조심할 날'로 저장된 등급을 앱 전체 사다리 말로 맞춰 보여 준다(12-09)
const OLD_GRADE: Record<string, string> = { '해볼 만한 날': '좋아요', '무난한 날': '무난해요', '조심할 날': '조심할 때' };
const labelOf = (c: string | null) => (c ? findConcern(c as ConcernKey).label : '오늘의 운세');

export function ArchiveScreen({ history, today, onOpenToday, onStart, onBack, streak = 0 }: Props) {
  const [filter, setFilter] = useState<string>('all');
  const log = readLog();
  const kinds = [...new Set(history.map((h) => h.concernKey ?? ''))];
  const shown = history.filter((h) => filter === 'all' || (h.concernKey ?? '') === filter).sort((a, b) => (a.date < b.date ? 1 : -1));
  const days = [...new Set(shown.map((h) => h.date))];
  // 할 일 기록은 보관함보다 먼저 쌓였다. 보관함에 있는 날만 센다(쪽지 2장인데 할 일 5번처럼 안 맞지 않게)
  const days0 = new Set(history.map((h) => h.date));
  const planned = log.filter((r) => r.plan && days0.has(r.d)).length;
  const good = log.filter((r) => r.how === '잘 됐어' && days0.has(r.d)).length;
  const np = nextPoint(streak, days0.has(today));

  return (
    <AppLayout onBack={onBack} title="나의 기록">
      <h2 className="h2">까치와 나눈 기록</h2>
      {history.length ? (
        <p className="ar-sum">
          <span>지금까지 쪽지 <b className="num">{history.length}</b>장을 모았어요.</span>
          {planned ? <span>까치와 할 일을 <b className="num">{planned}</b>번 정했어요.{good ? <> 그중 <b className="num">{good}</b>번은 잘 됐다고 했어요.</> : null}</span> : null}
          {streak > 0 ? <span>지금 <b className="num">{streak}</b>일째 이어서 오고 있어요.</span> : null}
          {promoOn() && pointTotal() > 0 ? <span>지금까지 받은 토스 포인트는 <b className="num">{pointTotal()}</b>원이에요.</span> : null}
          {promoOn() && np.won ? <span>{!np.inDays ? '오늘 오면' : days0.has(today) ? `${np.inDays}일 더 오면` : `오늘부터 ${np.inDays + 1}일 이어서 오면`} 토스 포인트 <b className="num">{np.won}</b>원을 받아요.</span> : null}
        </p>
      ) : null}

      {kinds.length > 1 ? (
        <div className="ar-chips" role="tablist" aria-label="고민별로 보기">
          {['all', ...kinds].map((k) => (
            <button key={k} type="button" role="tab" aria-selected={filter === k} className={`ar-chip${filter === k ? ' ar-chip--on' : ''}`} onClick={() => setFilter(k)}>
              {k === 'all' ? '전체' : labelOf(k || null)}
            </button>
          ))}
        </div>
      ) : null}

      {!history.length ? (
        <section className="sec-card ar-empty">
          <p className="ar-empty__t">아직 받은 쪽지가 없어요.</p>
          <p className="ar-empty__s">쪽지를 받으면 날짜별로 여기에 모여요.</p>
          <button type="button" className="btn btn--primary" onClick={onStart}>오늘 쪽지 받기</button>
        </section>
      ) : null}

      {days.map((d) => {
        const isToday = d === today;
        const wd = WEEK[new Date(`${d}T12:00:00`).getDay()];
        return (
          <section key={d} className="ar-day">
            <p className="ar-day__h">
              {isToday ? <span className="ar-badge">오늘</span> : null}
              {dayLabel(d)} ({wd})
            </p>
            {shown.filter((h) => h.date === d).map((h) => {
              const note = NOTES.find((n) => n.id === h.noteId);
              const row = log.find((r) => r.d === d && (r.c ?? '').startsWith(`${h.concernKey ?? ''}/${h.option ?? ''}/`));
              const did = row?.plan.split('|')[1];
              const body = (
                <>
                  <span className="ar-card__top">
                    <span className="ar-card__kind">{labelOf(h.concernKey)}</span>
                    {h.summary ? <span className="ar-card__score"><b className="num">{h.summary.score}</b>점 {OLD_GRADE[h.summary.grade] ?? h.summary.grade}</span> : null}
                  </span>
                  {/* 분야 카드는 물어본 질문이 제목이다. 같은 날 쪽지 이름이 카드마다 되풀이돼 다 똑같아 보였다(12-09 하네스) */}
                  <span className="ar-card__note">{h.concernKey && h.summary?.q ? h.summary.q : note ? `${note.name} 쪽지` : '오늘의 쪽지'}</span>
                  {did ? (
                    <span className="ar-card__plan">
                      까치와 정한 일: {did.replace(/로$/, '로 했어요')}
                      {row?.how ? <span className={`ar-how ar-how--${row.how === '잘 됐어' ? 'good' : 'bad'}`}>{row.how}</span> : null}
                    </span>
                  ) : null}
                </>
              );
              return isToday ? (
                <button key={`${h.date}/${h.concernKey}`} type="button" className="ar-card ar-card--today" onClick={() => onOpenToday(h.concernKey)}>
                  {body}
                  <span className="ar-card__go">다시 보기 ›</span>
                </button>
              ) : (
                <div key={`${h.date}/${h.concernKey}`} className="ar-card">{body}</div>
              );
            })}
            {/* 그날 까치와 나눈 대화를 그대로 펼쳐 본다. 오늘 것은 위 카드로 다시 연다 */}
            {!isToday && filter === 'all' && loadThread(d).length ? (
              <details className="ar-talk">
                <summary>그날 나눈 대화 보기</summary>
                {loadThread(d).map((t) => <section key={t.ck} className="kc kc--past" aria-label="그날 나눈 대화" dangerouslySetInnerHTML={{ __html: t.html }} />)}
              </details>
            ) : null}
          </section>
        );
      })}
    </AppLayout>
  );
}
