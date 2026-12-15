// 까치 AI 답변(11-25). 쪽지 아래 질문과 직접 묻기에 그 자리에서 새로 쓴 답을 받는다.
// 앱은 AI 키를 갖지 않는다. 우리 서버(todaynote-ai.vercel.app)가 대신 묻고 하루 한도를 건다.
// 실패하면 null 을 돌려주고, 화면은 미리 써 둔 답으로 대신한다(대화가 끊기지 않게).
import { loadTalk, saveTalk } from './storage.ts';

const AI_URL = 'https://todaynote-ai.vercel.app/api/ask';
/** 고민 하나에 하루 무료로 물을 수 있는 수, 광고 한 번에 더해 주는 수, 광고를 볼 수 있는 수(11-30 사장님: 광고 좀 더 걸고) */
// 12-03 사장님: 무료 5번, 광고 보고 3번, 한 번 더 광고 보고 3번, 거기서 끝(고민 하나에 하루 최대 11번)
export const AI_FREE = 5;
export const AI_PER_AD = 3;
export const MAX_ADS = 2;

export type AiTurn = { q: string; a: string };

// 기기 하나를 가리키는 무작위 번호. 서버 하루 한도에만 쓴다(이름, 생일은 보내지 않는다)
function deviceId(): string {
  let id = loadTalk('did');
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    saveTalk('did', id);
  }
  return id;
}

// AI 답 다듬기(12-09 하네스: 지침에서 막은 틀 문장이 가끔 새고, 앞 답에서 한 문장을 그대로 되풀이했다).
// 서버는 사장님이 말할 때만 고치니 앱에서 거른다: 틀 문장, 앞 답과 같은 문장, 점수를 억지로 끼운 문장을 뺀다. 두 문장 아래로는 줄이지 않는다
const TEMPLATE = /메모장|메모를|한 줄 적어|출근길에|퇴근길에|점심시간에|\d+점인 \S+운/;
export function tidyAnswer(a: string, before: string[]): string {
  const sents = a.match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()) ?? [a];
  const seen = new Set(before.flatMap((b) => b.match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()) ?? []));
  const keep = sents.filter((x) => !TEMPLATE.test(x) && !seen.has(x));
  // 앞 답에서 이미 말한 점수, 날짜를 또 꺼낸 문장도 뺀다(12-15 사장님: 답마다 '목요일 81점'이 되풀이됐다)
  const NUM = /\d+점|\d+월 \d+일|[월화수목금토일]요일/g;
  const said = new Set(before.flatMap((b) => b.match(NUM) ?? []));
  // 같은 구절(띄어쓰기 빼고 10자)을 앞 답이나 같은 답 앞 문장에서 또 쓴 문장도 뺀다(12-15: '돈이 새기 쉬운 날이라'가 답마다 나왔다)
  let past = before.join('').replace(/\s/g, '');
  const echo = (x: string) => { const s = x.replace(/[\s.!?]/g, ''); for (let i = 0; i + 10 <= s.length; i++) if (past.includes(s.slice(i, i + 10))) return true; return false; };
  const fresh = keep.filter((x) => { const bad = (x.match(NUM) ?? []).some((n) => said.has(n)) || echo(x); past += x.replace(/\s/g, ''); return !bad; });
  // 말풍선 하나에 다섯 문장까지. 육하원칙으로 왜까지 풀어 쓰면 네 문장으로는 '어떻게' 가 잘린다(12-15 사장님)
  return (fresh.length >= 2 ? fresh : keep.length >= 2 ? keep : sents).slice(0, 5).join(' ');
}

/** 답과, 까치가 제안하는 다음 질문 두 개 */
/** mode 'reply': 까치가 물은 것에 버튼으로 답한 걸 받아 이어 말하기(무료 횟수에 안 셈) */
export async function askKkachi(q: string, ctx: string, history: AiTurn[], mode: 'ask' | 'reply' = 'ask'): Promise<{ a: string; next: string[] } | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(AI_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ did: deviceId(), q, ctx, history: history.slice(-6), mode }),
      signal: ctrl.signal,
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { a?: string; next?: string[] };
    if (!j.a || j.a.trim().length <= 8) return null;
    const next = Array.isArray(j.next) ? j.next.filter((x) => typeof x === 'string' && x.length >= 4 && x.length <= 24).slice(0, 2) : [];
    return { a: tidyAnswer(j.a.trim(), history.map((h) => h.a)), next };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}
