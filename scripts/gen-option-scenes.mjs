// 고민 단위로만 써 둔 '오늘 생길 일' 과 '왜 올랐어' 문장이 안 맞는 상황(혼자인데 '그 사람', 쉬는 중인데 '회의')만 따로 뽑는다(11-25 점검).
//   node --env-file=.env.gemini scripts/gen-option-scenes.mjs
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const MODEL = process.env.GEN_MODEL || 'gemini-3.5-flash';
const key = process.env.GEMINI_API_KEY?.trim();
if (!key) { console.log('키 없음'); process.exit(1); }
const OUT = 'src/data/sceneByOption.ts';
const TARGETS = {
  'love/alone': '연애, 지금 만나는 사람이 없고 혼자인 사람(특정한 그 사람이 없다)',
  'love/couple': '연애, 지금 사귀는 사람이 있는 사람',
  'love/past': '연애, 헤어진 사람이 마음에 남아 있는 사람',
  'work/rest': '일, 지금 회사를 쉬면서 다시 취업을 준비하는 사람(출근하지 않는다)',
  'work/start': '일, 첫 직장을 구하는 사람(아직 회사에 다닌 적이 없다)',
  'work/own': '일, 회사를 나와 내 일(창업, 프리랜서)을 해 보려는 사람',
  'people/work': '사람 관계, 회사에서 같이 일하는 사람과의 관계가 고민인 사람(가족이나 오랜 친구 이야기는 아니다)',
  'people/new': '사람 관계, 최근에 새로 알게 된 사람과 어떻게 가까워질지 고민인 사람(아직 가까운 사이가 아니다)',
};
// 인자로 키를 주면 그것만 다시 뽑고 나머지는 지금 파일 것을 둔다
const only = process.argv.slice(2);
const GROUP = {
  self: '내 생각과 고집이 강해지는 날',
  output: '하고 싶은 말과 표현이 많아지는 날',
  wealth: '실속과 이득을 따지게 되는 날',
  authority: '책임감과 남의 시선을 의식하게 되는 날',
  support: '생각이 깊어지고 주변 도움을 받기 쉬운 날',
};
const BAD = [
  [/["“”‘’]/, '따옴표'], [/[·—…]/, '금지 문자'], [/니다(?=[.\s]|$)|습니까|십시오/, '합쇼체'], [/\d/, '숫자'],
  [/[\u{1F300}-\u{1FAFF}☀-➿]/u, '이모지'],
  [/기운|견주|몫|기회|짚어|우주|운명|에너지|흐름|작용|역량|손익|피드백|페이스|돌아와|까닭|완벽|손실/, '금지어'],
];
const bad = (t) => BAD.find(([re]) => re.test(t))?.[1] ?? null;

const prompt = (who) => `너는 한국 사주 운세 앱에서 까치 캐릭터가 하는 말을 쓰는 작가다. 자연스러운 해요체, 친근하고 차분하게.
사용자: ${who}

오늘 날의 성격 다섯 가지:
${Object.entries(GROUP).map(([k, v]) => `- ${k}: ${v}`).join('\n')}

각 성격마다 아래를 써라. JSON 으로만:
{"self":{"head":"..","scene":"..","act":"..","up":["..",".."],"down":["..",".."]}, "output":{..}, "wealth":{..}, "authority":{..}, "support":{..}}
- head: 오늘 이 사용자에게 생길 만한 일 한 문장. '오늘은'으로 시작.
- scene: head 를 이어 받아 구체적인 장면 한 문장.
- act: 오늘 할 행동 한 문장, '~해 보세요'로 끝. 누구에게 무엇을 하는지 분명히.
- up: 그 성격의 날이라 이 사용자의 운이 오른 이유 두 개(각 1~2문장, 서로 다르게 시작).
- down: 그 성격의 날이라 운이 떨어진 이유 두 개.
규칙: 이 사용자의 상황에 안 맞는 말 금지(혼자인 사람에게 그 사람, 데이트, 상대방. 출근 안 하는 사람에게 회의, 상사, 동료, 회사 업무. 새로 알게 된 사람에게 가까운 사람, 오랜 친구, 가족). 문장은 모두 '~요'로 끝나는 해요체(합쇼체 '~니다' 절대 금지). 숫자, 따옴표 대사, 사주 용어, '기운', '흐름', '기회', 합쇼체 금지. 미래 단정 대신 '~하기 쉬워요', '~할 수 있어요'는 한 칸에 한 번만.`;

async function ask(who) {
  for (let tryNo = 1; tryNo <= 5; tryNo++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt(who) }] }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 12000, temperature: 0.8 } }),
    });
    if (r.status === 429 || r.status >= 500) { await new Promise((x) => setTimeout(x, 60_000)); continue; }
    const j = await r.json();
    const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) continue;
    try { return JSON.parse(text); } catch { /* 다시 */ }
  }
  return null;
}

const out = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8').split('OptionScene>> = ')[1].replace(/;\s*$/, '')) : {};
for (const [k, who] of Object.entries(TARGETS)) {
  if (only.length && !only.includes(k)) continue;
  const raw = await ask(who);
  if (!raw) { console.log(k, '실패'); continue; }
  out[k] = {};
  for (const g of Object.keys(GROUP)) {
    const x = raw[g] ?? {};
    const one = (t) => (typeof t === 'string' && t.trim() && !bad(t) ? t.trim() : null);
    const list = (a) => (Array.isArray(a) ? a.map(one).filter(Boolean) : []);
    const row = { head: one(x.head), scene: one(x.scene), act: one(x.act), up: list(x.up), down: list(x.down) };
    for (const [f, v] of Object.entries(row)) if (!v || (Array.isArray(v) && !v.length)) console.log('  빈 칸', k, g, f, JSON.stringify(x[f] ?? '').slice(0, 80));
    out[k][g] = row;
  }
  console.log(k, '받음');
  await new Promise((x) => setTimeout(x, 6_000));
}
writeFileSync(OUT, `// 상황(고민/상황 키)마다 따로 쓴 '오늘 생길 일' 과 '어제보다 왜 올랐/떨어졌어' 문장. 고민 단위 문장이 그 상황에 안 맞는 경우만(11-25).
// 제미나이(${MODEL})가 뽑고 scripts/gen-option-scenes.mjs 규칙을 통과한 것. 비어 있는 칸은 고민 단위 문장으로 돌아간다.
import type { GodGroup } from '../lib/tenGods.ts';

export type OptionScene = { head: string | null; scene: string | null; act: string | null; up: string[]; down: string[] };
export const SCENE_BY_OPTION: Record<string, Record<GodGroup, OptionScene>> = ${JSON.stringify(out, null, 2)};
`);
console.log('썼음', OUT);
