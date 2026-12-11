import { useMemo, useRef, useState, type ReactNode } from 'react';
import { AppLayout } from '../components/AppLayout.tsx';
import { WheelPicker, type WheelItem } from '../components/WheelPicker.tsx';
import { boundaryNotice } from '../lib/fourPillars.ts';
import { parseBirth } from '../lib/birth.ts';
import { solarToLunar, lunarToSolar, leapMonthOf, lunarMonthLength } from '../lib/lunar.ts';
import { BIRTH_PLACES, DEFAULT_PLACE_ID, findPlace } from '../data/birthPlace.ts';
import type { StoredBirth } from '../lib/storage.ts';
import { Sentences } from '../components/Sentences.tsx';
import { todayKey } from '../lib/dateSeed.ts';

type Props = {
  initial: StoredBirth | null;
  onSave: (b: StoredBirth) => void;
  /** 이미 넣어둔 정보를 지운다. 안 주면 지우기 줄이 안 보인다 */
  onClear?: () => void;
  onBack: () => void;
  /** 뽑기 흐름 중이면 건너뛰기를 제공하고 단계 표시를 붙인다 */
  inFlow?: boolean;
  /** 아래 버튼 문구. 흐름마다 다음에 볼 게 다르다 */
  ctaLabel?: ReactNode;
  spin?: number;
};

const NOW = new Date();
const THIS_YEAR = NOW.getFullYear();

function range(from: number, to: number, fmt: (n: number) => string): WheelItem[] {
  const out: WheelItem[] = [];
  for (let n = from; n <= to; n += 1) out.push({ value: n, label: fmt(n) });
  return out;
}
function daysIn(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
const pad = (n: number) => String(n).padStart(2, '0');
const KOREAN_NAME = /^[가-힣]{1,10}$/;

// 생년월일시를 받는다.
//
// 네이티브 date/time 입력을 쓰다가 두 가지에 데였다.
//  - 기기 로케일을 따라가 한국 사용자에게 '03/15/1994' 로 보인다.
//  - 피커에서 고른 값이 앱으로 안 넘어와, 화면엔 값이 있는데 버튼만 죽었다.
// 그래서 시각은 굴려서 고르는 피커를 직접 쓴다. 생년월일은 12-07부터 숫자 8자리 입력 칸이다(휠 굴리기 불편).
export function BirthScreen({ initial, onSave, onClear, onBack, inFlow = false, ctaLabel }: Props) {
  const init = initial ? parseBirth(initial.date, initial.time) : null;
  // 음력으로 넣었던 사람에게는 음력 그대로 다시 보여준다.
  // 저장된 값은 언제나 양력이라, 보여줄 때 되돌린다.
  const initLunar =
    initial?.calendar === 'lunar' && init ? solarToLunar(init.year, init.month, init.day) : null;

  const [cal, setCal] = useState<'solar' | 'lunar'>(initLunar ? 'lunar' : 'solar');
  const [leap, setLeap] = useState(initLunar?.leap ?? false);
  const [year, setYear] = useState(initLunar?.year ?? init?.year ?? 1995);
  const [month, setMonth] = useState(initLunar?.month ?? init?.month ?? 1);
  const [day, setDay] = useState(initLunar?.day ?? init?.day ?? 1);
  const [unknownTime, setUnknownTime] = useState(initial ? initial.time === null : false);
  const [hour24, setHour24] = useState(init?.hour ?? 12);
  const [minute, setMinute] = useState(init?.minute ?? 0);
  const [name, setName] = useState(initial?.name ?? '');
  const [gender, setGender] = useState<'male' | 'female' | null>(initial?.gender ?? null);
  const [placeId, setPlaceId] = useState(initial?.place ?? DEFAULT_PLACE_ID);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [nameWarn, setNameWarn] = useState(false);
  const [genderWarn, setGenderWarn] = useState(false);
  // 처음 보이는 1995년 1월 1일, 오후 12시는 고른 값이 아니다. 손대지 않았으면 저장하지 않는다.
  const [dateTouched, setDateTouched] = useState(!!initial);
  // 생년월일은 숫자 8자리를 치는 칸 하나다(12-07 사장님: 휠 굴리기 불편, 토스 가입 화면처럼). 상태는 숫자만 갖고 점은 보여줄 때 찍는다
  const [typed, setTyped] = useState(() => {
    const y = initLunar?.year ?? init?.year;
    const m = initLunar?.month ?? init?.month;
    const d = initLunar?.day ?? init?.day;
    return initial && y && m && d ? `${y}${pad(m)}${pad(d)}` : '';
  });
  const [timeTouched, setTimeTouched] = useState(!!initial);
  const [dateWarn, setDateWarn] = useState(false);
  const [timeWarn, setTimeWarn] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const genderRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLDivElement>(null);
  const dateInRef = useRef<HTMLInputElement>(null);

  // 안 채운 칸을 알려주는 방식.
  //
  // 예전에는 칸 밑 안내 문구만 조용히 바꿨다. 같은 회색, 같은 크기라
  // 바뀐 걸 알아채지 못했고, 생년월일 휠까지 내려간 상태면 이름 칸은
  // 화면 밖이라 아무 일도 안 일어난 것처럼 보였다. 버튼만 먹통인 줄 안다.
  //
  // 그래서 세 가지를 같이 한다. 칸을 화면 안으로 끌어오고, 커서를 넣고,
  // 눈에 띄는 색으로 무엇이 빠졌는지 적는다.
  function nudge(el: HTMLElement | null, focusEl?: HTMLElement | null) {
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {
      el.scrollIntoView();
    }
    // 스크롤이 먼저 눈에 들어와야 어디로 가는지 보인다. 포커스는 한 박자 뒤에.
    window.setTimeout(() => {
      try {
        focusEl?.focus({ preventScroll: true });
      } catch {
        focusEl?.focus();
      }
    }, 260);
  }

  // 월이 바뀌면 일수가 줄 수 있다 (1/31 → 2월). 없는 날짜가 남지 않게 잘라준다.
  // 윤달은 그 해 그 달에만 있다. 윤2월이 없는 해에 윤달을 켜둔 채로 두면
  // 없는 날짜가 되므로, 고를 수 있을 때만 켜진 것으로 친다.
  const leapAvail = cal === 'lunar' && leapMonthOf(year) === month;
  const leapOn = leapAvail && leap;

  const maxDay =
    cal === 'lunar' ? (lunarMonthLength(year, month, leapOn) ?? 29) : daysIn(year, month);
  const safeDay = Math.min(day, maxDay);

  // 계산은 양력 하나로만 돈다. 음력은 넣는 방식일 뿐 명식의 기준이 아니다.
  const solar =
    cal === 'lunar' ? lunarToSolar(year, month, safeDay, leapOn) : { year, month, day: safeDay };

  // 음력 해는 양력보다 한 해 앞에서 시작한다 (1930년 1월 1일은 음력 1929년이다).
  const minYear = cal === 'lunar' ? 1929 : 1930;
  // 여덟 자리가 다 들어왔는데 dateTouched 가 꺼져 있으면 없는 날짜다
  const badDate = typed.length === 8 && !dateTouched;
  const shown = typed.slice(0, 4) + (typed.length > 4 ? `.${typed.slice(4, 6)}` : '') + (typed.length > 6 ? `.${typed.slice(6)}` : '');
  function typeDate(raw: string) {
    const v = raw.replace(/\D/g, '').slice(0, 8);
    setTyped(v);
    setDateWarn(false);
    const [y, m, d] = [Number(v.slice(0, 4)), Number(v.slice(4, 6)), Number(v.slice(6, 8))];
    const last = cal === 'lunar' ? (lunarMonthLength(y, m, false) ?? 30) : daysIn(y, m);
    const ok = v.length === 8 && y >= minYear && y <= THIS_YEAR && m >= 1 && m <= 12 && d >= 1 && d <= last;
    setDateTouched(ok);
    if (!ok) return;
    setYear(y);
    setMonth(m);
    setDay(d);
    // 다 쳤으면 키패드를 내려 아래 칸이 보이게 한다
    dateInRef.current?.blur();
  }
  // 오전/오후는 값 0·1, 시는 1~12, 분은 5분 단위 — 태어난 시각을 분 단위로 기억하는 사람은 드물다.
  const AMPM: WheelItem[] = [
    { value: 0, label: '오전' },
    { value: 1, label: '오후' },
  ];
  const HOURS12 = useMemo(() => range(1, 12, (n) => `${n}시`), []);
  const MINUTES = useMemo(
    () => Array.from({ length: 12 }, (_, i) => ({ value: i * 5, label: `${pad(i * 5)}분` })),
    [],
  );

  const isPm = hour24 >= 12 ? 1 : 0;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  function setFrom12(pm: number, h12: number) {
    const h = (h12 % 12) + pm * 12;
    setHour24(h);
    setTimeTouched(true);
    setTimeWarn(false);
  }

  const dateStr = solar
    ? `${solar.year}-${pad(solar.month)}-${pad(solar.day)}`
    : `${year}-${pad(month)}-${pad(safeDay)}`;

  // 달력을 바꿔도 가리키는 날은 같아야 한다. 같은 날을 다른 말로 다시 적어준다.
  function switchCal(next: 'solar' | 'lunar') {
    if (next === cal) return;
    setCal(next);
    // 아직 안 쳤거나 덜 쳤으면 숫자는 그대로 두고 달력만 바꾼다
    if (!dateTouched) return;
    const to = next === 'lunar' ? solarToLunar(year, month, safeDay) : solar;
    if (!to) return;
    setYear(to.year);
    setMonth(to.month);
    setDay(to.day);
    setLeap(next === 'lunar' && 'leap' in to ? !!to.leap : false);
    setTyped(`${to.year}${pad(to.month)}${pad(to.day)}`);
  }
  const timeStr = unknownTime ? null : `${pad(hour24)}:${pad(minute)}`;
  const place = findPlace(placeId);
  const input = useMemo(
    () => parseBirth(dateStr, timeStr, place.longitude),
    [dateStr, timeStr, place.longitude],
  );

  const notice = useMemo(() => (input ? boundaryNotice(input) : null), [input]);
  // 오늘 뒤의 날짜는 태어난 날이 될 수 없다
  // 친 숫자가 올해를 넘으면 날짜로 받지 않으므로 친 숫자로도 본다
  const future = dateStr > todayKey() || (typed.length === 8 && typed > todayKey().replace(/-/g, ''));

  // 아래 버튼과 이름 칸 Enter 가 같이 쓴다.
  // 버튼을 잠그지는 않는다. 안 눌리면 '왜 안 되지' 로 멈춘다. 눌러서 알려준다.
  // 빠진 칸은 한 번에 다 표시하고, 데려가는 자리는 위에서 처음 빠진 칸 하나다.
  function submit() {
    const missName = !KOREAN_NAME.test(name.trim());
    const missGender = !gender;
    const missDate = !dateTouched || future || !input;
    const missTime = !unknownTime && !timeTouched;
    if (missName || missGender || missDate || missTime) {
      setNameWarn(missName);
      setGenderWarn(missGender);
      setDateWarn(missDate);
      setTimeWarn(missTime);
      if (missName) nudge(nameRef.current, nameRef.current);
      else if (missGender) nudge(genderRef.current);
      else if (missDate) nudge(dateRef.current, dateInRef.current);
      else nudge(timeRef.current);
      return;
    }
    onSave({
      date: dateStr,
      time: timeStr,
      name: name.trim(),
      gender: gender!,
      calendar: cal,
      place: placeId,
      ...(leapOn ? { leap: true } : {}),
    });
  }

  return (
    <AppLayout
      onBack={onBack}
      step={inFlow ? 1 : undefined}
      totalSteps={inFlow ? 4 : undefined}
      // 지울까요 를 묻는 동안에는 아래 '다음' 을 내린다. 안 그러면 되돌릴 수 없는
      // 빨간 버튼 바로 밑에 화면에서 제일 큰 파란 버튼이 붙어서, 세 개 중에
      // 무엇을 누르는 자리인지가 흐려진다. 물었으면 그 물음 하나만 남긴다.
      bottom={confirmClear ? null : (
        <button
          type="button"
          className="btn btn--primary"
          onClick={submit}
        >
          {ctaLabel ?? (inFlow ? '쪽지 열기' : '저장')}
        </button>
      )}
    >
      <h2 className="h2">언제 태어났나요?</h2>
      <Sentences className="lead" text="이 기기에만 저장돼요. 어디에도 보내지 않아요." />

      <div className="birth-form">
        <label className={nameWarn ? 'field field--warn' : 'field'}>
        <span className="field__k">이름</span>
        <input
          ref={nameRef}
          className="field__input"
          type="text"
          inputMode="text"
          maxLength={10}
          placeholder="한글 이름"
          value={name}
          aria-invalid={nameWarn || undefined}
          aria-describedby="birth-name-hint"
          onChange={(e) => {
            setName(e.target.value);
            if (nameWarn) setNameWarn(false);
          }}
          onKeyDown={(e) => {
            // 한글 조합 중의 Enter 는 글자를 확정하는 키다. 넘기지 않는다.
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.blur();
            submit();
          }}
        />
        {nameWarn ? (
          <span className="field__warn" id="birth-name-hint" role="alert">
            <span className="field__warn__mark" aria-hidden>!</span>
            {name.trim() ? '이름은 한글로 적어 주세요.' : '이름을 적어 주세요.'}
          </span>
        ) : (
          <span className="field__hint" id="birth-name-hint">
            까치가 이 이름을 부르며 이야기해요.
          </span>
        )}
      </label>

      <div className={genderWarn ? 'field field--warn' : 'field'} ref={genderRef}>
        <span className="field__k">성별</span>
        <div className="seg">
          {([['female', '여자'], ['male', '남자']] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`seg__btn${gender === k ? ' seg__btn--on' : ''}`}
              aria-pressed={gender === k}
              aria-describedby="birth-gender-hint"
              // 고른 것을 또 누르면 꺼지던 자리다.
              //
              // 성별은 둘 중 하나를 고르는 칸이지 켰다 껐다 하는 칸이 아니다.
              // 그런데 여기만 토글이라, 이미 고른 쪽을 한 번 더 누르면 조용히
              // 풀렸다. 폰에서 두 번 두드리는 건 흔한 일이고, 눌린 표시가
              // 사라진 걸 못 본 채로 다음을 누르면 '성별을 골라주세요' 가 뜬다.
              // 분명히 골랐는데 또 고르라는 말을 듣게 된다. 바로 옆 양력·음력
              // 칸은 처음부터 그냥 고르기(switchCal)였다. 여기만 달랐다.
              onClick={() => {
                setGender(k);
                if (genderWarn) setGenderWarn(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {genderWarn ? (
          <span className="field__warn" id="birth-gender-hint" role="alert">
            <span className="field__warn__mark" aria-hidden>!</span>
            성별을 골라 주세요. 대운을 계산할 때 필요해요.
          </span>
        ) : (
          <span className="field__hint" id="birth-gender-hint">
            대운은 성별에 따라 계산하는 방법이 달라요.
          </span>
        )}
      </div>

      <div className={dateWarn || badDate || future ? 'field field--warn' : 'field'} ref={dateRef}>
          <span className="field__k">생년월일</span>
          {/* 음력 생일만 아는 분이 많다. 음력을 양력인 줄 알고 넣으면
              여덟 글자가 통째로 남의 것이 되므로, 무엇으로 넣는지 먼저 고르게 한다. */}
          <div className="seg cal-seg">
            {([['solar', '양력'], ['lunar', '음력']] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`seg__btn${cal === k ? ' seg__btn--on' : ''}`}
                aria-pressed={cal === k}
                onClick={() => switchCal(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            ref={dateInRef}
            className="field__input"
            type="text"
            inputMode="numeric"
            autoComplete="bday"
            maxLength={10}
            placeholder="생년월일 8자리"
            aria-label="생년월일"
            aria-invalid={dateWarn || badDate || future || undefined}
            aria-describedby="birth-date-hint"
            value={shown}
            onChange={(e) => typeDate(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          {future || badDate || dateWarn ? (
            <span className="field__warn" id="birth-date-hint" role="alert">
              <span className="field__warn__mark" aria-hidden>!</span>
              {future
                ? '오늘 이후의 날짜는 넣을 수 없어요.'
                : badDate
                  ? <><span className="sent">없는 날짜예요.</span><span className="sent">다시 확인해 주세요.</span></>
                  : '생년월일 8자리를 입력해 주세요.'}
            </span>
          ) : (
            <span className="field__hint" id="birth-date-hint">
              {cal === 'lunar' && dateTouched
                ? solar
                  ? `양력으로는 ${solar.year}년 ${solar.month}월 ${solar.day}일이에요.`
                  : '그해에는 없는 날짜예요.'
                : <><span className="sent">숫자만 입력하면 돼요.</span><span className="sent">예: 19950315</span></>}
            </span>
          )}
          {/* 윤달은 그 해 그 달에만 있다. 없는 해에도 칸을 띄워두면 뭘 고르라는 건지 모른다. */}
          {leapAvail ? (
            <button
              type="button"
              className={leapOn ? 'birth-unknown birth-unknown--on' : 'birth-unknown'}
              onClick={() => setLeap((v) => !v)}
              aria-pressed={leapOn}
            >
              <span className="birth-unknown__box" aria-hidden />
              윤{month}월에 태어났어요
            </button>
          ) : null}
        </div>

        {/* 몰라요 는 이름표 바로 밑, 바뀌는 것들보다 위에 둔다.
            전에는 휠 아래에 있었고, 몰라요를 켜도 휠 세 개가 흐려진 채
            '오후 12시 00분' 을 고른 것처럼 남아 있었다. 값 줄은 모름, 체크는
            켜짐, 안내는 '시각 없이 세 기둥으로' 라고 말하는데 그 옆에서 휠만
            시각 하나를 계속 가리켰다. 안 쓸 값이면 안 보이는 게 맞다.
            다만 접는 순간 아래 있던 체크가 손가락 밑에서 위로 튀어 올라 두 번
            눌리기 쉬우므로, 켜고 끌 때 달라지는 것들보다 위로 올린다. */}
        <div className="wheel-group" ref={timeRef}>
          <span className="wheel-group__k">태어난 시각</span>
          <button
            type="button"
            className={unknownTime ? 'birth-unknown birth-unknown--on' : 'birth-unknown'}
            onClick={() => {
              setUnknownTime((v) => !v);
              setTimeWarn(false);
            }}
            aria-pressed={unknownTime}
          >
            <span className="birth-unknown__box" aria-hidden />
            태어난 시각을 몰라요
          </button>
          {/* 값 줄은 휠이 무엇을 가리키는지 알리는 자리다. 휠을 접으면 알릴 것이
              없고, 바로 위의 체크가 이미 '몰라요' 라고 말한다. 굵은 '모름' 을
              그대로 두면 한 가지 사실을 세 줄이 돌아가며 말하게 된다. */}
          {unknownTime ? null : (
            <span className="wheel-group__v">
              {timeTouched ? `${isPm ? '오후' : '오전'} ${hour12}시 ${pad(minute)}분` : '시각을 골라 주세요'}
            </span>
          )}
          {/* '30분만 달라도…' 같은 설득 문장은 넣지 않는다. 몰라요를 켰을 때만,
              무엇이 빠지는지 한 문장. */}
          {unknownTime ? (
            <p className="birth-hint">태어난 시각을 모르면 시간 기둥을 뺀 세 기둥으로 풀어 드려요.</p>
          ) : (
            <div className="wheel-row">
              <WheelPicker
                items={AMPM}
                value={isPm}
                onChange={(v) => setFrom12(v, hour12)}
                label="오전 오후"
              />
              <WheelPicker
                items={HOURS12}
                value={hour12}
                onChange={(v) => setFrom12(isPm, v)}
                label="시"
              />
              <WheelPicker
                items={MINUTES}
                value={minute}
                onChange={(v) => {
                  setMinute(v);
                  setTimeTouched(true);
                  setTimeWarn(false);
                }}
                label="분"
              />
            </div>
          )}
          {timeWarn ? (
            <span className="field__warn" role="alert">
              <span className="field__warn__mark" aria-hidden>!</span>
              태어난 시각을 고르거나, 모른다면 '태어난 시각을 몰라요'를 눌러 주세요.
            </span>
          ) : null}
        </div>

        {/* 태어난 곳 — 한국 표준시는 동경 135°를 쓰는데 국토는 126~130°에 있다.
            목포와 포항은 해가 뜨는 시각이 12분 차이라, 시주 경계 근처에서
            태어난 사람은 전원 서울로 계산하면 시주가 한 칸 밀린다.
            모양은 이름 칸과 같은 줄을 쓴다 — 같은 폼 안에서 칸마다 생김새가
            다르면 무엇을 넣는 자리인지가 안 읽힌다. */}
        <div className="field">
          <span className="field__k">태어난 곳</span>
          <button
            type="button"
            className={placeOpen ? 'field__pick field__pick--on' : 'field__pick'}
            aria-expanded={placeOpen}
            onClick={() => setPlaceOpen((v) => !v)}
          >
            <span>{place.label}</span>
            <span className="field__pick__c" aria-hidden>
              {placeOpen ? '닫기' : '바꾸기'}
            </span>
          </button>
          {placeOpen ? (
            <div className="field__opts">
              {BIRTH_PLACES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={p.id === placeId ? 'field__opt field__opt--on' : 'field__opt'}
                  aria-pressed={p.id === placeId}
                  onClick={() => {
                    setPlaceId(p.id);
                    setPlaceOpen(false);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          ) : null}
          <Sentences
            className="field__hint"
            text="해가 뜨는 시각이 지역마다 달라서 태어난 곳이 필요해요. 목록에 없으면 가까운 곳을 골라 주세요."
          />
        </div>

      </div>

      {notice ? <p className="birth-warn">{notice}</p> : null}

      {/* 지울 길은 넣는 자리에 둔다. 결과 화면에 두면 '또 볼 게 있나' 가 된다.
          지우는 건 되돌릴 수 없으니 한 번 더 묻는다. */}
      {initial && onClear ? (
        confirmClear ? (
          <div className="clear-ask">
            <Sentences
              className="clear-ask__q"
              text="입력한 정보를 모두 지울까요? 이름과 생년월일뿐 아니라 출석 기록, 체크한 할 일, 저장한 궁합 상대도 함께 지워져요."
            />
            <div className="clear-ask__btns">
              <button type="button" className="btn btn--ghost" onClick={() => setConfirmClear(false)}>
                아니요
              </button>
              <button type="button" className="btn btn--danger" onClick={onClear}>
                네, 지울게요
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="data-link" onClick={() => setConfirmClear(true)}>
            입력한 정보 지우기
          </button>
        )
      ) : null}
    </AppLayout>
  );
}
