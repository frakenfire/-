import { useMemo, useState } from 'react';
import { AppLayout } from '../components/AppLayout.tsx';
import { KKACHI } from '../components/Mascot.tsx';
import type { YearNote } from '../lib/yearNote.ts';
import type { ConcernKey } from '../data/concerns.ts';

// 2027 정미년 쪽지(12-18 시안 승인). 광고 없이 끝까지 열린다. 끝에서 새해 첫 쪽지 알림을 묻는다
const Sents = ({ t }: { t: string }) => <>{t.split(/(?<=[.?!])\s+/).map((s) => <span key={s} className="sent">{s}</span>)}</>;

type Props = {
  note: YearNote;
  onAskNoti?: () => void;
  onShare: () => void;
  today: string;
};

export function YearScreen({ note, onAskNoti, onShare, today }: Props) {
  const [k, setK] = useState<ConcernKey>(note.fields[0].k);
  const f = useMemo(() => note.fields.find((x) => x.k === k)!, [note, k]);
  const max = Math.max(...f.months.map((x) => x.score));
  const min = Math.min(...f.months.map((x) => x.score));
  const chips = [...note.fields].sort((a, b) => 'work money love people health mind'.indexOf(a.k) - 'work money love people health mind'.indexOf(b.k));
  const newYear = today < '2027-01-01';
  return (
    <AppLayout>
      <section className="yr-card yr-top">
        <img src={KKACHI.happy} alt="" width={120} height={120} />
        <p className="yr-tag">2027 정미년 쪽지</p>
        <h1 className="yr-h">{note.head}</h1>
        <p className="yr-why"><Sents t={note.why} /></p>
        <p className="yr-sub">정미년은 2027년 2월 4일 입춘부터 시작해요.</p>
      </section>

      <section className="yr-card">
        <h2 className="yr-t">정미년 분야별 점수</h2>
        <ul className="yr-bars">
          {note.fields.map((x, i) => (
            <li key={x.k}>
              <span>{x.label}</span>
              <span className="yr-bar"><i style={{ width: `${x.score}%` }} className={i === 0 ? 'on' : x.score < 65 ? 'lo' : ''} /></span>
              <b className={i === 0 ? 'on' : ''}>{x.score}</b>
            </li>
          ))}
        </ul>
      </section>

      <section className="yr-card">
        <p className="yr-k yr-k--good">정미년에 잡을 것</p>
        <p className="yr-v"><Sents t={note.grab} /></p>
        <hr className="yr-hr" />
        <p className="yr-k">정미년에 조심할 것</p>
        <p className="yr-v"><Sents t={note.care} /></p>
      </section>

      <section className="yr-card">
        <h2 className="yr-t">정미년 열두 달</h2>
        <div className="yr-chips" role="tablist">
          {chips.map((x) => (
            <button key={x.k} type="button" role="tab" aria-selected={x.k === k} className={x.k === k ? 'on' : ''} onClick={() => setK(x.k)}>{x.label}</button>
          ))}
        </div>
        <div className="yr-months" role="img" aria-label={`${f.label}운 달별 점수. ${f.best.m}월 ${f.best.score}점이 가장 높고 ${f.hard.m}월 ${f.hard.score}점이 가장 낮아요`}>
          {f.months.map((x) => (
            <div key={x.m} className={x.score === max ? 'hi' : x.score === min ? 'lo' : ''}>
              <span>{x.score}</span>
              <i style={{ height: `${Math.max(8, (x.score - 40) * 2)}px` }} />
              <em>{x.m}</em>
            </div>
          ))}
        </div>
        <p className="yr-sub">아래 숫자는 달이에요. 정미년은 입춘인 2월 4일부터 다음 해 입춘 전까지예요.</p>
      </section>

      <section className="yr-card">
        <p className="yr-row"><span className="yr-k yr-k--good">가장 좋은 달</span><b><em className="good">{f.best.m}월</em> {f.best.score}점</b></p>
        <p className="yr-v"><Sents t={f.best.tip} /></p>
      </section>
      <section className="yr-card">
        <p className="yr-row"><span className="yr-k">조심할 달</span><b><em>{f.hard.m}월</em> {f.hard.score}점</b></p>
        <p className="yr-v"><Sents t={f.hard.tip} /></p>
      </section>

      <section className="yr-card yr-bye">
        <img src={KKACHI.happy} alt="" width={64} height={64} />
        <p>{newYear ? <><span className="sent">새해 첫 쪽지는</span><span className="sent">1월 1일 아침 10시에 물어다 드릴게요.</span></> : <><span className="sent">내일 쪽지는</span><span className="sent">아침 10시에 물어다 드릴게요.</span></>}</p>
      </section>
      <div className="yr-ctas">
        {onAskNoti ? <button type="button" className="btn btn--primary" onClick={onAskNoti}>{newYear ? '새해 첫 쪽지 알림 받기' : '아침 10시 쪽지 알림 받기'}</button> : null}
        <button type="button" className="btn btn--weak" onClick={onShare}>친구 정미년도 봐 주기</button>
      </div>
    </AppLayout>
  );
}
