// 스레드 홍보 글을 앱 데이터에서 그대로 뽑는다(12-01 사장님: 스레드 입소문).
//   node --experimental-strip-types scripts/threads-posts.mts <출력.md> [시작날짜 YYYY-MM-DD] [날수]
// 글은 앱 안 문장과 계산을 그대로 쓴다. 앱과 다른 말을 지어내지 않는다.
//   1) 60일주 사전: 일주마다 한 편(이름표, 어떤 사람, 잘 되는 자리, 발목 잡히는 자리)
//   2) 오늘의 띠 순위: 날짜마다 한 편(앱 홈 띠 순위와 같은 계산)
//   3) 2027 정미년 띠별 사이: 한 편
// 링크는 글에 넣지 않고 내 답글 한 줄로 단다(스레드 정보 계정 규칙, tistory-auto 연구 11-23).
import { writeFileSync } from 'node:fs';
import { DAY_PILLAR } from '../src/data/dayPillar.ts';
import { dailyZodiacRanking, zodiacRelation, REL_PAIR_GLOSS } from '../src/lib/saju.ts';
import { findZodiac, type ZodiacId } from '../src/data/zodiac.ts';

const out = process.argv[2] || 'threads-posts.md';
const start = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const days = Number(process.argv[4] || 14);
const REPLY = '내 일주와 오늘 점수는 토스 "까치가 물어다 준 운세"에서 생일만 넣으면 바로 나와요.\n{앱 링크}';
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const label = (k: string) => { const d = new Date(`${k}T12:00:00`); return `${d.getMonth() + 1}월 ${d.getDate()}일(${WEEK[d.getDay()]})`; };
const shift = (k: string, n: number) => { const d = new Date(`${k}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const zl = (id: string) => findZodiac(id as ZodiacId)?.label ?? id;

const parts: string[] = ['# 스레드 글 모음 (앱 데이터에서 뽑음)', '', '글 하나는 500자 안. "답글" 은 내 글에 내가 다는 첫 답글이에요.', ''];
const check = (t: string, where: string) => { if (t.length > 500) throw new Error(`${where} ${t.length}자`); return t; };

// 2) 오늘의 띠 순위
parts.push('## 오늘의 띠 순위 (매일 아침 한 편)', '');
for (let i = 0; i < days; i++) {
  const k = shift(start, i);
  const r = dailyZodiacRanking(k);
  const day = r.find((x) => x.relation === 'self' || x.relation === 'selfPunish');
  const dayName = day ? `${zl(day.animal).replace(/띠$/, '')}날` : '오늘';
  const body = [
    `【오늘의 띠 순위｜${label(k)} ${dayName}】`,
    '',
    ...r.map((x) => `${x.rank}위 ${zl(x.animal)}: ${x.relationGloss}`),
    '',
    `오늘은 ${dayName}이라 ${dayName}과 사이가 좋은 띠가 위에 있어요.`,
    '내 띠는 몇 위예요?',
  ].join('\n');
  parts.push(`### ${k}`, '', '```', check(body, k), '```', '', '답글:', '```', '내 띠 말고 내 사주로 본 오늘 점수는 토스 "까치가 물어다 준 운세"에서 볼 수 있어요.\n{앱 링크}', '```', '');
}

// 3) 2027 정미년
parts.push('## 2027 정미년 띠별 사이 (12월 중 한 번, 고정 글로)', '');
const order = ['trine', 'union', 'self', 'none', 'break', 'harm', 'punish', 'selfPunish', 'clash'];
const ids: ZodiacId[] = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig'];
const groups = new Map<string, string[]>();
for (const id of ids) { const rel = zodiacRelation('sheep', id); groups.set(rel, [...(groups.get(rel) ?? []), zl(id)]); }
const yearBody = [
  '【2027년 정미년, 띠별로 보면】',
  '',
  '2027년은 정미년, 붉은 양의 해예요.',
  '띠와 양의 사이로 나누면 이렇게 돼요.',
  '',
  ...order.filter((k) => groups.has(k)).map((k) => `${groups.get(k)!.join(', ')}: 양띠 해와 ${REL_PAIR_GLOSS[k as keyof typeof REL_PAIR_GLOSS]}`),
  '',
  '사이가 안 좋다고 나쁜 해라는 뜻은 아니에요.',
  '부딪히는 해엔 큰 결정을 한 번 더 따져 보면 돼요.',
  '내 띠는 어디예요?',
].join('\n');
parts.push('```', check(yearBody, '정미년'), '```', '', '답글:', '```', REPLY, '```', '');

// 1) 60일주 사전
parts.push('## 60일주 사전 (하루 한두 편)', '');
const keys = Object.keys(DAY_PILLAR);
keys.forEach((k, i) => {
  const p = DAY_PILLAR[k];
  const body = [
    `【60일주 사전 ${i + 1}/60｜${k}일주】`,
    p.nick,
    '',
    p.line,
    '',
    `잘 되는 자리: ${p.strong}`,
    `발목 잡히는 자리: ${p.watch}`,
    '',
    `${k}일주인 분들, 맞아요?`,
  ].join('\n');
  parts.push(`### ${k}일주`, '', '```', check(body, k), '```', '', '답글:', '```', REPLY, '```', '');
});

writeFileSync(out, parts.join('\n'));
console.log(out, '띠 순위', days, '편 + 정미년 1편 + 일주', keys.length, '편');
