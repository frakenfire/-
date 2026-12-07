import { useEffect, useState } from 'react';
import { AppLayout } from '../components/AppLayout.tsx';
import { Mascot, KKACHI } from '../components/Mascot.tsx';

// 문구가 넘어갈 때마다 까치 표정도 바뀐다
const REVEAL_FACES = [KKACHI.calm, KKACHI.careful, KKACHI.base, KKACHI.happy];
import { AdBadge } from '../components/AdNotice.tsx';
import type { FortuneType } from '../types/fortune.ts';

// 몽글몽글 로딩 연출 — 쪽지 요정이 결과를 "준비하는" 과정을 보여준다.
// 단계별 멘트가 기대감(두근두근)을 만들고, 결과 타율을 높여 보이게 한다.

const COMMON_STEPS = [
  '까치가 쪽지를 물어 오는 중',
  '사주를 계산하는 중',
];

const TYPE_STEP: Record<FortuneType, string> = {
  tomorrow: '오늘의 운세를 살펴보는 중',
  month: '이번 달 운세를 정리하는 중',
  love: '연애운을 살펴보는 중',
  money: '금전운을 살펴보는 중',
  work: '직장운을 살펴보는 중',
  caution: '주의할 점을 살펴보는 중',
  luck: '행운 정보를 정리하는 중',
};

const LAST_STEP = '거의 다 됐어요';
const SPECIAL_STEP = '오늘은 자주 안 나오는 쪽지예요';

type Props = {
  fortuneType: FortuneType;
  special?: boolean;
  /** 이 로딩 뒤에 광고가 나오는지. 단계 문구는 광고 전에 끝까지 못 가므로 따로 처음부터 띄운다 */
  adNext?: boolean;
};

export function RevealScreen({ fortuneType, special, adNext = false }: Props) {
  // 광고 예고는 아래 한 줄이 처음부터 맡는다. 단계 멘트와 쪽지 고르기 화면에도
  // 같은 말을 넣었더니 한 흐름에서 세 번 읽혔다(11-18). 예고는 여기 한 곳이다.
  const steps = [
    ...COMMON_STEPS,
    TYPE_STEP[fortuneType],
    special ? SPECIAL_STEP : LAST_STEP,
  ];
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = window.setInterval(() => {
      setIdx((i) => {
        const next = Math.min(i + 1, steps.length - 1);
        if (next === steps.length - 1) window.clearInterval(t);
        return next;
      });
    }, 620);
    return () => window.clearInterval(t);
  }, [steps.length]);

  return (
    <AppLayout>
      <div className="center-hero">
        <div className="reveal-mascot">
          <Mascot src={REVEAL_FACES[idx % REVEAL_FACES.length]} size={132} className="reveal-orb" />
        </div>
        <p className="reveal-msg" key={idx}>
          {steps[idx]}
        </p>
        <div className="reveal-dots" aria-hidden>
          {steps.map((_, i) => (
            <span
              key={i}
              className={i <= idx ? 'reveal-dot reveal-dot--on' : 'reveal-dot'}
            />
          ))}
        </div>
        {adNext ? (
          <p className="note-fan__hint">
            <AdBadge label="광고" /> 결과를 보기 전에 짧은 광고가 나와요
          </p>
        ) : null}
      </div>
    </AppLayout>
  );
}
