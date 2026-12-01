import { Icon } from './Icon.tsx';
import { Mascot } from '../components/Mascot.tsx';
import { softBreak } from '../lib/softBreak.ts';
import { Sentences } from './Sentences.tsx';
import { Chapter } from './Chapter.tsx';
import { findConcern, type ConcernKey } from '../data/concerns.ts';
import type { DeepRead } from '../lib/deepRead.ts';
import type { TimingRead } from '../lib/timing.ts';

type Props = {
  concernKey: ConcernKey;
  read: DeepRead;
  timing: TimingRead;
  userName: string | null;
  /** 결과 화면 안에 끼울 때는 결론 카드를 조금 작게 쓴다 */
  compact?: boolean;
};

const VERDICT_WORD = { now: '지금', soon: '곧', wait: '아직' } as const;

// 고민에 대한 사주 근거. 오늘 할 일은 결과 맨 위 카드(TodayDecisionCard)가 맡고,
// 여기는 접어 둔 근거만 맡는다.
//
// 오늘의 쪽지를 뽑는 앱이다. 열두 달 표, 올해와 내년, 십 년, 앞으로 기대할 것과
// 조심할 것까지 세웠더니 미래 얘기만 길고 오늘 얘기가 묻혔다(사장님). 미래 칸은 다 뺐다.
export function DeepSections({ concernKey, read, userName, compact = false }: Props) {
  const concern = findConcern(concernKey);
  // 두 기둥이 같은 성향이면 같은 줄이 두 번 나온다. 한 줄로 묶고 기둥 이름을 같이 적는다.
  const traitRows: { trait: string; ks: string[] }[] = [];
  for (const c of read.chart.pillars) {
    const hit = traitRows.find((t) => t.trait === c.trait);
    if (hit) hit.ks.push(c.k);
    else traitRows.push({ trait: c.trait, ks: [c.k] });
  }

  // 오늘 점수(맨 위 점수). 종합 점수와 다르면 어느 쪽인지 밝힌다(11-30: 81점 밑에 '더하면 75점')
  const todayScore = read.score.parts.find((x) => x.k === '오늘')?.score;
  // 두 자리가 오늘과 같은 관계면 같은 문단이 두 번 나왔다(11-30). 자리 이름을 묶어 한 줄로
  const meetRows: { k: string; rel: string; v: string }[] = [];
  for (const r of read.todayMeet.rows) {
    const hit = meetRows.find((x) => x.v === r.v && x.rel === r.rel);
    if (hit) hit.k = `${hit.k.replace(/[과와] 오늘$/, '')}, ${r.k}`;
    else meetRows.push({ k: r.k, rel: r.rel, v: r.v });
  }

  return (
    <>
      {/* 결과 화면 안에서는 맨 위 쪽지 카드가 이미 결론을 말했다. 상담 단독 화면일 때만 세운다. */}
      {compact ? null : (
        <div className={`deep-hero deep-hero--${read.verdict}`}>
          <div className="deep-hero__main">
            <span className="deep-hero__tag">
              <Icon name={concern.icon} size={14} /> {userName ? `${userName}님의 ${concern.label}` : concern.label}
            </span>
            <strong className="deep-hero__head">{softBreak(read.headline, 14)}</strong>
            <span className="deep-hero__sub"><Sentences text={read.sub} /></span>
            <span className="deep-hero__badge">{VERDICT_WORD[read.verdict]}</span>
          </div>
          <span className="deep-hero__art" aria-hidden>
            <Mascot size={72} mood={read.verdict === 'wait' ? 'calm' : 'grin'} />
          </span>
        </div>
      )}

      {/* 여기부터는 답이 아니라 근거다. 더 볼 사람만 연다. */}
      {/* 결과 화면의 접힌 칸(compact) 안에서는 또 접지 않는다. 두 번 눌러야 내용이 보였다(11-30) */}
      <Chapter title="사주 상세 풀이" fold={!compact}>
      {/* 점수가 어디서 나왔는지 — '87점입니다' 하고 끝내면 아무도 안 믿는다. */}
      <div className="sec-card">
        <p className="cat4__head">점수 계산표</p>
        <ul className="why-score">
          <li className="why-score__head" aria-hidden>
            <span>항목</span>
            <span />
            <span>점수</span>
            <span>비율</span>
          </li>
          {read.score.parts.map((p) => (
            <li key={p.k} className={`why-score__row why-score__row--${p.band}`}>
              <span className="why-score__k">
                {p.k === '타고난 성향' ? '타고난 사주' : p.k}
                {p.label === '타고난 사주' ? null : <i className="why-score__label">{p.label}</i>}
              </span>
              <span className="why-score__bar" aria-hidden>
                <i style={{ width: `${Math.max(0, Math.min(100, p.score))}%` }} />
              </span>
              <span className="why-score__v num">{p.score}</span>
              <span className="why-score__w num">{p.weight}%</span>
            </li>
          ))}
        </ul>
        <Sentences
          className="mflow__foot"
          text={`다섯 항목의 점수에 오른쪽 비율을 곱해 더한 종합 점수는 ${read.score.total}점이에요.${todayScore !== undefined && todayScore !== read.score.total ? ` 맨 위에 보이는 ${todayScore}점은 이 가운데 오늘 점수예요.` : ''}`}
        />
      </div>

      {/* 평생 안 바뀌는 자리 — 오늘 어떠냐가 아니라 나는 원래 어떤 사람이냐 */}
      <div className="sec-card">
        <p className="cat4__head">타고난 {concern.shortName} 성향</p>
        <ul className="shape4">
          {read.shape.rows.map((r) => (
            <li key={r.k} className="shape4__row">
              <span className="shape4__k">{r.k}</span>
              <Sentences className="shape4__v" text={r.v} />
            </li>
          ))}
        </ul>
      </div>

      {/* 일주 카드는 결과 화면 '내 사주 한눈에' 로 옮겼다(같은 말이 두 번 나왔다, 점검 2026-11-18) */}

      {/* 명식을 그대로 펼친다. 근거를 안 보여주면 '아무 말이나 하는 앱' 이 된다. */}
      <div className="sec-card">
        <p className="cat4__head">{read.chart.pillars.length < 4 ? '내 사주 여섯 글자' : '내 사주 여덟 글자'}</p>
        {read.chart.pillars.length < 4 ? (
          <Sentences className="mflow__foot" text="태어난 시각을 몰라서 시간 기둥은 빼고 풀었어요." />
        ) : null}
        <ul className="chart8">
          {read.chart.pillars.map((c) => (
            <li key={c.k} className={`chart8__col${c.me ? ' chart8__col--me' : ''}`}>
              <span className="chart8__k">{c.k}</span>
              <span className="chart8__stem">{c.stem}</span>
              <span className="chart8__branch">{c.branch}</span>
            </li>
          ))}
        </ul>
        <ul className="read6 read6--tight">
          {traitRows.map((t) => (
            <li key={t.trait} className="read6__row">
              <span className="read6__k">
                {t.ks.map((k) => <span key={k} className="read6__kk">{k}</span>)}
              </span>
              <span className="read6__v">{t.trait}</span>
            </li>
          ))}
        </ul>
        <ul className="read6 read6--tight">
          <li className="read6__row">
            <span className="read6__k">타고난 성향</span>
            <Sentences className="read6__v" text={read.chart.dayMaster} />
          </li>
          <li className="read6__row">
            <span className="read6__k">타고난 힘의 크기</span>
            <Sentences className="read6__v" text={read.chart.strength} />
          </li>
          <li className="read6__row">
            <span className="read6__k">태어난 계절</span>
            <Sentences className="read6__v" text={read.chart.season} />
          </li>
        </ul>

        <p className="cat4__head cat4__head--sub">나의 오행</p>
        <ul className="elbar">
          {read.chart.elements.map((e) => (
            <li key={e.el} className={`elbar__row${e.mine ? ' elbar__row--me' : ''}`}>
              <span className="elbar__k">{e.el}</span>
              <span className="elbar__bar"><i style={{ width: `${Math.min(100, e.pct * 2)}%` }} /></span>
              <span className="elbar__v num">{e.pct}%</span>
            </li>
          ))}
        </ul>
        <Sentences className="mflow__foot" text="별표가 붙은 줄이 나를 나타내는 오행이에요." />

        <Sentences className="mflow__foot" text={read.chart.gongmang} />

        {read.name ? (
          <>
            <p className="cat4__head cat4__head--sub">이름 풀이</p>
            <ul className="nameel">
              {read.name.letters.map((l, i) => (
                <li key={`${l.ch}${i}`} className="nameel__box">
                  <span className="nameel__ch">{l.ch}</span>
                  <span className="nameel__el">{l.el}</span>
                </li>
              ))}
            </ul>
            <Sentences className="qa qa--sub" text={read.name.verdict} />
            <Sentences className="mflow__foot" text="한글 이름의 소리로 풀었어요. 한자 획수는 따로 보지 않아요." />
          </>
        ) : null}
      </div>

      {/* 오늘 글자와 내 글자가 만나는 자리. 매일 바뀌므로 다시 볼 이유가 된다. */}
      <div className="sec-card">
        <p className="cat4__head">오늘의 일진과 내 사주</p>
        <ul className="read6 read6--tight">
          <li className="read6__row">
            <span className="read6__k">오늘의 컨디션</span>
            <Sentences className="read6__v" text={`${read.todayMeet.step}. ${read.todayMeet.stepLine}`} />
          </li>
          {meetRows.map((r, i) => (
            <li key={`${r.k}${r.rel}${i}`} className="read6__row">
              <span className="read6__k">
                {r.k}
                <i className="read6__at">{r.rel}</i>
              </span>
              <Sentences className="read6__v" text={r.v} />
            </li>
          ))}
        </ul>
        {read.todayMeet.quiet ? <Sentences className="qa qa--sub" text={read.todayMeet.quiet} /> : null}
      </div>
      </Chapter>
    </>
  );
}
