import { useEffect, useRef, useState } from 'react';
import { Bot, Me, Pick } from '../components/KkachiChat.tsx';
import { KKACHI } from '../components/Mascot.tsx';
import { parseBirth } from '../lib/birth.ts';
import { computeFourPillars, type BirthInput } from '../lib/fourPillars.ts';
import { ELEMENT_KO, type Element } from '../lib/saju.ts';
import { hasBatchim } from '../lib/josa.ts';
import { RELATION_QS, relationAnswer } from '../data/compatRelation.ts';
import { Sentences } from '../components/Sentences.tsx';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';
import { Icon } from '../components/Icon.tsx';
import { Art } from '../components/Art.tsx';
import { AppLayout } from '../components/AppLayout.tsx';
import { AdBadge } from '../components/AdNotice.tsx';
import { adsLive } from '../lib/ads.ts';
import { Disclaimer } from '../components/Disclaimer.tsx';
import { ZODIACS, findZodiac, zodiacYears, type ZodiacId, type Zodiac } from '../data/zodiac.ts';
import { STAR_SIGNS, findStarSign, type StarSignId } from '../data/starSign.ts';
import { computeCompat, type CompatResult } from '../lib/compat.ts';
import { computeStarCompat } from '../lib/starCompat.ts';
import { saveCompatCard } from '../lib/compatCard.ts';
import { scoreColor, scoreTextColor } from '../lib/luck.ts';
import {
  RELATIONS,
  addSavedPerson,
  loadSavedPeople,
  relationMeta,
  removeSavedPerson,
  type RelationKey,
  type SavedPerson,
} from '../lib/storage.ts';

type Mode = 'zodiac' | 'star';

type Props = {
  dateKey: string;
  initialMyZodiac: ZodiacId | null;
  initialMyStar: StarSignId | null;
  onSaveMyZodiac: (id: ZodiacId) => void;
  onSaveMyStar: (id: StarSignId) => void;
  onBack: () => void;
  onAdUnlock: () => Promise<boolean>;
  onShare: (text: string, path?: string) => Promise<boolean>;
  /** 친구가 보낸 궁합 링크로 들어왔으면 보낸 사람의 띠(12-03). 상대 칸에 미리 넣는다 */
  initialFriendZodiac?: ZodiacId | null;
  onToast: (msg: string) => void;
  /** 내 생년월일. 있으면 까치가 상대를 물어 두 사람 사주로 본다(12-09) */
  myBirth?: BirthInput | null;
};

// 타고난 사이: 두 사람 일간(사주에서 나를 뜻하는 글자)의 오행을 견준다(12-09 사장님: 띠만 보면 이상하다)
const GEN: Record<Element, Element> = { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' };
const raseo = (w: string) => `${w}${hasBatchim(w) ? '이라서' : '라서'}`;
function bondLine(me: Element, you: Element, call: string): string {
  const a = ELEMENT_KO[me];
  const b = ELEMENT_KO[you];
  if (me === you) return `나도 ${call}도 ${raseo(a)} 고집 부리는 데가 닮은 사이예요.`;
  if (GEN[you] === me) return `${call}은 ${b}, 나는 ${raseo(a)} ${call}이 나를 키워 주는 사이예요.`;
  if (GEN[me] === you) return `나는 ${a}, ${call}은 ${raseo(b)} 내가 ${call}을 키워 주는 사이예요.`;
  if (GEN[GEN[me]] === you) return `나는 ${a}, ${call}은 ${raseo(b)} 내가 ${call}을 다잡아 주는 사이예요.`;
  return `${call}은 ${b}, 나는 ${raseo(a)} ${call}이 나를 다잡아 주는 사이예요.`;
}
const SKIP_NAME = '이름 없이 볼게요';
const SEND = '보내 볼게요';
const SAVE_CARD = '카드로 저장할래요';
const OTHER = '다른 사람이랑도 볼래요';
const FIX = '이 사람 정보 고칠래요';
const MANAGE = '저장한 사람 고치기';
const birthKo = (b: string) => `${Number(b.slice(0, 4))}년 ${Number(b.slice(5, 7))}월 ${Number(b.slice(8))}일`;
const NO_BIRTH = '생일은 몰라요, 띠만 알아요';
type Who = { rel: RelationKey | null; name: string | null; birth: string | null };

// 궁합 — 로그인 없이 되는 바이럴 훅. 띠/별자리 두 방식 지원(광고/공유로 잠금 해제).

// 오늘 연 궁합. 저장한 사람을 다시 눌렀는데 또 광고를 보라고 하면 '다음에는 바로
// 확인할 수 있어요' 가 거짓말이 된다. 날짜와 함께 두어 다음 날에는 저절로 다시 잠긴다.
const UNLOCK_KEY = 'tomorrowNoteCompatUnlocked';

function loadUnlocked(dateKey: string): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(UNLOCK_KEY) ?? 'null');
    return v?.date === dateKey && Array.isArray(v.ids) ? v.ids : [];
  } catch {
    return [];
  }
}

function saveUnlocked(dateKey: string, ids: string[]) {
  try {
    window.localStorage.setItem(UNLOCK_KEY, JSON.stringify({ date: dateKey, ids }));
  } catch {
    /* 저장이 안 되면 이번 화면에서만 열린다 */
  }
}

// 띠는 글자 배지로, 별자리는 별 아이콘으로 그린다.
//
// 전에는 별자리를 ♈~♓ 기호 그대로 그리면서 '색 없는 활자 기호라 그림
// 이모지와 다르다'고 적어뒀다. 틀렸다. 크로미움에서 찍어 보니 열두 개가
// 전부 빨강·주황·초록·보라로 꽉 찬 그림 이모지로 나왔다. 기기마다 그림이
// 달라지는 것도, 초록·빨강이 화면에 뜨는 것도 이 앱이 피하려던 것이다.
// 별자리 열둘은 첫 글자가 겹쳐(사자/사수, 물병/물고기, 천칭/전갈) 글자
// 배지로는 안 갈린다. 이름이 늘 옆에 붙어 있으니 배지는 '이건 별자리다'
// 만 말하면 된다.
function PickMark({ item, size = 24 }: { item: { emoji: string; label: string }; size?: number }) {
  if (item.label.endsWith('띠')) {
    return <ZodiacBadge zodiac={item as Zodiac} size={size} />;
  }
  return (
    <span className="zbadge" style={{ width: size, height: size }} aria-hidden>
      <Art name="star" size={Math.round(size * 0.8)} />
    </span>
  );
}

export function CompatScreen({
  dateKey,
  initialMyZodiac,
  initialMyStar,
  onSaveMyZodiac,
  onSaveMyStar,
  onBack,
  onAdUnlock,
  onShare,
  onToast,
  initialFriendZodiac = null,
  myBirth = null,
}: Props) {
  const [mode, setMode] = useState<Mode>('zodiac');

  // 띠 연도는 오늘이 아니라 dateKey 에서 뽑는다. 이 앱의 화면은 전부 날짜
  // 하나로 결정되고, 같은 날짜면 몇 번을 봐도 같은 글자가 나와야 한다.
  const thisYear = Number(dateKey.slice(0, 4));

  const [myZodiac, setMyZodiac] = useState<ZodiacId | null>(initialMyZodiac);
  const [friendZodiac, setFriendZodiac] = useState<ZodiacId | null>(initialFriendZodiac);
  const [myStar, setMyStar] = useState<StarSignId | null>(initialMyStar);
  const [friendStar, setFriendStar] = useState<StarSignId | null>(null);

  // 아직 내 띠(기본 모드)가 없으면 바로 선택 화면부터 열어 탭 한 번을 줄인다.
  const [picking, setPicking] = useState<'my' | 'friend' | null>(initialMyZodiac ? null : 'my');
  const [unlockedIds, setUnlockedIds] = useState<string[]>(() => loadUnlocked(dateKey));
  const [busy, setBusy] = useState(false);
  const [savedPeople, setSavedPeople] = useState<SavedPerson[]>(() => loadSavedPeople());

  // 까치가 묻는 궁합(12-09): 누구랑 → 부르는 이름 → 생일(모르면 띠). 친구가 보낸 링크로 왔으면 예전처럼 띠로 바로 본다
  const talk = mode === 'zodiac' && !!myZodiac && !initialFriendZodiac;
  const [who, setWho] = useState<Who>({ rel: null, name: null, birth: null });
  const [nameDraft, setNameDraft] = useState('');
  const [birthDraft, setBirthDraft] = useState('');
  const [birthWarn, setBirthWarn] = useState(false);
  const [zodiacAsk, setZodiacAsk] = useState(false);
  const [manage, setManage] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [curId, setCurId] = useState<string | null>(null);
  const call = who.name ? `${who.name}님` : '그 사람';
  const myEl = myBirth ? computeFourPillars(myBirth).dayMaster.el : null;
  const youBirth = who.birth ? parseBirth(who.birth, null) : null;
  const bond = talk && myEl && youBirth ? bondLine(myEl, computeFourPillars(youBirth).dayMaster.el, call) : null;
  const talkEnd = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  // 쪽지가 열리면 쪽지 머리로, 아니면 대화 끝으로
  useEffect(() => { if (!talk || !who.rel) return; if (noteRef.current) noteRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); else talkEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [who, zodiacAsk, friendZodiac, talk, unlockedIds]);
  function settle(z: ZodiacId, birth: string | null) {
    setFriendZodiac(z);
    setWho((w) => ({ ...w, birth }));
    if (!who.rel) return;
    // 고치는 중이면 옛 정보를 지우고 새로 저장한다
    if (editId) { removeSavedPerson(editId); setEditId(null); }
    // 본 사람은 알아서 저장해 둔다. 다음에는 첫 질문에서 바로 고를 수 있다
    const person = { mode: 'zodiac' as const, value: z, relation: who.rel, ...(who.name ? { name: who.name } : {}), ...(birth ? { birth } : {}) };
    const { list } = addSavedPerson(person);
    setSavedPeople(list);
    setCurId(list.find((x) => x.value === z && x.relation === person.relation && (x.name ?? '') === (person.name ?? ''))?.id ?? null);
  }
  function submitBirth() {
    const d = birthDraft.replace(/\D/g, '');
    const iso = d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : '';
    const b = iso ? parseBirth(iso, null) : null;
    if (!b) { setBirthWarn(true); return; }
    setBirthWarn(false);
    settle(computeFourPillars(b).zodiac, iso);
  }
  function restartTalk() {
    setWho({ rel: null, name: null, birth: null });
    setNameDraft(''); setBirthDraft(''); setZodiacAsk(false); setFriendZodiac(null); setManage(false); setEditId(null); setCurId(null);
  }
  // 저장한 사람 고치기(12-09 사장님: 박혀 있으면 안 된다): 관계부터 다시 묻고, 이름과 생일 칸은 원래 값으로 채워 둔다
  function editPerson(p: SavedPerson) {
    restartTalk();
    setEditId(p.id);
    setNameDraft(p.name ?? '');
    setBirthDraft(p.birth ? p.birth.replace(/-/g, '') : '');
  }
  const savedZ = savedPeople.filter((p) => p.mode === 'zodiac');
  const savedLabel = (p: SavedPerson) => `${p.name ?? findZodiac(p.value)?.label ?? ''} (${relationMeta(p.relation).label})`;

  const my = mode === 'zodiac' ? myZodiac : myStar;
  const friend = mode === 'zodiac' ? friendZodiac : friendStar;
  const myLabel = mode === 'zodiac' ? findZodiac(myZodiac ?? '') : findStarSign(myStar ?? '');
  const friendLabel = mode === 'zodiac' ? findZodiac(friendZodiac ?? '') : findStarSign(friendStar ?? '');
  const ready = !!(my && friend);
  const result: CompatResult | null = ready
    ? mode === 'zodiac'
      ? computeCompat(dateKey, myZodiac!, friendZodiac!)
      : computeStarCompat(dateKey, myStar!, friendStar!)
    : null;

  const options = mode === 'zodiac' ? ZODIACS : STAR_SIGNS;
  const modeLabel = mode === 'zodiac' ? '띠' : '별자리';

  const pairId = ready ? `${mode}:${my}:${friend}` : '';
  const unlocked = ready && unlockedIds.includes(pairId);
  function markUnlocked() {
    if (!pairId || unlockedIds.includes(pairId)) return;
    const next = [...unlockedIds, pairId];
    setUnlockedIds(next);
    saveUnlocked(dateKey, next);
  }


  // 내 사람들 랭킹 — 오늘 나랑 저장된 사람들 중 누가 가장 잘 맞는지 한눈에.
  const savedRanked = savedPeople
    .map((p) => {
      const label = p.mode === 'zodiac' ? findZodiac(p.value) : findStarSign(p.value);
      const canScore = p.mode === 'zodiac' ? !!myZodiac : !!myStar;
      const score = canScore
        ? p.mode === 'zodiac'
          ? computeCompat(dateKey, myZodiac!, p.value as ZodiacId).score
          : computeStarCompat(dateKey, myStar!, p.value as StarSignId).score
        : null;
      return { person: p, label, score };
    })
    .filter((r) => r.label)
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

  function pickSaved(p: SavedPerson) {
    setMode(p.mode);
    if (p.mode === 'zodiac') setFriendZodiac(p.value as ZodiacId);
    else setFriendStar(p.value as StarSignId);
    setPicking(null);
  }

  function saveCurrentFriend(relation: RelationKey) {
    if (!friend) return;
    const { list, saved, duplicate } = addSavedPerson({ mode, value: friend, relation });
    setSavedPeople(list);
    if (duplicate) onToast('이미 저장돼 있어요');
    else if (saved) onToast('내 사람으로 저장했어요. 다음에는 위쪽 순위에서 바로 볼 수 있어요');
    else onToast('저장 공간이 부족해서 저장하지 못했어요');
  }

  function forgetPerson(id: string) {
    setSavedPeople(removeSavedPerson(id));
  }

  function switchMode(next: Mode) {
    setMode(next);
    setPicking(null);
  }

  function choose(id: string) {
    if (picking === 'my') {
      if (mode === 'zodiac') {
        setMyZodiac(id as ZodiacId);
        onSaveMyZodiac(id as ZodiacId);
      } else {
        setMyStar(id as StarSignId);
        onSaveMyStar(id as StarSignId);
      }
      setPicking(friend ? null : 'friend');
    } else if (picking === 'friend') {
      if (mode === 'zodiac') setFriendZodiac(id as ZodiacId);
      else setFriendStar(id as StarSignId);
      setPicking(null);
    }
  }

  async function unlockByAd() {
    if (busy) return;
    setBusy(true);
    try {
      const ok = await onAdUnlock();
      if (ok) markUnlocked();
      else onToast('광고를 불러오지 못했어요. 한 번 더 눌러 주세요');
    } catch {
      onToast('광고를 불러오지 못했어요');
    } finally {
      setBusy(false);
    }
  }

  // 받은 사람이 링크를 누르면 궁합 화면이 열리고 내 띠가 상대 칸에 들어가 있다. 자기 띠만 고르면 바로 우리 궁합이 나온다
  // 첫 화면 주소에 값을 붙인다. '/compat' 같은 경로는 토스가 첫 화면을 내주지 않으면 빈 화면이 될 수 있다(12-03 점검)
  const invitePath = () => (mode === 'zodiac' && myZodiac ? `/?go=compat&with=${myZodiac}` : '/?go=compat');

  async function unlockByShare() {
    if (busy || !myLabel || !friendLabel) return;
    setBusy(true);
    try {
      const invite = `[까치가 물어다 준 운세] 궁합\n${myLabel.label} × ${friendLabel.label}, 오늘 우리 ${modeLabel} 궁합은 몇 점일까요?\n나도 보러가기`;
      const ok = await onShare(invite, invitePath());
      if (ok) {
        markUnlocked();
        onToast('공유했어요. 궁합 결과를 열었어요');
      }
      // 취소/실패 시엔 잠금 유지 (보상 위장 금지) — 별도 안내 없이 조용히.
    } catch {
      onToast('공유하지 못했어요. 다시 눌러 주세요');
    } finally {
      setBusy(false);
    }
  }

  function bragText() {
    if (!myLabel || !friendLabel || !result) return '';
    const ohaeng = result.elements
      ? `\n${result.elements.aKo} × ${result.elements.bKo}, ${result.elements.flowKo}`
      : '';
    return `[까치가 물어다 준 운세] 궁합\n${myLabel.label} × ${friendLabel.label} ${result.score}점, ${result.archetype}${ohaeng}\n"${result.headline}"\n\n나도 궁합 보러가기`;
  }

  async function brag() {
    const text = bragText();
    if (!text) return;
    const ok = await onShare(text, invitePath());
    onToast(ok ? '궁합을 공유했어요' : '공유하지 못했어요. 다시 눌러 주세요');
  }

  // 스토리에 올리는 바이럴 카드 — 광고 없이(확산 우선) 바로 이미지 저장.
  async function saveCard() {
    if (busy || !myLabel || !friendLabel || !result) return;
    setBusy(true);
    try {
      const ok = await saveCompatCard({ modeLabel, me: myLabel, friend: friendLabel, result });
      onToast(ok ? '궁합 카드를 저장했어요. 스토리에 올려 보세요' : '저장하지 못했어요');
    } catch {
      onToast('저장하는 중에 문제가 생겼어요');
    } finally {
      setBusy(false);
    }
  }

  // 띠/별자리 고르는 중
  if (picking) {
    return (
      <AppLayout
        onBack={picking === 'friend' && !friend ? () => setPicking(null) : onBack}
        title="궁합"
      >
        {/* 처음 고르는 단계에서도 띠/별자리를 바꿀 수 있어야 한다.
            (홈 배너가 '띠 또는 별자리만 고르면' 이라고 약속한다) */}
        {picking === 'my' ? (
          <div className="seg-tabs">
            <button
              type="button"
              className={mode === 'zodiac' ? 'seg-tab seg-tab--on' : 'seg-tab'}
              onClick={() => setMode('zodiac')}
            >
              띠 궁합
            </button>
            <button
              type="button"
              className={mode === 'star' ? 'seg-tab seg-tab--on' : 'seg-tab'}
              onClick={() => setMode('star')}
            >
              별자리 궁합
            </button>
          </div>
        ) : null}
        <h2 className="h2">
          {picking === 'my' ? `내 ${modeLabel}는 무엇인가요?` : `상대는 무슨 ${modeLabel}인가요?`}
        </h2>
        <Sentences
          className="lead"
          text={picking === 'my'
            ? `내 ${modeLabel}를 먼저 고른 뒤 궁합을 볼 상대의 ${modeLabel}를 골라 주세요. 생년월일은 필요 없어요.`
            : `궁합을 볼 상대의 ${modeLabel}를 골라 주세요. 생년월일은 필요 없어요.`}
        />
        {/* 이름만 열둘 늘어놓으면 '나 92년생인데 무슨 띠지' 에서 막힌다.
            생년과 생일은 다들 알지만 자기 띠·별자리 이름은 모르는 사람이 많다.
            띠에는 최근 생년 셋, 별자리에는 날짜 범위를 같이 둔다.
            배지는 안 붙인다. 띠 배지는 담는 글자가 '쥐'고 이름이 '쥐띠'라 같은
            글자를 두 번 쓰는 꼴이고, 별자리 배지는 열둘이 전부 같은 별 모양이라
            아무것도 안 갈린다. 빈 자리를 메우려고 뜻 없는 것을 넣는 건 여백을
            콘텐츠로 위장하는 것이다. */}
        <div className="zodiac-grid zodiac-grid--full picker-grid">
          {options.map((z) => (
            <button key={z.id} type="button" className="zodiac-chip" onClick={() => choose(z.id)}>
              <PickMark item={z} size={52} />
              <span className="zodiac-chip__label">{z.label}</span>
              <span className="zodiac-chip__sub num">
                {'dateRange' in z ? z.dateRange : `${zodiacYears(z.id as ZodiacId, thisYear).join(', ')}년생`}
              </span>
            </button>
          ))}
        </div>
        <p className="pick-foot">
          <span className="pick-foot__lock" aria-hidden><Icon name="lock" size={18} /></span>
          이름이나 생년월일 없이 {modeLabel}만으로 궁합을 볼 수 있어요
        </p>
        {/* 띠가 바뀌는 자리는 1월 1일이 아니라 입춘이다. 연도는 고르는 데
            쓰는 실마리지 판정이 아니라서, 어긋나는 구간을 적어둔다. */}
        {mode === 'zodiac' ? (
          <p className="pick-foot pick-foot--note">1월이나 2월 초에 태어났다면 한 해 앞의 띠일 수 있어요</p>
        ) : null}
      </AppLayout>
    );
  }

  return (
    <AppLayout onBack={onBack} title="궁합">
      <div className="seg-tabs">
        <button
          type="button"
          className={mode === 'zodiac' ? 'seg-tab seg-tab--on' : 'seg-tab'}
          onClick={() => switchMode('zodiac')}
        >
          {talk ? '사주 궁합' : '띠 궁합'}
        </button>
        <button
          type="button"
          className={mode === 'star' ? 'seg-tab seg-tab--on' : 'seg-tab'}
          onClick={() => switchMode('star')}
        >
          별자리 궁합
        </button>
      </div>

      {/* 아직 아무것도 안 고른 상태면 선택 영역을 남은 공간 중앙에 채워
          제목·버튼이 상단에 쏠려 아래가 비는 걸 막는다. */}
      {/* 결과 화면에서 넘어오면 내 띠는 이미 있다. 이 화면에서 할 일은 상대 띠 고르기 하나다 */}
      {talk ? (
        <section className="kc kc--next" aria-label="까치랑 궁합 보기">
          <Bot face={KKACHI.base}>{(editId ? ['정보를 다시 받을게요.', '그 사람이랑 어떤 사이예요?'] : ['누구랑 궁합 볼까요?', savedZ.length ? '전에 본 사람은 눌러서 바로 볼 수 있어요.' : '연인, 친구, 가족 누구든 괜찮아요.']).map((t) => <span key={t} className="kc-s">{t}</span>)}</Bot>
          {!who.rel ? (
            <>
              <Pick
                options={[...(editId ? [] : savedZ.map(savedLabel)), ...RELATIONS.map((r) => r.label), ...(savedZ.length && !editId ? [MANAGE] : [])]}
                onStop={null}
                onPick={(v) => {
                  if (v === MANAGE) { setManage((m) => !m); return; }
                  const p = savedZ.find((x) => savedLabel(x) === v);
                  if (p) { setWho({ rel: p.relation, name: p.name ?? '', birth: p.birth ?? null }); setFriendZodiac(p.value as ZodiacId); setCurId(p.id); return; }
                  setWho({ rel: RELATIONS.find((r) => r.label === v)!.key, name: null, birth: null });
                }}
              />
              {manage ? (
                <ul className="cmp-people" aria-label="저장한 사람">
                  {savedZ.map((p) => (
                    <li key={p.id} className="cmp-people__row">
                      <span className="cmp-people__who">
                        <b>{savedLabel(p)}</b>
                        <span>{p.birth ? birthKo(p.birth) : `${findZodiac(p.value)?.label ?? ''}만 알아요`}</span>
                      </span>
                      <button type="button" className="cmp-people__btn" onClick={() => editPerson(p)}>고치기</button>
                      <button type="button" className="cmp-people__btn" onClick={() => setSavedPeople(removeSavedPerson(p.id))}>지우기</button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : <Me text={relationMeta(who.rel).label} />}
          {who.rel ? <Bot face={KKACHI.base}>그 사람을 뭐라고 부를까요?</Bot> : null}
          {who.rel && who.name === null ? (
            <form className="cmp-ask" onSubmit={(e) => { e.preventDefault(); setWho((w) => ({ ...w, name: nameDraft.trim() })); }}>
              <input className="field__input" type="text" maxLength={10} placeholder="이름이나 애칭" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} aria-label="부르는 이름" />
              <button type="submit" className="btn btn--primary" disabled={!nameDraft.trim()}>다음</button>
              <Pick options={[SKIP_NAME]} onStop={null} onPick={() => setWho((w) => ({ ...w, name: '' }))} />
            </form>
          ) : who.rel ? <Me text={who.name || SKIP_NAME} /> : null}
          {who.name !== null ? <Bot face={KKACHI.base}>{who.name ? `${who.name}님` : '그 사람'} 생일을 알려 주세요.</Bot> : null}
          {who.name !== null && !friendZodiac ? (
            zodiacAsk ? (
              <div className="zodiac-grid zodiac-grid--full picker-grid">
                {ZODIACS.map((z) => (
                  <button key={z.id} type="button" className="zodiac-chip" onClick={() => settle(z.id as ZodiacId, null)}>
                    <PickMark item={z} size={52} />
                    <span className="zodiac-chip__label">{z.label}</span>
                    <span className="zodiac-chip__sub num">{`${zodiacYears(z.id as ZodiacId, thisYear).join(', ')}년생`}</span>
                  </button>
                ))}
              </div>
            ) : (
              <form className="cmp-ask" onSubmit={(e) => { e.preventDefault(); submitBirth(); }}>
                <input className="field__input" type="text" inputMode="numeric" maxLength={10} placeholder="생년월일 8자리" value={birthDraft} aria-invalid={birthWarn || undefined} onChange={(e) => { setBirthDraft(e.target.value); setBirthWarn(false); }} aria-label="상대 생년월일" />
                {birthWarn ? <p className="pick-foot pick-foot--note">생년월일 8자리를 다시 확인해 주세요. 예: 19960302</p> : null}
                <button type="submit" className="btn btn--primary" disabled={birthDraft.replace(/\D/g, '').length < 8}>궁합 보기</button>
                <Pick options={[NO_BIRTH]} onStop={null} onPick={() => setZodiacAsk(true)} />
              </form>
            )
          ) : null}
          {who.name !== null && friendZodiac ? (
            <>
              <Me text={who.birth ? birthKo(who.birth) : findZodiac(friendZodiac)?.label ?? ''} />
              <Bot face={KKACHI.happy}>{`${call}과 오늘 궁합 쪽지 물어 왔어요!`}</Bot>
              {result && !unlocked ? (
                <>
                  <Bot face={KKACHI.base}>
                    <span className="kc-s">{`오늘 둘은 ${result.score}점, ${result.archetype}${hasBatchim(result.archetype) ? '이에요' : '예요'}.`}</span>
                    <span className="kc-s">{who.rel ? `'${RELATION_QS[who.rel][0].q}' 답도 적어 왔어요.` : '오늘 잘 맞는 점이랑 조심할 한 가지를 적어 왔어요.'}</span>
                    {adsLive() ? <span className="kc-s">펼치기 전에 짧은 광고가 한 번 나와요.</span> : null}
                  </Bot>
                  <Pick options={['궁합 쪽지 펼치기']} ad="궁합 쪽지 펼치기" onStop={null} onPick={() => void unlockByAd()} />
                </>
              ) : result ? (
                <>
                  <div className="kc-note" ref={noteRef}>
                    <p className="kc-note__top"><span>{who.rel ? `${relationMeta(who.rel).label} 궁합` : '궁합'}</span><span>{`${Number(dateKey.slice(5, 7))}월 ${Number(dateKey.slice(8, 10))}일`}</span></p>
                    <p className="kc-note__q">{`${call}과 오늘 `}<b className="num">{result.score}점</b></p>
                    <p className="kc-note__ans">{result.headline}</p>
                    {bond ? (
                      <div className="kc-note__sec">
                        <p className="kc-note__k">타고난 사이</p>
                        <Sentences className="kc-note__v" text={bond} />
                      </div>
                    ) : null}
                    <div className="kc-note__sec">
                      <p className="kc-note__k">띠로 보면</p>
                      <Sentences className="kc-note__v" text={result.reason} />
                    </div>
                    {who.rel ? RELATION_QS[who.rel].map((q) => {
                      const sc = result.categories.find((c) => c.key === q.cat)?.score ?? result.score;
                      return (
                        <div key={q.q} className="kc-note__sec">
                          <p className="kc-note__k">{`${q.q} `}<span className="num">{`${sc}점`}</span></p>
                          <Sentences className="kc-note__v" text={relationAnswer(q, sc)} />
                        </div>
                      );
                    }) : null}
                    <div className="kc-note__sec">
                      <p className="kc-note__k">잘 맞는 점</p>
                      <Sentences className="kc-note__v" text={result.good} />
                    </div>
                    <div className="kc-note__sec">
                      <p className="kc-note__k">오늘 조심할 점</p>
                      <Sentences className="kc-note__v" text={result.caution} />
                    </div>
                    <div className="kc-note__sec">
                      <p className="kc-note__k">오늘 해 볼 것</p>
                      <Sentences className="kc-note__v" text={result.tip} />
                    </div>
                  </div>
                  <Bot face={KKACHI.happy}>
                    <span className="kc-s">{`${who.name ? `${who.name}님한테도` : '그 사람한테도'} 보내 볼까요?`}</span>
                    <span className="kc-s">같은 쪽지를 같이 보면 이야기 꺼내기 쉬워요.</span>
                  </Bot>
                  <Pick
                    options={[SEND, SAVE_CARD, OTHER, ...(curId ? [FIX] : [])]}
                    onStop={null}
                    onPick={(v) => {
                      const cur = savedPeople.find((x) => x.id === curId);
                      if (v === SEND) void brag(); else if (v === SAVE_CARD) void saveCard(); else if (v === FIX && cur) editPerson(cur); else restartTalk();
                    }}
                  />
                </>
              ) : null}
            </>
          ) : null}
          <div ref={talkEnd} />
        </section>
      ) : null}
      {talk ? null : !ready ? (
        <p className="compat-hint cmp-lead">
          {myLabel ? `궁합을 볼 상대의 ${modeLabel}를 골라 주세요` : `내 ${modeLabel}와 상대의 ${modeLabel}를 고르면 오늘의 궁합을 볼 수 있어요`}
        </p>
      ) : null}
      <div className={!ready && savedRanked.length === 0 && !talk ? 'fill-rest' : undefined}>
      {talk ? null : (<>
      <div className="compat-pair">
        <button type="button" className={myLabel ? 'compat-pick' : 'compat-pick compat-pick--empty'} onClick={() => setPicking('my')}>
          <span className="compat-pick__k">나</span>
          <span className="compat-pick__emoji">
            {myLabel ? <PickMark item={myLabel} size={72} /> : <span className="compat-q">?</span>}
          </span>
          <span className="compat-pick__label">{myLabel ? myLabel.label : `내 ${modeLabel} 고르기`}</span>
        </button>
        <Art name="hearts" size={40} className="compat-pair__art" />
        <button type="button" className={friendLabel ? 'compat-pick' : 'compat-pick compat-pick--empty'} onClick={() => setPicking('friend')}>
          <span className="compat-pick__k">상대</span>
          <span className="compat-pick__emoji">
            {friendLabel ? <PickMark item={friendLabel} size={72} /> : <span className="compat-q">?</span>}
          </span>
          <span className="compat-pick__label">{friendLabel ? friendLabel.label : `상대 ${modeLabel} 고르기`}</span>
        </button>
      </div>

      {savedRanked.length > 0 ? (
        <div className="saved-people">
          <p className="saved-people__title">오늘 내 사람들과의 궁합 순위</p>
          {savedRanked.map(({ person, label, score }) => {
            const rel = relationMeta(person.relation);
            return (
              <div className="saved-row" key={person.id}>
                <button type="button" className="saved-row__main" onClick={() => pickSaved(person)}>
                  <span className="saved-row__relation"><Icon name={rel.icon} size={14} /> {rel.label}</span>
                  <span className="saved-row__who"><PickMark item={label!} size={20} /> {label!.label}</span>
                  {score !== null ? (
                    <span className="saved-row__score num" style={{ color: scoreTextColor(score) }}>
                      {score}점
                    </span>
                  ) : (
                    <span className="saved-row__hint">내 {person.mode === 'zodiac' ? '띠' : '별자리'}를 먼저 골라 주세요</span>
                  )}
                </button>
                <button
                  type="button"
                  className="saved-row__del cmp-del"
                  aria-label="내 사람 목록에서 지우기"
                  onClick={() => forgetPerson(person.id)}
                >
                  지우기
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
      </>)}

      {!ready && mode === 'zodiac' && myZodiac && !talk ? (
        // 비어 있던 자리에 '오늘 나랑 잘 맞는 띠' 세 마리. 누르면 바로 그 띠로 본다.
        <div className="cbest">
          <p className="cat4__head">오늘 {findZodiac(myZodiac)?.label}와 잘 맞는 띠</p>
          <ol className="cbest__list">
            {ZODIACS.filter((z) => z.id !== myZodiac)
              .map((z) => ({ z, score: computeCompat(dateKey, myZodiac, z.id as ZodiacId).score }))
              .sort((a, b) => b.score - a.score)
              .slice(0, 3)
              .map(({ z, score }, i) => (
                <li key={z.id}>
                  <button type="button" className="cbest__row" onClick={() => { setFriendZodiac(z.id as ZodiacId); }}>
                    <span className="cbest__no num">{i + 1}</span>
                    <ZodiacBadge zodiac={z} size={48} />
                    <span className="cbest__name">{z.label}</span>
                    <span className="cbest__score num">{score}점</span>
                  </button>
                </li>
              ))}
          </ol>
        </div>
      ) : !ready || talk ? null : !unlocked ? (
        <div className="compat-lock">
          <Art name="crystal" size={88} className="compat-lock__art" />
          {/* 순위 목록에 이미 점수가 보인다. 점수를 가려 놓고 몇 점이냐고 묻지 않는다.
              점수는 열어 두고, 잠그는 것은 둘이 할 일과 조심할 점이다. */}
          <p className="compat-lock__title">오늘 궁합 <span className="num">{result?.score}</span>점</p>
          <p className="compat-lock__teaser">
            두 사람이 오늘 함께 하면 좋은 일과 주의할 점을 적어 왔어요
          </p>
          <div className="btn-stack">
            <button type="button" className="btn btn--primary" disabled={busy} onClick={unlockByShare}>
              공유하고 할 일 보기
            </button>
            <button type="button" className="btn btn--unlock" disabled={busy} onClick={unlockByAd}>
              <span className="btn-unlock__top">
                <span className="btn-unlock__main">할 일 보기</span>
                <AdBadge label="광고" />
              </span>
            </button>
          </div>
        </div>
      ) : result ? (
        <>
          <div className={`compat-result compat-result--${result.vibe}`}>
            <span className="compat-result__badge">{talk && who.rel ? `${relationMeta(who.rel).label} ${call}과 오늘 궁합` : `오늘의 ${modeLabel} 궁합`}</span>
            <div className="compat-result__scorerow">
              <div className="compat-result__score num">{result.score}<small>점</small></div>
              <span className="compat-result__mascot" aria-hidden><Art name="hearts" size={56} /></span>
            </div>
            <p className="compat-result__archetype">{result.archetype}</p>
            <p className="compat-result__head">{result.headline}</p>

            <div className="compat-cats">
              {result.categories.map((c) => (
                <div className="compat-cat" key={c.key}>
                  <span className="compat-cat__label">{c.label}</span>
                  <span className="compat-cat__score num">{c.score}</span>
                  <span className="compat-cat__bar">
                    <span
                      className="compat-cat__fill"
                      style={{ width: `${c.score}%`, background: scoreColor(c.score) }}
                    />
                  </span>
                </div>
              ))}
            </div>

            <Sentences className="compat-result__reason" text={result.reason} />

            {/* 오행은 '속 기운' 보조 정보 — 라벨과 쉬운 말을 붙여, 높은 점수 옆의
                '상극' 이 모순처럼 읽히지 않게 한다 */}
            {/* 생일로 본 '타고난 사이' 가 있으면 띠 오행 줄은 뺀다. 둘이 다른 글자로 봐서 거꾸로 읽혔다 */}
            {result.elements && !bond ? (
              <div className="compat-ohaeng">
                <span className="compat-ohaeng__label">기본 성향</span>
                <span className="compat-ohaeng__pair">
                  {/* 앞에 오행 이모지를 붙이던 자리다. 이모지를 다 걷어내면서
                      빈 문자열 다섯 개짜리 맵만 남았고, 화면에는 글자 앞에
                      공백 한 칸이 되어 나왔다. 값이 없으면 자리도 없앤다. */}
                  {result.elements.aKo}
                  <i>×</i>
                  {result.elements.bKo}
                </span>
                <span className={`compat-ohaeng__flow compat-ohaeng__flow--${result.elements.flow}`}>
                  {result.elements.flowKo}
                </span>
              </div>
            ) : null}

            <div className="compat-result__lines">
              {bond ? (
                <div className="compat-line">
                  <span className="compat-line__k">타고난 사이</span>
                  <span className="compat-line__v">{bond}</span>
                </div>
              ) : null}
              <div className="compat-line">
                <span className="compat-line__k">잘 맞는 점</span>
                <span className="compat-line__v">{result.good}</span>
              </div>
              <div className="compat-line">
                <span className="compat-line__k">오늘 주의할 점</span>
                <span className="compat-line__v">{result.caution}</span>
              </div>
              <div className="compat-line">
                <span className="compat-line__k">오늘의 팁</span>
                <span className="compat-line__v">{result.tip}</span>
              </div>
            </div>
          </div>
          {/* 공유가 안 되는 환경에서는 shareMessage 가 알아서 복사로 떨어진다.
              같은 일을 하는 버튼을 둘 세우면 뭘 눌러야 하는지가 먼저 고민이 된다. */}
          <button type="button" className="btn btn--primary" onClick={brag}>
            친구한테 보내기
          </button>
          <section className="sec" style={{ marginTop: 'var(--space-6)' }}>
            <div className="sec__head">
              <h2 className="sec__title">더 보기</h2>
            </div>
            <div className="rowlist">
              <button type="button" className="act-row" disabled={busy} onClick={saveCard}>
                <span className="act-row__t">궁합 카드 이미지로 저장하기</span>
                <span className="act-row__c" aria-hidden>›</span>
              </button>
              <button
                type="button"
                className="act-row"
                onClick={() => {
                  if (talk) return restartTalk();
                  if (mode === 'zodiac') setFriendZodiac(null);
                  else setFriendStar(null);
                  setPicking('friend');
                }}
              >
                <span className="act-row__t">다른 사람과도 궁합 보기</span>
                <span className="act-row__c" aria-hidden>›</span>
              </button>
            </div>
          </section>

          {talk ? null : <div className="save-person">
            <p className="save-person__title">이 사람을 내 사람으로 저장할까요?</p>
            <Sentences className="save-person__desc" text="관계만 골라 두면 다음에 들어왔을 때 그날의 궁합 점수를 순위로 바로 볼 수 있어요. 로그인 없이 이 기기에만 저장돼요." />
            <div className="save-person__chips">
              {RELATIONS.map((r) => (
                <button
                  type="button"
                  className="save-person__chip"
                  key={r.key}
                  onClick={() => saveCurrentFriend(r.key)}
                >
                  <Icon name={r.icon} size={15} /> {r.label}
                </button>
              ))}
            </div>
          </div>}
        </>
      ) : null}
      </div>
      {ready ? <Disclaimer /> : null}
    </AppLayout>
  );
}
