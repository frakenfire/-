// 제미나이 키 연결 확인. 키 값은 찍지 않는다.
//   node --env-file=.env.gemini scripts/gemini-ping.mjs
const key = process.env.GEMINI_API_KEY?.trim();
if (!key) { console.log('키 없음: .env.gemini 에 GEMINI_API_KEY= 뒤에 키를 넣어 주세요'); process.exit(1); }
const h = { 'x-goog-api-key': key, 'content-type': 'application/json' };
const list = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: h });
console.log('모델 목록', list.status);
if (!list.ok) { console.log((await list.text()).slice(0, 300)); process.exit(1); }
const names = (await list.json()).models.map((m) => m.name.replace('models/', '')).filter((n) => /flash/.test(n) && !/image|tts|audio|live|embedding/.test(n));
console.log('쓸 수 있는 flash 모델:', names.slice(0, 12).join(', '));
const model = process.argv[2] ?? names.find((n) => /^gemini-[\d.]+-flash-lite$/.test(n)) ?? names[0];
const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
  method: 'POST', headers: h,
  body: JSON.stringify({ contents: [{ parts: [{ text: '한국어로 "안녕" 한 단어만 답해.' }] }], generationConfig: { maxOutputTokens: 40 } }),
});
const j = await r.json();
console.log('시험 호출', model, r.status, j.candidates?.[0]?.content?.parts?.[0]?.text ?? JSON.stringify(j.error ?? j).slice(0, 200));
