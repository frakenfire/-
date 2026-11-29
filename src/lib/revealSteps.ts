import type { DeepRead } from './deepRead.ts';
import type { ScorePart } from './concernScore.ts';
import { withJosa } from './josa.ts';

// 쪽지를 고른 뒤 결과가 뜨기 전, '내 사주를 실제로 보고 있다' 는 걸 보여주는 단계.
//
// 전에는 '오늘의 쪽지를 준비하고 있어요 → 오늘의 운세를 살펴보고 있어요' 였다.
// 누구에게나 같은 말이라, 기다리는 동안 '아무 데나 나오는 운세' 로 읽혔다.
// 이제는 그 사람의 여덟 글자, 나를 뜻하는 글자, 고른 고민을 보는 자리,
// 대어 볼 시기를 실제 계산값 그대로 한 줄씩 짚는다. 지어낸 말은 없다 -
// 화면에 뜨는 글자는 전부 결과 화면 근거 칸에 그대로 다시 나온다.

export type RevealStep = {
  /** 지금 하는 일 */
  title: string;
  /** 그 단계에서 실제로 확인한 것 한 줄 */
  detail?: string;
  /** 글자 칸 — 여덟 글자나 시기 이름 */
  chips?: { k: string; v: string; me?: boolean }[];
};

type Input = {
  name: string | null;
  concernLabel: string;
  read: DeepRead;
};

function firstSentence(s: string): string {
  const i = s.indexOf('요.');
  return i > 0 ? s.slice(0, i + 2) : s;
}

const SHORT_K: Record<string, string> = {
  '태어난 해': '해',
  '태어난 달': '달',
  '태어난 날': '날',
  '태어난 시각': '시',
};

// '타고난 자리' 는 첫 칸에서 이미 보여줬다. 나머지 시기만 칩으로.
function timeChips(parts: ScorePart[]) {
  return parts
    .filter((p) => p.k !== '타고난 자리')
    .map((p) => ({ k: p.k.replace('지금 지나는 ', ''), v: p.label }));
}

export function buildRevealSteps({ name, concernLabel, read }: Input): RevealStep[] {
  const who = name ? `${name}님` : '내';
  const pillars = read.chart.pillars;
  const hasHour = pillars.some((p) => p.k === '태어난 시각');
  return [
    {
      title: `${who} 사주 ${hasHour ? '여덟' : '여섯'} 글자를 세웠어요`,
      detail: hasHour ? '태어난 해·달·날·시각을 절기 기준으로 나눴어요.' : '태어난 시각을 몰라 해·달·날 여섯 글자로 봐요.',
      chips: pillars.map((p) => ({ k: SHORT_K[p.k] ?? p.k, v: `${p.stem}${p.branch}`, me: p.me })),
    },
    {
      title: '나를 뜻하는 글자를 찾았어요',
      detail: firstSentence(read.chart.dayMaster),
    },
    {
      title: `${withJosa(concernLabel, '을를')} 볼 자리를 짚었어요`,
      detail: read.chart.focus,
    },
    {
      title: '시기를 차례로 대어 보고 있어요',
      detail: '지금 지나는 십 년, 올해, 이번 달, 오늘을 내 사주와 맞춰봐요.',
      chips: timeChips(read.score.parts),
    },
    {
      title: `${who} ${concernLabel} 답을 정리하고 있어요`,
    },
  ];
}
