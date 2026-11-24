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
import { KKACHI_CLOSE } from '../data/kkachiClose.ts';
import { splitSentences } from '../lib/sentences.ts';

// 까치랑 정한 날의 기록. 다음 날 결과까지 붙는다. '기억하고 있어요' 에 쓴다
type LogRow = { d: string; plan: string; how?: string };
const readLog = (): LogRow[] => { try { return JSON.parse(loadTalk('log') ?? '[]') as LogRow[]; } catch { return []; } };
const writeLog = (rows: LogRow[]) => saveTalk('log', JSON.stringify(rows.slice(-60)));
const weekAgo = (key: string) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() - 6); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// 오늘 일진이 내 일간에게 무엇인지, 쉬운 말로. '오늘의 운세' 첫 문장이다(11-24 사장님 본보기)
const GROUP_PLAIN: Record<GodGroup, string> = {
  // COPY_GUIDE_v6 5장: 용어 대신 일상에서의 뜻으로
  self: '오늘은 내 생각을 분명히 말하고 주도적으로 움직이기 좋은 날이에요.',
  output: '오늘은 내 생각과 재능을 밖으로 표현하기 좋은 날이에요.',
  wealth: '오늘은 재물운이 따르고 실속을 챙기기 좋은 날이에요.',
  authority: '오늘은 맡은 일에 책임이 늘어나거나 중요한 역할을 맡게 될 수 있어요.',
  support: '오늘은 주변의 도움과 조언을 받기 좋은 날이에요.',
};
const LUCK_NAME: Record<ConcernKey, string> = { love: '연애운', work: '직장운', money: '금전운', people: '대인운', health: '건강운', mind: '마음운' };
const DAY_TITLE: Record<ConcernKey, string> = {
  love: '마음을 전하기 좋은 날',
  work: '이직 준비에 좋은 날',
  money: '금전 결정에 좋은 날',
  people: '사람을 만나기 좋은 날',
  health: '운동하기 좋은 날',
  mind: '중요한 결정을 내리기 좋은 날',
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

// 문장마다 줄을 바꾼다
function Lines({ text }: { text: string }) {
  return <>{splitSentences(text).map((l) => <span key={l} className="kc-s">{l}</span>)}</>;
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
  const [past, setPast] = useState(() => loadTalk('pastHit'));
  const [plan, setPlan] = useState(() => loadTalk(`plan:${p.dateKey}`));
  const [steps, setSteps] = useState<string[]>(() => { try { return JSON.parse(loadTalk(`steps:${p.dateKey}`) ?? '[]') as string[]; } catch { return []; } });
  const yPlan = loadTalk(`plan:${p.yesterdayKey}`);
  const [yHow, setYHow] = useState(() => loadTalk(`how:${p.yesterdayKey}`));
  // 내 이야기: '답|날짜' 로 둔다. 오늘 전에 답한 것만 기억 목록에 꺼낸다
  // 고른 상황과 겹치거나 맞지 않는 질문은 뺀다(사장님 11-24: 선택해 놓고 또 묻지 말 것)
  const opt = p.read.optionKey ?? '';
  const asks = KKACHI_ASK[p.concernKey].filter((a) => !a.skip?.includes(opt));
  const [todayQ, setTodayQ] = useState(() => loadTalk(`todayQ:${p.dateKey}`));
  const [answers, setAnswers] = useState(() => Object.fromEntries(asks.map((a) => [a.id, loadTalk(`ask:${p.concernKey}:${a.id}`)])));
  const known = asks.filter((a) => answers[a.id] && answers[a.id]!.split('|')[1] < p.dateKey);
  const askedToday = asks.find((a) => answers[a.id]?.split('|')[1] === p.dateKey);
  const nextAsk = asks.find((a) => !answers[a.id]);
  const log = readLog().filter((r) => r.d < p.dateKey);
  const pastAskedToday = loadTalk('pastHitDate') === p.dateKey;
  // 과거 맞히기와 일주 이름표는 처음 만난 날만 길게 한다. 다음 날부터는 '기억하고 있어요' 한 줄
  const firstDay = !log.length && (!past || pastAskedToday);
  const month = p.read.now.rows.find((r) => r.k === '이번 달' || r.k === '이번 달 운세');
  const [thisYear, nextYear] = p.read.years;
  const pillar = p.read.chart.dayPillar;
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

  const luckName = LUCK_NAME[p.concernKey];
  const close = KKACHI_CLOSE[p.concernKey]?.[p.read.optionKey ?? ''] ?? null;
  // 저장은 '버튼|다음 날 받는 말'. 예전 값(버튼만)도 읽는다
  const didOf = (v: string) => v.split('|')[1] ?? `${v} 쪽으로`;
  const btnOf = (v: string) => v.split('|')[0];

  // 채팅으로 쪽지를 안내한다(사장님 11-24: 채팅으로 먼저 쪽지를 안내하고, 물어보면서 얘기하고,
  // 어느 선에서 끊고 나머지는 내일 보자). 사용자는 버튼으로 묻고 까치는 한두 줄로 답한다.
  const [head, ...rest] = splitSentences(pick.line);
  const intro = `${GROUP_PLAIN[p.read.todayGroup]} 특히 ${todayIntroOf(p.concernKey, p.read.todayGroup).do.replace(/^오늘은\s*/, '')}`;
  const dec = p.read.todayDecision;
  const bandWord = p.band === 'good' ? '좋은 편이에요' : p.band === 'ok' ? '무난한 편이에요' : '조금 약한 편이에요';
  const turns: { k: string; btn: string; say: ReactNode }[][] = [
    [
      { k: 'why', btn: '왜 그래?', say: <Lines text={intro} /> },
      { k: 'what', btn: '그럼 오늘 뭐 해?', say: <>{rest.length ? <Lines text={rest.join(' ')} /> : null}<span className="kc-s"><span className="kc-k">하면 좋은 것</span> {dec.do.action}</span></> },
    ],
    [
      { k: 'score', btn: '오늘 운은 몇 점이야?', say: <><span className="kc-s">오늘 {luckName}은 <b>{p.score}점</b>으로 {bandWord}.</span>{p.delta ? <span className="kc-s">어제보다 {Math.abs(p.delta)}점 {p.delta > 0 ? '올랐어요' : '내려갔어요'}.</span> : null}</> },
      { k: 'care', btn: '조심할 건 없어?', say: <><span className="kc-s"><span className="kc-k">주의할 것</span> {dec.dont.action}</span>{p.goods ? <span className="kc-s"><span className="kc-k">행운의 아이템</span> {p.goods.color} 소품, {p.goods.direction === '가운데' ? '가운데 자리' : `${p.goods.direction} 방향의 자리`}</span> : null}</> },
    ],
    [
      { k: 'month', btn: '이번 달은 어때?', say: <>{month ? <Lines text={month.v} /> : null}{p.days.good.length === 2 ? <span className="kc-s"><span className="kc-k">{DAY_TITLE[p.concernKey]}</span> {dayLabel(p.days.good[0])}, {dayLabel(p.days.good[1])}{p.days.bad ? ` (피하면 좋은 날 ${dayLabel(p.days.bad)})` : ''}</span> : null}</> },
    ],
  ];

  bot(<>{p.name ? `${p.name}님, ` : ''}오늘 쪽지 열어 볼게요.</>, p.bird);
  bot(<>오늘 쪽지에 적힌 질문이에요.<br /><b>{p.answer.q.replace(/까\?$/, '까요?')}</b></>);
  bot(<Lines text={head} />, KKACHI.base);
  for (const g of turns) {
    for (const t of g.filter((x) => steps.includes(x.k)).sort((a, b) => steps.indexOf(a.k) - steps.indexOf(b.k))) { me(t.btn); bot(t.say); }
    const left = g.filter((x) => !steps.includes(x.k));
    if (left.length) ask(left.map((x) => x.btn), (v) => {
      const nx = [...steps, g.find((x) => x.btn === v)!.k];
      saveTalk(`steps:${p.dateKey}`, JSON.stringify(nx));
      setSteps(nx);
    });
  }

  // 기억한 내 이야기 하나를 오늘 운과 엮는다. 여럿이면 날마다 돌아가며 하나
  if (known.length) {
    const f = known[Number(p.dateKey.slice(8)) % known.length];
    const line = FACT_LINE[p.concernKey]?.[f.id]?.[answers[f.id]!.split('|')[0]]?.[p.band];
    if (line) bot(<Lines text={line} />, KKACHI.base);
  }

  // 7일 출석 선물
  if (p.week) {
    const thisWeek = readLog().filter((r) => r.d >= weekAgo(p.dateKey));
    bot(<>
      <span className="kc-s">7일 출석을 채운 선물로 이번 주를 정리해 드릴게요.</span>
      <span className="kc-s"><span className="kc-k">까치와 정한 날</span> {thisWeek.length}번, 잘 됐다고 한 날 {thisWeek.filter((r) => r.how === '잘 됐어').length}번</span>
      {p.week.best ? <span className="kc-s"><span className="kc-k">가장 좋았던 날</span> {dayLabel(p.week.best.date)}({p.week.best.score}점)</span> : null}
      {p.week.next.length === 2 ? <span className="kc-s"><span className="kc-k">다음 주 좋은 날</span> {dayLabel(p.week.next[0])}, {dayLabel(p.week.next[1])}</span> : null}
    </>, KKACHI.happy);
  }

  // 쪽지 내용을 먼저 다 보여 주고, 묻는 건 그다음에 한다(사장님 11-24: 쪽지를 뽑았는데 질문부터 나오면 말이 안 된다)
  if (yPlan) {
    bot(<>어제 {didOf(yPlan)} 했죠. 해 보니 어땠어요?</>, KKACHI.base);
    if (yHow) {
      me(yHow);
      bot(yHow === '잘 됐어'
        ? (p.band === 'hard' ? `잘하셨어요. 다만 오늘은 ${luckName}이 ${p.score}점으로 조금 약한 날이라, 어제처럼 밀고 나가기보다 오늘은 한 박자 쉬어 가는 게 좋아요.` : `잘하셨어요. 오늘도 ${luckName}이 ${p.score}점이라 어제 하던 걸 그대로 이어 가 보세요.`)
        : (p.band === 'good' ? `괜찮아요. 오늘은 ${luckName}이 ${p.score}점으로 어제보다 나은 날이라, 같은 일을 한 번 더 해 보기 좋아요.` : `하루 만에 결과가 나오는 일은 아니에요. 오늘은 위에 적은 주의할 것부터 피해 가면서 천천히 다시 해 보세요.`));
    } else ask(['잘 됐어', '별로였어'], (v) => { saveTalk(`how:${p.yesterdayKey}`, v); writeLog(readLog().map((r) => (r.d === p.yesterdayKey ? { ...r, how: v } : r))); setYHow(v); });
  }

  const yearTalk = thisYear && nextYear
    ? `${nextYear.label} ${luckName}은 ${nextYear.score}점으로, ${nextYear.score > thisYear.score + 2 ? `올해 ${thisYear.score}점보다 높아져요. 올해 미뤄 둔 계획은 내년에 시작해도 늦지 않아요.` : nextYear.score < thisYear.score - 2 ? `올해 ${thisYear.score}점보다 조금 낮아져요. 올해 안에 마무리할 수 있는 일은 가급적 내년으로 미루지 않는 게 좋아요.` : `올해 ${thisYear.score}점과 비슷해요. 지금 세운 계획을 꾸준히 이어 가는 게 좋아요.`}`
    : '';
  if (yPlan && yHow && yearTalk) bot(<><span className="kc-s">어제 내일 이어서 하자고 한 이야기예요.</span><Lines text={yearTalk} /></>, KKACHI.base);


  if (firstDay && p.clash && p.clash.past.length) {
    bot(<>사주를 보다 보니 하나 맞혀 볼 수 있을 것 같아요.<br />{p.clash.past.join('년이나 ')}년에 이사나 이직, 이별처럼 삶의 자리가 크게 바뀐 일이 있었죠?</>);
    if (past) {
      me(past);
      bot(<Lines text={past === '맞아'
        ? `역시 그렇군요. 그 두 해에는 내 사주와 정면으로 부딪히는 글자가 들어와서 이사나 이직 같은 큰 변화가 생기기 쉬워요. 이런 해가 다시 돌아오는 건 ${p.clash.next}년이에요.`
        : `그렇다면 그해에는 겉으로 드러난 변화보다 마음속 결심이 크게 바뀌었을 수 있어요. 같은 글자가 다시 들어오는 해는 ${p.clash.next}년이에요.`} />);
    } else ask(['맞아', '아니'], (v) => { saveTalk('pastHit', v); saveTalk('pastHitDate', p.dateKey); setPast(v); });
  }

  // 하루에 하나씩 나에 대해 묻는다. 과거 맞히기를 한 날은 건너뛴다(질문이 몰리면 귀찮다)
  const pastDone = !p.clash?.past.length || (!!past && !pastAskedToday);
  const today = askedToday ?? (pastDone ? nextAsk : undefined);
  if (today) {
    bot(<>하나만 여쭤볼게요.<br /><b>{today.q}</b></>, KKACHI.base);
    if (answers[today.id]) {
      me(answers[today.id]!.split('|')[0]);
      // 다음 날 '~라고 하셨죠' 로 쓰는 한마디에서 앞 문장만 빼면 오늘 바로 해 줄 조언이 된다
      const said = answers[today.id]!.split('|')[0];
      const tip = FACT_LINE[p.concernKey]?.[today.id]?.[said]?.[p.band];
      bot(<Lines text={tip ? `그렇군요. ${tip.replace(/^[^.]*하셨죠\.\s*/, '')}` : '그렇군요. 기억해 둘게요.'} />);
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
    const pool = [...(KKACHI_TODAY[p.concernKey] ?? []), ...(KKACHI_TODAY_G[p.concernKey] ?? [])].filter((q) => !q.skip?.includes(opt));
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
    bot(<>{p.name ? `${p.name}님은 ` : ''}{pillar.name}예요. {withJosa(p.read.chart.ilgan.gloss, '을를')} 닮아 {pillar.nick}이에요.</>, KKACHI.base);
  }

  const closeQ = close?.q ?? `오늘은 ${p.answer.ends[1]} 쪽으로 해 볼까요, 아니면 ${p.answer.ends[0]} 쪽으로 갈까요?`;
  const closeOpts = close ? close.opts : [{ btn: p.answer.ends[1], did: `${p.answer.ends[1]} 쪽으로`, then: '' }, { btn: p.answer.ends[0], did: `${p.answer.ends[0]} 쪽으로`, then: '' }];
  bot(closeQ, KKACHI.love);
  if (plan) {
    me(btnOf(plan));
    const k = closeOpts.findIndex((o) => o.btn === btnOf(plan));
    const then = (closeOpts[k]?.then ?? '').replace(/^좋아요\.\s*/, '');
    // 고른 쪽이 오늘 운과 맞는지 한마디 붙인다. 0 은 적극적인 쪽, 1 은 조심하는 쪽
    const fit = k === 0
      ? (p.band === 'hard' ? `좋아요. 오늘은 ${luckName}이 ${p.score}점으로 조금 약한 날이라 작게 시작하는 게 좋아요.` : `좋아요. 오늘은 ${luckName}이 ${p.score}점이라 해 볼 만한 날이에요.`)
      : (p.band === 'good' ? `좋아요. 오늘은 ${luckName}이 ${p.score}점으로 좋은 날이라 아쉽지만, 서두르지 않는 것도 괜찮은 선택이에요.` : `좋아요. 오늘 같은 날엔 잘 고르셨어요.`);
    if (then) bot(<Lines text={`${fit} ${then}`} />, KKACHI.happy);
    bot(<Lines text={`오늘은 여기까지 할게요. 해 보고 어땠는지${nextYear ? `, 그리고 ${nextYear.label} ${luckName} 이야기는` : '는'} 내일 쪽지에서 이어서 해요.`} />);
  } else ask(closeOpts.map((o) => o.btn), (v) => {
    const o = closeOpts.find((x) => x.btn === v)!;
    const val = `${o.btn}|${o.did}`;
    saveTalk(`plan:${p.dateKey}`, val);
    writeLog([...readLog().filter((r) => r.d !== p.dateKey), { d: p.dateKey, plan: val }]);
    setPlan(val);
  });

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
