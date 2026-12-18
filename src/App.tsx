import { useEffect, useMemo, useRef, useState } from 'react';
import { AdBadge } from './components/AdNotice.tsx';
import type { FortuneResult, FortuneType, Mood, Note } from './types/fortune.ts';
import { NOTES } from './data/notes.ts';
import { todayKey } from './lib/dateSeed.ts';
import { pickNotesFor } from './lib/pickNotes.ts';
import { generateFortune } from './lib/generateFortune.ts';
import { luckPercentile } from './lib/luck.ts';
import { showRewardAd, preloadAd, lastAdAt, adsLive } from './lib/ads.ts';
import { shouldShowNoteAd } from './lib/adPolicy.ts';
import { WhoSheet } from './components/WhoSheet.tsx';
import { todayVibe } from './lib/dayVibe.ts';
import { loadAnswer } from './lib/storage.ts';
import { CONCERNS } from './data/concerns.ts';
import { noteTodayOf } from './data/noteToday/index.ts';
import { shareBriefing, shareForUnlock } from './lib/share.ts';
import { todayAnswerOf } from './data/todayAnswer.ts';
import { computeTiming } from './lib/timing.ts';
import { buildDeepRead } from './lib/deepRead.ts';
import { clashYears, pickDays, weekReport } from './lib/kkachiTalk.ts';
import { computeFourScores } from './lib/concernScore.ts';
import { findConcern, type ConcernKey } from './data/concerns.ts';
import { AppLayout } from './components/AppLayout.tsx';
import { ArchiveScreen } from './screens/ArchiveScreen.tsx';
import {
  incrementDailyDrawCount, getDailyDrawCount,
  markVisit,
  updateStreak,
  peekStreak, loadSkipBirth } from './lib/storage.ts';
import { loadHistory, clearAllData, saveTodayDraw, loadTodayDraw, drawnConcerns, type TodayDraw, loadTodayChecks, saveTodayChecks, checksOn, loadStamps, addStamp, shieldUsedOn } from './lib/storage.ts';
import { personaOf } from './data/todayPersona.ts';
import { GRADE } from './lib/gradeWords.ts';
import { LUCK_NAME } from './data/scoreWhyCopy.ts';
import { GRADE_KO } from './lib/luck.ts';
import { pointFor, nextPoint } from './lib/pointPolicy.ts';
import { KKACHI } from './components/Mascot.tsx';
import { sendFeedback } from './lib/feedback.ts';
import { backupKeep, givePointToday, getTrustedDateKey, subscribeSafeArea, subscribeBackEvent, closeAppView, logEvent, reportError, askReview, canAskNotification, askNotificationAgreement } from './lib/toss.ts';
import { findZodiac, ZODIACS } from './data/zodiac.ts';
import type { Zodiac, ZodiacId } from './data/zodiac.ts';
import { findStarSign } from './data/starSign.ts';
import type { StarSign, StarSignId } from './data/starSign.ts';
import { loadMyZodiac, saveMyZodiac, loadMyStarSign, saveMyStarSign, hasAskedReview, markReviewAsked, loadBirth, saveBirth, hasAskedNoti, markNotiAsked,
  type StoredBirth } from './lib/storage.ts';

import { HomeScreen } from './screens/HomeScreen.tsx';
import { ResultScreen } from './screens/ResultScreen.tsx';
import { CompatScreen } from './screens/CompatScreen.tsx';
import { BirthScreen } from './screens/BirthScreen.tsx';
import { findPlace } from './data/birthPlace.ts';
import { parseBirth } from './lib/birth.ts';
import { computeFourPillars } from './lib/fourPillars.ts';
import { computeYearNote } from './lib/yearNote.ts';
import { YearScreen } from './screens/YearScreen.tsx';
import { tap } from './lib/haptic.ts';
import { hashSeed } from './lib/dateSeed.ts';

type ScreenName =
  | 'home' | 'result' | 'compat' | 'birth'
  | 'archive' | 'year';

// 정미년 쪽지 링크(스레드·엑스 홍보, 친구 공유). ?go=year 또는 #/year 로 바로 연다(12-18)
function isYearLink(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash === '#/year' || new URLSearchParams(window.location.search).get('go') === 'year';
}

function isCompatLink(): boolean {
  if (typeof window === 'undefined') return false;
  const { hash, pathname, search } = window.location;
  return hash === '#/compat' || pathname.endsWith('/compat') || new URLSearchParams(search).get('go') === 'compat';
}

function compatInviteWith(): ZodiacId | null {
  if (typeof window === 'undefined') return null;
  const w = new URLSearchParams(window.location.search).get('with');
  return ZODIACS.some((z) => z.id === w) ? (w as ZodiacId) : null;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// 홈 '지난 쪽지'(12-09 사장님: 끝없이 늘면 안 된다): 최근 3일, 하루 한 장(전체 쪽지가 있으면 그것)만. 나머지는 보관함에서
function recentNotes() {
  const byDay = new Map<string, ReturnType<typeof loadHistory>[number]>();
  for (const h of loadHistory()) if (!byDay.has(h.date) || !h.concernKey) byDay.set(h.date, h);
  return [...byDay.values()].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3);
}

export default function App() {
  // 공유·딥링크로 재현 가능한 화면(궁합)은 URL 해시와 연결한다.
  // (결과·심층은 뽑기 시점 상태에 의존해 재현 대상이 아니므로 홈으로 시작)
  // 궁합 공유 링크(intoss://todaymyheart/compat?with=띠)로 들어오면 궁합 화면부터 연다(12-03).
  // 링크가 경로로 오는지 해시로 오는지 토스에서 확인하지 못해 셋 다 본다
  const [screen, setScreenRaw] = useState<ScreenName>(() => (isCompatLink() ? 'compat' : isYearLink() ? 'year' : 'home'));
  const inviteWith = useRef(compatInviteWith());
  // 뒤로가기는 '한 단계 앞' 으로 가야 한다. 화면마다 돌아갈 곳을 손으로 적어두면
  // 흐름이 바뀔 때마다 한 군데씩 틀어져서, 결국 어디서 눌러도 홈으로 떨어진다.
  // 그래서 지나온 길을 쌓아두고 그대로 되짚는다.
  const backStack = useRef<ScreenName[]>([]);
  // 거쳐 가기만 하는 화면은 쌓지 않는다. 되돌아가면 곧바로 다시 앞으로 가버린다.
  const PASS_THROUGH: ScreenName[] = [];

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
    // 쪽지 광고는 대화창 안에서 뜬다(12-07). 홈과 결과에서 미리 불러 둔다
    if (screen === 'home' || screen === 'birth') preloadAd('note');
    else if (screen === 'result') { preloadAd('concern'); preloadAd('note'); }
    else if (screen === 'compat') preloadAd('compat');
  }, [screen]);

  // '다른 고민도 궁금하면' 에서 광고를 보고 들어왔는지. 이 흐름에서는
  // 쪽지 광고를 한 번 더 붙이지 않는다.
  const paidAtEntry = useRef(false);
  const [askWho, setAskWho] = useState(false);

  const [busy, setBusy] = useState(false);
  // 까치가 쪽지를 물어 오는 중(광고 앞). 결과 대화창에 그 말풍선만 띄운다
  const [arriving, setArriving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // 포인트 받은 순간은 토스트 대신 아래 시트로(12-14 사장님: 1.8초 검은 말풍선은 줄바꿈도 토스 느낌도 없다)
  const [reward, setReward] = useState<{ won: number; streak: number; total: number } | null>(null);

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
  const dateKeyRef = useRef(dateKey);
  dateKeyRef.current = dateKey;
  // 오늘 뽑은 쪽지. 있으면 홈에서 광고 없이 다시 열 수 있다.
  const [todayDraw, setTodayDraw] = useState<TodayDraw | null>(() => loadTodayDraw(todayKey()));
  useEffect(() => { setTodayDraw(loadTodayDraw(dateKey)); }, [dateKey]);
  // 오늘 해보면 좋은 것 체크와 7일 도장(리뉴얼 2026-10-19). 매일 다시 올 이유를 화면에 남긴다.
  const [checks, setChecks] = useState(() => loadTodayChecks(todayKey()));
  useEffect(() => { setChecks(loadTodayChecks(dateKey)); }, [dateKey]);
  const [stamps, setStamps] = useState(() => loadStamps());
  // 출석 선물로 광고 없이 여는 날은 없앴다(12-03 영업이익 40%: 하루 광고 한 번이 이 앱 수익의 거의 전부다)
  function toggleCheck(i: number) {
    const done = checks.done.includes(i) ? checks.done.filter((x) => x !== i) : [...checks.done, i];
    // 체크는 지금 보고 있는 고민 몫으로 남긴다
    const next = { ...checks, date: dateKey, done, concern: concernKey };
    saveTodayChecks(next);
    setChecks(next);
    // 세 번째로 체크한 순간이 이 앱이 쓸모 있었던 순간이다. 리뷰는 그때 한 번만 묻는다.
    // 점수가 낮은 날에는 묻지 않는다.
    if (done.length === 3 && !checks.done.includes(i) && !hasAskedReview() && (todayDraw?.summary?.score ?? 0) >= 50) {
      void askReview().then((shown) => {
        if (shown) {
          markReviewAsked();
          logEvent('review_requested', { from: 'check' });
        }
      });
    }
  }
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
  // 쪽지를 고르면 광고가 나오는지(yesterdayKey 를 쓰므로 그 아래에 둔다, 12-03 위에 두었다가 앱이 켜지자마자 멈췄다). 고르는 화면과 로딩에서 미리 알린다.
  // handlePick 은 뽑은 횟수를 먼저 올리고 규칙을 보므로 그 시점의 값은 늘 1 이상이다.
  const noteAdNext = adsLive() && shouldShowNoteAd(getDailyDrawCount(dateKey) + 1, paidAtEntry.current);
  // 스트릭은 '앱을 연 순간'이 아니라 '쪽지를 뽑은 날' 기준으로 오른다(handlePick).
  // 홈에는 부작용 없이 현재 값만 보여준다.
  const [streak, setStreak] = useState(() => peekStreak(dateKey, yesterdayKey));
  // 오늘 몫 포인트: 오늘 쪽지를 받았고 연속 3일째, 7일째면 보낸다. 앱을 다시 열거나 다시 보일 때도 못 받은 몫을 다시 보낸다.
  // 받은 날은 givePointToday 가 기록해 두 번 안 나간다. 실패는 의견 시트에 남긴다
  const [pointTry, setPointTry] = useState(0);
  useEffect(() => { backupKeep(); }, [todayDraw?.date, streak, reward]);
  useEffect(() => {
    const on = () => { if (document.visibilityState === 'visible') setPointTry((n) => n + 1); else backupKeep(); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  useEffect(() => {
    if (todayDraw?.date !== dateKey || !pointFor(streak)) return;
    const won = pointFor(streak);
    void givePointToday(dateKey, won).then((r) => {
      if (r.ok) setReward({ won, streak, total: r.total });
      if (!r.ok && r.why) void sendFeedback({ kind: 'point', text: `포인트 지급 실패: ${r.why}`, note: `연속 ${streak}일째 ${won}원` });
      if (r.tried && !r.ok) flash('토스 포인트 지급이 늦어지고 있어요. 앱을 다시 열면 다시 보내 드려요');
    });
  }, [todayDraw?.date, dateKey, streak, pointTry]); // eslint-disable-line react-hooks/exhaustive-deps


  // 내 사주 — 띠(1/12)로는 '나를 위한 결과'가 안 나온다.
  // 저장은 이 기기 localStorage 뿐이고 서버로 나가지 않는다.
  const [birth, setBirth] = useState<StoredBirth | null>(() => loadBirth());
  const birthInput = useMemo(
    () => (birth ? parseBirth(birth.date, birth.time, findPlace(birth.place).longitude) : null),
    [birth],
  );
  // 사주 여덟 글자 — 상담과 홈 배지가 같은 계산을 두 번 하지 않게 여기서 한 번만 세운다.
  const pillars = useMemo(() => (birthInput ? computeFourPillars(birthInput) : null), [birthInput]);


  // 결과는 뽑는 순간 한 번만 생성 (편지 조합의 직전 회피 로직이 재계산에 영향받지 않도록)
  const [result, setResult] = useState<FortuneResult | null>(null);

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
  const askWhoRef = useRef(askWho);
  askWhoRef.current = askWho;

  // 토스 하드웨어 뒤로가기도 같은 길을 되짚는다. 화면마다 따로 적어두면 어긋난다.
  function handleHardwareBack() {
    if (busyRef.current) return;
    // 뒤로가기를 구독하면 토스가 대신 닫아주지 않는다. 첫 화면이면 직접 닫는다(검토 반려 사유).
    if (screenRef.current === 'home') {
      if (askWhoRef.current) setAskWho(false);
      else closeAppView();
      return;
    }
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
    const midnight = window.setInterval(() => { if (todayKey() !== dateKeyRef.current) void syncDate(); }, 60_000);
    const unsubSafe = subscribeSafeArea();
    const unsubBack = subscribeBackEvent(handleHardwareBack);
    // 미리보기(토스 밖)에서는 토스 내비 바가 없다. 미리보기 페이지가 그려 둔 가짜 내비 바가
    // 이 신호를 보내면 토스 뒤로가기와 같은 길로 간다. 앱 안에는 뒤로가기 버튼을 그리지 않는다(반려 사유).
    const onPreviewBack = () => handleHardwareBack();
    window.addEventListener('tn-preview-back', onPreviewBack);
    return () => {
      alive = false;
      window.removeEventListener('tn-preview-back', onPreviewBack);
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(midnight);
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
    setStreak(peekStreak(dateKey, yesterdayKey));
    // 어제 뽑은 결과 화면을 띄워둔 채 자정을 넘겼다면 홈으로 되돌린다.
    setResult(null);
    setNote(null);
    // 날이 바뀌었으니 지나온 길도 의미가 없다
    setScreenRaw((cur) => {
      if (cur === 'result') {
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
      if (window.location.hash === '#/compat') setScreen('compat');
      else if (screenRef.current === 'compat') goBack();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const keepScroll = useRef(false);
  useEffect(() => {
    logEvent('screen_view', { screen });
    // 화면이 바뀌면 항상 맨 위에서 시작한다.
    // 스크롤 컨테이너는 환경에 따라 달라진다(콘텐츠가 길면 window, 웹뷰처럼 높이가
    // 고정되면 .app__body). 둘 다 초기화하지 않으면, 앞 화면에서 내려둔 스크롤이
    // 그대로 남아 새 화면이 중간부터 보이고 '빈 화면'처럼 느껴진다.
    // 12-09: 오늘 대화를 다시 열 때는 대화창이 그리기 전에 스스로 끝으로 내려간다. 여기서 맨 위로 올리면 툭 튄다
    const keep = keepScroll.current;
    keepScroll.current = false;
    if (!keep && typeof window !== 'undefined') {
      try {
        window.scrollTo(0, 0);
        document.querySelector('.app__body')?.scrollTo(0, 0);
      } catch {
        /* no-op */
      }
    }
    // 궁합 화면만 해시로 반영(새로고침 유지 + 딥링크 재현). replaceState 라 히스토리 오염 없음.
    const target = screen === 'compat' ? '#/compat' : screen === 'year' ? '#/year' : '#/';
    // 궁합 링크(/compat?with=, ?go=compat)로 들어온 흔적은 궁합을 떠날 때 지운다. 새로고침하면 또 궁합이 열리고
    // 홈에서 궁합을 다시 열어도 링크로 받은 띠가 상대 칸에 남았다(12-03 점검)
    if (screen !== 'compat' && screen !== 'year' && (window.location.pathname.endsWith('/compat') || window.location.search)) {
      inviteWith.current = null;
      try { window.history.replaceState(null, '', `${window.location.pathname.replace(/\/compat$/, '/')}#/`); } catch { /* no-op */ }
    }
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

  // 오늘 몇 번째 쪽지인지 세고, 광고 차례면 예고를 읽을 틈을 준 뒤 띄운다. 규칙은 adPolicy.shouldShowNoteAd 에 있고
  // noteAd.test 가 못 박는다. 광고가 없거나 사용자가 닫아도 그냥 넘어간다 - 광고를 봐야만 열리는 앱이 되면 심사에서 걸린다.
  async function noteAd(noticeMs: number) {
    const drawsToday = incrementDailyDrawCount(dateKey);
    if (!adsLive() || !shouldShowNoteAd(drawsToday, paidAtEntry.current)) return;
    // 3분 안에 광고를 이미 봤으면 이번 쪽지는 광고 없이 연다(한 흐름에 광고가 몰리지 않게, 12-15 점검)
    if (Date.now() - lastAdAt() < 180_000) return;
    await wait(noticeMs);
    try {
      const ad = await showRewardAd('note');
      logEvent('reward_ad', { placement: 'note', status: ad.status, draws: drawsToday });
    } catch (e) {
      reportError('noteAd', e);
    }
  }

  // mode: arrive 는 까치가 대화창에서 물어 오는 길(광고도 대화창에서),
  // switch 는 대화 중에 분야만 바꾸는 길(광고는 nextFromChat 이 먼저 띄웠다)
  async function handlePick(pickedAll: Note[], mode: 'arrive' | 'switch' = 'arrive') {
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
      if (mode === 'arrive') {
        // 쪽지 고르기·로딩 화면 없이 결과 대화창이 바로 열리고, 까치가 '물어 올게요' 와 광고 예고를 말한 뒤 광고(12-07 사장님)
        setArriving(true);
        backStack.current = [];
        setScreenRaw('result');
        await wait(700);
        await noteAd(1500);
        setArriving(false);
      }
      const streakNow = updateStreak(dateKey, yesterdayKey); // 실제 뽑은 날에만 스트릭 갱신
      setStreak(streakNow);
      logEvent('result_viewed', { fortuneType, engineVersion: generated.engineVersion });
      paidAtEntry.current = false;
      commitDraw();
      {
        const d: TodayDraw = {
          date: dateKey, noteId: picked.id, fortuneType, mood, concernKey, option: concernOption,
          summary: deep && concernKey
            ? { score: deep.read.score.parts.find((p) => p.k === '오늘')?.score ?? deep.read.score.total, grade: ({ good: GRADE.good, ok: GRADE.plain, hard: GRADE.care } as const)[deep.read.todayAsk.band], persona: personaOf(concernKey, deep.read.todayGroup), concern: LUCK_NAME[concernKey], total: 5, q: todayAnswerOf(concernKey, deep.read.optionKey).q }
            : { score: chartScores ? Math.round((chartScores.love + chartScores.work + chartScores.money) / 3) : generated.luck.total, grade: GRADE_KO[generated.luck.grade] ?? generated.luck.grade, persona: null, concern: null, total: 5 },
        };
        saveTodayDraw(d);
        setTodayDraw(d);
        if (!stamps.includes(dateKey) && shieldUsedOn(dateKey) && !pointFor(streakNow)) flash(`보호막이 빠진 하루를 막아 줬어요. 연속 ${streakNow}일째예요`);
        setStamps(addStamp(dateKey));
        // 연속 출석 3일째, 7일째면 토스 포인트를 준다(12-03, pointPolicy). 실패해도 쪽지는 그대로 열린다.
        // 포인트는 아래 '오늘 몫 포인트' 효과가 보낸다(streak, todayDraw 가 바뀌면 돈다)
        const fresh = { date: dateKey, done: [], total: 5, concern: concernKey };
        saveTodayChecks(fresh);
        setChecks(fresh);
      }
      replaceScreen('result');
      setSpin((v) => v + 7);
      // 기분 좋은 순간(대길·3일 스트릭)에 미니앱 리뷰를 한 번만 요청.
      // 실제로 리뷰 UI 가 뜬 경우에만 소진 처리(토스 밖에서 기회를 태우지 않게).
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
      // 옛 쪽지 고르기 화면으로 보내던 자리. 그 화면은 없앴다(12-10). 홈에서 다시 연다
      flash('쪽지를 열지 못했어요. 다시 열어 주세요');
      goHome();
    } finally {
      setArriving(false);
      setBusy(false);
    }
  }

  // 오늘 받은 편지 다시 읽기 (스냅샷 그대로 복원)


  async function handleShare(noteLine?: string) {
    if (!result) return;
    const brag = luckPercentile(result.luck.total);
    // 공유 문구의 결론과 할 것·하지 말 것은 결과 화면 맨 위 카드와 같은 것을
    // 쓴다. 전에는 화면과 상관없는 하루 설계표(dayPlan)에서 따로 가져와서,
    // 친구가 받은 '오늘 할 것' 이 내 화면의 '오늘 할 것' 과 달랐다.
    const decision = deep ? deep.read.todayDecision : todayVibe(dateKey).decision;
    const r = await shareBriefing({
      title: result.title,
      topic: deep && concernKey ? findConcern(concernKey).label : undefined,
      score: deep ? (deep.read.score.parts.find((p) => p.k === '오늘')?.score ?? deep.read.score.total) : chartScores ? Math.round((chartScores.love + chartScores.work + chartScores.money) / 3) : result.luck.total, // 결과 맨 위 큰 숫자(오늘 점수)와 같게
      // 고민을 골랐으면 '오늘의 답' 을 보낸다. 받은 사람이 같은 물음의 자기 답을 보러 들어오게.
      headline: deep && concernKey
        ? (({ q, ...p }) => `${q.replace(/까\?$/, '까요?')} ${p[deep.read.todayAsk.band].label}`)(todayAnswerOf(concernKey, deep.read.optionKey))
        : noteLine ?? decision.overall.headline,
      bestWhen: deep ? deep.timing.bestMonth.label : undefined,
      careWhen: deep ? deep.timing.hardMonth.label : undefined,
      persona: deep && concernKey ? personaOf(concernKey, deep.read.todayGroup) : undefined,
      doItem: decision.do.action,
      dontItem: decision.dont.action,
      // 자랑거리일 때만 공유 문구에 넣는다 — "상위 90% " 를 친구에게 보내는 건
      // 자랑이 아니라 김빠지는 일이라, 그런 날엔 점수만 담아 보낸다.
      brag: brag.isBrag ? `상위 ${brag.pct}%` : undefined,
      // 첫 쪽지 화면에서 누르면 화면의 쪽지 한 줄을 그대로 보낸다(12-09: 보낸 글과 내 화면이 같아야 한다)
      pinpoint: noteLine ? undefined : result.pinpoint,
    });
    logEvent('share', { outcome: r });
    if (r === 'shared') flash('친구에게 공유했어요');
    else if (r === 'copied') flash('공유 문구를 복사했어요');
    else if (r === 'cancelled') return; // 취소 — 아무 안내 없이 조용히
    else flash('공유하지 못했어요. 다시 눌러 주세요');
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
  const [birthNext, setBirthNext] = useState<'draw' | 'saju' | 'concern' | 'year'>('saju');
  // 날이 바뀌면 자동으로 비워진다 (저장할 때 날짜를 같이 적어둔다)
  const [notiAsked, setNotiAsked] = useState(() => hasAskedNoti());

  // 네 가지 운도 같은 점수 엔진에서 뽑는다. 난수로 흩뿌리면 바로 위 고민 점수와
  // 숫자가 어긋나고, 그 순간 둘 다 못 믿을 숫자가 된다.
  const chartScores = useMemo(() => {
    if (!birthInput || !pillars) return null;
    return computeFourScores(birthInput, pillars, birth?.gender ?? null, dateKey);
  }, [birthInput, pillars, birth?.gender, dateKey]);

  // 오늘 대화(오늘과 이번 주, 나에 대해)에 넘길 앞으로 30일 전체 운. 오늘과 앞으로를 섞어 답하게(12-15 사장님)
  const aheadScores = useMemo(() => {
    if (!birthInput || !pillars) return [];
    return Array.from({ length: 30 }, (_, n) => {
      const d = new Date(`${dateKey}T12:00:00`); d.setDate(d.getDate() + n);
      const k = todayKey(d);
      const c = computeFourScores(birthInput, pillars, birth?.gender ?? null, k);
      return { date: k, score: Math.round((c.love + c.work + c.money) / 3) };
    });
  }, [birthInput, pillars, birth?.gender, dateKey]);

  // 홈 하루 요약 그래프의 그제·어제 점수. 오늘 쪽지 점수와 같은 식(사랑·일·돈 평균)이다(12-08 점신 참고)
  const dayScores = useMemo(() => {
    if (!birthInput || !pillars) return [];
    return [2, 1].map((n) => {
      const d = new Date(); d.setDate(d.getDate() - n);
      const c = computeFourScores(birthInput, pillars, birth?.gender ?? null, todayKey(d));
      return Math.round((c.love + c.work + c.money) / 3);
    });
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
      .join(', ');
  }, [birth?.date, birth?.name, birth?.gender]);

  const deep = useMemo(() => {
    if (!concernKey || !birthInput || !pillars) return null;
    const timing = computeTiming(birthInput, pillars, birth?.gender ?? null, concernKey);
    return { timing, read: buildDeepRead(pillars, timing, concernKey, concernOption, dateKey, birth?.name ?? null) };
  }, [concernKey, concernOption, birthInput, pillars, birth?.gender, birth?.name, dateKey]);

  // 오늘 내 앞에 놓이는 쪽지 여섯 장 — 날짜·운세종류·기분에 더해 생년월일까지 반영한다.
  // 사주를 넣었으면 오늘 기운이 모자란/넘치는 쪽에 따라 후보가 기운다.
  // 고민을 골랐으면 오늘 답과 정면으로 부딪히는 쪽지는 빼 둔다(11-30: '아껴야 하는 날' 에 '써도 괜찮아요' 쪽지가 나왔다)
  const todayBand = deep?.read.todayAsk.band;
  const notePick = useMemo(
    () =>
      pickNotesFor(NOTES, 6, {
        dateKey,
        fortuneType: fortuneType ?? '',
        mood: mood ?? '',
        nonce: drawNonce,
        birth: birthInput,
        avoid: todayBand === 'hard' ? 'push' : todayBand === 'good' ? 'hold' : undefined,
        skip: loadHistory().filter((h) => h.date === dateKey || h.date === yesterdayKey).map((h) => h.noteId),
      }),
    [dateKey, yesterdayKey, fortuneType, mood, drawNonce, birthInput, todayBand],
  );
  const shownNotes = notePick.notes;

  // 그제, 어제의 '오늘' 기운 점수(일진). 결과 맨 위 흐름 곡선에 쓴다. 고민 총점은 날마다 거의 안 변해서 곡선이 평평했다. 날짜만 바꿔 같은 계산을 돌린다.
  const flow = useMemo(() => {
    if (!deep || !concernKey || !pillars) return null;
    return [-2, -1].map((n) => {
      const d = new Date(`${dateKey}T12:00:00`);
      d.setDate(d.getDate() + n);
      return buildDeepRead(pillars, deep.timing, concernKey, concernOption, todayKey(d), null).score.parts.find((p) => p.k === '오늘')?.score ?? 70;
    });
  }, [deep, concernKey, concernOption, pillars, dateKey]);

  // 까치 대화(11-24): 과거 맞히기에 쓸 충 드는 해, 앞으로 30일 중 좋은 날과 나쁜 날
  const talk = useMemo(() => {
    if (!deep || !concernKey || !pillars) return null;
    const scoreOn = (n: number) => {
      const d = new Date(`${dateKey}T12:00:00`);
      d.setDate(d.getDate() + n);
      const k = todayKey(d);
      return { date: k, score: buildDeepRead(pillars, deep.timing, concernKey, concernOption, k, null).score.parts.find((p) => p.k === '오늘')?.score ?? 70 };
    };
    const days = Array.from({ length: 30 }, (_, n) => scoreOn(n));
    // 이번 주 7일을 다 채웠으면 출석 선물로 '까치의 한 주 정리' 를 준다
    // 연속 7일째(7일마다)에만 준다. 최근 7일 도장 수로 세면 매일 오는 사람은 매일 받았다(12-03 점검)
    const week = streak > 0 && streak % 7 === 0 ? weekReport([-6, -5, -4, -3, -2, -1, 0].map(scoreOn), days) : null;
    // 어제보다 왜 올랐는지 설명하려면 어제 날의 성격이 필요하다(11-25)
    const yd = new Date(`${dateKey}T12:00:00`); yd.setDate(yd.getDate() - 1);
    const yGroup = buildDeepRead(pillars, deep.timing, concernKey, concernOption, todayKey(yd), null).todayGroup;
    return { clash: clashYears(pillars.year.branch, pillars.day.branch, Number(dateKey.slice(0, 4))), days: pickDays(days), week, yGroup, tomorrowScore: days[1]?.score };
  }, [deep, concernKey, concernOption, pillars, dateKey, streak]);

  // 쪽지는 하루 한 장이고 고르지 않는다. 까치가 물어 온다(12-07 사장님: 쪽지를 골라 주세요 없애자, 두 번 물어 오면 안 된다).
  // 오늘 이미 물어 온 쪽지가 있으면 그 쪽지를 그대로 쓰고, 없으면 오늘 내 앞에 놓인 첫 장을 쓴다.
  // 고민·기분 상태가 바뀐 다음 렌더에서 부르도록 효과로 미룬다(그래야 deep 이 새 고민으로 계산돼 있다)
  const autoDraw = useRef<'arrive' | 'switch' | null>(null);
  const [autoTick, setAutoTick] = useState(0);
  function openWithTodayNote(mode: 'arrive' | 'switch') {
    autoDraw.current = mode;
    setAutoTick((t) => t + 1);
  }
  useEffect(() => {
    const mode = autoDraw.current;
    if (!mode) return;
    autoDraw.current = null;
    const d = loadTodayDraw(dateKey);
    const n = (d ? NOTES.find((x) => x.id === d.noteId) : undefined) ?? shownNotes[0];
    void handlePick([n], mode);
  }, [autoTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // 뽑기 시작 — 이름·성별을 받고, 고민과 보고 싶은 부분을 물은 뒤에 쪽지를 고른다.
  // 기분은 묻지 않는다. 보통 기분이 기본이다.
  // 오늘 이미 연 쪽지를 광고 없이 다시 연다. 결과는 같은 입력이면 같게 계산된다.
  function reopenToday(concern?: string | null) {
    setSelfAsk(false);
    const d = loadTodayDraw(dateKey, concern);
    const n = d ? NOTES.find((x) => x.id === d.noteId) : undefined;
    if (!d || !n) return;
    const ft = d.fortuneType as FortuneType;
    const md = d.mood as Mood;
    setFortuneType(ft);
    setMood(md);
    setNote(n);
    setConcernKey(d.concernKey as ConcernKey | null);
    setConcernOption(d.option);
    setChecks(loadTodayChecks(dateKey, d.concernKey));
    setResult(generateFortune({ fortuneType: ft, note: n, mood: md, dateKey, zodiac: zodiac?.id ?? null, star: starSign?.id ?? null, birth: birthInput }));
    logEvent('result_reopened', { fortuneType: ft });
    // 대화 중에 아까 본 분야를 다시 고르면 같은 화면에서 바꾼다. 뒤로가기에 같은 화면이 쌓이지 않게
    if (screenRef.current !== 'result') { keepScroll.current = true; setScreen('result'); }
  }

  // 홈의 '오늘 쪽지 열기' 와 같은 길. 보관함이 비었을 때 '오늘 쪽지 받기' 도 이 길로 간다(12-03 점검: 홈으로만 돌아갔다)
  function startFromHome(c?: ConcernKey | 'none') {
    // 오늘 쪽지를 이미 받았으면 그 대화창을 다시 연다. 거기서 까치가 분야를 묻는다(12-07: 다른 창으로 가지 않게)
    if (!c && loadTodayDraw(dateKey, null)) { setSelfAsk(false); reopenToday(null); return; }
    // 넣어둔 정보가 있으면 그걸로 볼지 새로 넣을지 먼저 묻는다.
    // 12-11 사장님: 홈 위에 '지금은 OO님 정보로 보고 있어요 / 변경' 이 이미 있는데 열 때 또 물었다. 이름이 있으면 바로 연다
    if (birthReady) {
      if (birth?.name) startDraw(); else setAskWho(true);
      return;
    }
    setNewPerson(false);
    setBirthNext('concern');
    setScreen('birth');
  }

  function startDraw(type: FortuneType = 'tomorrow') {
    setSelfAsk(false);
    markVisit(dateKey);
    setSpin((v) => v + 1);
    setFortuneType(type);
    setMood((m) => m ?? 'soso');
    setConcernKey(null);
    setConcernOption(null);
    // 12-08 사장님: 쪽지를 열면 '어떤 고민이 있나요?' 없이 오늘 전체부터. 분야는 대화에서 고른다
    openWithTodayNote('arrive');
  }

  // 정미년 쪽지. 생일이 없으면 생일부터 받고 바로 정미년으로 간다
  const yearNote = useMemo(() => (birthInput && pillars ? computeYearNote(birthInput, pillars, birth?.gender ?? null) : null), [birthInput, pillars, birth?.gender]);
  function openYear() {
    logEvent('year_open', { hasBirth: !!yearNote });
    if (yearNote) return setScreen('year');
    setBirthNext('year'); setScreen('birth');
  }
  useEffect(() => {
    if (screen === 'year' && !yearNote) { setBirthNext('year'); setScreenRaw('birth'); }
  }, [screen, yearNote]);

  function handleSaveBirth(b: StoredBirth) {
    if (newPerson) {
      // 다른 사람으로 바꿨다. 앞 사람의 별자리·결과를 들고 있지 않는다(띠는 사주에서 다시 세운다)
      setStarSign(null);
      setResult(null);
      setNewPerson(false);
    }
    setBirth(b);
    // 저장이 막혀도 아무 말 안 한다. 쓰는 사람이 할 수 있는 게 없는 안내라
    // 화면만 시끄러워진다. 이번 뽑기는 그대로 되고, birth 는 화면 상태로
    // 들고 있으므로 앱을 켜둔 동안에는 다시 안 묻는다.
    saveBirth(b);
    logEvent('birth_saved', { hasTime: b.time !== null, viaFlow: birthFromFlow });
    // 고치러만 들어왔으면 고민 고르기로 끌고 가지 않는다. 저장하고 처음 화면으로.
    if (birthNext === 'concern' || birthFromFlow) startDraw();
    else if (birthNext === 'year') setScreen('year');
    else {
      flash('정보를 수정했어요');
      goHome();
    }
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
    setBirth(null);
    setZodiac(null);
    setStarSign(null);
    setResult(null);
    setStreak(0);
    // 지운 것들이 화면에 남아 있지 않게 오늘 상태도 비운다
    setStamps([]);
    setTodayDraw(null);
    setChecks(loadTodayChecks(dateKey));
    setNotiAsked(false);
    setSkipBirth(false);
    logEvent('birth_deleted', {});
    flash(ok ? '내 정보를 모두 지웠어요' : '정보를 지우지 못했어요. 다시 눌러 주세요');
    setScreen('home');
  }

  // 다른 사람 것을 볼 때. 빈 칸으로 넣는 화면을 연다. 넣어둔 정보는 지우지 않는다.
  // 예전엔 먼저 지우고 열어서, 뒤로 나가면 내 정보가 사라져 있었다.
  // 새 사람을 실제로 저장할 때만 덮어쓴다(handleSaveBirth).
  const [newPerson, setNewPerson] = useState(false);
  function handleNewPerson() {
    setNewPerson(true);
    logEvent('birth_new_person', {});
    setBirthNext('concern');
    setScreen('birth');
  }

  // 결과 카드 저장(이미지)과 한 줄 복사는 상세 화면에만 버튼이 있었다.
  // 그 화면이 setScreen 으로 열리지 않아 두 기능 다 이미 안 도는 상태였다.
  // 코드만 지운다 — 다시 넣으려면 결과 화면에 버튼부터 있어야 한다.
  // 홈 '까치에게 나에 대해 물어보기'(12-08). 오늘 대화를 열고 '나는 원래 어떤 사람이에요?'를 바로 묻는다
  const [selfAsk, setSelfAsk] = useState(false);

  async function nextFromChat(key: ConcernKey, option: string | null) {
    setSelfAsk(false);
    if (loadTodayDraw(dateKey, key)) { reopenToday(key); return; }
    logEvent('concern_picked', { concern: key, option: option ?? '', from: 'chat' });
    await noteAd(300);
    setConcernKey(key);
    setConcernOption(option);
    openWithTodayNote('switch');
  }

  // 알림 동의. 콘솔 템플릿이 없으면 애초에 줄이 안 나오므로 여기까지 안 온다.
  // 한 번 물으면 다시 묻지 않는다 - 거절한 사람에게 또 묻는 건 그 자체로 이탈이다.
  // 까치가 대화 끝에 물을 때는(quiet) 까치가 답하니 아래 알림 글을 띄우지 않는다(12-02)
  async function handleAskNoti(quiet = false) {
    setNotiAsked(true);
    const r = await askNotificationAgreement();
    logEvent('noti_asked', { result: r, from: quiet ? 'kkachi' : 'button' });
    // 여기서 못 쓰는 거면 물어본 걸로 치지 않는다. 다음에 되는 곳에서 다시 물을 수 있게.
    if (r !== 'unsupported') markNotiAsked();
    if (quiet) return r;
    if (r === 'newAgreement' || r === 'alreadyAgreed') flash('매일 오전 10시에 새 쪽지가 열리면 알려 드릴게요');
    else if (r === 'agreementRejected') flash('알림은 언제든 다시 켤 수 있어요');
    else flash('여기서는 알림을 켤 수 없어요');
    return r;
  }

  async function handleCompatAdUnlock(): Promise<boolean> {
    await showRewardAd('compat');
    return true;
  }

  // 홈 카드: 오늘 본 쪽지 전부(전체 먼저). 처음엔 마지막에 본 것을 보여 준다(12-08 사장님: 분야를 봤으면 분야로, 다른 분야도 고를 수 있게)
  const todayCards = todayDraw ? ([null, ...CONCERNS.map((c) => c.key)] as (ConcernKey | null)[]).flatMap((k) => {
    const d = loadTodayDraw(dateKey, k);
    if (!d?.summary) return [];
    const first = (t: string) => t.split(/(?<=[.!?])\s+/)[0];
    const ans = k ? todayAnswerOf(k, d.option) : null;
    const said = k ? loadAnswer(dateKey, `${k}/${d.option ?? ''}`) : null;
    const band = ans ? (['good', 'ok', 'hard'] as const).find((b) => ans[b].label === said) : undefined;
    const head = k ? (ans && band ? first(ans[band].line) : d.summary.q) : first(noteTodayOf(d.noteId, null) ?? todayVibe(dateKey).decision.overall.headline);
    const name = NOTES.find((x) => x.id === d.noteId)?.name;
    return [{ ...d.summary, key: k, q: head, pre: k ? d.summary.q : `${name ?? '오늘'} 쪽지`, done: loadTodayChecks(dateKey, d.concernKey).done.length, ck: `${d.concernKey ?? ''}/${d.option ?? ''}/${d.noteId}` }];
  }) : [];
  return (
    <>
      {screen === 'home' && (
        <HomeScreen
          onYear={openYear}
          onAskNoti={canAskNotification() && !notiAsked ? () => void handleAskNoti() : undefined}
          onArchive={() => setScreen('archive')}
          archiveCount={loadHistory().length}
          recent={recentNotes().map((h) => ({ date: h.date, name: NOTES.find((x) => x.id === h.noteId)?.name ?? '쪽지', score: h.summary?.score ?? null, field: h.concernKey ? findConcern(h.concernKey as ConcernKey).shortName : '전체' }))}
          onCompat={() => setScreen('compat')}
          adNext={noteAdNext}
          todayNoteName={todayDraw ? NOTES.find((x) => x.id === todayDraw.noteId)?.name ?? null : null}
          onReopen={(k) => { setSelfAsk(false); reopenToday(k); }}
          onAskSelf={() => { logEvent('self_asked', {}); reopenToday(null); setSelfAsk(true); }}
          days={dayScores}
          todays={todayCards}
          today={todayCards.find((c) => c.key === (todayDraw?.concernKey ?? null)) ?? todayCards[0] ?? null}
          stamps={stamps}
          yesterdayDone={checksOn(yesterdayKey)}
          streak={streak}
          zodiac={zodiac}
          spin={spin}
          // 한 번 넣었으면 다시 안 묻는다.
          //
          // 여태는 뽑을 때마다 이름·생년월일 화면을 거쳤다. 값은 채워져
          // 있었지만 남자·여자 칸이 매번 눈앞에 다시 떴고, 쓰는 사람에게는
          // '계속 골랐는데 또 고르라고 한다' 로 읽혔다. 매일 여는 앱에서
          // 이미 답한 것을 매일 다시 보여주면 안 된다.
          //
          // 고칠 길은 홈에 따로 낸다(아래 onEditBirth). 화면을 건너뛰면서
          // 고칠 데까지 없애면 생년월일을 영영 못 고친다.
          onStart={startFromHome}
          savedBirth={birthReady ? (birthSummary ?? '').replace(`${birth?.name}, `, '') : null}
          userName={birthReady ? birth?.name ?? null : null}
          onEditBirth={() => {
            setNewPerson(false);
            setBirthNext('saju');
            setScreen('birth');
          }}
        />
      )}

      {screen === 'home' && askWho && birth ? (
        <WhoSheet
          ad={noteAdNext}
          name={birth.name ?? ''}
          detail={(birthSummary ?? '').replace(`${birth.name}, `, '')}
          onUseSaved={() => {
            setAskWho(false);
            startDraw();
          }}
          onNew={() => {
            setAskWho(false);
            handleNewPerson();
          }}
          onClose={() => setAskWho(false)}
        />
      ) : null}

      {screen === 'result' && result && note && (
        <ResultScreen
          result={result}
          note={note}
          busy={busy}
          onShare={handleShare}
          spin={spin}
          userName={birth?.name ?? null}
          deep={concernKey && deep ? { concernKey, read: deep.read, timing: deep.timing } : null}
          chartScores={chartScores}
          ahead={aheadScores}
          onAskNoti={canAskNotification() && !notiAsked ? handleAskNoti : undefined}
          checked={checks.done}
          onToggleCheck={toggleCheck}
          streak={streak}
          yesterdayKey={yesterdayKey}
          flow={flow}
          talk={talk}
          onBack={() => goBack()}
          onNext={(k, o) => void nextFromChat(k, o)}
          selfAsk={selfAsk}
          drawn={drawnConcerns(dateKey)}
          arriving={arriving}
          adNext={noteAdNext}
        />
      )}

      {screen === 'birth' && (
        <BirthScreen
          initial={newPerson ? null : birth}
          spin={spin}
          inFlow={birthFromFlow || birthNext === 'concern'}
          ctaLabel={birthNext === 'concern' || birthFromFlow ? (noteAdNext ? <><AdBadge label="광고" /> 오늘 쪽지 열기</> : '다음') : birthNext === 'year' ? '정미년 운세 보기' : '저장'}
          onSave={handleSaveBirth}
          onClear={birth && !newPerson ? handleDeleteBirth : undefined}
          onBack={() => {
            setNewPerson(false);
            goBack();
          }}
        />
      )}

      {/* 안전망 — 결과 화면인데 데이터가 없으면(저장 실패·비정상 복원 등)
          빈 화면을 보여주지 않고 홈으로 돌아갈 길을 준다. */}
      {screen === 'result' && !(result && note) && (
        <AppLayout onBack={() => goBack()} title="오늘의 쪽지">
          <div className="empty-state">
            <p className="empty-state__title">쪽지를 불러오지 못했어요</p>
            <p className="empty-state__desc">처음 화면에서 오늘 쪽지를 다시 열어 주세요.</p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setNote(null);
                setDrawNonce((n) => n + 1);
                goHome();
              }}
            >
              처음으로
            </button>
          </div>
        </AppLayout>
      )}

      {screen === 'year' && yearNote && (
        <YearScreen
          note={yearNote}
          today={dateKey}
          onAskNoti={canAskNotification() && !notiAsked ? () => void handleAskNoti() : undefined}
          onShare={() => void shareForUnlock('까치가 물어다 준 운세\n2027 정미년 내 운세를 봤어요\n\n나도 보러가기', '/?go=year')}
        />
      )}

      {screen === 'archive' && (
        <ArchiveScreen
          history={loadHistory()}
          today={dateKey}
          onOpenToday={(c) => reopenToday(c)}
          streak={streak}
          onStart={() => { setScreen('home'); startFromHome(); }}
          onBack={() => goBack()}
        />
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
          initialFriendZodiac={inviteWith.current}
          onToast={flash}
          myBirth={birthInput}
        />
      )}



      {toast && <div className="toast">{toast}</div>}
      {/* 포인트 안내는 홈(출석 도장이 있는 곳)에서 보여 준다. 쪽지 광고 바로 뒤에 뜨면 광고 보상처럼 보인다(12-15 점검, 토스 정책) */}
      {reward && screen === 'home' && (() => {
        const np = nextPoint(reward.streak, true);
        return (
          <div className="who-sheet" role="dialog" aria-modal="true" aria-labelledby="reward-title" onClick={() => setReward(null)}>
            <div className="who-sheet__panel reward-sheet" onClick={(e) => e.stopPropagation()}>
              <img className="reward-sheet__art" src={KKACHI.happy} alt="" />
              <h2 className="who-sheet__title" id="reward-title">토스 포인트 {reward.won}원을 받았어요</h2>
              <div className="who-sheet__sub">
                <p>연속 {reward.streak}일째 쪽지를 받았어요.</p>
                {np.won ? <p>연속 {np.day}일째에는 {np.won}원을 드려요.</p> : null}
                <p>지금까지 받은 포인트는 {reward.total}원이에요.</p>
              </div>
              <button type="button" className="btn btn--primary" onClick={() => setReward(null)}>확인</button>
            </div>
          </div>
        );
      })()}
    </>
  );
}
