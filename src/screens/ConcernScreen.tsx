import { AppLayout } from '../components/AppLayout.tsx';
import { Art, CONCERN_ART } from '../components/Art.tsx';
import { CONCERNS, type ConcernKey } from '../data/concerns.ts';
import { Sentences } from '../components/Sentences.tsx';

type Props = {
  userName: string | null;
  onSelect: (key: ConcernKey) => void;
  onBack: () => void;
  /** 쪽지 뽑기 흐름 안이면 네 단계 중 두 번째다 */
  inFlow?: boolean;
};

// 상담 1단계 — 요즘 뭐가 고민인지 하나만 고른다.
// 한 화면에 질문 하나. 고른 뒤에 상황을 한 번 더 좁히고, 그다음에 생년월일을 받는다.
export function ConcernScreen({ userName, onSelect, onBack, inFlow = false }: Props) {
  return (
    <AppLayout onBack={onBack} step={inFlow ? 2 : 1} totalSteps={inFlow ? 4 : 3}>
      <div className="ask-hero">
        <span className="ask-hero__art" aria-hidden>
          <Art name="crystal" size={72} />
        </span>
        <div className="ask-hero__text">
          <h2 className="h2">{userName ? `${userName}님, 어떤 고민이 있나요?` : '어떤 고민이 있나요?'}</h2>
          <p className="lead">하나만 고르면 그 고민으로 오늘의 답이 나와요.</p>
        </div>
      </div>

      <div className="concern-list">
        {CONCERNS.map((c) => (
          <button key={c.key} type="button" className="concern-row" onClick={() => onSelect(c.key)}>
            <span className="concern-row__icon" aria-hidden>
              <Art name={CONCERN_ART[c.key]} size={30} />
            </span>
            <span className="concern-row__body">
              <span className="concern-row__label">{c.label}</span>
              <span className="concern-row__hook">{c.hook}</span>
            </span>
            <span className="concern-row__c" aria-hidden>
              ›
            </span>
          </button>
        ))}
      </div>

      <Sentences className="ask-foot" text="오늘의 답, 오늘 할 일과 미룰 일, 좋은 시간을 내 사주로 계산해요." />
    </AppLayout>
  );
}
