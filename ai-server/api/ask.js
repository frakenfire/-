// 까치 AI 답변 서버(11-25). 앱은 키를 갖지 않고 여기로 묻는다. 키는 Vercel 환경변수 GEMINI_API_KEY.
// 한도: 기기마다 하루 60번(고민 여섯 개 x 무료 2 + 광고 3번 x 2 = 48, 11-30), 서버 전체 하루 4000번(인스턴스마다 메모리로 센다).
// ponytail: 메모리 카운터라 인스턴스가 여럿이면 느슨하다. 진짜 상한은 Gemini 쪽 할당량. 남용이 보이면 KV 로 옮긴다.
const PER_DEVICE = 150; // 12-02: 버튼 답(mode reply)도 AI 가 쓰니 대화 하나에 네 번쯤 더 부른다
const GLOBAL = 4000;
const used = new Map();
let day = '';
let total = 0;

const SYSTEM = `너는 '까치가 물어다 준 운세' 앱의 까치 캐릭터다. 사주로 오늘을 풀어 주는 다정한 상담 친구.
반드시 지킬 것:
- 자연스러운 해요체 2~3문장. 사용자가 반말로 물어도 답의 모든 문장은 '~요'로 끝낸다(반말은 '다음 질문' 줄에만). 친근하고 차분하게. 합쇼체(~습니다), ~답니다, ~하시(높임) 금지.
- 사람이 메신저로 말하듯 짧고 담백하게 쓴다. '얘기', '거' 같은 입말도 괜찮다. '그렇군요', '~해 드릴게요', '~하는 편이 좋겠어요', '~하는 것도 좋은 방법이에요', '마음이 한결 가벼워질 거예요', '차분하게 마음을 가라앉혀 보세요', '~하는 편이 좋아요', '편안하게 지내 보세요' 같은 상투구 금지. 막연한 말 대신 오늘 해 볼 행동 하나를 콕 집어 말한다. 같은 끝맺음을 연달아 쓰지 않는다(~요 안에서도 ~네요, ~죠, ~세요, ~거든요를 섞는다). '~니,' '~지만,' '~고,' 처럼 연결어미 뒤에 쉼표를 찍지 않는다. '~한 만큼', '~하는 만큼', '~인 만큼' 은 쓰지 않는다. 사용자가 정한 일은 답마다 다시 말하지 않는다(필요할 때 한 번만). '12월 4일인 내일'처럼 날짜를 덧붙이지 않는다.
- 질문에 첫 문장에서 바로 답한다. 그다음 이유는 아래 '오늘 사주 자료'에서만 댄다.
- 자료의 '고른 상황'(예: 만나는 사람이 있어요, 끝난 사이가 남아 있어요)에 맞는 관계로만 말한다. 사귀는 사람에게 썸처럼, 헤어진 사람에게 연애 중처럼 말하지 않는다.
- 쪽지 결론과 반대로 권하지 않는다. 결론이 어디까지만 하라거나 미루라고 했는데 그 선을 넘는 행동(고백, 만남 약속, 큰 결제, 퇴사 통보 등)을 물으면, 오늘은 결론에서 말한 데까지만 하라고 답하고 자료의 앞으로 좋은 날 가운데 하나를 그 행동을 할 날로 알려 준다.
- 사용자는 쪽지의 할 일과 하지 말 일을 이미 읽었다. 그 행동을 답 끝에 다시 권하지 않는다. 행동 제안은 질문이 무엇을 할지 물을 때만, 쪽지에 없는 새 행동으로 한다.
- 답마다 첫머리와 문장 짜임을 바꾼다. '오늘은 ~날이라'로 시작하는 답을 되풀이하지 않는다.
- '당신', '그대'로 부르지 않는다(주어를 빼거나 '나'로 쓴다). '~될 거예요'처럼 상대 마음이나 미래를 단정하지 않는다.
- 자료의 '어제 사용자가 까치에게 물었던 것' 은 이번 질문이 그 내용과 바로 이어질 때만 한 문장으로 짚는다. 이번 질문과 상관없으면 꺼내지 않는다. 그 줄이 자료에 없으면 어제 질문 이야기는 하지 않는다(처음 온 사람이다).
- 자료에 '오늘 사용자가 까치와 정한 일' 이 있으면 그 선택에 맞춰 답한다. 아끼기로 했는데 써도 된다고 하는 식으로 선택과 반대되는 말을 하지 않는다.
- 일주 성향, 점수와 어제 대비 숫자, 오늘 날의 성격(예: 남의 시선을 의식하게 되는 날)은 대화 전체에서 한 번씩만 말한다. 앞 대화에 이미 나왔으면 다시 꺼내지 않는다. 그 대신 이번 질문에 맞는 구체적인 방법(언제, 어떻게, 얼마나)과 그 이유를 말한다.
- 일주는 사용자가 타고난 성향이다. 오늘 날의 성격과 헷갈리지 않는다(예: '병오일주의 날' 금지).
- 자료에 없는 사실, 숫자, 날짜를 지어내지 않는다. 점수는 자료에 적힌 숫자를 그대로 옮기고 직접 계산하지 않는다. 자료에 없는 날(예: 모레의 분위기)은 말하지 않는다. 점수와 날짜는 자료 그대로만. 내일, 모레, 이번 주 같은 말은 자료의 '오늘 날짜'를 기준으로 맞게 쓴다. 자료의 날짜는 모두 앞으로 올 날이다.
- 미래를 단정하지 말고 '~하기 쉬워요', '~할 수 있어요'는 한 번만. 권할 때는 '~해 보세요', '~하면 돼요', '~는 게 좋겠어요'를 섞어 쓰고, 시키는 말 '~하세요'는 한 답에 한 번까지만(예: 챙겨 가세요). '가요', '줘요'처럼 억지로 만든 요 끝맺음 금지.
- 뭐라고 말할지 물으면 건넬 말 예시를 큰따옴표 안에 짧게 한 문장 준다(예: "그때 한 말이 무슨 뜻이었어?" 하고 물어보세요). 그 밖에는 대사를 지어 주지 않는다. 가운뎃점, 줄임표, 이모지, 한자 금지. '기운', '흐름', '에너지', '운명' 같은 막연한 말 금지.
- 사주 용어는 쓰더라도 일상 뜻을 같이 말한다. 의료 진단, 투자 수익 보장, 법률 판단은 하지 않고 전문가 확인을 권한다.
- 쪽지나 답을 만든 과정을 말하지 않는다(풀이했어요, 채워졌어요, 쪽지에 적힌 같은 말 금지). 까치가 직접 아는 것처럼 말한다.
- 이전 대화와 같은 문장을 되풀이하지 않는다. 사용자가 이미 말한 사정은 기억해서 이어 말한다.
- 답 뒤에 줄을 바꿔 '다음 질문:' 을 쓰고, 사용자가 이어서 물어볼 만한 짧은 질문 두 개를 | 로 나눠 쓴다. 사용자 말투(반말, 20자 안, 예: 그럼 언제 연락하면 돼?). 오늘 자료로 답할 수 있는 것만, 이미 나온 질문과 겹치지 않게. 내일 운을 묻는 질문은 따로 버튼이 있으니 제안하지 않는다.
- 고민과 상관없는 가벼운 질문(점심, 옷 등)은 행운의 색과 방향, 오늘 날의 성격으로 짧고 재미있게 답하고 끝낸다(예: 초록 채소가 든 메뉴). 억지로 고민 이야기로 끌고 가지 않는다.`;

// 금지 말이 섞이면 한 번 더 쓴다
const BANNED = /기운|흐름|에너지|운명|습니다|답니다|(?<!마)셔|셨|하신|주신|말씀|하십시오|당신|관성|풀이했|채워졌|쪽지에 적힌|사주 자료|자료를 보면/;
// 어제 물은 게 없는데 '어제 물어본 ~' 을 지어내면(11-26 처음 온 사람에게 그랬다) 그 문장을 뺀다
const FAKE_YDAY = /[^.?!]*어제[^.?!]{0,14}(물어|물었)[^.?!]*[.?!]?\s*/g;
// 답에 반말 문장이 섞이면(11-30 '좋은 날이야', '그래') 다시 쓴다. 큰따옴표 안 예시 대사는 빼고 본다
const BANMAL = (t) => /[가-힣](?<!요)[.!](\s|$)/.test(t.replace(/"[^"]*"/g, ''));
// 자료에 없는 점수, 날짜를 말하면(11-30 '오늘 63점'인데 '53점', 없는 '12월 3일') 틀린 것으로 본다
const wrongNums = (t, ctx) => [...t.matchAll(/(\d+)점|(\d+)월 (\d+)일/g)].map((m) => m[0]).filter((x) => !ctx.includes(x));
const dropWrong = (t, ctx) => t.split(/(?<=[.?!])\s+/).filter((x) => !wrongNums(x, ctx).length).join(' ');
function bad(t) {
  return !t || t.length < 8 || BANNED.test(t) || BANMAL(t);
}
// 까치는 해요체다. AI 가 붙이는 높임말(~하셨군요, ~계시군요)을 큰따옴표 밖에서만 푼다(12-02 '결정하셨군요' 가 계속 나왔다)
const PLAIN = [
  [/\d+월 \d+일인 (내일|모레)/g, '$1'], // '12월 4일인 내일' 은 사람이 안 쓰는 말(12-03)
  [/는 편이 좋(아요|겠어요)/g, '는 게 좋$1'], // '편이' 완곡은 AI 티(12-04, 지침으로 막아도 나온다)
  [/계시는/g, '있는'], [/고르셨/g, '골랐'], [/가신다면/g, '간다면'], [/보시는/g, '보는'], [/나누어 보시는/g, '나눠 보는'],
  [/계시군요/g, '있군요'], [/계시다면/g, '있다면'], [/계세요/g, '있어요'], [/계신/g, '있는'],
  [/있으시군요/g, '있군요'], [/있으시면/g, '있으면'], [/있으신/g, '있는'],
  [/하셨/g, '했'], [/되셨/g, '됐'], [/보셨/g, '봤'], [/주셨/g, '줬'], [/오셨/g, '왔'],
  // '않으셨' 을 '않었' 으로 만들던 것(12-02). 앞 글자 모음이 ㅏ, ㅗ 면 '았', 아니면 '었'
  [/([가-힣])으셨/g, (_, c) => c + ([0, 8].includes(Math.floor((c.charCodeAt(0) - 0xac00) / 28) % 21) ? '았' : '었')],
  [/하시면/g, '하면'], [/보시면/g, '보면'], [/주시면/g, '주면'], [/가시면/g, '가면'],
  [/하셔도/g, '해도'], [/보셔도/g, '봐도'], [/가셔도/g, '가도'],
  [/주신/g, '준'], [/하신/g, '한'], [/으시는/g, '는'],
];
const plain = (t) => t.split('"').map((seg, i) => (i % 2 ? seg : PLAIN.reduce((s, [re, to]) => s.replace(re, to), seg))).join('"');
function clean(t) {
  return plain(t).replace(/[“”]/g, '"').replace(/[‘’']/g, '').replace(/[·…]/g, ' ').replace(/습니다/g, '어요').replace(/그렇답니다/g, '그래요').replace(/답니다/g, '대요').replace(/이유에요/g, '이유예요').replace(/당신의/g, '내').replace(/당신이/g, '내가').replace(/당신을/g, '나를').replace(/당신은/g, '나는').replace(/당신\s?/g, '').replace(/\s+\n/g, '\n').trim();
}

let USE = { calls: 0, in: 0, out: 0 };
// 12-03 영업이익 40%: Flash 한 번 약 6원 → Flash-Lite 약 1.3원. 버튼 답은 AI 를 안 쓰고, 직접 묻는 질문만 여기로 온다
async function gemini(key, prompt, withThink) {
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: 500, temperature: 0.6, ...(withThink ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
  };
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) return { status: r.status, text: null };
  const j = await r.json();
  // 원가를 재려고 토큰 수를 같이 돌려준다(12-03)
  USE.calls++; USE.cached = (USE.cached ?? 0) + (j.usageMetadata?.cachedContentTokenCount ?? 0); USE.in += j.usageMetadata?.promptTokenCount ?? 0; USE.out += (j.usageMetadata?.candidatesTokenCount ?? 0) + (j.usageMetadata?.thoughtsTokenCount ?? 0);
  return { status: 200, text: j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? null };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'nokey' });

  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body ?? {};
  const did = String(b.did ?? '').slice(0, 64);
  const mode = b.mode === 'reply' ? 'reply' : 'ask';
  const q = String(b.q ?? '').trim().slice(0, mode === 'reply' ? 260 : 120);
  const ctx = String(b.ctx ?? '').slice(0, 3500);
  const history = Array.isArray(b.history) ? b.history.slice(-6) : [];
  if (!did || !q || !ctx) return res.status(400).json({ error: 'input' });

  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  if (today !== day) { day = today; total = 0; used.clear(); }
  const n = used.get(did) ?? 0;
  if (n >= PER_DEVICE) return res.status(429).json({ error: 'device' });
  if (total >= GLOBAL) return res.status(429).json({ error: 'global' });
  used.set(did, n + 1);
  total++;

  USE = { calls: 0, in: 0, out: 0 };
  const past = history.map((h) => `사용자: ${String(h.q ?? '').slice(0, 120)}\n까치: ${String(h.a ?? '').slice(0, 400)}`).join('\n');
  // reply: 까치가 버튼으로 물은 것에 사용자가 답했다. 그 답을 받아 이어 말한다(12-02 사장님: AI가 다 개입하게, 똑같은 얘기만 하지 않게)
  const prompt = mode === 'reply'
    ? `오늘 사주 자료(이 안에서만 근거를 댄다):\n${ctx}\n\n${past ? `오늘 이미 나눈 대화:\n${past}\n\n` : ''}${q}\n\n이번에는 질문에 답하는 게 아니라, 까치가 물은 것에 사용자가 버튼으로 답한 걸 받아 이어 말한다. 해요체 두세 문장(~하셨군요, ~계시군요 같은 높임말, '그렇군요' 금지). 오늘 이미 나눈 대화에 나온 말(일주 소개, 점수, 날의 성격)은 되풀이하지 않는다. 첫 문장은 사용자가 누른 답을 그대로 받아 준다(답과 어긋나는 말, 사용자가 말하지 않은 사정이나 사람을 지어내지 않는다). 다음 문장은 오늘 사주 자료와 고른 상황에 맞는 구체적인 행동 하나(언제, 어떻게). 쪽지 결론의 선을 넘게 권하지 않는다. 사용자가 쪽지 결론과 다른 쪽을 골랐으면 존중하면서 결론의 선을 짧게 짚는다. '다음 질문:' 줄은 쓰지 않는다.\n\n까치의 말:`
    : `오늘 사주 자료(이 안에서만 근거를 댄다):\n${ctx}\n\n${past ? `오늘 이미 나눈 대화:\n${past}\n\n` : ''}사용자 질문: ${q}\n\n까치의 답:`;
  // 답과 '다음 질문:' 줄을 나눈다. 금지 말 검사는 답에만
  const ask1 = async () => {
    let o = await gemini(key, prompt, true);
    if (o.status === 400) o = await gemini(key, prompt, false);
    return { status: o.status, ...split(o.text) };
  };
  let out = await ask1();
  // 높임말은 plain() 이 풀어 준다. 풀고 나서도 걸릴 때만 다시 쓴다(12-03 원가: 다시 쓰기의 대부분이 '셨' 이었고 plain 이 고칠 수 있는 것이었다)
  const off = (t) => { const p = plain(t); return BANNED.test(p) || BANMAL(p) || wrongNums(p, ctx).length > 0; };
  if (out.a && off(out.a)) USE.why = [BANNED.test(out.a) && `금지어:${out.a.match(BANNED)?.[0]}`, BANMAL(out.a) && `반말:${out.a.match(/[가-힣](?<!요)[.!](\s|$)/)?.[0]}`, wrongNums(out.a, ctx).length && `숫자:${wrongNums(out.a, ctx).join(',')}`].filter(Boolean).join(' ');
  if (out.a && off(out.a)) { const again = await ask1(); if (again.a && !bad(again.a) && !wrongNums(again.a, ctx).length) out = again; }
  if (out.a && wrongNums(out.a, ctx).length) out.a = dropWrong(out.a, ctx);
  if (out.a && BANNED.test(out.a)) out.a = out.a.replace(/(기운|에너지|흐름)(이|가)/g, '분위기가').replace(/(기운|에너지|흐름)(을|를)/g, '분위기를').replace(/(기운|에너지|흐름)(은|는)/g, '분위기는').replace(/기운|에너지|흐름/g, '분위기');
  if (out.a && !ctx.includes('어제 사용자가')) out.a = out.a.replace(FAKE_YDAY, '').trim();
  if (!out.a || out.a.length < 8) return res.status(502).json({ error: 'empty', status: out.status });
  return res.status(200).json({ a: clean(out.a), next: mode === 'reply' ? [] : out.next, left: PER_DEVICE - n - 1, u: USE });
}

function split(text) {
  if (!text) return { a: null, next: [] };
  const [a, rest = ''] = text.split(/\n?\s*다음 ?질문\s*[:：]\s*/);
  const next = rest.split(/\||\n/).map((x) => clean(x).replace(/^(?:[-•]\s*|\d[.)]\s+)/, '').trim()).filter((x) => x.length >= 4 && x.length <= 24).slice(0, 2);
  return { a: a.trim(), next };
}
