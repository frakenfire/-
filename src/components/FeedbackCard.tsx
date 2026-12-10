import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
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
  // 별점(1~5). 시트에는 '4점' 처럼 평가 칸에 들어간다
  const [stars, setStars] = useState(0);
  const [open, setOpen] = useState(kind === 'general' ? false : undefined);
  const [text, setText] = useState('');
  const [sent, setSent] = useState(() => read(doneKey));
  // 평가는 하루 한 번. 이미 남긴 날 다시 열면 고맙다는 말도 띄우지 않는다(12-10 사장님: 계속 떠 있다)
  // 안 누르고 넘어가도 그날은 한 번 보여 준 걸로 친다. 분야를 바꿀 때마다 또 묻지 않는다
  const [already] = useState(() => kind === 'result' && (read(doneKey) || read(doneKey && `${doneKey}:shown`)));
  useEffect(() => { if (kind === 'result' && !already) mark(doneKey && `${doneKey}:shown`); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [busy, setBusy] = useState(false);

  async function send(t = text) {
    setBusy(true);
    // 별점은 누를 때 이미 보냈다. 한마디를 적었을 때만 별점과 같이 한 번 더 보낸다(안 적었으면 그냥 끝)
    if (t.trim() || kind === 'general') await sendFeedback({ kind, vote: stars ? `${stars}점` : undefined, text: t, ...context });
    mark(doneKey);
    setBusy(false);
    setSent(true);
  }

  if (already) return null;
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
        // 별 다섯 개(12-01 사장님: 별점으로). 누르는 순간 보낸다. 한마디까지 쓰고 가는 사람은 적다
        <div className="rn-fb__stars" role="radiogroup" aria-label="별점">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={stars === n}
              aria-label={`${n}점`}
              className={n <= stars ? 'rn-fb__star rn-fb__star--on' : 'rn-fb__star'}
              onClick={() => {
                void sendFeedback({ kind, vote: `${n}점`, ...context });
                mark(doneKey);
                setStars(n);
              }}
            >
              <Star size={34} strokeWidth={1.6} fill={n <= stars ? 'currentColor' : 'none'} aria-hidden />
            </button>
          ))}
        </div>
      ) : null}
      {kind === 'general' || stars ? (
        <>
          <label className="rn-fb__k" htmlFor={`fb-${kind}`}>
            {kind === 'general' ? '불편했던 점이나 더 보고 싶은 풀이를 적어 주세요.' : stars <= 3 ? '아쉬웠던 점이 있다면 적어 주세요.' : '좋았던 점이 있다면 적어 주세요.'}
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
            // 결과 평가는 별점만으로도 보낼 수 있다. 적어 달라고 해 놓고 버튼을 막으면 안 된다(12-01)
            disabled={busy || (kind === 'general' && !text.trim())}
            onClick={() => void send()}
          >
            보내기
          </button>
        </>
      ) : null}
    </section>
  );
}
