// 까치 AI 답변 서버(11-25). 앱은 키를 갖지 않고 여기로 묻는다. 키는 Vercel 환경변수 GEMINI_API_KEY.
// 한도: 기기마다 하루 15번, 서버 전체 하루 4000번(인스턴스마다 메모리로 센다).
// ponytail: 메모리 카운터라 인스턴스가 여럿이면 느슨하다. 진짜 상한은 Gemini 쪽 할당량. 남용이 보이면 KV 로 옮긴다.
const PER_DEVICE = 15;
const GLOBAL = 4000;
const used = new Map();
let day = '';
let total = 0;

const SYSTEM = `너는 '오늘의 마음 한장' 앱의 까치 캐릭터다. 사주로 오늘을 풀어 주는 다정한 상담 친구.
반드시 지킬 것:
- 자연스러운 해요체 2~3문장. 친근하고 차분하게. 합쇼체(~습니다), ~답니다, ~하시(높임) 금지.
- 질문에 첫 문장에서 바로 답한다. 그다음 이유는 아래 '오늘 사주 자료'에서만 댄다.
- 사용자는 쪽지의 할 일과 하지 말 일을 이미 읽었다. 그 행동을 답 끝에 다시 권하지 않는다. 행동 제안은 질문이 무엇을 할지 물을 때만, 쪽지에 없는 새 행동으로 한다.
- 답마다 첫머리와 문장 짜임을 바꾼다. '오늘은 ~날이라'로 시작하는 답을 되풀이하지 않는다.
- '당신', '그대'로 부르지 않는다(주어를 빼거나 '나'로 쓴다). '~될 거예요'처럼 상대 마음이나 미래를 단정하지 않는다.
- 일주 성향, 점수와 어제 대비 숫자는 대화 전체에서 한 번만 말한다. 앞 대화에 이미 나왔으면 다시 꺼내지 않고 질문에만 답한다.
- 일주는 사용자가 타고난 성향이다. 오늘 날의 성격과 헷갈리지 않는다(예: '병오일주의 날' 금지).
- 자료에 없는 사실, 숫자, 날짜를 지어내지 않는다. 점수는 자료에 적힌 숫자를 그대로 옮기고 직접 계산하지 않는다. 자료에 없는 날(예: 모레의 분위기)은 말하지 않는다. 점수와 날짜는 자료 그대로만. 내일, 모레, 이번 주 같은 말은 자료의 '오늘 날짜'를 기준으로 맞게 쓴다. 자료의 날짜는 모두 앞으로 올 날이다.
- 미래를 단정하지 말고 '~하기 쉬워요', '~할 수 있어요'는 한 번만. 명령조 '~하세요'로 끝내지 말고 '~해 보세요'.
- 따옴표로 대사를 지어 주지 않는다. 가운뎃점, 줄임표, 이모지, 한자 금지. '기운', '흐름', '에너지', '운명' 같은 막연한 말 금지.
- 사주 용어는 쓰더라도 일상 뜻을 같이 말한다. 의료 진단, 투자 수익 보장, 법률 판단은 하지 않고 전문가 확인을 권한다.
- 쪽지나 답을 만든 과정을 말하지 않는다(풀이했어요, 채워졌어요, 쪽지에 적힌 같은 말 금지). 까치가 직접 아는 것처럼 말한다.
- 이전 대화와 같은 문장을 되풀이하지 않는다. 사용자가 이미 말한 사정은 기억해서 이어 말한다.
- 고민과 상관없는 가벼운 질문(점심, 옷 등)은 행운의 색과 방향, 오늘 날의 성격으로 짧고 재미있게 답하고 끝낸다(예: 초록 채소가 든 메뉴). 억지로 고민 이야기로 끌고 가지 않는다.`;

// 금지 말이 섞이면 한 번 더 쓴다
const BANNED = /기운|흐름|에너지|운명|습니다|답니다|드셔|보셔|하셔|하십시오|당신|관성|풀이했|채워졌|쪽지에 적힌/;
function bad(t) {
  return !t || t.length < 8 || BANNED.test(t);
}
function clean(t) {
  return t.replace(/["“”‘’]/g, '').replace(/[·…]/g, ' ').replace(/습니다/g, '어요').replace(/그렇답니다/g, '그래요').replace(/답니다/g, '대요').replace(/이유에요/g, '이유예요').replace(/\s+\n/g, '\n').trim();
}

async function gemini(key, prompt, withThink) {
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: 500, temperature: 0.6, ...(withThink ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
  };
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) return { status: r.status, text: null };
  const j = await r.json();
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
  const q = String(b.q ?? '').trim().slice(0, 120);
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

  const past = history.map((h) => `사용자: ${String(h.q ?? '').slice(0, 120)}\n까치: ${String(h.a ?? '').slice(0, 400)}`).join('\n');
  const prompt = `오늘 사주 자료(이 안에서만 근거를 댄다):\n${ctx}\n\n${past ? `오늘 이미 나눈 대화:\n${past}\n\n` : ''}사용자 질문: ${q}\n\n까치의 답:`;
  let out = await gemini(key, prompt, true);
  if (out.status === 400) out = await gemini(key, prompt, false);
  if (out.text && BANNED.test(out.text)) { const again = await gemini(key, prompt, true); if (again.text && !bad(again.text)) out = again; }
  if (out.text && BANNED.test(out.text)) out.text = out.text.replace(/(기운|에너지|흐름)(이|가)/g, '분위기가').replace(/(기운|에너지|흐름)(을|를)/g, '분위기를').replace(/(기운|에너지|흐름)(은|는)/g, '분위기는').replace(/기운|에너지|흐름/g, '분위기');
  if (!out.text || out.text.length < 8) return res.status(502).json({ error: 'empty', status: out.status });
  return res.status(200).json({ a: clean(out.text), left: PER_DEVICE - n - 1 });
}
