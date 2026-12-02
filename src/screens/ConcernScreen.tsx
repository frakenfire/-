import { AppLayout } from '../components/AppLayout.tsx';
import { Mascot } from '../components/Mascot.tsx';
import { CONCERNS, type ConcernKey } from '../data/concerns.ts';
import { recentPlan } from '../lib/kkachiTalk.ts';
import { todayKey } from '../lib/dateSeed.ts';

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
  // 까치와 정한 일이 남은 고민은 '이어서' 로 표시한다. 그 고민을 골라야 까치가 어땠는지 묻는다(12-02)
  const follow = recentPlan(todayKey());
  return (
    <AppLayout onBack={onBack} step={inFlow ? 2 : 1} totalSteps={inFlow ? 4 : 3}>
      <div className="ask-hero">
        <span className="ask-hero__art" aria-hidden>
          <Mascot mood="grin" size={72} />
        </span>
        <div className="ask-hero__text">
          <h2 className="h2">{userName ? `${userName}님, 어떤 고민이 있나요?` : '어떤 고민이 있나요?'}</h2>
          <p className="lead">고민을 하나 고르면 그에 맞는 오늘의 답을 알려 드려요.</p>
        </div>
      </div>

      <div className="concern-list">
        {CONCERNS.map((c) => (
          <button key={c.key} type="button" className="concern-row" onClick={() => onSelect(c.key)}>
            <span className="concern-row__body">
              <span className="concern-row__label">{c.label}</span>
              {follow?.concern === c.key ? (
                <span className="concern-row__follow">{follow.when} 정한 일, 까치랑 이어서 이야기해요</span>
              ) : (
                <span className="concern-row__hook">{c.hook}</span>
              )}
            </span>
            <span className="concern-row__c" aria-hidden>
              ›
            </span>
          </button>
        ))}
      </div>
    </AppLayout>
  );
}
