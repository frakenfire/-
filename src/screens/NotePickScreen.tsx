import { useEffect, useState } from 'react';
import { AppLayout } from '../components/AppLayout.tsx';
import { NoteCard } from '../components/NoteCard.tsx';
import { NOTE_PICK_TITLE, NOTE_PICK_LEAD, FAQ_POOL } from '../data/copy.ts';
import type { Note } from '../types/fortune.ts';
import { Sentences } from '../components/Sentences.tsx';
import { AdBadge } from '../components/AdNotice.tsx';
import { Mascot } from '../components/Mascot.tsx';

type Props = {
  notes: Note[];
  busy: boolean;
  openingId?: string;
  fortuneLabel: string;
  onPick: (notes: Note[]) => void;
  onBack: () => void;
  /** 회전 값 — 제목·한마디·힌트·질문답이 뽑을 때마다 돌아간다 */
  spin?: number;
  /** 사주가 후보 선정에 반영됐는지 — 근거를 화면에서 밝힌다 */
  personal?: boolean;
  /** 고르면 결과 전에 광고가 나오는지. 누르기 전에 알린다(11-18 검토 반려: 예상 못 한 시점 광고) */
  adNext?: boolean;
};

// 접힌 쪽지 여섯 장 중 한 장 선택. 누르면 그 쪽지가 펼쳐지는 모션.

export function NotePickScreen({
  notes,
  busy,
  openingId,
  onPick,
  onBack,
  personal = false,
  spin = 0,
  adNext = false,
}: Props) {
  // 한 장만 고른다. 누르면 바로 열린다.
  const [picked, setPicked] = useState<string | null>(null);
  function toggle(note: Note) {
    if (busy || picked) return;
    setPicked(note.id);
    window.setTimeout(() => onPick([note]), 260);
  }
  const [faqIdx, setFaqIdx] = useState(() => spin % FAQ_POOL.length);
  useEffect(() => {
    const t = window.setInterval(() => setFaqIdx((i) => (i + 1) % FAQ_POOL.length), 4000);
    return () => window.clearInterval(t);
  }, []);

  return (
    <AppLayout onBack={busy ? undefined : onBack} step={4} totalSteps={4}>
      {/* 고민 고르기와 같이 까치가 말을 건다(12-02 사장님: 까치를 화면 전체에) */}
      <div className="ask-hero">
        <span className="ask-hero__art" aria-hidden>
          <Mascot mood="grin" size={72} />
        </span>
        <div className="ask-hero__text">
          <h2 className="h2" data-screen="pick">{NOTE_PICK_TITLE}</h2>
          {personal ? <p className="lead">{NOTE_PICK_LEAD}</p> : null}
        </div>
      </div>
      {/* 누르기 전에 알려야 한다. 로딩 화면에만 두었더니 검토에서 '예상 못 한 시점 광고'로 반려(11-18) */}
      {adNext ? (
        <p className="pick-ad">
          <AdBadge label="광고" /> 고른 쪽지는 짧은 광고 뒤에 열려요
        </p>
      ) : null}
      <div className="note-stage">
      <div className="note-grid">
        {notes.map((note, i) => (
          <NoteCard
            key={note.id}
            note={note}
            faceDown
            state={
              picked
                ? picked === note.id
                  ? 'opening'
                  : 'dim'
                : openingId
                  ? openingId === note.id
                    ? 'opening'
                    : 'dim'
                  : 'idle'
            }
            teaser={`${i + 1}번`}
            onClick={() => toggle(note)}
          />
        ))}
      </div>
      {picked ? <p className="note-fan__hint">열어 볼게요</p> : null}
      </div>

      {/* 아래는 비워두지 않는다. 어떻게 뽑히는지, 자주 묻는 것 다섯 줄 */}
      <section className="sec faq">
        <div className="sec__head">
          <h2 className="sec__title">자주 묻는 질문</h2>
          <span className="faq__count">{faqIdx + 1} / {FAQ_POOL.length}</span>
        </div>
        {/* 한 칸만 보이며 돌아간다. 4초마다 다음, 누르면 바로 다음 */}
        <button type="button" className="faq__card" onClick={() => setFaqIdx((i) => (i + 1) % FAQ_POOL.length)}>
          <span key={faqIdx} className="faq__inner">
            <span className="faq__q">{FAQ_POOL[faqIdx].q}</span>
            <Sentences className="faq__a" text={FAQ_POOL[faqIdx].a} />
          </span>
          <span className="faq__dots" aria-hidden>
            {FAQ_POOL.map((f, i) => (
              <i key={f.q} className={i === faqIdx ? 'faq__dot faq__dot--on' : 'faq__dot'} />
            ))}
          </span>
        </button>
      </section>

      {/* 제목이 이미 '하나만 골라볼까요' 라고 묻는다. 바닥에 같은 말을 한 번 더
          붙여두면 빈 화면을 메우려는 문장으로 읽힌다. 펼치는 중일 때만 한 줄. */}
      {busy ? <p className="note-hint">까치가 쪽지를 물어 오는 중이에요</p> : null}
    </AppLayout>
  );
}
