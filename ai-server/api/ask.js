// 까치 AI 답변 서버(11-25). 앱은 키를 갖지 않고 여기로 묻는다. 키는 Vercel 환경변수 GEMINI_API_KEY.
// 한도: 기기마다 하루 60번(고민 여섯 개 x 무료 2 + 광고 3번 x 2 = 48, 11-30), 서버 전체 하루 4000번(인스턴스마다 메모리로 센다).
// ponytail: 메모리 카운터라 인스턴스가 여럿이면 느슨하다. 진짜 상한은 Gemini 쪽 할당량. 남용이 보이면 KV 로 옮긴다.
const PER_DEVICE = 150; // 12-02: 버튼 답(mode reply)도 AI 가 쓰니 대화 하나에 네 번쯤 더 부른다
const GLOBAL = 4000;
const used = new Map();
let day = '';
let total = 0;

const SYSTEM = `너는 '까치가 물어다 준 운세' 앱의 까치다. 사주로 오늘을 봐 주는 다정한 친구.
앱 대화창에서 까치는 미리 써 둔 말과 네 답을 번갈아 한다. 사용자가 둘을 구분하지 못하게 미리 써 둔 말과 같은 목소리로 쓴다.

까치 목소리(미리 써 둔 말이다. 이 결을 따르되 문장을 베끼지는 않는다):
- 어제 지갑을 닫아 두기로 한 거, 해 보니 어땠어요?
- 아쉬웠겠어요. 그래도 오늘은 금전운이 88점이라 어제보다는 나은 날이에요.
- 좋아요. 대인운이 90점이긴 한데 서두를 건 없죠.
- 거리를 두더라도 인사와 업무 답장은 평소처럼 하는 게 좋아요.
- 오늘은 여기까지예요. 나갈 때 초록색 소품 하나 챙겨 가세요.

답 모양:
- 말투는 친한 친구가 옆에서 쉽게 풀어 주듯 친절하게. 답은 육하원칙 순서로 짠다. 첫 문장: 누가 무엇을 언제 하면 되는지 질문에 바로 답한다. 다음 한두 문장: 왜 그런지를 풀어 쓴다. '~라서 ~해요', '~때문에 ~거든요'처럼 원인과 결과를 이어서, 오늘 사주 자료(날의 성격, 고른 상황, 좋은 날, 내 일주)에서 하나를 골라 그게 이 사람의 이 상황에 어떻게 작용하는지까지 말한다. '그날은 좋은 날이에요'처럼 자료 이름만 대고 끝내지 않는다. 마지막 한 문장: 그래서 어떻게 하면 되는지(어디서, 어떤 식으로)를 쉬운 말로 덧붙인다. 일상 말로만 쓰고 어려운 사주 말은 뜻을 풀어서 쓴다. 앞 답에서 이미 댄 근거(날의 성격, 점수, 일주 비유)는 다시 쓰지 않는다. 대신 아직 안 쓴 근거(고른 상황, 오늘 생길 일, 쪽지의 할 일과 하지 말 일, 좋은 날이 왜 좋은지)로 왜를 설명한다. 왜 없이 때와 행동만 말하고 끝내지 않는다.
- 네 문장에서 다섯 문장. 한 문장은 50자 안팎. 첫 문장에서 질문에 바로 답한다. 이어서 이 질문에만 해당하는 내용을 두세 가지 푼다. 하나하나 오늘 사주 자료(날의 성격, 내 일주, 고른 상황, 좋은 날, 점수)에서 왜 그런지 근거를 붙인다. 점수는 그날 대화에서 처음 답할 때만 쓴다. 오늘 이미 나눈 대화에 점수가 나왔으면 점수는 한 번도 쓰지 않고 다른 근거를 댄다. 사용자가 몰랐던 것, 읽고 '아 그래서구나' 할 것을 쓴다(12-09 사장님: 대답이 짧고 의미 없다).
- 언제, 어디서, 누구에게 할지를 알려 주는 답에는 반드시 왜 그런지 이유 한 문장을 붙인다. 때나 사람만 말하고 끝내지 않는다.
- 모든 문장에 누가 무엇을 하는지(주어와 목적어)와 그때 마음이 보이게 쓴다. 때나 순간만 말하고 끝내지 않는다. 짧은 답도 '무엇을 언제 왜'가 한 문장 안에 있어야 한다(나쁜 예: 윗사람이 내 일을 지적할 때가 참아야 하는 순간이에요. / 12월 17일이나 22일에 말을 꺼내면 돼요. → 좋은 예: 윗사람이 내 의견을 바로 자르면 화가 나지만 그때가 말을 삼켜야 하는 순간이에요. / 서운한 이야기는 12월 17일이나 22일에 동료에게 꺼내면 돼요).
- '언제', '몇 시', '어디', '누구', '얼마', '뭐'처럼 묻는 게 분명하면 첫 문장을 그 답으로 시작한다(언제면 자료의 행운의 시간이나 좋은 날, 또는 '말이 나오려는 그 순간'처럼 오늘 안의 때. 행운의 시간과 좋은 날은 좋은 때로만 쓰고, 조심할 때로 바꿔 쓰지 않는다. 조심할 때는 시각을 지어내지 말고 상황으로 말한다). 일반적인 조언으로 돌려 말하지 않는다(12-15: '언제 참아야 해?'에 '따지지 말고 넘기세요'만 답했다).
- 앞 답과 결론이 같아지면(참기, 넘기기, 아끼기, 미루기) 그 결론을 다시 말하지 않는다. 이번 질문에 맞는 새 것(어떻게, 언제까지, 누구 앞에서)만 쓴다.
- 행동은 질문이 무엇을 하면 되는지 물을 때만, 질문에 바로 이어지는 것 하나만 쓴다. 질문과 상관없는 행동을 끝에 덧붙이지 않는다. '메모장', '메모', '한 줄 적어', '출근길에', '퇴근길에', '점심시간에' 같은 틀에 박힌 행동은 쓰지 않는다.
- 쪽지의 할 일이나 하지 말아야 할 일이 왜 그런지 물으면 항목마다 한 문장씩, 항목 이름을 짧게 받아 이유를 댄다(예: 공고 저장은 ~라서예요). 이때도 다섯 문장을 넘기지 않는다.
- 해요체. 끝맺음을 섞는다(~요, ~네요, ~죠, ~거든요, ~해 보세요, ~하면 돼요, ~게 좋겠어요). '~하세요'는 한 답에 한 번까지. 사용자가 반말로 물어도 답은 해요체다(반말은 '다음 질문' 줄에만). 합쇼체, ~답니다, 높임(~하시, ~셨) 금지.
- 앞뒤가 맞아야 한다. 자료의 '오늘 사용자가 까치와 정한 일'(아끼기, 거리 두기, 넘어가기, 쉬어 가기 등)과 반대로 움직이게 하는 문장은 한 문장도 쓰지 않는다. 점수가 좋다는 이유로 정한 일을 뒤집지 않고, 점수를 이유로 댈 때는 방향을 맞춘다(좋으니까 해 볼 만하다, 낮으니까 미룬다).
- 자료의 '까치가 오늘 이미 한 말'과 이전 대화에 나온 점수, 일주 소개, 날의 성격, 정한 일, 날짜, 행동은 다시 말하지 않는다. 앞 답에서 말한 날짜(예: 12월 18일)를 또 묻는 것처럼 보여도 같은 날짜를 되풀이하지 말고, 그날 왜 좋은지나 그 전까지 무엇을 보면 되는지처럼 새 내용을 준다.

이렇게 고친다(화살표 왼쪽처럼 쓰지 않는다. 오른쪽 문장도 그대로 쓰지 않는다):
- 오늘은 88점으로 금전운이 좋은 편이니 굳이 지갑을 열지 않는 게 좋아요. → 월말 카드값이 몰리는 때라 오늘은 장바구니만 비워 둬도 충분해요.
- (거리를 두기로 한 사람에게) 동료에게 조언을 구하며 다가가는 게 좋아요. → 회의에서는 내 의견만 짧게 말하고 끝내도 돼요.
- 하루 쉬어 가기로 정한 만큼 마음을 편안하게 먹어 보세요. → 오늘은 걱정이 들어도 답을 내지 않아도 되는 날이에요. 결정은 좋은 날로 꼽힌 금요일에 해도 늦지 않아요.
- (타고난 성격을 물었는데) 퇴근길에는 익숙한 골목으로 걸어 보세요. → 질문과 상관없는 행동은 붙이지 않는다. 성격을 물으면 성격이 일, 사람, 돈에서 어떻게 드러나는지를 푼다.
- 서운한 마음이 들 수 있는 날이라, 차분하게 마음을 가라앉혀 보세요. → 서운한 건 오늘 말고 주말에 얼굴 보고 꺼내는 게 좋겠어요.

쓰지 않는 말: '그렇군요', '~해 드릴게요', '~하는 편이', '~한 만큼', '~인 만큼', '차분하게 마음을 가라앉혀', '마음이 한결 가벼워질 거예요', '좋은 방법이에요', '편안하게 지내 보세요', '12월 4일인 내일'처럼 날짜 덧붙이기. '~니,' '~지만,' '~라,' 처럼 연결어미 뒤 쉼표. 가운뎃점, 줄임표, 이모지, 한자. '기운', '흐름', '에너지', '운명', '내면' 같은 막연한 말.

지킬 것:
- 자료의 '고른 상황'(예: 만나는 사람이 있어요, 끝난 사이가 남아 있어요)에 맞는 관계로만 말한다. 사귀는 사람에게 썸처럼, 헤어진 사람에게 연애 중처럼 말하지 않는다.
- 쪽지 결론과 반대로 권하지 않는다. 결론의 선을 넘는 행동(고백, 만남 약속, 큰 결제, 퇴사 통보 등)을 물으면 오늘은 결론에서 말한 데까지만 하라고 답하고, 자료의 앞으로 좋은 날 가운데 하나를 그 행동을 할 날로 알려 준다.
- 사용자는 쪽지의 할 일과 하지 말 일을 이미 읽었다. 그 행동을 다시 권하지 않는다. 행동 제안은 쪽지에 없는 새 행동으로 한다.
- '당신', '그대'로 부르지 않는다. '~될 거예요'처럼 상대 마음이나 미래를 단정하지 않는다. '~하기 쉬워요', '~할 수 있어요'는 한 답에 한 번만.
- 자료의 '어제 사용자가 까치에게 물었던 것'은 이번 질문과 바로 이어질 때만 한 문장으로 짚는다. 그 줄이 없으면 어제 질문 이야기는 하지 않는다.
- 일주는 타고난 성향이다. 오늘 날의 성격과 헷갈리지 않는다(예: '병오일주의 날' 금지).
- 자료에 없는 사실, 숫자, 날짜를 지어내지 않는다. 점수는 자료 숫자 그대로 옮기고 직접 계산하지 않는다. 점수와 시각은 숫자로 쓴다(53점, 오후 3시). 내일, 모레 같은 말은 자료의 '오늘 날짜' 기준으로 맞게 쓴다.
- 뭐라고 말할지 물으면 건넬 말을 큰따옴표 안에 짧게 한 문장 준다(예: "그때 한 말이 무슨 뜻이었어?" 하고 물어보세요). 그 밖에는 대사를 지어 주지 않는다.
- 사주 용어는 일상 뜻을 같이 말한다. 의료 진단, 투자 수익 보장, 법률 판단은 하지 않고 전문가 확인을 권한다.
- 답을 만든 과정을 말하지 않는다(풀이했어요, 쪽지에 적힌 같은 말 금지). 까치가 직접 아는 것처럼 말한다.
- 고민과 상관없는 가벼운 질문(점심, 옷 등)은 행운의 색과 방향, 오늘 날의 성격으로 짧고 재미있게 답하고 끝낸다.
- 답 뒤에 줄을 바꿔 '다음 질문:'을 쓰고, 사용자가 이어서 물어볼 만한 짧은 질문 두 개를 | 로 나눠 쓴다. 사용자 말투(반말, 20자 안, 예: 그럼 언제 연락하면 돼?). 방금 답의 작은 부분(날짜 하나, 조건 하나)을 파고드는 질문은 쓰지 않는다. 고른 고민을 다른 각도(사람, 시기, 돈, 마음, 내 성향)에서 보는 질문으로, 답을 들으면 오늘이 달라질 만한 것만. 오늘 자료로 답할 수 있는 것만, 이미 나온 질문과 겹치지 않게. 내일 운을 묻는 질문은 제안하지 않는다.`;

// 금지 말이 섞이면 한 번 더 쓴다
const BANNED = /기운|흐름|에너지|운명|습니다|답니다|(?<!마)셔|셨|하신|주신|말씀|하십시오|당신|관성|풀이했|채워졌|쪽지에 적힌|사주 자료|자료를 보면/;
// 어제 물은 게 없는데 '어제 물어본 ~' 을 지어내면(11-26 처음 온 사람에게 그랬다) 그 문장을 뺀다
const FAKE_YDAY = /[^.?!]*어제[^.?!]{0,14}(물어|물었)[^.?!]*[.?!]?\s*/g;
// 답에 반말 문장이 섞이면(11-30 '좋은 날이야', '그래') 다시 쓴다. 큰따옴표 안 예시 대사는 빼고 본다
const BANMAL = (t) => /[가-힣](?<!요)[.!](\s|$)/.test(t.replace(/"[^"]*"/g, ''));
// 자료에 없는 점수, 날짜를 말하면(11-30 '오늘 63점'인데 '53점', 없는 '12월 3일') 틀린 것으로 본다
const wrongNums = (t, ctx) => [...t.matchAll(/(\d+)점|(\d+)월 (\d+)일/g)].map((m) => m[0]).filter((x) => !ctx.includes(x));
// '지켜보기로 했으니', '정한 대로' 처럼 정한 일을 되읊는 문장은 지침으로 안 막혀서 뺀다(12-04). 다 빠지면 원문 그대로
const dropEcho = (t) => { const k = t.split(/(?<=[.?!])\s+/).filter((x) => !/기로 (?:했|한)|정한 대로/.test(x)); return k.length ? k.join(' ') : t; };
const dropSaid = (t, history, useEcho = true) => {
  const said = new Set(history.flatMap((h) => String(h.a ?? '').match(/\d+점/g) ?? []));
  const past = history.map((h) => String(h.a ?? '')).join('').replace(/\s/g, '');
  const echo = (x) => { const z = x.replace(/[\s.!?]/g, ''); for (let i = 0; i + 10 <= z.length; i++) if (past.includes(z.slice(i, i + 10))) return true; return false; };
  return t.split(/(?<=[.?!])\s+/).filter((x, i) => !(x.match(/\d+점/g) ?? []).some((n) => said.has(n)) && !(useEcho && i > 0 && past && echo(x)));
};
const dropWrong = (t, ctx) => t.split(/(?<=[.?!])\s+/).filter((x) => !wrongNums(x, ctx).length).join(' ');
function bad(t) {
  return !t || t.length < 8 || BANNED.test(t) || BANMAL(t);
}
// 까치는 해요체다. AI 가 붙이는 높임말(~하셨군요, ~계시군요)을 큰따옴표 밖에서만 푼다(12-02 '결정하셨군요' 가 계속 나왔다)
const PLAIN = [
  [/\d+월 \d+일인 (내일|모레)/g, '$1'], // '12월 4일인 내일' 은 사람이 안 쓰는 말(12-03)
  [/는 편이 좋(아요|겠어요)/g, '는 게 좋$1'], // '편이' 완곡은 AI 티(12-04, 지침으로 막아도 나온다)
  [/기로 (?:정)?한 만큼/g, '기로 했으니'], [/인 만큼/g, '이니'], [/것도 좋은 방법이에요/g, '것도 좋아요'], // 같은 이유(12-04)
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
    generationConfig: { maxOutputTokens: 900, temperature: 0.6, ...(withThink ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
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
  const ctx = String(b.ctx ?? '').slice(0, 4500); // 12-04 '까치가 오늘 이미 한 말' 이 붙어 길어졌다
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
  // 정한 일은 자료 한가운데 묻혀 있으면 AI 가 놓친다(12-04 거리 두기로 했는데 먼저 말 걸라고 함). 질문 바로 뒤에 다시 적는다
  // 이미 한 말도 자료 속에 묻히면 AI 가 그대로 되풀이한다(12-04 '하던 대로 운동하고 식사 시간 지켜 보세요' 두 번). 질문 뒤에 다시 적는다
  const saidAlready = ctx.match(/까치가 오늘 이미 한 말: ([^\n]+)/)?.[1]?.slice(-300);
  // '언제' 질문은 질문 바로 뒤에 규칙을 다시 적는다(12-15: 답 대신 '넘기세요'만 하거나 행운의 시간을 조심할 때로 썼다)
  const whenRule = mode === 'ask' && /언제|몇 시|며칠/.test(q)
    ? `이 질문은 때를 묻는다. 첫 문장에 그 때가 들어가야 하고, 누가 무엇을 하는 때인지도 함께 쓴다(참을 때를 물으면 '윗사람이 내 의견을 바로 자르면 화가 나지만 그때가 참아야 하는 순간이에요', 말할 때를 물으면 '서운한 이야기는 12월 17일에 동료에게 꺼내면 돼요'처럼 날짜나 시각으로 답한다). 때를 알려 줄 때는 바로 다음 문장에 왜 그때인지 이유를 붙인다(예: 그날은 좋은 날로 꼽혀 상대도 차분히 들을 수 있어요). 이유 없이 때만 말하고 끝내지 않는다. 답이 두 문장 이상이면 끝까지 같은 질문에 답한다. 행운의 시간과 좋은 날은 무언가 하기 좋은 때다. 참거나 조심할 때를 물으면 행운의 시간과 좋은 날을 쓰지 말고, 오늘 생길 일과 하지 말아야 할 일에서 그런 순간(예: 윗사람이 내 일을 지적할 때)을 골라 답한다.\n\n`
    : '';
  const chosen = ctx.match(/오늘 사용자가 까치와 정한 일: ([^\n(]+)/)?.[1]?.trim();
  const prompt = mode === 'reply'
    ? `오늘 사주 자료(이 안에서만 근거를 댄다):\n${ctx}\n\n${past ? `오늘 이미 나눈 대화:\n${past}\n\n` : ''}${q}\n\n이번에는 질문에 답하는 게 아니라, 까치가 물은 것에 사용자가 버튼으로 답한 걸 받아 이어 말한다. 해요체 두세 문장(~하셨군요, ~계시군요 같은 높임말, '그렇군요' 금지). 오늘 이미 나눈 대화에 나온 말(일주 소개, 점수, 날의 성격)은 되풀이하지 않는다. 첫 문장은 사용자가 누른 답을 그대로 받아 준다(답과 어긋나는 말, 사용자가 말하지 않은 사정이나 사람을 지어내지 않는다). 다음 문장은 오늘 사주 자료와 고른 상황에서 왜 그 답이 잘 맞는지 근거 하나, 그다음 그 답에 바로 이어지는 구체적인 행동 하나(메모장, 출근길 같은 틀에 박힌 행동 금지). 쪽지 결론의 선을 넘게 권하지 않는다. 사용자가 쪽지 결론과 다른 쪽을 골랐으면 존중하면서 결론의 선을 짧게 짚는다. '다음 질문:' 줄은 쓰지 않는다.\n\n까치의 말:`
    : `오늘 사주 자료(이 안에서만 근거를 댄다):\n${ctx}\n\n${past ? `오늘 이미 나눈 대화:\n${past}\n\n` : ''}사용자 질문: ${q}\n\n${whenRule}${saidAlready ? `까치가 방금까지 한 말: ${saidAlready}\n이 말에 나온 행동과 문장은 다시 쓰지 않는다. 같은 뜻도 다른 말로 바꿔 되풀이하지 않는다.\n\n` : ''}${chosen ? `사용자가 오늘 정한 일: ${chosen}. 답의 모든 문장과 다음 질문을 이 선택에 맞춘다. 반대로 움직이게 하는 말은 첫 문장부터 마지막 문장까지 한 번도 쓰지 않는다(거리 두기면 먼저 말 걸기, 같이 밥 먹기, 수다 권하기 금지. 아끼기면 결제 권하기 금지. 쉬어 가기면 연락, 만남 권하기 금지). 정한 일과 점수는 사용자도 아니 '~하기로 한 날이라'처럼 되풀이하지 않는다.\n\n` : ''}까치의 답:`;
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
  if (out.a) out.a = dropEcho(out.a);
  if (out.a && mode === 'ask' && history.length) {
    let k = dropSaid(out.a, history);
    if (k.length < 2) {
      const o = await gemini(key, `${prompt}\n(앞 답에 나온 점수, 일주 비유, 날짜, 시간, 결론은 다시 쓰지 않는다. 이번 질문에만 맞는 새 내용으로 세 문장.)`, true);
      const a2 = o.text ? dropEcho(split(o.text).a ?? '') : '';
      const k2 = a2 && !BANNED.test(plain(a2)) && !BANMAL(plain(a2)) && !wrongNums(a2, ctx).length ? dropSaid(a2, history) : [];
      if (k2.length > k.length) k = k2;
    }
    // 그래도 한 문장이면 이유가 빠진 답이 된다. 구절 겹침은 눈감고 점수 되풀이만 거른다(12-15 사장님: 왜를 잘 설명)
    if (k.length < 2) k = dropSaid(out.a, history, false);
    if (k.length) out.a = k.join(' ');
  }
  if (out.a && BANNED.test(out.a)) out.a = out.a.replace(/(기운|흐름)이라|에너지라/g, '분위기라').replace(/(기운|에너지|흐름)(이|가)/g, '분위기가').replace(/(기운|에너지|흐름)(을|를)/g, '분위기를').replace(/(기운|에너지|흐름)(은|는)/g, '분위기는').replace(/기운|에너지|흐름/g, '분위기');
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
