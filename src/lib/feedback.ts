import { logEvent } from './toss.ts';

// 사용자 의견을 사장님 구글 시트로 보낸다(2026-11-18 사장님: 피드백 받을 수 있게).
// 시트 쪽은 앱스스크립트 웹앱(docs/feedback-apps-script.gs)이 한 줄씩 쌓는다.
// 주소가 비어 있으면 토스 이벤트로만 남긴다. 생년월일과 이름은 보내지 않는다.
const FEEDBACK_URL = 'https://script.google.com/macros/s/AKfycbxz9MZyB28DrkXJGwXxG5oxkvfMOmHle5wCcp3iDcelvLhgU17aKhYYxOSDJWu4ZL4n/exec';

export type Feedback = {
  kind: 'result' | 'general' | 'point';
  /** 결과 화면 평가. 별점 '1점'~'5점'(12-01부터. 예전 값 good/bad 는 시트 스크립트가 글로 바꾼다) */
  vote?: string;
  text?: string;
  concern?: string | null;
  option?: string | null;
  band?: string | null;
  note?: string | null;
};

export async function sendFeedback(f: Feedback): Promise<boolean> {
  const body = { ...f, text: (f.text ?? '').trim().slice(0, 500) };
  logEvent('feedback', { kind: f.kind, vote: f.vote ?? '', has_text: body.text ? 1 : 0, concern: f.concern ?? '' });
  if (!FEEDBACK_URL) return true;
  try {
    // 앱스스크립트 웹앱은 다른 주소로 한 번 넘겨서 답하므로 응답은 읽지 않는다(no-cors).
    await fetch(FEEDBACK_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) });
    return true;
  } catch {
    return false;
  }
}
