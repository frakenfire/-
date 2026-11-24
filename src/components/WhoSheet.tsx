// 쪽지를 열 때, 넣어둔 정보로 볼지 새로 넣을지 묻는 아래 시트.
// 홈 구석에 '다른 사람 보기' 링크를 두면 아무도 못 찾는다(실기기 지적).
// 여는 순간에 한 번 묻는 게 토스 앱이 하는 방식이다.
type Props = {
  name: string;
  detail: string;
  onUseSaved: () => void;
  onNew: () => void;
  onClose: () => void;
};

export function WhoSheet({ name, detail, onUseSaved, onNew, onClose }: Props) {
  // 이름 없이 저장한 사람에게 '저장된님' 이 뜨지 않게 한다
  const who = name ? `${name}님 정보` : '저장된 정보';
  return (
    <div className="who-sheet" role="dialog" aria-modal="true" aria-labelledby="who-sheet-title" onClick={onClose}>
      <div className="who-sheet__panel" onClick={(e) => e.stopPropagation()}>
        <h2 className="who-sheet__title" id="who-sheet-title">
          {who}로 볼까요?
        </h2>
        <p className="who-sheet__sub">{detail}</p>
        <button type="button" className="btn btn--primary" onClick={onUseSaved}>
          {who}로 볼게요
        </button>
        <button type="button" className="btn btn--weak" onClick={onNew}>
          다른 사람 정보 입력하기
        </button>
      </div>
    </div>
  );
}
