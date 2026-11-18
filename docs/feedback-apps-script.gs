// 오늘의 마음 한장 의견 받기. 사장님 개인 구글 시트(마음 한장 피드백)에 붙은 앱스스크립트.
// 웹앱으로 배포(실행: 나, 액세스: 모든 사용자)하고 /exec 주소를 src/lib/feedback.ts 의 FEEDBACK_URL 에 넣는다.
// 앱은 이름과 생년월일을 보내지 않는다. 받은 글은 500자에서 자르고, 수식으로 읽히지 않게 막는다.
const SHEET = '피드백';
const HEAD = ['받은 시각', '어디서', '평가', '의견', '고민', '상황', '오늘 구간', '쪽지'];
const KIND = { result: '결과 화면', general: '홈' };
const VOTE = { good: '도움이 됐어요', bad: '아쉬워요' };

function doPost(e) {
  let d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { d = {}; }
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
  if (sh.getLastRow() === 0) { sh.appendRow(HEAD); sh.setFrozenRows(1); }
  // '=' '+' '-' '@' 로 시작하는 글은 시트가 수식으로 읽는다. 앞에 따옴표를 붙여 글자로 둔다.
  const t = (v) => { const s = String(v == null ? '' : v).slice(0, 500); return /^[=+\-@]/.test(s) ? "'" + s : s; };
  sh.appendRow([new Date(), t(KIND[d.kind] || d.kind), t(VOTE[d.vote] || d.vote), t(d.text), t(d.concern), t(d.option), t(d.band), t(d.note)]);
  return ContentService.createTextOutput('ok');
}
