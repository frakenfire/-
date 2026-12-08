import { Icon } from './Icon.tsx';
import { todayKey } from '../lib/dateSeed.ts';
import { promoOn, pointTotal } from '../lib/toss.ts';
import { nextPoint, POINT_LINES } from '../lib/pointPolicy.ts';
import { Sentences } from './Sentences.tsx';
import { shieldCount } from '../lib/storage.ts';
import { useEffect, useState } from 'react';

// 토스 출석체크처럼 숫자가 0부터 올라간다(12-08 사장님: 토스 인터랙션처럼)
export function useCountUp(n: number): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let id = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setV(Math.round(n * (1 - (1 - k) ** 3)));
      if (k < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [n]);
  return v;
}

// 오늘까지 7일. 도장 줄에 쓴다.
function lastWeek(today: string): { key: string; label: string }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${today}T12:00:00`);
    d.setDate(d.getDate() - (6 - i));
    return { key: todayKey(d), label: i === 6 ? '오늘' : ['일', '월', '화', '수', '목', '금', '토'][d.getDay()] };
  });
}

// 7일 도장. 연속으로 온 날이 눈에 보여야 내일 또 온다(조사: 출석형 리텐션).
// 홈과 결과 화면이 같은 카드를 쓴다. 결과를 다 본 자리에서 '내일 오면 며칠째' 가 보여야
// 다음 날 다시 연다(사장님 2026-10-26: 계속 들어오게 하는 요소).
// note: 토스 포인트 지급 제한과 중단 안내. 홈은 바로 위 포인트 카드에 같은 안내가 있어 끈다
export function StampCard({ stamps, streak, yesterdayDone = 0, id, note = true }: { stamps: string[]; streak: number; yesterdayDone?: number; id?: string; note?: boolean }) {
  const week = lastWeek(todayKey());
  const shown = useCountUp(streak);
  const weekOn = week.filter((d) => stamps.includes(d.key)).length;
  const drawnToday = stamps.includes(todayKey());
  // 선물 날: 연속 3일째, 7일째(7일마다). 토스 포인트를 주고, 7일째엔 한 주 정리를 준다.
  // 광고 판단(App stampBonusDue)과 포인트(pointPolicy)와 같은 기준이다(12-03 점검: 기준이 둘이라 문장이 서로 어긋났다)
  const np = nextPoint(streak, drawnToday);
  const when = np.inDays === 0 ? `오늘 쪽지를 받으면 연속 ${np.day}일째예요.` : np.inDays === 1 ? `내일 오면 연속 ${np.day}일째예요.` : `매일 오면 ${np.inDays}일 뒤 연속 ${np.day}일째예요.`;
  // 광고 없이 여는 선물은 없앴다(12-03 영업이익 40%). 선물은 토스 포인트와 7일째 한 주 정리
  const gifts = [promoOn() ? `토스 포인트 ${np.won}원을 드려요.` : null, np.day % 7 === 0 ? '이번 주 운세 정리도 볼 수 있어요.' : null].filter(Boolean);
  const giftLine = gifts.length ? `${when} ${gifts.join(' ')}` : '';
  return (
    <section className="sec-card rn-stamps" id={id} aria-label="출석체크">
      {/* 연속 일수를 크게. 잃기 아까운 숫자가 눈에 보여야 내일 또 연다(듀오링고 연속 기록). */}
      <p className="cat4__head">출석체크</p>
      <div className="rn-stamps__head">
        {/* 처음 온 사람에게 큰 '0 일째' 는 아무 뜻이 없다. 첫날은 첫 출석 안내로 바꾼다 */}
        {streak > 0 ? (
          <p className="rn-streak">
            <b className="num rn-streak__n" aria-label={`${streak}`}>{shown}</b>
            <span className="rn-streak__u">일째</span>
          </p>
        ) : (
          <p className="stc-first">{stamps.length ? '오늘부터 다시 1일째' : '오늘부터 1일째'}</p>
        )}
        <span className="rn-stamps__run">이번 주 <b className="num">{weekOn}</b>/7</span>
      </div>
      <Sentences className="rn-streak__sub" text={drawnToday
        ? `오늘 출석했어요. 내일 오면 ${streak + 1}일째예요.`
        : streak > 0
          ? `오늘 운세를 보면 ${streak + 1}일째예요.`
          : '운세를 보면 출석 도장이 찍혀요.'} />
      <ol className="rn-stamps__row">
        {week.map((d, i) => {
          const on = stamps.includes(d.key);
          return (
            <li key={d.key} style={{ animationDelay: `${i * 60}ms` }} className={on ? (d.key === todayKey() ? 'rn-stamp rn-stamp--on rn-stamp--new' : 'rn-stamp rn-stamp--on') : d.key === todayKey() ? 'rn-stamp rn-stamp--today' : 'rn-stamp'}>
              <span className="rn-stamp__dot">{on ? <Icon name="check" size={16} /> : null}</span>
              <span className="rn-stamp__d">{d.label}</span>
            </li>
          );
        })}
      </ol>
      {giftLine ? <Sentences className="rn-gift" text={giftLine} /> : null}
      {/* 보호막(12-08). 7일째마다 하나, 하루 빠진 날 연속을 지켜 준다. 광고와 묶지 않는다 */}
      <div className="rn-shield"><Icon name="shield" size={16} /><Sentences text={shieldCount() ? '보호막 1개가 있어요. 하루 빠져도 연속 출석이 이어져요.' : '7일 연속 출석하면 보호막을 받아요. 하루 빠져도 연속이 이어져요.'} /></div>
      {/* 포인트 조건과 고지는 접어 둔다(12-04 사장님: 회색 글 덩어리가 싸 보인다). 받은 게 있을 때만 합계를 보인다 */}
      {promoOn() && pointTotal() > 0 ? <p className="rn-gift__total">지금까지 받은 토스 포인트 <b className="num">{pointTotal()}</b>원</p> : null}
      {promoOn() && note ? (
        <details className="rn-ptinfo">
          <summary>토스 포인트 안내</summary>
          {/* 한 문장 한 줄(12-04 사장님: 줄바꿈과 정렬) */}
          {[...POINT_LINES, '7일이 지나면 다시 3일째부터 받아요.', '하루라도 빠지면 처음부터 다시 세요.', '보호막이 있으면 하루 빠진 날은 막아 줘요.', '부정한 방법으로 참여하면 지급되지 않아요.', '예산이 다 쓰이면 일찍 끝날 수 있어요.', '사전 고지 없이 중단될 수 있어요.'].map((t) => <p key={t}>{t}</p>)}
        </details>
      ) : null}
      {yesterdayDone > 0 ? <p className="rn-stamps__hint">어제는 할 일 {yesterdayDone}개를 했어요.</p> : null}
    </section>
  );
}
