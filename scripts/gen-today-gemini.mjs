// 제미나이로 '오늘 질문' 초안을 받아 우리 규칙으로 거른 뒤 src/data/kkachiTodayGemini.ts 로 쓴다(11-24).
// 앱은 실행 중에 AI 를 부르지 않는다. 여기서 미리 받아 둔 문장만 쓴다. 키 값은 찍지 않는다.
//   node --env-file=.env.gemini scripts/gen-today-gemini.mjs [고민...]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const MODEL = process.env.GEN_MODEL || 'gemini-3.5-flash';
const key = process.env.GEMINI_API_KEY?.trim();
if (!key) { console.log('키 없음'); process.exit(1); }
const OUT = 'src/data/kkachiTodayGemini.ts';
const ALL = ['love', 'work', 'money', 'people', 'health', 'mind'];
const LABEL = { love: '연애', work: '일과 이직', money: '돈', people: '사람 관계', health: '몸과 컨디션', mind: '마음' };
const targets = process.argv.slice(2).length ? process.argv.slice(2) : ALL;

// 기존 질문(겹치지 않게 보여 준다)
const base = readFileSync('src/data/kkachiToday.ts', 'utf8');
const existingQ = (c) => {
  const start = base.indexOf(`  ${c}: [`);
  const next = ALL.map((x) => base.indexOf(`  ${x}: [`)).filter((i) => i > start).sort((a, b) => a - b)[0] ?? base.length;
  return [...base.slice(start, next).matchAll(/q: '([^']+)'/g)].map((m) => m[1]);
};

// 걸러 내는 규칙: check-direct, fortunespeak, 사장님 지적과 같다
const BAD = [
  [/수 있어요|기 쉬워요|기 쉬운|편이에요|편이 나아요|것 같아요|지도 몰라요/, '애매한 어미'],
  [/["“”‘’]/, '따옴표 대사'],
  [/기운|견주|몫|기회|방식이|짚어|콕 집어|진심은 통|좋은 일이 생겨/, '금지어'],
  [/[·—…]/, '금지 문자'],
  [/습니다|습니까|십시오/, '합쇼체'],
  [/\d/, '숫자'],
  [/[\u{1F300}-\u{1FAFF}☀-➿]/u, '이모지'],
];
const bad = (t) => BAD.find(([re]) => re.test(t))?.[1] ?? null;

const prompt = (c, have) => `너는 한국 사주 운세 앱 '오늘의 마음 한장'의 마스코트 까치가 하는 말을 쓰는 작가다.
고민 주제: ${LABEL[c]}
까치는 매일 사용자에게 '오늘' 상황을 하나 묻고, 사용자가 버튼으로 답하면 오늘 운세 구간에 맞춰 한마디 한다.
구간: good(그 일을 밀어붙여도 되는 날), ok(작은 것만 하고 큰 건 미루는 날), hard(조심하는 날).

이미 있는 질문(이것과 겹치거나 비슷하면 안 된다):
${have.map((q) => '- ' + q).join('\n')}

새 질문 15개를 JSON 배열로만 답해라. 형식:
[{"id":"영문소문자짧게","q":"질문","options":["선택지1","선택지2","선택지3"],"reply":{"선택지1":{"good":"...","ok":"...","hard":"..."}, ...}}]

규칙(어기면 버린다):
- q 는 '오늘' 상황을 묻는 해요체 질문. 그 답에 따라 오늘 ${LABEL[c]} 쪽에서 할 일이 실제로 달라지는 질문만 쓴다(그 고민과 직접 관련된 사람, 약속, 연락, 돈, 일, 몸 상태). 커피 맛, 신발, 날씨, 머리카락처럼 고민과 상관없는 질문은 절대 쓰지 마라.
- reply 는 고른 답이 왜 오늘 판단을 바꾸는지가 드러나야 한다. 억지로 갖다 붙인 연결(아메리카노를 마시면 고백하라 같은)은 쓰지 마라.
- options 는 2~3개, 사용자가 누르는 버튼이라 반말로 짧게(예: "만나", "연락만 해", "없어").
- reply 문장은 1~2문장, 해요체. 첫머리에서 고른 답을 자연스럽게 받고("오늘 그 사람을 만난다면,"), 오늘 무엇을 누구에게 할지/미룰지 구체적으로 쓴다.
- 행동 동사에는 대상과 목적어를 꼭 붙인다(나쁨: "먼저 보내세요" / 좋음: "그 사람에게 먼저 연락하세요").
- 따옴표로 보낼 대사나 속마음을 지어 주지 마라. 방향만 말한다.
- 금지: ~수 있어요, ~기 쉬워요, ~편이에요, ~것 같아요, ~지도 몰라요, ~습니다, 숫자, 이모지, 가운뎃점, 줄임표, '기운', '기회', '몫', '방식이', '짚어'.
- 사주 용어를 지어내지 마라. 상투구 금지. 같은 문장 반복 금지.
${c === 'love' ? '- 그 사람을 묻는 질문에는 그 사람이 없어도 고를 수 있는 선택지("그런 사람 없어")를 넣어라.\n' : ''}`;

async function ask(c) {
  const have = existingQ(c);
  for (let tryNo = 1; tryNo <= 4; tryNo++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt(c, have) }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 16000, temperature: 0.9 },
      }),
    });
    if (r.status === 429 || r.status >= 500) { console.log(c, '한도/서버', r.status, '60초 쉬고 다시'); await new Promise((x) => setTimeout(x, 60_000)); continue; }
    const j = await r.json();
    const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) { console.log(c, '빈 답', JSON.stringify(j.error ?? j).slice(0, 200)); continue; }
    try { return JSON.parse(text); } catch { console.log(c, 'JSON 깨짐, 다시'); }
  }
  return [];
}

const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8').split('= ')[1].replace(/;\s*$/, '')) : {};
const out = { ...prev };
for (const c of targets) {
  const have = new Set(existingQ(c));
  const raw = await ask(c);
  const keep = [];
  const seen = new Set();
  for (const a of raw) {
    const opts = Array.isArray(a?.options) ? a.options : [];
    if (!a?.q || have.has(a.q) || opts.length < 2 || opts.length > 3) continue;
    const texts = [a.q, ...opts, ...opts.flatMap((o) => ['good', 'ok', 'hard'].map((b) => a.reply?.[o]?.[b] ?? ''))];
    const why = texts.some((t) => !t) ? '빈칸' : texts.map(bad).find(Boolean);
    const dup = texts.slice(1 + opts.length).some((t) => seen.has(t));
    if (why || dup) { console.log(`  버림(${why ?? '중복'}): ${a.q}`); continue; }
    texts.slice(1 + opts.length).forEach((t) => seen.add(t));
    keep.push({ id: `g_${String(a.id || keep.length).replace(/[^a-z0-9]/gi, '').slice(0, 16)}`, q: a.q, options: opts, reply: Object.fromEntries(opts.map((o) => [o, { good: a.reply[o].good, ok: a.reply[o].ok, hard: a.reply[o].hard }])) });
  }
  if (keep.length >= (prev[c]?.length ?? 0)) out[c] = keep; // 덜 통과했으면 전에 받은 걸 지킨다
  console.log(c, `받음 ${raw.length}, 통과 ${keep.length}`);
  await new Promise((x) => setTimeout(x, 8_000)); // 분당 한도에 안 걸리게 천천히
}
for (const c of ALL) out[c] ??= [];
writeFileSync(OUT, `// 제미나이(${MODEL})가 쓴 '오늘 질문' 초안 중 우리 규칙(scripts/gen-today-gemini.mjs)을 통과한 것만(11-24).
// 사람이 쓴 kkachiToday.ts 와 섞어 쓴다. 고칠 때는 이 파일을 직접 고치지 말고 스크립트를 다시 돌린다.
import type { TodayAsk } from './kkachiToday.ts';
import type { ConcernKey } from './concerns.ts';

export const KKACHI_TODAY_G: Record<ConcernKey, TodayAsk[]> = ${JSON.stringify(out, null, 2)};
`);
console.log('썼음', OUT);
