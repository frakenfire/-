import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Mascot, KKACHI } from './Mascot.tsx';
import type { DeepRead } from '../lib/deepRead.ts';
import type { TodayAnswer } from '../data/todayAnswer.ts';
import { dayLabel } from '../lib/kkachiTalk.ts';
import { loadTalk, saveTalk } from '../lib/storage.ts';
import { withJosa } from '../lib/josa.ts';
import { todayIntroOf } from '../data/todayIntro.ts';
import type { ConcernKey } from '../data/concerns.ts';
import type { GodGroup } from '../lib/tenGods.ts';
import { KKACHI_ASK } from '../data/kkachiAsk.ts';
import { FACT_LINE } from '../data/kkachiFacts.ts';
import { ANSWER_ALT } from '../data/todayAnswerAlt.ts';
import { KKACHI_TODAY } from '../data/kkachiToday.ts';
import { KKACHI_TODAY_G } from '../data/kkachiTodayGemini.ts';

// 까치랑 정한 날의 기록. 다음 날 결과까지 붙는다. '기억하고 있어요' 에 쓴다
type LogRow = { d: string; plan: string; how?: string };
const readLog = (): LogRow[] => { try { return JSON.parse(loadTalk('log') ?? '[]') as LogRow[]; } catch { return []; } };
const writeLog = (rows: LogRow[]) => saveTalk('log', JSON.stringify(rows.slice(-60)));
const weekAgo = (key: string) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() - 6); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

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
  /** 7일 출석을 채운 주에만 온다. 출석 선물 '까치의 한 주 정리' */
  week?: { best: { date: string; score: number } | null; next: string[] } | null;
  dateKey: string;
  yesterdayKey: string;
  bird: string;
  /** 마지막 질문에 답하면 부른다. 결과 화면은 그때 아래 내용을 연다 */
  onDone?: () => void;
};

function Bot({ children, face }: { children: ReactNode; face?: string }) {
  return (
    <div className="kc-row">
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
  // 내 이야기: '답|날짜' 로 둔다. 오늘 전에 답한 것만 기억 목록에 꺼낸다
  const asks = KKACHI_ASK[p.concernKey];
  const [todayQ, setTodayQ] = useState(() => loadTalk(`todayQ:${p.dateKey}`));
  const [answers, setAnswers] = useState(() => Object.fromEntries(asks.map((a) => [a.id, loadTalk(`ask:${p.concernKey}:${a.id}`)])));
  const known = asks.filter((a) => answers[a.id] && answers[a.id]!.split('|')[1] < p.dateKey);
  const askedToday = asks.find((a) => answers[a.id]?.split('|')[1] === p.dateKey);
  const nextAsk = asks.find((a) => !answers[a.id]);
  // 기억 목록은 날마다 세 가지씩 돌아가며 보여 준다. 다 늘어놓으면 말풍선이 열 줄이 넘는다
  const rot = Number(p.dateKey.slice(8)) % Math.max(known.length, 1);
  const shownKnown = [...known.slice(rot), ...known.slice(0, rot)].slice(0, 3);
  const log = readLog().filter((r) => r.d < p.dateKey);
  const goodDays = log.filter((r) => r.how === '잘 됐어').length;
  const pastAskedToday = loadTalk('pastHitDate') === p.dateKey;
  // 과거 맞히기와 일주 이름표는 처음 만난 날만 길게 한다. 다음 날부터는 '기억하고 있어요' 한 줄
  const firstDay = !log.length && (!past || pastAskedToday);
  const decade = p.read.now.rows.find((r) => r.k === '지금 지나는 십 년');
  const month = p.read.now.rows.find((r) => r.k === '이번 달');
  const [thisYear, nextYear] = p.read.years;
  const pillar = p.read.chart.dayPillar;
  const star = p.read.chart.dayStars[0];
  const lack = p.read.chart.groups[0];
  const meet = p.read.todayMeet;
  // 오늘의 답은 같은 구간이어도 날마다 다른 벌(원래 1벌 + 4벌). 같은 날엔 같은 답
  const alts = [p.answer[p.band], ...(ANSWER_ALT[p.concernKey]?.[p.read.optionKey ?? '']?.[p.band] ?? [])];
  const seed = [...`${p.dateKey}${p.concernKey}${p.read.optionKey}`].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const pick = alts[seed % alts.length];

  // 말풍선을 차례로 쌓다가, 아직 답하지 않은 질문에서 멈춘다. 답을 눌러야 다음 말이 나온다.
  const items: ReactNode[] = [];
  let stopped = false;
  const bot = (node: ReactNode, face?: string) => { if (!stopped) items.push(<Bot face={face}>{node}</Bot>); };
  const me = (t: string) => { if (!stopped) items.push(<Me text={t} />); };
  const ask = (options: string[], onPick: (v: string) => void) => {
    if (stopped) return;
    items.push(<Pick options={options} onPick={onPick} />);
    stopped = true;
  };

  if (yPlan) {
    bot(<>어제는 {yPlan} 쪽으로 정했죠. 해 보니 어땠어요?</>, KKACHI.base);
    if (yHow) {
      me(yHow);
      bot(yHow === '잘 됐어' ? '잘했어요. 오늘 쪽지는 그다음 걸음이에요.' : '어제 한 번으로 끝난 게 아니에요. 오늘 답을 보고 다시 정해도 늦지 않아요.');
    } else ask(['잘 됐어', '별로였어'], (v) => { saveTalk(`how:${p.yesterdayKey}`, v); writeLog(readLog().map((r) => (r.d === p.yesterdayKey ? { ...r, how: v } : r))); setYHow(v); });
  }

  bot(<>{who}, 오늘 쪽지 물고 왔어요.</>, p.bird);

  // 쌓인 내 이야기. 사주핑 리뷰에서 가장 많이 칭찬받은 게 '내가 말한 걸 기억한다' 였다
  if (!firstDay) {
    bot(<>
      기억하고 있어요.
      {pillar ? <span className="kc-mem"><span className="kc-k">나</span> {pillar.name}, {pillar.nick}</span> : null}
      {past && p.clash ? <span className="kc-mem"><span className="kc-k">판이 바뀐 해</span> {p.clash.past.join('년, ')}년 ({past === '맞아' ? '맞혔어요' : '아니었어요'}), 다음은 {p.clash.next}년</span> : null}
      {shownKnown.map((a) => <span key={a.id} className="kc-mem"><span className="kc-k">{a.k}</span> {answers[a.id]!.split('|')[0]}</span>)}
      {known.length > shownKnown.length ? <span className="kc-mem"><span className="kc-k">그 밖에</span> {known.length - shownKnown.length}가지를 더 기억하고 있어요</span> : null}
      {log.length ? <span className="kc-mem"><span className="kc-k">까치랑 정한 날</span> {log.length}번, 그중 잘 됐다고 한 날 {goodDays}번</span> : null}
    </>);
  }

  if (firstDay && p.clash && p.clash.past.length) {
    bot(<>열기 전에 하나 맞혀 볼게요.<br />{p.clash.past.join('년이나 ')}년, 이사나 이직이나 이별처럼 크게 자리가 바뀐 일이 있었죠?</>);
    if (past) {
      me(past);
      bot(past === '맞아'
        ? `그럴 줄 알았어요. 그해들은 태어난 해와 날의 글자를 정면으로 치는 글자가 돌아온 해라, 판이 한 번씩 뒤집혀요. 다음 차례는 ${p.clash.next}년.`
        : `그럼 그해엔 겉으로 바뀐 것보다 속으로 마음먹은 게 크게 바뀌었을 거예요. 같은 글자가 다시 돌아오는 해는 ${p.clash.next}년.`);
    } else ask(['맞아', '아니'], (v) => { saveTalk('pastHit', v); saveTalk('pastHitDate', p.dateKey); setPast(v); });
  }

  // 하루에 하나씩 나에 대해 묻는다. 과거 맞히기를 한 날은 건너뛴다(질문이 몰리면 귀찮다)
  const pastDone = !p.clash?.past.length || (!!past && !pastAskedToday);
  const today = askedToday ?? (pastDone ? nextAsk : undefined);
  if (today) {
    bot(<>하나만 알려 줄래요? 다음 쪽지부터 이걸 기억하고 볼게요.<br /><b>{today.q}</b></>, KKACHI.base);
    if (answers[today.id]) {
      me(answers[today.id]!.split('|')[0]);
      bot('기억해 둘게요.');
    } else {
      ask(today.options, (v) => {
        const val = `${v}|${p.dateKey}`;
        saveTalk(`ask:${p.concernKey}:${today.id}`, val);
        setAnswers((m) => ({ ...m, [today.id]: val }));
      });
    }
  }

  // 나에 대해 물을 게 다 떨어지면 오늘 질문
  if (!today && pastDone) {
    // 사람이 쓴 질문과 제미나이 초안을 다듬은 질문을 섞는다. 날짜로 돌려서 한 달 가까이 겹치지 않는다
    const pool = [...(KKACHI_TODAY[p.concernKey] ?? []), ...(KKACHI_TODAY_G[p.concernKey] ?? [])];
    const dayNo = Math.floor(Date.parse(`${p.dateKey}T12:00:00Z`) / 86400000);
    const tq = pool.length ? pool[dayNo % pool.length] : null;
    if (tq) {
      bot(tq.q, KKACHI.base);
      if (todayQ) {
        me(todayQ);
        const reply = tq.reply[todayQ]?.[p.band];
        if (reply) bot(reply);
      } else {
        ask(tq.options, (v) => { saveTalk(`todayQ:${p.dateKey}`, v); setTodayQ(v); });
      }
    }
  }

  if (firstDay && pillar) {
    bot(<>
      <b>{pillar.name}</b>, {p.read.chart.ilgan.gloss}. {pillar.nick}.
      {star ? <><br /><b>{star.name}</b>: {star.v}</> : null}
      {lack ? <><br /><b>{lack.name}</b>: {lack.v}</> : null}
      {decade ? <><br /><span className="kc-sub">지금 지나는 십 년</span> {decade.v}</> : null}
    </>);
  }

  bot(<>
    <span className="kc-q">{p.answer.q}</span>
    <span className={`kc-a kc-a--${p.band}`}>{pick.label}</span>
    {pick.line}
    <span className="kc-why">
      <b>근거</b> 오늘은 {meet.pillar} 날, {GROUP_WHY[p.read.todayGroup]}. {todayIntroOf(p.concernKey, p.read.todayGroup).do}
      <br />오늘 {p.concernLabel} 점수 {p.score}점{p.delta ? `, 어제보다 ${Math.abs(p.delta)}점 ${p.delta > 0 ? '올라갔어요' : '내려갔어요'}` : ''}.
    </span>
  </>, p.bird);

  // 기억한 내 이야기 하나를 오늘 구간과 엮는다. 여럿이면 날마다 돌아가며 하나
  if (known.length) {
    const f = known[Number(p.dateKey.slice(8)) % known.length];
    const line = FACT_LINE[p.concernKey]?.[f.id]?.[answers[f.id]!.split('|')[0]]?.[p.band];
    if (line) bot(line, KKACHI.base);
  }

  bot(<>
    <span className="kc-k">해볼 것</span> {p.read.todayDecision.do.action}<br />
    <span className="kc-k">참을 것</span> {p.read.todayDecision.dont.action}
    {p.goods ? <><br /><span className="kc-k">곁에 둘 것</span> {p.goods.color} 소품, {p.goods.direction} 자리</> : null}
  </>);

  if (month || p.days.good.length === 2) {
    bot(<>
      {month ? <>{month.v}<br /></> : null}
      {p.days.good.length === 2 ? (
        <>{p.concernLabel} 쪽으로 움직이기 좋은 날은 <b>{withJosa(dayLabel(p.days.good[0]), '과와')} {dayLabel(p.days.good[1])}</b>.{p.days.bad ? <> {withJosa(dayLabel(p.days.bad), '은는')} 피하세요.</> : null}</>
      ) : null}
    </>);
  }

  if (thisYear && nextYear) {
    bot(<>
      {nextYear.label} {p.concernLabel} 점수는 {nextYear.score}점,{' '}
      {nextYear.score > thisYear.score + 2 ? `올해(${thisYear.score}점)보다 올라가요.` : nextYear.score < thisYear.score - 2 ? `올해(${thisYear.score}점)보다 내려가요. 올해 안에 끝낼 일은 올해 끝내세요.` : `올해(${thisYear.score}점)와 비슷하게 가요.`}
    </>);
  }

  // 7일 출석 선물. 이번 주 기록과 다음 주 좋은 날을 정리해 준다
  if (p.week) {
    const thisWeek = readLog().filter((r) => r.d >= weekAgo(p.dateKey));
    bot(<>
      <b>7일 출석 선물이에요.</b> 까치가 정리한 이번 주.
      <span className="kc-mem"><span className="kc-k">정한 날</span> {thisWeek.length}번, 잘 됐다고 한 날 {thisWeek.filter((r) => r.how === '잘 됐어').length}번</span>
      {p.week.best ? <span className="kc-mem"><span className="kc-k">이번 주 제일 좋았던 날</span> {dayLabel(p.week.best.date)}({p.week.best.score}점)</span> : null}
      {p.week.next.length === 2 ? <span className="kc-mem"><span className="kc-k">다음 주 좋은 날</span> {withJosa(dayLabel(p.week.next[0]), '과와')} {dayLabel(p.week.next[1])}</span> : null}
    </>, KKACHI.happy);
  }

  bot('그래서 오늘은 어느 쪽으로 할 거예요?', KKACHI.love);
  if (plan) {
    me(plan);
    bot('알겠어요. 내일 쪽지에서 어떻게 됐는지 물어볼게요.');
  } else ask([p.answer.ends[1], p.answer.ends[0]], (v) => { saveTalk(`plan:${p.dateKey}`, v); writeLog([...readLog().filter((r) => r.d !== p.dateKey), { d: p.dateKey, plan: v }]); setPlan(v); });

  // 이미 다 답한 날 다시 열면 한 번에 보여 준다. 처음이면 0.7초마다 한 칸씩.
  const doneAtMount = useRef(!stopped);
  const [shown, setShown] = useState(() => (doneAtMount.current ? items.length : 1));
  const total = items.length;
  useEffect(() => {
    if (shown >= total) return;
    const t = window.setTimeout(() => setShown((n) => n + 1), 700);
    return () => window.clearTimeout(t);
  }, [shown, total]);
  const finished = !stopped && shown >= total;
  const { onDone } = p;
  useEffect(() => { if (finished) onDone?.(); }, [finished, onDone]);
  // 새 말풍선이 생기면 그 자리로 내려 준다
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!doneAtMount.current && shown > 1) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [shown]);

  return (
    <section className="kc" aria-label="까치가 전하는 오늘의 쪽지" aria-live="polite">
      {items.slice(0, shown).map((node, k) => <div key={k}>{node}</div>)}
      {shown < total ? (
        <div className="kc-row">
          <span className="kc-face kc-face--blank" />
          <div className="kc-bub kc-typing" aria-label="까치가 쓰는 중"><i /><i /><i /></div>
        </div>
      ) : null}
      <div ref={endRef} className="kc-end" />
    </section>
  );
}
