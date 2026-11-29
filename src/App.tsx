import { useEffect, useMemo, useRef, useState } from 'react';
import type { FortuneResult, FortuneType, Mood, Note } from './types/fortune.ts';
import { NOTES } from './data/notes.ts';
import { FORTUNE_LABEL } from './data/fortuneTypes.ts';
import { todayKey } from './lib/dateSeed.ts';
import { pickNotesFor } from './lib/pickNotes.ts';
import { generateFortune } from './lib/generateFortune.ts';
import { luckPercentile } from './lib/luck.ts';
import { showRewardAd, preloadAd, isRewarded, isUnsupportedFreePass } from './lib/ads.ts';
import { shouldShowNoteAd } from './lib/adPolicy.ts';
import { shareBriefing, shareForUnlock, shareMessage, shareGift } from './lib/share.ts';
import { findGift, giftChoices, readGiftId, type Gift } from './data/gifts.ts';
import { GiftScreen } from './screens/GiftScreen.tsx';
import type { Reflection } from './components/YesterdayCard.tsx';
import { ConcernScreen } from './screens/ConcernScreen.tsx';
import { ConcernAskScreen } from './screens/ConcernAskScreen.tsx';
import { computeTiming } from './lib/timing.ts';
import { buildDeepRead } from './lib/deepRead.ts';
import { computeFourScores } from './lib/concernScore.ts';
import { findConcern, type ConcernKey } from './data/concerns.ts';
import { AppLayout } from './components/AppLayout.tsx';
import {
  incrementDailyDrawCount,
  markVisit,
  updateStreak,
  peekStreak, loadSkipBirth,
  saveLastNote, loadYesterdayNote, markReflected, type LastNote } from './lib/storage.ts';
import { clearAllData } from './lib/storage.ts';
import { getTrustedDateKey, subscribeSafeArea, subscribeBackEvent, logEvent, reportError, askReview, canAskNotification, askNotificationAgreement } from './lib/toss.ts';
import { findZodiac } from './data/zodiac.ts';
import type { Zodiac, ZodiacId } from './data/zodiac.ts';
import { findStarSign } from './data/starSign.ts';
import type { StarSign, StarSignId } from './data/starSign.ts';
import { loadMyZodiac, saveMyZodiac, loadMyStarSign, saveMyStarSign, hasAskedReview, markReviewAsked, loadBirth, saveBirth, clearBirth, loadUnlockedConcerns, addUnlockedConcern, hasAskedNoti, markNotiAsked,
  type StoredBirth } from './lib/storage.ts';

import { HomeScreen } from './screens/HomeScreen.tsx';
import { NotePickScreen } from './screens/NotePickScreen.tsx';
import { RevealScreen, REVEAL_STEP_MS } from './screens/RevealScreen.tsx';
import { buildRevealSteps, type RevealStep } from './lib/revealSteps.ts';
import { ResultScreen } from './screens/ResultScreen.tsx';
import { CompatScreen } from './screens/CompatScreen.tsx';
import { BirthScreen } from './screens/BirthScreen.tsx';
import { findPlace } from './data/birthPlace.ts';
import { parseBirth } from './lib/birth.ts';
import { computeFourPillars } from './lib/fourPillars.ts';
import { tap } from './lib/haptic.ts';
import { hashSeed } from './lib/dateSeed.ts';

type ScreenName =
  | 'home' | 'pick' | 'reveal' | 'result' | 'compat' | 'birth'
  | 'concern' | 'concernAsk' | 'gift';

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function App() {
  // 공유·딥링크로 재현 가능한 화면(궁합)은 URL 해시와 연결한다.
  // (결과·심층은 뽑기 시점 상태에 의존해 재현 대상이 아니므로 홈으로 시작)
  // 친구가 보낸 행운 봉투 링크로 들어왔으면 봉투 번호.
  const [giftId, setGiftId] = useState<number | null>(() =>
    typeof window !== 'undefined' ? readGiftId(window.location) : null,
  );
  const [screen, setScreenRaw] = useState<ScreenName>(() => {
    if (giftId !== null) return 'gift';
    return typeof window !== 'undefined' && window.location.hash === '#/compat' ? 'compat' : 'home';
  });
  // 봉투로 들어온 사람이 실제로 쪽지까지 뽑는지 본다. 링크를 연 것과
  // 앱을 쓴 것은 다르다. 공유가 사람을 데려왔는지는 뒤쪽 숫자가 말한다.
  const cameFromGift = useRef(false);
  // 뒤로가기는 '한 단계 앞' 으로 가야 한다. 화면마다 돌아갈 곳을 손으로 적어두면
  // 흐름이 바뀔 때마다 한 군데씩 틀어져서, 결국 어디서 눌러도 홈으로 떨어진다.
  // 그래서 지나온 길을 쌓아두고 그대로 되짚는다.
  const backStack = useRef<ScreenName[]>([]);
  // 거쳐 가기만 하는 화면은 쌓지 않는다. 되돌아가면 곧바로 다시 앞으로 가버린다.
  const PASS_THROUGH: ScreenName[] = ['reveal'];

  function setScreen(next: ScreenName) {
    setScreenRaw((cur) => {
      if (cur !== next && !PASS_THROUGH.includes(cur)) backStack.current.push(cur);
      return next;
    });
  }

  /** 쌓지 않고 자리만 바꾼다 (연출 화면에서 결과로 넘어갈 때) */
  function replaceScreen(next: ScreenName) {
    setScreenRaw(next);
  }

  function goBack(fallback: ScreenName = 'home') {
    const prev = backStack.current.pop();
    setScreenRaw(prev ?? fallback);
  }

  /**
   * 쪽지를 새로 뽑아 결과가 확정됐을 때 쌓인 길을 정리한다.
   *
   * 쌓아두는 건 화면 이름뿐이다. 지나온 길에 'result' 가 남아 있으면
   * 뒤로가기로 거기 닿았을 때 그 자리에 지금 쪽지가 그려진다. 결과 화면에서
   * 다른 고민을 눌러 한 번 더 뽑고 뒤로 세 번 누르면, 아까 보던 쪽지가
   * 아니라 방금 뽑은 쪽지가 또 나왔다.
   *
   * 쪽지도 고민도 한 번에 하나다. 앞서 뽑은 결과 화면은 물론, 그 앞의
   * 고민·쪽지 고르기 화면도 되돌아가면 지금 고민으로 다시 그려진다.
   * 그래서 앞의 결과까지를 통째로 잘라내고 홈만 남긴다.
   */
  function commitDraw() {
    const last = backStack.current.lastIndexOf('result');
    if (last < 0) return;
    backStack.current = ['home', ...backStack.current.slice(last + 1)];
  }

  /** 처음으로 — 쌓인 길도 비운다 */
  function goHome() {
    backStack.current = [];
    setScreenRaw('home');
  }
  // 광고는 화면에 들어설 때 미리 불러둔다. 누른 뒤에 불러오면 그 자리에서
  // 기다리게 된다 - 문서가 '나쁜 예' 로 든 모양이 정확히 그거다.
  useEffect(() => {
    if (screen === 'pick') preloadAd('note');
    else if (screen === 'result') preloadAd('concern');
    else if (screen === 'compat') preloadAd('compat');
  }, [screen]);

  // '다른 고민도 궁금하면' 에서 광고를 보고 들어왔는지. 이 흐름에서는
  // 쪽지 광고를 한 번 더 붙이지 않는다.
  const paidAtEntry = useRef(false);

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [fortuneType, setFortuneType] = useState<FortuneType | null>(null);
  const [mood, setMood] = useState<Mood | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  // 재뽑기 nonce 는 세션에 유지해, 새로고침해도 같은 후보 3장이 반복되지 않게 한다.
  const [drawNonce, setDrawNonce] = useState(() => {
    try {
      return Number(window.sessionStorage.getItem('tn_nonce')) || 0;
    } catch {
      return 0;
    }
  });
  useEffect(() => {
    try {
      window.sessionStorage.setItem('tn_nonce', String(drawNonce));
    } catch {
      /* no-op */
    }
  }, [drawNonce]);

  // 자정을 넘겨도(앱을 계속 켜둬도) 날짜가 갱신되도록 state 로 관리하고,
  // 앱이 포그라운드로 돌아올 때마다 신뢰 가능한 '오늘'을 다시 확인한다.
  const [dateKey, setDateKey] = useState(() => todayKey());
  // 회전 값 — 열 때마다, 뽑을 때마다 바뀐다. 결과 자체(점수·쪽지)는 날짜와 사주로 고정이고,
  // 제목·한마디·힌트·질문답 같은 겉 문구만 이 값으로 돌아간다. 같은 말이 계속 나오지 않게.
  const [spin, setSpin] = useState(() => hashSeed(String(Date.now())) % 100000);
  // 누르는 맛 — 버튼이면 어디든 손끝에 한 번
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('button, [role="button"], a')) tap('soft');
    };
    document.addEventListener('pointerdown', onDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);
  const yesterdayKey = useMemo(() => {
    const d = new Date(`${dateKey}T12:00:00`);
    d.setDate(d.getDate() - 1);
    return todayKey(d);
  }, [dateKey]);
  // 스트릭은 '앱을 연 순간'이 아니라 '쪽지를 뽑은 날' 기준으로 오른다(handlePick).
  // 홈에는 부작용 없이 현재 값만 보여준다.
  const [streak, setStreak] = useState(() => peekStreak());

  // 어제 뽑은 쪽지 — 홈에서 한 번 돌아본다. 날이 바뀌면 다시 읽는다.
  const [yesterdayNote, setYesterdayNote] = useState<LastNote | null>(null);
  useEffect(() => {
    setYesterdayNote(loadYesterdayNote(dateKey, yesterdayKey));
  }, [dateKey, yesterdayKey]);

  function handleReflect(r: Reflection) {
    markReflected(dateKey);
    logEvent('yesterday_reflected', { answer: r });
    // 고맙다는 한 줄을 잠깐 보여준 뒤 접는다. 바로 걷으면 눌린 건지 모른다.
    window.setTimeout(() => setYesterdayNote(null), r === 'skip' ? 0 : 2400);
  }


  // 내 사주 — 띠(1/12)로는 '나를 위한 결과'가 안 나온다.
  // 저장은 이 기기 localStorage 뿐이고 서버로 나가지 않는다.
  const [birth, setBirth] = useState<StoredBirth | null>(() => loadBirth());
  const birthInput = useMemo(
    () => (birth ? parseBirth(birth.date, birth.time, findPlace(birth.place).longitude) : null),
    [birth],
  );
  // 사주 여덟 글자 — 상담과 홈 배지가 같은 계산을 두 번 하지 않게 여기서 한 번만 세운다.
  const pillars = useMemo(() => (birthInput ? computeFourPillars(birthInput) : null), [birthInput]);

  // 오늘 내 앞에 놓이는 쪽지 세 장 — 날짜·운세종류·기분에 더해 생년월일까지 반영한다.
  // 사주를 넣었으면 오늘 기운이 모자란/넘치는 쪽에 따라 후보가 기운다.
  const notePick = useMemo(
    () =>
      pickNotesFor(NOTES, 6, {
        dateKey,
        fortuneType: fortuneType ?? '',
        mood: mood ?? '',
        nonce: drawNonce,
        birth: birthInput,
      }),
    [dateKey, fortuneType, mood, drawNonce, birthInput],
  );
  const shownNotes = notePick.notes;

  // 결과는 뽑는 순간 한 번만 생성 (편지 조합의 직전 회피 로직이 재계산에 영향받지 않도록)
  const [result, setResult] = useState<FortuneResult | null>(null);
  // 결과 직전 화면에서 한 줄씩 짚을 내 사주. 쪽지를 고를 때 그 순간의 계산으로 채운다
  const [revealSteps, setRevealSteps] = useState<RevealStep[] | null>(null);

  // 오늘 이미 받은 편지 (다시 읽기용 스냅샷)

  // 내 띠 (띠별 한 줄용, 선택형 값)
  const [zodiac, setZodiac] = useState<Zodiac | null>(() => {
    const id = loadMyZodiac();
    return id ? (findZodiac(id) ?? null) : null;
  });

  // 내 별자리 (별자리별 한 줄용, 선택형 값 — 생년월일 아님)
  const [starSign, setStarSign] = useState<StarSign | null>(() => {
    const id = loadMyStarSign();
    return id ? (findStarSign(id) ?? null) : null;
  });

  // 시스템 뒤로가기(토스 백 이벤트) 핸들러가 현재 화면을 알 수 있도록 ref 로 추적.
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const hasResultRef = useRef(false);
  hasResultRef.current = !!result;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  // 토스 하드웨어 뒤로가기도 같은 길을 되짚는다. 화면마다 따로 적어두면 어긋난다.
  function handleHardwareBack() {
    if (busyRef.current) return;
    if (screenRef.current === 'home') return; // 토스가 앱 종료를 처리
    goBack();
  }

  useEffect(() => {
    let alive = true;
    // 자정 경과·시간 조작 대응: 신뢰 가능한 '오늘'로 날짜 키를 동기화.
    const syncDate = async () => {
      const trusted = await getTrustedDateKey(() => todayKey());
      if (alive) setDateKey((cur) => (cur === trusted ? cur : trusted));
    };
    void syncDate();
    const onVis = () => {
      if (document.visibilityState === 'visible') void syncDate();
    };
    document.addEventListener('visibilitychange', onVis);
    const unsubSafe = subscribeSafeArea();
    const unsubBack = subscribeBackEvent(handleHardwareBack);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVis);
      unsubSafe();
      unsubBack();
    };
    // 마운트 시 1회 구독 (goBack 은 ref 로 최신 상태를 읽음)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 날짜가 실제로 바뀌면(앱을 켜둔 채 자정을 넘긴 경우) 어제 것을 오늘 것으로
  // 들고 있지 않도록 오늘 기준 상태를 다시 읽는다.
  // dateKey 는 visibilitychange 마다 갱신되지만 아래 값들은 마운트 때 한 번만
  // 읽혔던 탓에, 자정을 넘기면 홈이 어제 편지를 '오늘 받은 편지'로 보여줬다.
  const lastSyncedDate = useRef(dateKey);
  useEffect(() => {
    if (lastSyncedDate.current === dateKey) return;
    lastSyncedDate.current = dateKey;
    setStreak(peekStreak());
    // 어제 뽑은 결과 화면을 띄워둔 채 자정을 넘겼다면 홈으로 되돌린다.
    setResult(null);
    setNote(null);
    // 날이 바뀌었으니 지나온 길도 의미가 없다
    setScreenRaw((cur) => {
      if (cur === 'result' || cur === 'reveal') {
        backStack.current = [];
        return 'home';
      }
      return cur;
    });
  }, [dateKey]);

  // 퍼널 계측 — 화면 진입 로깅 (토스 Analytics, 미지원 시 no-op)
  // 궁합은 결과 화면에서 뺐다. 이제 이 해시가 유일한 입구라, 주소가 바뀌면
  // 화면도 따라가야 한다. (예전엔 첫 렌더 때 한 번만 읽어서 딥링크가 안 먹었다)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHash = () => {
      // 앱을 켜둔 채 봉투 링크를 또 누르면 주소만 바뀌고 앱은 새로 안 뜬다.
      // 처음 한 번만 읽으면 그 봉투는 안 열린다.
      const g = readGiftId(window.location);
      if (g !== null) {
        setGiftId(g);
        setScreen('gift');
        return;
      }
      if (window.location.hash === '#/compat') setScreen('compat');
      else if (screenRef.current === 'compat') goBack();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    logEvent('screen_view', { screen });
    // 화면이 바뀌면 항상 맨 위에서 시작한다.
    // 스크롤 컨테이너는 환경에 따라 달라진다(콘텐츠가 길면 window, 웹뷰처럼 높이가
    // 고정되면 .app__body). 둘 다 초기화하지 않으면, 앞 화면에서 내려둔 스크롤이
    // 그대로 남아 새 화면이 중간부터 보이고 '빈 화면'처럼 느껴진다.
    if (typeof window !== 'undefined') {
      try {
        window.scrollTo(0, 0);
        document.querySelector('.app__body')?.scrollTo(0, 0);
      } catch {
        /* no-op */
      }
    }
    // 궁합 화면만 해시로 반영(새로고침 유지 + 딥링크 재현). replaceState 라 히스토리 오염 없음.
    const target = screen === 'compat' ? '#/compat' : '#/';
    if (typeof window !== 'undefined' && window.location.hash !== target) {
      try {
        window.history.replaceState(null, '', target);
      } catch {
        /* no-op */
      }
    }
  }, [screen]);


  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 1800);
  }

  function handleSaveMyZodiac(id: ZodiacId) {
    const z = findZodiac(id);
    if (!z) return;
    saveMyZodiac(id);
    setZodiac(z);
  }

  function handleSaveMyStarSign(id: StarSignId) {
    const s = findStarSign(id);
    if (!s) return;
    saveMyStarSign(id);
    setStarSign(s);
  }

  async function handlePick(pickedAll: Note[]) {
    // 한 장만 고른다. 배열로 받는 건 화면 쪽 신호 모양을 그대로 쓰기 위해서다.
    const picked = pickedAll[0];
    if (!picked || busy || !fortuneType || !mood) return;
    setNote(picked);
    setBusy(true);
    try {
      const generated = generateFortune({
        fortuneType,
        note: picked,
        mood,
        dateKey,
        zodiac: zodiac?.id ?? null,
        star: starSign?.id ?? null,
        birth: birthInput,
      });
      setResult(generated);
      // 사주를 넣은 사람에게는 결과 직전에 그 사람의 여덟 글자를 한 줄씩 짚어 보인다.
      // 줄 수만큼 기다려야 마지막 줄까지 읽힌다.
      const steps = deep && concernKey
        ? buildRevealSteps({ name: birth?.name ?? null, concernLabel: findConcern(concernKey).label, read: deep.read })
        : null;
      setRevealSteps(steps);
      // 쪽지 오픈 모션(0.5s)을 보여준 뒤 로딩 연출로 전환.
      await wait(550);
      setScreen('reveal');
      await wait(steps ? steps.length * REVEAL_STEP_MS + 700 : 1400);
      // 오늘 몇 번째인지 먼저 센다. 규칙은 adPolicy.shouldShowNoteAd 에 있고
      // noteAd.test 가 못 박는다. 첫 장부터 광고를 붙이되, 광고가 없거나
      // 사용자가 닫아도 아래로 그냥 내려가 결과를 연다 - 광고를 봐야만
      // 열리는 앱이 되면 심사에서 걸린다.
      const drawsToday = incrementDailyDrawCount(dateKey);
      if (shouldShowNoteAd(drawsToday, paidAtEntry.current)) {
        try {
          const ad = await showRewardAd('note');
          logEvent('reward_ad', { placement: 'note', status: ad.status, draws: drawsToday });
        } catch (e) {
          reportError('noteAd', e);
        }
      }
      setStreak(updateStreak(dateKey, yesterdayKey)); // 실제 뽑은 날에만 스트릭 갱신
      logEvent('result_viewed', { fortuneType, engineVersion: generated.engineVersion });
      if (cameFromGift.current) {
        cameFromGift.current = false;
        logEvent('gift_to_draw', { gift: giftId ?? 0 });
      }
      // 내일 홈에서 돌아볼 한 장. 하루에 여러 번 뽑으면 마지막 것이 남는다.
      // 화면 맨 위에서 읽은 말을 담는다. generated.title 은 '오늘의 나' 같은
      // 운세 종류 이름이라, 그걸 내일 보여주면 무슨 쪽지였는지 모른다.
      saveLastNote({
        dateKey,
        title: deep ? deep.read.headline : generated.summaryLines[0],
        doItem: deep ? deep.read.today.doIt : generated.dayPlan.steps[0].text,
      });
      paidAtEntry.current = false;
      commitDraw();
      replaceScreen('result');
      setSpin((v) => v + 7);
      // 기분 좋은 순간(대길·3일 스트릭)에 미니앱 리뷰를 한 번만 요청.
      // 실제로 리뷰 UI 가 뜬 경우에만 소진 처리(토스 밖에서 기회를 태우지 않게).
      const streakNow = peekStreak();
      if (!hasAskedReview() && (generated.luck.grade === '대길' || streakNow >= 3)) {
        void askReview().then((shown) => {
          if (shown) {
            markReviewAsked();
            logEvent('review_requested', { grade: generated.luck.grade, streak: streakNow });
          }
        });
      }
    } catch (e) {
      reportError('handlePick', e);
      flash('쪽지를 열지 못했어요. 다시 시도해 주세요.');
      setScreen('pick');
    } finally {
      setBusy(false);
    }
  }

  // 오늘 받은 편지 다시 읽기 (스냅샷 그대로 복원)


  async function handleShare() {
    if (!result) return;
    const brag = luckPercentile(result.luck.total);
    const r = await shareBriefing({
      title: result.title,
      topic: deep && concernKey ? findConcern(concernKey).label : undefined,
      score: deep ? deep.read.score.total : result.luck.total,
      headline: deep ? deep.read.headline : result.dayPlan.headline,
      bestWhen: deep ? deep.timing.bestMonth.label : undefined,
      careWhen: deep ? deep.timing.hardMonth.label : undefined,
      doItem: result.dayPlan.steps[0].text,
      dontItem: result.dayPlan.holdOff,
      // 자랑거리일 때만 공유 문구에 넣는다 — "상위 90% " 를 친구에게 보내는 건
      // 자랑이 아니라 김빠지는 일이라, 그런 날엔 점수만 담아 보낸다.
      brag: brag.isBrag ? `상위 ${brag.pct}%` : undefined,
      pinpoint: result.pinpoint,
    });
    logEvent('share', { outcome: r });
    if (r === 'shared') flash('친구에게 공유했어요');
    else if (r === 'copied') flash('공유할 글을 복사했어요.');
    else if (r === 'cancelled') return; // 취소 — 아무 안내 없이 조용히
    else flash('공유하지 못했어요. 다시 시도해 주세요.');
  }

  async function handleSendGift(g: Gift) {
    const r = await shareGift(g.id);
    logEvent('gift_created', { gift: g.id, outcome: r });
    if (r === 'shared') flash('행운 반쪽을 보냈어요');
    else if (r === 'copied') flash('봉투에 담긴 글을 복사했어요.');
    else if (r === 'failed') flash('보내지 못했어요. 다시 시도해 주세요.');
    return r;
  }

  // 봉투 링크로 열린 주소를 그대로 두면, 다시 열 때마다 같은 봉투가 뜬다.
  // 번호는 이미 읽어뒀으니 주소에서 걷는다.
  useEffect(() => {
    if (giftId === null) return;
    try {
      const path = window.location.pathname.replace(/\/gift\/?$/, '/');
      window.history.replaceState(null, '', `${path}#/`);
    } catch {
      /* no-op */
    }
  }, [giftId]);

  async function handleShareWeek(text: string) {
    const r = await shareMessage(text);
    logEvent('share_week', { outcome: r });
    if (r === 'shared') flash('이번 주 운세를 공유했어요');
    else if (r === 'copied') flash('공유할 글을 복사했어요.');
    else if (r === 'failed') flash('공유하지 못했어요. 다시 시도해 주세요.');
  }

  //  내 사주 
  // 띠(1/12)로는 '나를 위한 결과'가 안 나온다. 생년월일시를 받아 사주 여덟 글자를 세운다.
  // 저장은 이 기기 localStorage 뿐이고 서버로 나가지 않는다.

  // 뽑기 흐름 중에 생년월일을 받았으면 흐름을 이어간다(주제 고르기로).
  // 홈에서 직접 들어왔으면 세운 사주를 보여준다.
  const [birthFromFlow, setBirthFromFlow] = useState(false);
  const [, setSkipBirth] = useState(() => loadSkipBirth());

  // 고민 상담 — 주제를 고르고, 상황을 좁히고, 생년월일을 받은 뒤 시기를 답으로 준다.
  const [concernKey, setConcernKey] = useState<ConcernKey | null>(null);
  const [concernOption, setConcernOption] = useState<string | null>(null);
  // 생년월일을 받으러 갔다가 돌아올 곳
  const [birthNext, setBirthNext] = useState<'draw' | 'saju' | 'concern'>('saju');
  // 쪽지 뽑기 흐름 안에서 고민을 묻는 중인가. 아니면 '더 해보기' 로 들어온 단독 상담인가.
  const [concernInFlow, setConcernInFlow] = useState(false);
  // 날이 바뀌면 자동으로 비워진다 (저장할 때 날짜를 같이 적어둔다)
  const [notiAsked, setNotiAsked] = useState(() => hasAskedNoti());
  const [unlockedConcerns, setUnlockedConcerns] = useState<string[]>(() => loadUnlockedConcerns(todayKey()));

  // 네 가지 운도 같은 점수 엔진에서 뽑는다. 난수로 흩뿌리면 바로 위 고민 점수와
  // 숫자가 어긋나고, 그 순간 둘 다 못 믿을 숫자가 된다.
  const chartScores = useMemo(() => {
    if (!birthInput || !pillars) return null;
    return computeFourScores(birthInput, pillars, birth?.gender ?? null, dateKey);
  }, [birthInput, pillars, birth?.gender, dateKey]);

  // 이름·생년월일·성별이 다 있으면 다시 안 묻는다. 셋은 생년월일 화면이
  // 비워두면 못 넘어가게 막는 칸이라, 한 번 통과했으면 셋 다 있다.
  // (성별이 없던 시절에 저장된 값은 여기서 걸러져 한 번 더 묻는다 -
  //  대운이 앞으로 가는지 뒤로 가는지가 성별로 갈리기 때문이다)
  const birthReady = Boolean(birth?.date && birth?.name && birth?.gender);
  const birthSummary = useMemo(() => {
    if (!birth?.date) return null;
    const [y, m, d] = birth.date.split('-');
    const 성별 = birth.gender === 'male' ? '남자' : birth.gender === 'female' ? '여자' : null;
    return [birth.name, `${Number(y)}년 ${Number(m)}월 ${Number(d)}일`, 성별]
      .filter(Boolean)
      .join(' · ');
  }, [birth?.date, birth?.name, birth?.gender]);

  const deep = useMemo(() => {
    if (!concernKey || !birthInput || !pillars) return null;
    const timing = computeTiming(birthInput, pillars, birth?.gender ?? null, concernKey);
    return { timing, read: buildDeepRead(pillars, timing, concernKey, concernOption, dateKey, birth?.name ?? null) };
  }, [concernKey, concernOption, birthInput, pillars, birth?.gender, birth?.name, dateKey]);

  function handleConcern(key: ConcernKey) {
    setConcernKey(key);
    setConcernOption(null);
    setScreen('concernAsk');
  }

  function handleConcernOption(optionKey: string) {
    setConcernOption(optionKey);
    logEvent('concern_picked', { concern: concernKey ?? '', option: optionKey });
    setScreen('pick');
  }

  // 뽑기 시작 — 이름·성별을 받고, 고민과 보고 싶은 부분을 물은 뒤에 쪽지를 고른다.
  // 기분은 묻지 않는다. 보통 기분이 기본이다.
  // 홈에서 고민을 이미 골랐으면 고민 고르기 화면을 건너뛰고 상황 묻기로 간다.
  function startDraw(type: FortuneType = 'tomorrow', concern: ConcernKey | null = null) {
    markVisit(dateKey);
    setSpin((v) => v + 1);
    setFortuneType(type);
    setMood((m) => m ?? 'soso');
    setConcernKey(concern);
    setConcernOption(null);
    setConcernInFlow(true);
    if (concern) setScreen('concernAsk');
    else setScreen('concern'); // 봉투로 들어온 사람은 아직 고민을 안 골랐다
  }

  // 생년월일을 받으러 갔다 오는 동안 홈에서 고른 고민을 들고 있는다.
  const pendingConcern = useRef<ConcernKey | null>(null);

  function handleSaveBirth(b: StoredBirth) {
    setBirth(b);
    // 저장이 막혀도 아무 말 안 한다. 쓰는 사람이 할 수 있는 게 없는 안내라
    // 화면만 시끄러워진다. 이번 뽑기는 그대로 되고, birth 는 화면 상태로
    // 들고 있으므로 앱을 켜둔 동안에는 다시 안 묻는다.
    saveBirth(b);
    logEvent('birth_saved', { hasTime: b.time !== null, viaFlow: birthFromFlow });
    startDraw('tomorrow', pendingConcern.current);
    pendingConcern.current = null;
    setBirthFromFlow(false);
    setBirthNext('saju');
  }

  // 사주를 세우면 띠는 이미 정해진다(그것도 입춘 기준이라 더 정확하다).
  // 그런데도 홈이 "내 띠를 고르면…"이라고 물으면 유저는 "방금 넣었는데?" 가 된다.
  // 사주가 있으면 띠를 자동으로 맞춰, 같은 걸 두 번 묻지 않는다.
  useEffect(() => {
    if (!birthInput) return;
    const derived = computeFourPillars(birthInput).zodiac;
    if (zodiac?.id === derived) return;
    setZodiac(findZodiac(derived) ?? null);
    saveMyZodiac(derived);
  }, [birthInput, zodiac?.id]);

  // 지우는 길은 하나면 된다. 정보를 넣는 화면에 둔다 - 결과 화면에 두면
  // '또 볼 게 있나' 로 읽히고, 이 앱의 결과 화면은 이미 그 사람의 사주다.
  function handleDeleteBirth() {
    const ok = clearAllData();
    clearBirth();
    setBirth(null);
    setZodiac(null);
    setStarSign(null);
    setResult(null);
    setStreak(0);
    setSkipBirth(false);
    logEvent('birth_deleted', {});
    flash(ok ? '내 정보를 모두 지웠어요' : '정보를 지우지 못했어요. 다시 시도해 주세요.');
    setScreen('home');
  }

  // 결과 카드 저장(이미지)과 한 줄 복사는 상세 화면에만 버튼이 있었다.
  // 그 화면이 setScreen 으로 열리지 않아 두 기능 다 이미 안 도는 상태였다.
  // 코드만 지운다 — 다시 넣으려면 결과 화면에 버튼부터 있어야 한다.
  // 친구 궁합 보상 광고 게이트 — rewarded/unsupported 만 잠금 해제.
  // 광고로 다른 고민 하나를 연다. 본문은 전부 무료고 여기만 광고를 낀다.
  // 한 번 연 고민은 그 날 다시 묻지 않는다 — 같은 값에 두 번 받으면 통행료다.
  async function handleUnlockConcern(key: ConcernKey): Promise<boolean> {
    const result = await showRewardAd('concern');
    if (!isRewarded(result) && !isUnsupportedFreePass(result)) return false;
    setUnlockedConcerns(addUnlockedConcern(dateKey, key));
    logEvent('concern_unlocked', { concern: key });
    paidAtEntry.current = true;
    openConcern(key);
    return true;
  }

  function openConcern(key: ConcernKey) {
    setConcernKey(key);
    setConcernOption(null);
    setScreen('concernAsk');
  }

  // 알림 동의. 콘솔 템플릿이 없으면 애초에 줄이 안 나오므로 여기까지 안 온다.
  // 한 번 물으면 다시 묻지 않는다 - 거절한 사람에게 또 묻는 건 그 자체로 이탈이다.
  async function handleAskNoti() {
    markNotiAsked();
    setNotiAsked(true);
    const r = await askNotificationAgreement();
    logEvent('noti_asked', { result: r });
    if (r === 'newAgreement' || r === 'alreadyAgreed') flash('내일 아침에 알려드릴게요');
    else if (r === 'agreementRejected') flash('알림은 언제든 다시 켤 수 있어요');
  }

  async function handleCompatAdUnlock(): Promise<boolean> {
    const result = await showRewardAd('compat');
    return isRewarded(result) || isUnsupportedFreePass(result);
  }

  // 한 번 넣었으면 다시 안 묻는다.
  //
  // 여태는 뽑을 때마다 이름·생년월일 화면을 거쳤다. 값은 채워져
  // 있었지만 남자·여자 칸이 매번 눈앞에 다시 떴고, 쓰는 사람에게는
  // '계속 골랐는데 또 고르라고 한다' 로 읽혔다. 매일 여는 앱에서
  // 이미 답한 것을 매일 다시 보여주면 안 된다.
  //
  // 고칠 길은 홈에 따로 낸다(onEditBirth). 화면을 건너뛰면서
  // 고칠 데까지 없애면 생년월일을 영영 못 고친다.
  function beginDraw(concern: ConcernKey | null = null) {
    if (birthReady) {
      startDraw('tomorrow', concern);
      return;
    }
    pendingConcern.current = concern;
    setBirthNext('concern');
    setScreen('birth');
  }

  function handleHomeConcern(key: ConcernKey) {
    logEvent('home_concern', { concern: key });
    beginDraw(key);
  }

  const gift = giftId !== null ? findGift(giftId) : null;

  return (
    <>
      {screen === 'gift' && gift && (
        <GiftScreen
          gift={gift}
          onOpened={() => logEvent('gift_opened', { gift: gift.id })}
          onStart={() => {
            cameFromGift.current = true;
            goHome();
            beginDraw();
          }}
          onClose={goHome}
        />
      )}

      {screen === 'home' && (
        <HomeScreen
          onShareRanking={handleShareWeek}
          streak={streak}
          zodiac={zodiac}
          spin={spin}
          yesterday={yesterdayNote}
          onReflect={handleReflect}
          onPickConcern={handleHomeConcern}
          userName={birth?.name ?? null}
          savedBirth={birthReady ? birthSummary : null}
          onEditBirth={() => {
            setBirthNext('saju');
            setScreen('birth');
          }}
        />
      )}

      {screen === 'reveal' && fortuneType && (
        <RevealScreen fortuneType={fortuneType} special={result?.rarity.special} steps={revealSteps} />
      )}

      {screen === 'pick' && (
        <NotePickScreen
          notes={shownNotes}
          spin={spin + drawNonce * 13}
          busy={busy}
          openingId={busy ? note?.id : undefined}
          fortuneLabel={fortuneType ? FORTUNE_LABEL[fortuneType] : ''}
          personal={notePick.personal}
          onPick={handlePick}
          onBack={() => goBack()}
        />
      )}

      {screen === 'result' && result && note && (
        <ResultScreen
          result={result}
          note={note}
          busy={busy}
          onShare={handleShare}
          spin={spin}
          userName={birth?.name ?? null}
          deep={concernKey && deep ? { concernKey, read: deep.read, timing: deep.timing } : null}
          zodiac={zodiac}
          chartScores={chartScores}
          unlockedConcerns={unlockedConcerns}
          onUnlockConcern={handleUnlockConcern}
          onOpenConcern={openConcern}
          onAskNoti={canAskNotification() && !notiAsked ? handleAskNoti : undefined}
          onShareWeek={handleShareWeek}
          giftChoices={giftChoices(dateKey)}
          onSendGift={handleSendGift}
          onBack={() => goBack()}
        />
      )}

      {screen === 'birth' && (
        <BirthScreen
          initial={birth}
          spin={spin}
          inFlow={birthFromFlow || birthNext === 'concern'}
          ctaLabel={birthNext === 'concern' || birthFromFlow ? '다음' : undefined}
          onSave={handleSaveBirth}
          onClear={birth ? handleDeleteBirth : undefined}
          onBack={() => goBack()}
        />
      )}

      {/* 안전망 — 결과 화면인데 데이터가 없으면(저장 실패·비정상 복원 등)
          빈 화면을 보여주지 않고 홈으로 돌아갈 길을 준다. */}
      {screen === 'result' && !(result && note) && (
        <AppLayout onBack={() => goBack()} title="오늘의 쪽지">
          <div className="empty-state">
            <p className="empty-state__title">쪽지를 불러오지 못했어요</p>
            <p className="empty-state__desc">잠시 문제가 생겼어요. 다시 뽑아볼까요?</p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setNote(null);
                setDrawNonce((n) => n + 1);
                goHome();
              }}
            >
              처음으로 돌아가기
            </button>
          </div>
        </AppLayout>
      )}

      {screen === 'compat' && (
        <CompatScreen
          dateKey={dateKey}
          initialMyZodiac={zodiac?.id ?? null}
          initialMyStar={starSign?.id ?? null}
          onSaveMyZodiac={handleSaveMyZodiac}
          onSaveMyStar={handleSaveMyStarSign}
          onBack={() => goBack()}
          onAdUnlock={handleCompatAdUnlock}
          onShare={shareForUnlock}
          onToast={flash}
        />
      )}

      {screen === 'concern' && (
        <ConcernScreen
          userName={birth?.name ?? null}
          onSelect={handleConcern}
          onBack={() => goBack()}
          inFlow={concernInFlow}
        />
      )}

      {screen === 'concernAsk' && concernKey && (
        <ConcernAskScreen
          concernKey={concernKey}
          onSelect={handleConcernOption}
          onBack={() => goBack()}
          inFlow={concernInFlow}
        />
      )}


      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
