// 서버 코드(ai-server/api/ask.js)를 로컬에서 그대로 불러 답 품질을 본다. 키는 .env.gemini 에서.
//   node --env-file=.env.gemini scripts/try-ai.mjs
import handler from '../ai-server/api/ask.js';

const ctx = `고민: 연애
오늘 쪽지 질문: 오늘 먼저 다가가도 될까요?
쪽지 결론과 풀이: 오늘은 먼저 가볍게 말을 걸어도 괜찮은 날이에요. 다만 답을 재촉하지 말고 한 번만 보내 보세요.
오늘 연애운: 64점(보통), 어제보다 8점 하락
오늘 날의 성격: 내 생각과 고집이 강해지는 날(어제는 사람을 챙기게 되는 날)
타고난 일주(성향, 오늘 날 아님): 병오일주, 한여름 한낮의 해
오늘 생길 일: 말이 앞서기 쉬운 날이에요. 상대가 바로 답하지 않으면 서운함이 커질 수 있어요.
오늘 할 일: 그 사람이 요즘 하는 일을 묻는 메시지 하나 보내기(관심을 가볍게 보이기 좋은 날) / 점심 뒤에 연락하기(오후에 마음이 누그러져요)
하지 말아야 할 일: 답장 재촉하기(고집이 세지는 날이라 다툼이 되기 쉬워요) / 고백하기(아직 이르다)
행운의 아이템: 초록 소품, 동쪽 방향
앞으로 한 달 좋은 날: 12월 3일, 12월 11일, 피할 날: 12월 7일
내일 연애운: 71점`;

const qs = ['어제보다 왜 떨어졌어?', '할 일은 왜 그거야?', '그 사람이 먼저 연락할 가능성은 있어?', '오늘 점심 뭐 먹지?'];
const history = [];
for (const q of qs) {
  const out = await new Promise((done) => {
    const res = { code: 200, setHeader() {}, status(c) { this.code = c; return this; }, json(j) { done({ code: this.code, ...j }); }, end() { done({ code: this.code }); } };
    handler({ method: 'POST', body: { did: 'local-try', q, ctx, history } }, res);
  });
  console.log(`\n사용자: ${q}\n까치(${out.code}): ${out.a ?? out.error}
  다음 제안: ${(out.next ?? []).join(' | ')}`);
  if (out.a) history.push({ q, a: out.a });
}
