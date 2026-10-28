import type { TodayDecision } from '../types/fortune.ts';
import { Sentences } from './Sentences.tsx';
import type { ScoreWhy } from '../lib/scoreWhy.ts';
import { Icon } from './Icon.tsx';
import { Art, type ArtName } from './Art.tsx';

/** how: 이 아이템을 오늘 어떻게 쓰는지 한 줄. '연회색' 만 있으면 그래서 뭘 하라는 건지 모른다(사장님 2026-10-28) */
export type Tile = { k: string; v: string; swatch?: string; art?: ArtName; how?: string };

type Props = {
  decision: TodayDecision;
  /** 맨 위 점수가 왜 그 점수인지. 오늘 풀이 카드 안에 이어 붙인다 */
  scoreWhy?: ScoreWhy;
  /** 오늘 날짜. '10월 12일 월요일' */
  date?: string;
  /** 할 것과 미룰 것 목록 위에 붙는 '왜 오늘 이게 맞는지' 두세 줄 */
  intro?: { do: string; dont: string };
  /** 할 것 아래 '오늘 곁에 두면 좋은 것'(빛깔, 음식, 음악, 친구 등)과 미룰 것 아래 '오늘 멀리하면 좋은 것' */
  goods?: { tiles: Tile[]; why: string };
  avoids?: { tiles: Tile[]; why: string };
  /** 오늘 해보면 좋은 것 중 체크한 줄(번호). onToggle 이 있으면 줄마다 체크 칸을 단다 */
  checked?: number[];
  onToggle?: (i: number) => void;
  /** 판정 한 줄을 맨 위 점수 밑에 이미 띄웠으면 여기서는 풀이만 */
  headInHero?: boolean;
};

type Item = { action: string; why: string };

// 결과 맨 위 카드들. 오늘 풀이, 점수 이유, 오늘 해보면 좋은 것, 오늘은 미뤄두면 좋은 것.
//
// 할 것과 미룰 것은 다섯 개씩, 모두 오늘 사주에서 나온다(오늘 십신, 같은 무리의 짝,
// 오늘 지지 속 글자들의 십신). 목록 위에는 왜 오늘 이게 맞는지 두세 줄, 목록 아래에는
// 바로 실천할 수 있게 빛깔, 음식, 음악, 친구를 붙인다(사장님 2026-10-12).
export function TodayDecisionCard({ decision, scoreWhy, date, intro, goods, avoids, checked = [], onToggle, headInHero = false }: Props) {
  // 결론 줄이 두 문장일 수 있다. 첫 문장만 크게, 나머지는 아래 설명 앞에 붙인다.
  const [head, ...rest] = decision.overall.headline.split(/(?<=[.!?])\s+/);
  const summary = [...rest, decision.overall.summary].join(' ');
  const dos: Item[] = [decision.do, ...(decision.more?.dos ?? [])];
  const donts: Item[] = [decision.dont, ...(decision.more?.donts ?? [])];
  return (
    <section className="tdc" aria-label="오늘 결론">
      {/* 오늘 풀이와 점수 이유를 한 장에. 토스 앱처럼 위에서 아래로: 날짜 → 큰 결론 → 설명 →
          점수가 어떻게 나왔는지(막대) → 사주를 어디서 봤는지(항목) → 마음 한 줄.
          두 장으로 나눠 두니 같은 얘기를 두 번 읽는 느낌이었다(사장님 2026-10-12). */}
      <div className="sec-card tdc__overall" id="rn-sec-today">
        <div className="tdc__top">
          <p className="cat4__head">{headInHero ? '오늘의 운세 풀이' : '오늘의 운세'}</p>
          {date ? <span className="tdc__date">{date}</span> : null}
        </div>
        {headInHero ? null : <p className="tdc__headline">{head}</p>}
        <Sentences className="tdc__summary" text={summary} />
        {/* 큰 점수 → 날짜 붙은 막대 → 한두 줄 풀이 → 해볼 것 상자. 사실은 숫자와 막대로 보여주고
            글은 줄인다(글만 많다는 사장님 말, 2026-10-12). */}
        {scoreWhy ? (
          <details className="rn-fold">
          <summary className="rn-fold__k">점수 근거 보기</summary>
          <div className="tdc__score">
            {scoreWhy.luck ? (
              <>
                <p className="tdc__score-k">{scoreWhy.luck.title}</p>
                <p className="tdc__big">
                  <strong className="num">{scoreWhy.luck.score}</strong>점
                  <span className={`tdc__pill tdc__pill--${scoreWhy.luck.band}`}>{scoreWhy.luck.label}</span>
                </p>
                <p className="tdc__lead">{scoreWhy.luck.head}</p>
              </>
            ) : (
              <p className="tdc__score-k">{scoreWhy.head}</p>
            )}
            {scoreWhy.parts?.length ? (
              <ul className="tdc__parts">
                {scoreWhy.parts.map((p) => (
                  <li key={p.k} className={`tdc__part tdc__part--${p.band}`}>
                    <span className="tdc__part-k">
                      {p.k}
                      {p.sub && p.sub !== p.k ? <i className="tdc__part-sub">{p.sub}</i> : null}
                    </span>
                    <span className="tdc__part-bar" aria-hidden>
                      <i style={{ width: `${Math.max(0, Math.min(100, p.score))}%` }} />
                    </span>
                    <span className="tdc__part-v num">{p.score}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <Sentences className="tdc__body tdc__parts-why" text={scoreWhy.text} />
            {scoreWhy.luck ? <Tip text={scoreWhy.luck.act} /> : null}
          </div>
          {scoreWhy.rows?.length ? (
            <ul className="tdc__rows">
              {scoreWhy.rows.map((r) => <WhyRow key={r.k} r={r} />)}
            </ul>
          ) : null}
          </details>
        ) : null}
        {scoreWhy?.rows?.length ? null : decision.basis ? (
          <p className="tdc__basis">{decision.basis}</p>
        ) : null}
        {decision.feeling ? (
          <div className="tdc__mind">
            <p className="tdc__feeling">{decision.feeling}</p>
          </div>
        ) : null}
      </div>
      <div className="sec-card tdc__act tdc__act--do" id="rn-sec-do">
        <p className="cat4__head">오늘 할 일</p>
        {intro ? <Sentences className="tdc__body tdc__intro" text={dropSo(intro.do)} /> : null}
        <ol className="decide__list decide__list--do">
          {dos.map((d, i) => (
            <li key={d.action} className={['decide__row', onToggle && 'rn-row', checked.includes(i) && 'rn-row--done'].filter(Boolean).join(' ')}>
              {onToggle ? (
                <button
                  type="button"
                  className={checked.includes(i) ? 'rn-check rn-check--on' : 'rn-check'}
                  aria-pressed={checked.includes(i)}
                  aria-label={d.action}
                  onClick={() => onToggle(i)}
                >
                  {checked.includes(i) ? <Icon name="check" size={16} /> : null}
                </button>
              ) : (
                <span className="decide__no num">{i + 1}</span>
              )}
              <span className="decide__body">
                <p className="tdc__act-v">{d.action}</p>
                <Sentences className="tdc__act-why" text={d.why} />
              </span>
            </li>
          ))}
        </ol>
        {onToggle ? <p className="rn-check-hint">{checked.length ? `${dos.length}개 중 ${checked.length}개 했어요` : '한 일을 누르면 체크돼요'}</p> : null}
        {goods ? <Tiles title="행운 아이템" tiles={goods.tiles} why={goods.why} /> : null}
      </div>
      <div className="sec-card tdc__act tdc__act--dont">
        <p className="cat4__head">오늘 미룰 일</p>
        {intro ? <Sentences className="tdc__body tdc__intro" text={dropSo(intro.dont)} /> : null}
        <ul className="decide__list decide__list--dont">
          {donts.map((d) => (
            <li key={d.action} className="decide__row">
              <span className="decide__x" aria-hidden />
              <span className="decide__body">
                <p className="tdc__act-v">{d.action}</p>
                <Sentences className="tdc__act-why" text={d.why} />
              </span>
            </li>
          ))}
        </ul>
        {avoids ? <Tiles title="피하면 좋은 것" tiles={avoids.tiles} why={avoids.why} /> : null}
        {decision.note ? <Sentences className="tdc__note" text={decision.note} /> : null}
      </div>
    </section>
  );
}

const TILE_ART: Record<string, ArtName> = { 색: 'palette', 음식: 'food', 음악: 'music', 시간: 'clock', 방향: 'compass' };

// '그래서 아래 일들은 ~', '그래서 오늘은 ~ 일들이 잘 맞아요' 처럼 목록 제목을 되풀이하는 끝 문장을 뗀다
const dropSo = (t: string) => t.replace(/\s*그래서[^.]*\.$/, '');

function Tiles({ title, tiles, why }: { title: string; tiles: Tile[]; why: string }) {
  return (
    <div className="tdc__tiles">
      <p className="tdc__tiles-k">{title}</p>
      {/* 점신 '오늘의 행운' 목록처럼 한 줄에 하나, 오른쪽에 동그란 그림. */}
      <ul className="rn-luck">
        {tiles.map((t) => (
          <li key={t.k} className="rn-luck__row">
            <span className="rn-luck__txt">
              <span className="rn-luck__k">{t.k}</span>
              <strong className="rn-luck__v">{t.v}</strong>
              {t.how ? <span className="rn-luck__how">{t.how}</span> : null}
            </span>
            <span className="rn-luck__thumb" style={t.swatch ? { background: t.swatch } : undefined} aria-hidden>
              {t.swatch ? null : <Art name={t.art ?? TILE_ART[t.k] ?? 'sparkles'} size={34} />}
            </span>
          </li>
        ))}
      </ul>
      <Sentences className="tdc__tiles-why" text={why} />
    </div>
  );
}

function WhyRow({ r }: { r: NonNullable<ScoreWhy['rows']>[number] }) {
  return (
    <li className="tdc__row">
      <div className="tdc__row-top">
        <span className="tdc__row-icon" aria-hidden><Icon name={r.icon} size={20} /></span>
        <span className="tdc__row-name">
          <span className="tdc__row-k">{r.k}</span>
          <span className="tdc__row-sub">{r.sub}</span>
        </span>
      </div>
      <p className="tdc__lead">{r.head}</p>
      {r.tag ? (
        <p className="tdc__tag">
          <span className="tdc__tag-k">{r.tag.k}</span>
          {r.tag.v}
        </p>
      ) : null}
      {r.chips?.length ? (
        <ul className="tdc__chips">
          {r.chips.map((c) => (
            <li key={c.t} className={`tdc__chip${c.mark ? ' tdc__chip--on' : ''}`}>
              <strong>{c.t}</strong>
              <span>{c.v}</span>
              {c.mark ? <em>{c.mark}</em> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <Sentences className="tdc__body" text={r.body} />
      {r.act ? <Tip text={r.act} /> : null}
    </li>
  );
}

// 오늘 해볼 행동 하나. 글 사이에 묻히지 않게 상자에 담는다.
function Tip({ text }: { text: string }) {
  return (
    <p className="tdc__tip">
      <span className="tdc__tip-icon" aria-hidden><Icon name="bulb" size={18} /></span>
      <span>{text}</span>
    </p>
  );
}
