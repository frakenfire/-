import { useEffect, useState } from 'react';
import { AppLayout } from '../components/AppLayout.tsx';
import { Mascot } from '../components/Mascot.tsx';
import type { FortuneType } from '../types/fortune.ts';
import type { RevealStep } from '../lib/revealSteps.ts';

// 쪽지를 고른 뒤 결과가 뜨기 전 화면.
//
// 사주를 넣은 사람에게는 그 사람의 여덟 글자와 고민을 보는 자리를 실제
// 계산값 그대로 한 줄씩 짚는다(revealSteps). 끝난 줄은 체크가 붙은 채 남아
// 위로 쌓인다 - 지금 무엇을 보고 있고, 무엇을 이미 봤는지가 한눈에 보인다.
//
// 줄은 투명도 없이 바로 그린다. 토스 웹뷰는 광고나 화면 가림에 애니메이션을
// 멈추는데, 투명에서 시작하는 줄은 그때 안 보인 채로 갇힌다.
// 차례 넘김도 setInterval 로 한다. requestAnimationFrame 은 같은 이유로 멈춘다.

const COMMON_STEPS = [
  '오늘의 쪽지를 준비하고 있어요',
  '오늘의 운세를 살펴보고 있어요',
];

const TYPE_STEP: Record<FortuneType, string> = {
  tomorrow: '오늘 내 사주를 살펴보고 있어요',
  month: '이번 달의 흐름을 살펴보고 있어요',
  love: '연애운을 살펴보고 있어요',
  money: '금전운을 살펴보고 있어요',
  work: '직장운을 살펴보고 있어요',
  caution: '오늘 조심해야 할 순간을 살펴보고 있어요',
  luck: '행운의 색과 숫자를 살펴보고 있어요',
};

const LAST_STEP = '거의 다 됐어요';
const SPECIAL_STEP = '오늘은 조금 특별한 쪽지가 나왔어요';

/** 한 줄에 머무는 시간. App 이 이 값으로 결과 화면을 여는 시각을 잡는다 */
export const REVEAL_STEP_MS = 560;

type Props = {
  fortuneType: FortuneType;
  special?: boolean;
  /** 사주로 짚는 단계. 없으면 예전처럼 짧은 안내만 돈다 */
  steps?: RevealStep[] | null;
};

export function RevealScreen({ fortuneType, special, steps: sajuSteps }: Props) {
  const plain = [
    ...COMMON_STEPS,
    TYPE_STEP[fortuneType],
    special ? SPECIAL_STEP : LAST_STEP,
  ];
  const count = sajuSteps?.length ?? plain.length;
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = window.setInterval(() => {
      setIdx((i) => {
        const next = Math.min(i + 1, count - 1);
        if (next === count - 1) window.clearInterval(t);
        return next;
      });
    }, REVEAL_STEP_MS);
    return () => window.clearInterval(t);
  }, [count]);

  if (sajuSteps && sajuSteps.length) {
    return (
      <AppLayout>
        <div className="reading">
          <div className="reading__head">
            <span className="reading__mascot" aria-hidden>
              <Mascot size={56} mood="happy" bare />
            </span>
            <p className="reading__lead">사주를 보고 있어요</p>
          </div>
          <ol className="reading__list" aria-live="polite">
            {sajuSteps.slice(0, idx + 1).map((s, i) => {
              const done = i < idx;
              return (
                <li key={i} className={done ? 'reading__step reading__step--done' : 'reading__step'}>
                  <span className="reading__mark" aria-hidden>
                    {done ? (
                      <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    ) : (
                      <span className="reading__spin" />
                    )}
                  </span>
                  <div className="reading__body">
                    <p className="reading__title">{s.title}</p>
                    {s.chips && s.chips.length ? (
                      <div className="reading__chips">
                        {s.chips.map((c) => (
                          <span key={c.k} className={c.me ? 'reading__chip reading__chip--me' : 'reading__chip'}>
                            <span className="reading__chip-k">{c.k}</span>
                            <span className="reading__chip-v">{c.v}</span>
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {s.detail ? <p className="reading__detail">{s.detail}</p> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="center-hero">
        <div className="reveal-mascot">
          <Mascot size={132} mood="happy" />
        </div>
        <p className="reveal-msg" key={idx}>
          {plain[idx]}
        </p>
        <div className="reveal-dots" aria-hidden>
          {plain.map((_, i) => (
            <span
              key={i}
              className={i <= idx ? 'reveal-dot reveal-dot--on' : 'reveal-dot'}
            />
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
