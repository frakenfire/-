// '어제보다 왜 올랐어/떨어졌어?' 에 까치가 할 이유 문장을 제미나이로 여러 벌 뽑는다(11-25 사장님: 오른 이유를 설명하고, 같은 말 반복하지 말 것).
// 실행 중에는 AI 를 부르지 않는다. 여기서 미리 뽑아 src/data/whyChange.ts 에 적고, 앱은 날짜로 돌려 쓴다.
//   node --env-file=.env.gemini scripts/gen-why-change.mjs
import { writeFileSync } from 'node:fs';

const MODEL = process.env.GEN_MODEL || 'gemini-3.5-flash';
const key = process.env.GEMINI_API_KEY?.trim();
if (!key) { console.log('키 없음'); process.exit(1); }
const OUT = 'src/data/whyChange.ts';
const ALL = ['love', 'work', 'money', 'people', 'health', 'mind'];
const LABEL = { love: '연애', work: '일과 이직', money: '돈', people: '사람 관계', health: '몸과 컨디션', mind: '마음' };
// 오늘 들어온 날의 성격(십성 다섯 무리)을 쉬운 말로
const GROUP = {
  self: '내 생각과 고집이 강해지는 날(남의 말보다 내 판단을 따르고 싶어진다)',
  output: '하고 싶은 말과 표현이 많아지는 날(생각이 말과 행동으로 바로 나온다)',
  wealth: '실속과 이득을 따지게 되는 날(돈, 조건, 손해와 이득에 눈이 간다)',
  authority: '책임감과 남의 시선을 의식하게 되는 날(규칙, 윗사람, 약속을 챙기게 된다)',
  support: '생각이 깊어지고 주변 도움을 받기 쉬운 날(배우고 기대고 쉬고 싶어진다)',
};

const BAD = [
  [/["“”‘’]/, '따옴표'],
  [/[·—…]/, '금지 문자'],
  [/습니다|습니까|십시오/, '합쇼체'],
  [/\d/, '숫자'],
  [/[\u{1F300}-\u{1FAFF}☀-➿]/u, '이모지'],
  [/기운|견주|몫|기회|짚어|우주|운명|에너지|흐름/, '금지어'],
  [/하세요[.]?$/, '명령조'],
];
const bad = (t) => BAD.find(([re]) => re.test(t))?.[1] ?? null;

const prompt = (c) => `너는 한국 사주 운세 앱에서 까치 캐릭터가 사용자와 채팅하며 하는 말을 쓰는 작가다.
사용자의 고민 주제: ${LABEL[c]}
사용자가 "어제보다 왜 올랐어?" 또는 "어제보다 왜 떨어졌어?"라고 물으면, 까치가 오늘 들어온 날의 성격 때문에 ${LABEL[c]} 쪽 점수가 오르거나 떨어진 이유를 설명한다.

오늘 날의 성격 다섯 가지:
${Object.entries(GROUP).map(([k, v]) => `- ${k}: ${v}`).join('\n')}

각 성격마다 up(점수가 오른 이유) 3개, down(점수가 떨어진 이유) 3개를 써라.
그리고 same(어제와 같은 성격의 날인데 점수가 달라진 경우) up 3개, down 3개도 써라. same 은 '같은 성격이지만 오늘 들어온 날이 내 사주와 더 잘 맞거나 덜 맞는다'는 내용으로.

JSON 으로만 답해라:
{"self":{"up":["..","..",".."],"down":[..]},"output":{..},"wealth":{..},"authority":{..},"support":{..},"same":{"up":[..],"down":[..]}}

규칙(어기면 버린다):
- 한 칸은 1~2문장, 해요체, 채팅처럼 자연스럽게 말하듯이. 세 개는 서로 다른 말로 시작하고 같은 표현을 되풀이하지 않는다.
- 그 날의 성격이 ${LABEL[c]}에서 실제로 어떤 장면을 만드는지로 이유를 댄다(예: 연애라면 연락, 약속, 마음 표현. 돈이라면 지출, 결제, 저축).
- '오늘은 ~한 날이라서'처럼 성격 이름을 그대로 반복하지 말고, 그 성격이 만드는 상황을 말한다.
- 점수 숫자, 날짜, 사주 용어(십성, 오행 이름, 일진)는 쓰지 않는다. 앱이 앞에 '어제는 ~한 날이었는데 오늘은 ~한 날이에요'를 붙인다.
- 미래를 단정하지 말고 '~하기 쉬워요', '~할 수 있어요'를 쓰되 한 칸에 한 번만.
- 금지: 따옴표, 명령조 '~하세요'로 끝나기, 숫자, 이모지, 가운뎃점, 줄임표, '기운', '흐름', '에너지', '운명', '기회', '몫', 합쇼체.`;

async function ask(c) {
  for (let tryNo = 1; tryNo <= 4; tryNo++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt(c) }] }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 16000, temperature: 0.9 } }),
    });
    if (r.status === 429 || r.status >= 500) { console.log(c, '한도/서버', r.status, '60초 쉬고 다시'); await new Promise((x) => setTimeout(x, 60_000)); continue; }
    const j = await r.json();
    const text = j.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) { console.log(c, '빈 답', JSON.stringify(j.error ?? j).slice(0, 200)); continue; }
    try { return JSON.parse(text); } catch { console.log(c, 'JSON 깨짐, 다시'); }
  }
  return null;
}

const out = {};
for (const c of ALL) {
  const raw = await ask(c);
  if (!raw) { console.log(c, '실패'); continue; }
  out[c] = {};
  let n = 0;
  for (const g of [...Object.keys(GROUP), 'same']) {
    out[c][g] = {};
    for (const dir of ['up', 'down']) {
      const keep = (raw[g]?.[dir] ?? []).filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()).filter((t) => {
        const why = bad(t);
        if (why) console.log(`  버림(${why}) ${c}/${g}/${dir}: ${t}`);
        return !why;
      });
      out[c][g][dir] = keep;
      n += keep.length;
    }
  }
  console.log(c, '통과', n);
  await new Promise((x) => setTimeout(x, 8_000));
}
writeFileSync(OUT, `// '어제보다 왜 올랐어/떨어졌어?' 이유 문장. 제미나이(${MODEL})가 뽑고 scripts/gen-why-change.mjs 규칙을 통과한 것(11-25).
// 오늘 날의 성격(십성 무리) × 오른/떨어진 쪽마다 여러 벌이라 날짜로 돌려 쓰면 같은 말이 잘 안 겹친다.
import type { ConcernKey } from './concerns.ts';

type Dir = { up: string[]; down: string[] };
export const WHY_CHANGE: Record<ConcernKey, Record<'self' | 'output' | 'wealth' | 'authority' | 'support' | 'same', Dir>> = ${JSON.stringify(out, null, 2)};
`);
console.log('썼음', OUT);
