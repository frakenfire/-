import type { DeepRead } from './deepRead.ts';
import type { Band } from './timing.ts';
import type { IconName } from '../components/Icon.tsx';
import { findConcern, type ConcernKey } from '../data/concerns.ts';
import { withJosa } from './josa.ts';
import { CONCERN_SUB, CONCERN_TODAY, ELEMENT_TODAY, BAND_WORD, LUCK_NAME, LUCK_TODAY, NAME_TODAY, NATAL_TODAY } from '../data/scoreWhyCopy.ts';

/** 항목 아래 작은 칩. 이름 글자(김 · 나무)나 다섯 요소(불 38%) */
export type Chip = { t: string; v: string; mark?: string };

export type ScoreWhy = {
  /** '오늘의 금전운' 큰 점수 덩이 */
  luck?: { title: string; score: number; band: Band; label: string; head: string; act: string };
  head: string;
  /** 점수표 아래 풀이 */
  text: string;
  /** 점수를 이루는 다섯 자리. 막대로 그린다 */
  parts?: { k: string; sub: string; score: number; band: string }[];
  /** 타고난 사주, 다섯 요소, 이름, 고민에서 본 것 */
  rows?: { k: string; sub: string; icon: IconName; head: string; body: string; chips?: Chip[]; tag?: { k: string; v: string }; act?: string }[];
};

// 맨 위 점수가 왜 그 점수인지. 사장님이 붙여 준 본보기(2026-10-12)처럼 덩이마다
// 오늘 무슨 날인지 → 사주에서 본 사실 → 오늘 생기는 장면 → 해볼 행동 하나.
// 글만 많다는 말을 듣고(같은 날) 사실은 글 대신 큰 숫자, 막대, 칩으로 보여주고
// 글은 첫 줄과 장면 한두 줄만 남겼다. 해볼 행동은 따로 상자에 담는다.
export function scoreWhyOf(read: DeepRead, concernKey: ConcernKey, _concernLabel?: string): ScoreWhy {
  const total = read.score.total;
  const head = `점수 풀이 ${total}점`;
  // 타고난 칸은 이름표와 부제가 같은 말이 되므로 부제를 비운다
  const parts = read.score.parts.map((p) => ({ k: p.k, sub: p.k === '타고난 성향' ? '' : p.label, score: p.score, band: p.band }));
  const natal = parts.find((p) => p.k === '타고난 성향');
  const today = parts.find((p) => p.k === '오늘');
  if (!natal || !today) return { head, text: read.scoreLine.split(/(?<=[.])\s+/)[0] };
  const g = read.todayGroup;

  const band = read.todayAsk.band;
  const lb = LUCK_TODAY[concernKey][band];
  const luck = { title: `종합 ${LUCK_NAME[concernKey]}`, score: total, band, label: BAND_WORD[band], head: lb.head, act: lb.act };

  const top = parts.reduce((a, b) => (b.score > a.score ? b : a));
  const low = parts.reduce((a, b) => (b.score < a.score ? b : a));
  const order = (k: string) => parts.findIndex((p) => p.k === k);
  // 점수가 점수를 채운다는 식의 사물 주어를 쓰지 않는다(COPY_STUDY_v7 ④)
  const text = [
    `${top.k} 점수가 ${top.score}점으로 가장 높고, ${low.k} 점수가 ${low.score}점으로 가장 낮아요.`,
    top.k === '오늘'
      ? '미뤄 둔 일이 있다면 다른 날보다 오늘 시작하는 편이 좋아요.'
      : order(top.k) > order(low.k)
        ? `${low.k} 점수는 아쉽지만 ${withJosa(SPAN_OF[top.k] ?? top.k, '은는')} 한결 수월하게 보낼 수 있어요.`
        : `${withJosa(top.k, '이가')} 든든한 편이라 ${low.k} 점수가 낮아도 크게 흔들리지 않고 지낼 수 있어요.`,
  ].join(' ');

  const rows: NonNullable<ScoreWhy['rows']> = [];
  const dp = read.chart.dayPillar;
  const nt = NATAL_TODAY[g];
  rows.push({
    k: '타고난 성향',
    sub: '오늘 드러나는 모습',
    icon: 'star',
    head: nt.head,
    tag: dp ? { k: dp.name, v: dp.nick } : undefined,
    body: [read.chart.strength.split(/(?<=[.])\s+/)[0], nt.turn].join(' '),
    act: nt.act,
  });
  const el = elementRow(read, concernKey);
  if (el) rows.push(el);
  const nm = nameRow(read);
  if (nm) rows.push(nm);
  const ct = CONCERN_TODAY[concernKey][g];
  rows.push({ k: `${LUCK_NAME[concernKey]} 풀이`, sub: CONCERN_SUB[concernKey], icon: findConcern(concernKey).icon, head: ct.head, body: ct.scene, act: ct.act });
  return { luck, head, text, parts, rows };
}

// 점수 칸 이름을 '~은 한결 수월하게 보낼 수 있어요' 앞에 넣을 때의 꼴
const SPAN_OF: Record<string, string> = { '지금의 대운': '지금의 대운 동안', 올해: '올해', '이번 달': '이번 달' };

// 나무는 불을, 불은 흙을, 흙은 쇠를, 쇠는 물을, 물은 나무를 돕는다. 누르는 쪽은 CTRL.
const GEN: Record<string, string> = { 나무: '불', 불: '흙', 흙: '쇠', 쇠: '물', 물: '나무' };
const CTRL: Record<string, string> = { 나무: '흙', 흙: '물', 물: '불', 불: '쇠', 쇠: '나무' };
// 오행 관계는 자연 현상으로 말한다(COPY_STUDY_v7 1-4)
const GEN_LINE: Record<string, string> = {
  나무: '나무는 불을 타오르게 하니',
  불: '불은 흙을 따뜻하게 데우니',
  흙: '흙은 쇠를 품어 키우니',
  쇠: '쇠는 물을 맑게 하니',
  물: '물은 나무를 자라게 하니',
};
const CTRL_LINE: Record<string, string> = {
  나무: '나무는 흙의 양분을 빨아들이니',
  흙: '흙은 물길을 막으니',
  물: '물은 불을 꺼뜨리니',
  불: '불은 쇠를 녹이니',
  쇠: '쇠는 나무를 베어 내니',
};

function elementRow(read: DeepRead, concernKey: ConcernKey): NonNullable<ScoreWhy['rows']>[number] | null {
  const els = read.chart.elements;
  if (!els.length) return null;
  const most = els.reduce((a, b) => (b.pct > a.pct ? b : a));
  const least = els.reduce((a, b) => (b.pct < a.pct ? b : a));
  const today = read.chart.todayEl;
  const need = read.chart.usefulEl;
  const lack = need === least.el ? '부족한' : '필요한';
  let head: string;
  let meet: string;
  let help = true;
  if (today === need) {
    head = `${lack} ${need} 기운이 오늘 채워져요.`;
    meet = `오늘은 ${need} 기운이 강한 날이라 평소 아쉬웠던 부분이 한결 든든해져요.`;
  } else if (GEN[today] === need) {
    head = `${lack} ${need} 기운을 오늘 채울 수 있어요.`;
    meet = `오늘은 ${today} 기운이 강한 날이에요. ${GEN_LINE[today]}, ${need} 기운이 ${lack} 나에게 힘이 돼요.`;
  } else if (CTRL[today] === need) {
    help = false;
    head = `${lack} ${need} 기운이 오늘은 약해지기 쉬워요.`;
    meet = `오늘은 ${today} 기운이 강한 날이에요. ${CTRL_LINE[today]}, 평소보다 쉽게 지칠 수 있어요.`;
  } else if (today === most.el) {
    help = false;
    head = `원래 많은 ${today} 기운이 오늘 한 번 더 강해져요.`;
    meet = `${today} 기운이 이미 많은 사주라 오늘은 한쪽으로 치우치기 쉬워요.`;
  } else {
    head = '오늘 들어오는 기운은 내 사주와 크게 부딪히지 않아요.';
    meet = `오늘은 ${today} 기운이 강한 날이에요. ${withJosa(today, '은는')} 내 사주에서 넘치지도 부족하지도 않은 기운이라 하루를 내 속도대로 보내기 편해요.`;
  }
  const t = ELEMENT_TODAY[concernKey][help ? 'help' : 'care'];
  const chips: Chip[] = [...els]
    .sort((a, b) => b.pct - a.pct)
    .map((e) => ({ t: e.el, v: `${e.pct}%`, mark: e.el === today ? '오늘' : e.el === need ? (lack === '부족한' ? '부족' : '필요') : undefined }));
  return { k: '나의 오행', sub: '오늘 들어오는 기운', icon: 'leaf', head, chips, body: [meet, t.link].join(' '), act: t.act };
}

function nameRow(read: DeepRead): NonNullable<ScoreWhy['rows']>[number] | null {
  const nm = read.name;
  if (!nm || !nm.letters.length) return null;
  const need = read.chart.usefulEl;
  const needPct = read.chart.elements.find((e) => e.el === need)?.pct ?? 0;
  const count = new Map<string, number>();
  for (const l of nm.letters) count.set(l.el, (count.get(l.el) ?? 0) + 1);
  const lead = [...count.entries()].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const chips: Chip[] = nm.letters.map((l) => ({ t: l.ch, v: l.el, mark: l.el === need ? '보완' : undefined }));
  // '이름은 ~이름이에요' 처럼 주어와 술어를 겹치지 않는다(COPY_STUDY_v7 ⑤)
  const head = nm.fills
    ? nm.flow.startsWith('소리가 앞에서 뒤로 순하게')
      ? `이름에 ${need} 기운이 담겨 있어서 사주에 부족한 부분을 자연스럽게 보완해 줘요.`
      : `이름에 ${need} 기운이 담겨 있어서 사주에 부족한 부분을 조금 보완해 줘요.`
    : `이름에는 사주에 필요한 ${need} 기운이 담겨 있지 않아요.`;
  const fact = nm.fills
    ? needPct === 0
      ? `타고난 사주에는 ${need} 기운이 없어요.`
      : `타고난 사주에서는 ${need} 기운이 ${needPct}%${needPct === Math.min(...read.chart.elements.map((e) => e.pct)) ? '로 적은 편이에요' : '예요'}.`
    : `이름 소리에는 ${lead} 기운이 가장 많아요.`;
  return { k: '이름 풀이', sub: '이름과 사주의 궁합', icon: 'sparkle', head, chips, body: [fact, NAME_TODAY[read.todayGroup]].join(' ') };
}
