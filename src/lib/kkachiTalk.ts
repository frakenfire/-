// 까치 대화형 결과(11-24)에 쓰는 계산. 화면 글은 KkachiChat 이 짓고, 여기는 숫자만 낸다.
import { loadTalk, saveTalk, loadHistory } from './storage.ts';
import type { ConcernKey } from '../data/concerns.ts';

// 까치랑 정한 날의 기록. 다음 날 결과까지 붙는다. '기억하고 있어요' 에 쓴다
export type LogRow = { d: string; c?: string; plan: string; how?: string; hd?: string };
export const readLog = (): LogRow[] => { try { return JSON.parse(loadTalk('log') ?? '[]') as LogRow[]; } catch { return []; } };
export const writeLog = (rows: LogRow[]) => saveTalk('log', JSON.stringify(rows.slice(-60)));
export const weekAgo = (key: string) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() - 6); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** 7일 안에 이 분야에서 고른 가장 최근 상황(오늘 것은 빼고). 또 그 분야를 고르면 '어제는 이거였죠' 로 먼저 꺼낸다(12-10 사장님) */
export function lastOption(key: string, today: string): { option: string; when: string } | null {
  const h = loadHistory().filter((x) => x.concernKey === key && x.option && x.date < today && x.date >= weekAgo(today)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!h?.option) return null;
  const y = new Date(`${today}T12:00:00`); y.setDate(y.getDate() - 1);
  const yKey = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  return { option: h.option, when: h.date === yKey ? '어제' : `${dayLabel(h.date)}에` };
}

/** 7일 안에 까치와 정했는데 아직 어땠는지 못 들은 일 가운데 가장 최근 것.
 *  홈과 고민 고르기에서 까치가 먼저 꺼내 그 고민으로 이어지게 한다(12-02 사장님: 까치를 화면 전체에) */
export function recentPlan(today: string): { d: string; c: string; concern: ConcernKey; option: string; did: string; when: string } | null {
  const r = readLog().filter((x) => x.plan && !x.how && x.d < today && x.d >= weekAgo(today)).sort((a, b) => (a.d < b.d ? 1 : -1))[0];
  if (!r) return null;
  const y = new Date(`${today}T12:00:00`); y.setDate(y.getDate() - 1);
  const yKey = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  return { d: r.d, c: r.c ?? '', concern: (r.c ?? '').split('/')[0] as ConcernKey, option: (r.c ?? '').split('/')[1] ?? '', did: r.plan.split('|')[1] ?? `${r.plan} 쪽으로`, when: r.d === yKey ? '어제' : `${dayLabel(r.d)}에` };
}

/** 연도의 지지(자=0 … 해=11). 서기 4년이 갑자년이다 */
export const yearBranch = (y: number) => (((y - 4) % 12) + 12) % 12;

/**
 * 태어난 해와 태어난 날의 지지를 정면으로 치는(충) 해.
 * 지난 12년 안의 해(오래된 순)와, 올해 다음으로 돌아오는 해.
 * '과거 맞히기' 에 쓴다: 충이 든 해에는 이사, 이직, 이별처럼 자리가 바뀌는 일이 잦다.
 */
export function clashYears(birthYearBranch: number, birthDayBranch: number, nowYear: number): { past: number[]; next: number } {
  const hit = new Set([(birthYearBranch + 6) % 12, (birthDayBranch + 6) % 12]);
  const past: number[] = [];
  for (let y = nowYear - 12; y < nowYear; y++) if (hit.has(yearBranch(y))) past.push(y);
  let next = nowYear + 1;
  while (!hit.has(yearBranch(next))) next++;
  return { past: past.slice(-2), next };
}

/** 앞으로 며칠 점수 중 좋은 날 둘(날짜순)과 나쁜 날 하나. 오늘은 뺀다 */
export function pickDays(days: { date: string; score: number }[]): { good: string[]; bad: string | null } {
  const ahead = days.slice(1);
  if (ahead.length < 3) return { good: [], bad: null };
  const byScore = [...ahead].sort((a, b) => b.score - a.score);
  const good = byScore.slice(0, 2).map((d) => d.date).sort();
  const bad = byScore[byScore.length - 1].date;
  return { good, bad };
}

/** '2026-12-01' → '12월 1일' */
export const dayLabel = (key: string) => {
  const [, m, d] = key.split('-').map(Number);
  return `${m}월 ${d}일`;
};

/**
 * 7일 출석 선물 '까치의 한 주 정리'(11-24). 지난 7일 중 제일 좋았던 날과,
 * 앞으로 7일 중 좋은 날 둘(날짜순). days 는 오늘부터 앞으로, past 는 엿새 전부터 오늘까지.
 */
export function weekReport(past: { date: string; score: number }[], days: { date: string; score: number }[]) {
  const best = [...past].sort((a, b) => b.score - a.score)[0] ?? null;
  const next = [...days.slice(1, 8)].sort((a, b) => b.score - a.score).slice(0, 2).map((d) => d.date).sort();
  return { best, next };
}
