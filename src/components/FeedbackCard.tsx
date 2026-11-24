import { useState } from 'react';
import { sendFeedback, type Feedback } from '../lib/feedback.ts';

type Props = {
  /** result: 결과 화면 끝(좋아요/아쉬워요 먼저), general: 홈 아래 의견 보내기 */
  kind: Feedback['kind'];
  /** 어떤 결과를 보고 남긴 의견인지. 생년월일, 이름은 넣지 않는다 */
  context?: Omit<Feedback, 'kind' | 'vote' | 'text'>;
  /** 오늘 이미 남겼는지 기억하는 열쇠. 같은 결과에 두 번 묻지 않는다 */
  doneKey?: string;
};

const read = (k?: string) => { try { return k ? localStorage.getItem(k) === '1' : false; } catch { return false; } };
const mark = (k?: string) => { try { if (k) localStorage.setItem(k, '1'); } catch { /* 저장이 막혀도 보내기는 된다 */ } };

// 사용자 의견 받기. 결과 화면은 한 번 누르는 평가가 먼저고, 한 줄 의견은 원하는 사람만 쓴다.
export function FeedbackCard({ kind, context, doneKey }: Props) {
  const [vote, setVote] = useState<Feedback['vote']>();
  const [open, setOpen] = useState(kind === 'general' ? false : undefined);
  const [text, setText] = useState('');
  const [sent, setSent] = useState(() => read(doneKey));
  const [busy, setBusy] = useState(false);

  async function send(v = vote, t = text) {
    setBusy(true);
    await sendFeedback({ kind, vote: v, text: t, ...context });
    mark(doneKey);
    setBusy(false);
    setSent(true);
  }

  if (sent) {
    return (
      <section className="sec-card rn-fb" aria-label="의견 보내기">
        <p className="rn-fb__done">보내 주신 의견은 풀이를 다듬는 데 쓸게요. 고마워요.</p>
      </section>
    );
  }

  if (kind === 'general' && !open) {
    return (
      <button type="button" className="btn btn--weak rn-fb__link" onClick={() => setOpen(true)}>
        불편한 점이나 바라는 점 보내기
      </button>
    );
  }

  return (
    <section className="sec-card rn-fb" aria-label="의견 보내기">
      <p className="cat4__head">{kind === 'result' ? '오늘의 운세는 어땠나요?' : '의견 보내기'}</p>
      {kind === 'result' ? (
        <div className="rn-fb__votes">
          {(['good', 'bad'] as const).map((v) => (
            <button
              key={v}
              type="button"
              className={vote === v ? 'rn-fb__vote rn-fb__vote--on' : 'rn-fb__vote'}
              aria-pressed={vote === v}
              onClick={() => {
                // 평가는 누르는 순간 보낸다. 한 줄 의견까지 쓰고 가는 사람은 적다.
                if (!vote) { void sendFeedback({ kind, vote: v, ...context }); mark(doneKey); }
                setVote(v);
              }}
            >
              {v === 'good' ? '도움이 됐어요' : '아쉬워요'}
            </button>
          ))}
        </div>
      ) : null}
      {kind === 'general' || vote ? (
        <>
          <label className="rn-fb__k" htmlFor={`fb-${kind}`}>
            {kind === 'general' ? '불편했던 점이나 더 보고 싶은 풀이를 적어 주세요.' : vote === 'bad' ? '어떤 점이 아쉬웠는지 적어 주세요. 적지 않아도 괜찮아요.' : '어떤 점이 좋았는지 적어 주세요. 적지 않아도 괜찮아요.'}
          </label>
          <textarea
            id={`fb-${kind}`}
            className="rn-fb__text"
            rows={3}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="button"
            className="btn btn--primary rn-fb__send"
            disabled={busy || !text.trim()}
            onClick={() => void send()}
          >
            보내기
          </button>
        </>
      ) : null}
    </section>
  );
}
