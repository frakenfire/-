import { useState, type ReactNode } from 'react';
import { Mascot, KKACHI } from './Mascot.tsx';
import type { DeepRead } from '../lib/deepRead.ts';
import type { TodayAnswer } from '../data/todayAnswer.ts';
import { dayLabel } from '../lib/kkachiTalk.ts';
import { loadTalk, saveTalk } from '../lib/storage.ts';
import { withJosa } from '../lib/josa.ts';
import { todayIntroOf } from '../data/todayIntro.ts';
import type { ConcernKey } from '../data/concerns.ts';
import type { GodGroup } from '../lib/tenGods.ts';

// 오늘 일진이 내 일간에게 무엇인지, 쉬운 말로. 근거 줄 첫머리에 붙인다
const GROUP_WHY: Record<GodGroup, string> = {
  self: '나와 같은 글자가 들어오는 날',
  output: '내 말과 재주가 밖으로 나가는 날',
  wealth: '돈과 실속이 들어오는 날',
  authority: '규칙과 책임이 들어오는 날',
  support: '도움과 배움이 들어오는 날',
};

// 결과를 까치가 먼저 말을 거는 대화로 보여 준다(11-24, 사주핑 리뷰 분석).
// 사람들이 '소름' 이라고 쓴 세 가지를 순서대로 놓는다:
//   과거를 맞힌다(충이 든 해) → 나를 한마디로 정의한다(일주, 살, 없는 글자) → '언제' 를 날짜로 찍는다.
// 대사를 지어 주지 않고, 문장마다 누구에게 무엇을 할지 쓴다(사장님 11-24).
type Props = {
  name: string | null;
  concernKey: ConcernKey;
  concernLabel: string;
  read: DeepRead;
  answer: TodayAnswer;
  band: 'good' | 'ok' | 'hard';
  score: number;
  delta: number | null;
  goods: { color: string; direction: string } | null;
  clash: { past: number[]; next: number } | null;
  days: { good: string[]; bad: string | null };
  dateKey: string;
  yesterdayKey: string;
  bird: string;
};

function Bot({ children, delay, face }: { children: ReactNode; delay: number; face?: string }) {
  return (
    <div className="kc-row" style={{ animationDelay: `${delay * 0.18}s` }}>
      {face ? <Mascot src={face} size={36} className="kc-face" /> : <span className="kc-face kc-face--blank" />}
      <div className="kc-bub">{children}</div>
    </div>
  );
}

function Me({ text }: { text: string }) {
  return (
    <div className="kc-row kc-row--me">
      <div className="kc-bub kc-bub--me">{text}</div>
    </div>
  );
}

function Pick({ options, onPick }: { options: string[]; onPick: (v: string) => void }) {
  return (
    <div className="kc-picks">
      {options.map((o) => (
        <button key={o} type="button" className="kc-pick" onClick={() => onPick(o)}>{o}</button>
      ))}
    </div>
  );
}

export function KkachiChat(p: Props) {
  const who = p.name ? `${p.name}님` : '오늘';
  const [past, setPast] = useState(() => loadTalk('pastHit'));
  const [plan, setPlan] = useState(() => loadTalk(`plan:${p.dateKey}`));
  const yPlan = loadTalk(`plan:${p.yesterdayKey}`);
  const [yHow, setYHow] = useState(() => loadTalk(`how:${p.yesterdayKey}`));
  const decade = p.read.now.rows.find((r) => r.k === '지금 지나는 십 년');
  const month = p.read.now.rows.find((r) => r.k === '이번 달');
  const [thisYear, nextYear] = p.read.years;
  const pillar = p.read.chart.dayPillar;
  const star = p.read.chart.dayStars[0];
  const lack = p.read.chart.groups[0];
  const meet = p.read.todayMeet;
  let i = 0;

  return (
    <section className="kc" aria-label="까치가 전하는 오늘의 쪽지">
      {yPlan ? (
        <>
          <Bot delay={i++} face={KKACHI.base}>어제는 {yPlan} 쪽으로 정했죠. 해 보니 어땠어요?</Bot>
          {yHow ? (
            <>
              <Me text={yHow} />
              <Bot delay={i++}>
                {yHow === '잘 됐어'
                  ? '잘했어요. 오늘 쪽지는 그다음 걸음이에요.'
                  : '어제 한 번으로 끝난 게 아니에요. 오늘 답을 보고 다시 정해도 늦지 않아요.'}
              </Bot>
            </>
          ) : (
            <Pick options={['잘 됐어', '별로였어']} onPick={(v) => { saveTalk(`how:${p.yesterdayKey}`, v); setYHow(v); }} />
          )}
        </>
      ) : null}

      <Bot delay={i++} face={p.bird}>{who}, 오늘 쪽지 물고 왔어요.</Bot>

      {p.clash && p.clash.past.length ? (
        <>
          <Bot delay={i++}>
            열기 전에 하나 맞혀 볼게요.<br />
            {p.clash.past.join('년이나 ')}년, 이사나 이직이나 이별처럼 크게 자리가 바뀐 일이 있었죠?
          </Bot>
          {past ? (
            <>
              <Me text={past} />
              <Bot delay={i++}>
                {past === '맞아'
                  ? `그럴 줄 알았어요. 그해들은 태어난 해와 날의 글자를 정면으로 치는 글자가 돌아온 해라, 판이 한 번씩 뒤집혀요. 다음 차례는 ${p.clash.next}년.`
                  : `그럼 그해엔 겉으로 바뀐 것보다 속으로 마음먹은 게 크게 바뀌었을 거예요. 같은 글자가 다시 돌아오는 해는 ${p.clash.next}년.`}
              </Bot>
            </>
          ) : (
            <Pick options={['맞아', '아니']} onPick={(v) => { saveTalk('pastHit', v); setPast(v); }} />
          )}
        </>
      ) : null}

      {pillar ? (
        <Bot delay={i++}>
          <b>{pillar.name}</b>, {p.read.chart.ilgan.gloss}. {pillar.nick}.
          {star ? <><br /><b>{star.name}</b>: {star.v}</> : null}
          {lack ? <><br /><b>{lack.name}</b>: {lack.v}</> : null}
          {decade ? <><br /><span className="kc-sub">지금 지나는 십 년</span> {decade.v}</> : null}
        </Bot>
      ) : null}

      <Bot delay={i++} face={p.bird}>
        <span className="kc-q">{p.answer.q}</span>
        <span className={`kc-a kc-a--${p.band}`}>{p.answer[p.band].label}</span>
        {p.answer[p.band].line}
        <span className="kc-why">
          <b>근거</b> 오늘은 {meet.pillar} 날, {GROUP_WHY[p.read.todayGroup]}. {todayIntroOf(p.concernKey, p.read.todayGroup).do}
          <br />오늘 {p.concernLabel} 점수 {p.score}점{p.delta ? `, 어제보다 ${Math.abs(p.delta)}점 ${p.delta > 0 ? '올라갔어요' : '내려갔어요'}` : ''}.
        </span>
      </Bot>

      <Bot delay={i++}>
        <span className="kc-k">해볼 것</span> {p.read.todayDecision.do.action}<br />
        <span className="kc-k">참을 것</span> {p.read.todayDecision.dont.action}
        {p.goods ? <><br /><span className="kc-k">곁에 둘 것</span> {p.goods.color} 소품, {p.goods.direction} 자리</> : null}
      </Bot>

      {month || p.days.good.length ? (
        <Bot delay={i++}>
          {month ? <>{month.v}<br /></> : null}
          {p.days.good.length === 2 ? (
            <>{p.concernLabel} 쪽으로 움직이기 좋은 날은 <b>{withJosa(dayLabel(p.days.good[0]), '과와')} {dayLabel(p.days.good[1])}</b>.{p.days.bad ? <> {withJosa(dayLabel(p.days.bad), '은는')} 피하세요.</> : null}</>
          ) : null}
        </Bot>
      ) : null}

      {thisYear && nextYear ? (
        <Bot delay={i++}>
          {nextYear.label} {p.concernLabel} 점수는 {nextYear.score}점,{' '}
          {nextYear.score > thisYear.score + 2 ? `올해(${thisYear.score}점)보다 올라가요.` : nextYear.score < thisYear.score - 2 ? `올해(${thisYear.score}점)보다 내려가요. 올해 안에 끝낼 일은 올해 끝내세요.` : `올해(${thisYear.score}점)와 비슷하게 가요.`}
        </Bot>
      ) : null}

      <Bot delay={i++} face={KKACHI.love}>그래서 오늘은 어느 쪽으로 할 거예요?</Bot>
      {plan ? (
        <>
          <Me text={plan} />
          <Bot delay={i++}>알겠어요. 내일 쪽지에서 어떻게 됐는지 물어볼게요.</Bot>
        </>
      ) : (
        <Pick options={[p.answer.ends[1], p.answer.ends[0]]} onPick={(v) => { saveTalk(`plan:${p.dateKey}`, v); setPlan(v); }} />
      )}
    </section>
  );
}
