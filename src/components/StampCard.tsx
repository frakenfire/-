import { Icon } from './Icon.tsx';
import { todayKey } from '../lib/dateSeed.ts';
import { promoOn } from '../lib/toss.ts';
import { nextPoint } from '../lib/pointPolicy.ts';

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
export function StampCard({ stamps, streak, yesterdayDone = 0, id }: { stamps: string[]; streak: number; yesterdayDone?: number; id?: string }) {
  const week = lastWeek(todayKey());
  const weekOn = week.filter((d) => stamps.includes(d.key)).length;
  const drawnToday = stamps.includes(todayKey());
  // 다음 '광고 없이' 까지 남은 번 수. 가까울수록 더 자주 온다(도장 카드 실험).
  const gift = [3, 7].find((n) => n > weekOn);
  const left = gift ? gift - weekOn : 0;
  return (
    <section className="sec-card rn-stamps" id={id} aria-label="출석체크">
      {/* 연속 일수를 크게. 잃기 아까운 숫자가 눈에 보여야 내일 또 연다(듀오링고 연속 기록). */}
      <p className="cat4__head">출석체크</p>
      <div className="rn-stamps__head">
        {/* 처음 온 사람에게 큰 '0 일째' 는 아무 뜻이 없다. 첫날은 첫 출석 안내로 바꾼다 */}
        {streak > 0 ? (
          <p className="rn-streak">
            <b className="num rn-streak__n">{streak}</b>
            <span className="rn-streak__u">일째</span>
          </p>
        ) : (
          <p className="stc-first">{stamps.length ? '오늘부터 다시 1일째' : '오늘부터 1일째'}</p>
        )}
        <span className="rn-stamps__run">이번 주 <b className="num">{weekOn}</b>/7</span>
      </div>
      <p className="rn-streak__sub">
        {drawnToday
          ? `오늘 출석했어요. 내일 오면 ${streak + 1}일째예요.`
          : streak > 0
            ? `오늘 운세를 보면 ${streak + 1}일째예요.`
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
                {/* 3일째는 광고 없이 쪽지, 7일째는 광고 없이 + 까치의 한 주 정리(11-24) */}
        {!gift
          ? '이번 주 7일을 다 채웠어요. 오늘의 쪽지에서 이번 주 운세 정리를 볼 수 있어요.'
          : gift === 3
            ? left === 1 && !drawnToday
              ? '오늘 쪽지는 광고 없이 열려요.'
              : `${left}번 더 오면 쪽지가 광고 없이 열려요.`
            : left === 1 && !drawnToday
              ? '오늘 운세를 보면 7일 출석 선물로 이번 주 운세 정리를 받을 수 있어요.'
              : `${left}번 더 오면 7일 출석 선물로 이번 주 운세 정리를 받을 수 있어요.`}
      </p>
      {/* 연속 출석 토스 포인트(12-03). 다음에 받는 날까지 남은 날을 보여 준다 */}
      {promoOn() ? (() => {
        const np = nextPoint(streak, drawnToday);
        if (!np.won) return null;
        return (
          <p className="rn-gift rn-gift--point">
            {np.inDays === 0
              ? `오늘 쪽지를 받으면 연속 ${np.day}일째라 토스 포인트 ${np.won}원을 받아요.`
              : np.inDays === 1
                ? `내일 오면 연속 ${np.day}일째라 토스 포인트 ${np.won}원을 받아요.`
                : `매일 오면 ${np.inDays}일 뒤 연속 ${np.day}일째에 토스 포인트 ${np.won}원을 받아요.`}
          </p>
        );
      })() : null}
      {yesterdayDone > 0 ? <p className="rn-stamps__hint">어제는 할 일 {yesterdayDone}개를 했어요.</p> : null}
    </section>
  );
}
