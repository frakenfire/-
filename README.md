# 까치가 물어다 준 운세 (todaymyheart)

토스 앱인토스 미니앱. 2026-10-06 출시, 콘솔 워크스페이스 95015 / appName todaymyheart.

## 지금 상태 (2026-11-30)

- **진짜 소스는 이 저장소의 main** (작업은 fix/natural-korean-copy 에서 하고 main 으로 올린다). 커밋하면 바로 push.
- feat/home-concern-gift-copy 는 보관용이다. 소스가 안 보이던 PC에서 미리보기 HTML 에 글자 바꿔치기로 덧댄 작업(kkachi/)이라 출시 빌드로 쓰지 않는다. 쓸 만한 수정은 main 으로 옮겼다.
- 흐름: 생일 → 고민 고르기 → 쪽지(점수·생길 일·이유·할 일) → 까치와 버튼 대화 → AI 질문(누르는 것만, 무료 2번, 보상형 광고 한 번에 2번씩 하루 3번까지) → 끝인사. 다음 날 지난번 정한 일을 이어 묻는다.
- AI 서버: ai-server/ (Vercel todaynote-ai, Gemini). 이름·생일은 보내지 않는다. 배포는 git 밖 폴더에 api·package.json·.vercel 을 복사해 npx vercel deploy --prod.
- 점검: npm run verify, node scripts/test-flows.mjs, test-skip.mjs, test-ai.mjs(실제 AI 8번), check-paused.mjs(애니메이션 멈춘 웹뷰), audit-chat.mjs + audit-check.py(24상황). 스토어 사진은 store-shots.mjs + store-compose.py.
- 빌드: npm run build → todaymyheart.ait (로그에 deploymentId).

아래는 처음 만들 때(2026-09) 적은 설명이라 지금과 다른 곳이 있다.

---


토스 **앱인토스(Apps in Toss)** 웹뷰용 **무비용·광고형 가벼운 운세 쪽지 미니앱** MVP.
보고 싶은 운세(오늘의 나 · 이번 달의 나 · 연애운 · 금전운 · 직장운 · 조심할 것 · 행운 포인트)를 고르고
접힌 쪽지 한 장을 뽑으면 **기분에 맞춘 오늘(이번 달) 설계 + 행운 보고서 + 하루 풀이**를 받고 저장·공유할 수 있어요.
**실제 생성형 AI / 서버 / DB / 로그인 없이** 선택값·쪽지 데이터·날짜 seed 조합으로 동작합니다.

## 핵심 원칙

- **AI API 호출 없음** — 결과는 `fortuneType + note + dateSeed + mood` 조합 (`src/lib/generateFortune.ts`)
- **서버/DB/로그인 없음** — 상태는 React state, 기록은 `localStorage`(선택형 값만)
- **개인정보/자유입력 저장 없음** (`src/lib/storage.ts`) — 띠도 생년월일 없이 선택형 값만
- **가볍고 희망적인 톤, 해요체** — 의료/금융/법률 조언 및 단정·불안 표현 금지
- **광고는 앱인토스 실 SDK** — `showFullScreenAd` (`src/lib/ads.ts`).
  `userEarnedReward` 이벤트가 왔을 때만 보상하고, 중도 닫기·실패·미지원은 절대 보상으로 위장하지 않음.
  로컬 `npm run dev` 에서만 mock 이고, 운영 번들에 섞이지 않았는지는 `npm run check:no-mock` 이 검사
- **디자인** — 화이트 캔버스 + 토스 그레이 램프(`#191f28`~`#f9fafb`) + 토스 블루 `#3182f6`(브랜드/CTA),
  세만틱 컬러(초록/블루/앰버)로 점수 표현, 20~24px 라운드, 단일 레이어 소프트 섀도우
- **쪽지/별/스티커 느낌의 가벼운 뽑기 UI** — 무거운 명상/타로/무속 느낌 배제

## 화면 흐름

```
Home → Mood(기분 선택) → NotePick(쪽지 3장 중 1장) → Reveal(로딩) → Result(하루 설계) → Detail(심층 리포트)
                                                                                └→ Compat(친구 궁합)
```

결과 화면이 메인 콘텐츠(기분 맞춤 하루 설계 + 행운 보고서 + 하루 풀이)이고,
심층 리포트·다른 쪽지 뽑기·친구 궁합이 보상형 광고 지점입니다.
결과 카드 저장은 **의도적으로 무료** — 저장된 카드가 스토리에 올라가는 것 자체가
앱의 광고라서, 성장 루프(저장→공유→유입)에 마찰을 두지 않습니다.

## 실행

```bash
npm install
npm run doctor           # 이 컴퓨터가 작업 가능한 상태인지 점검
npm run dev              # http://localhost:5173 (광고는 mock)
npm run dev:toss         # 폰 토스 샌드박스 앱용 (같은 와이파이)
npm run verify           # 타입체크 + 테스트 + 빌드 + mock광고 가드 — 커밋 전 이거 하나면 됨
npm run audit            # 실제 브라우저로 전 화면 클릭 점검 (playwright 필요)
npm run check:release    # 콘솔 발급값 3종이 채워졌는지

# CSS 를 건드릴 때 — 정말 의도한 것만 바뀌었는지 눈 대신 브라우저에게 묻는다
npm run check:visual -- --twice            # 스냅샷이 흔들리지 않는지 먼저
npm run check:visual -- --save before.snap # 고치기 전
npm run check:visual -- --save after.snap  # 고친 뒤
npm run check:visual -- --diff before.snap after.snap
npx ait build            # .ait 번들
npx ait deploy           # 심사 제출
```

**로컬 세팅·폰 테스트·출시 절차는 [`release/로컬에서-할일.md`](release/로컬에서-할일.md), 붙여넣을 프롬프트는 [`release/로컬-작업-프롬프트.md`](release/로컬-작업-프롬프트.md)** 에 있습니다.

## 폴더 구조

```
src/
  App.tsx                 # 화면 상태 머신 + 광고/토스트 오케스트레이션
  main.tsx
  styles/                 # tokens.css · globals.css
  components/             # AppLayout · Mascot · LetterCard · CategoryScores · LuckySet 등
  screens/                # Home · Mood · NotePick · Reveal · Result · DetailResult · Compat
  data/                   # fortuneTypes · notes(12) · resultTemplates · dayDesign · readings
                          # detailContent · luckyFood · zodiac · letterFragments · copy
  lib/                    # generateFortune · luck · detail · compat · dayVibe · letter · rarity
                          # ads(앱인토스 SDK) · saju · dateSeed · storage · share · saveImage
  types/                  # fortune.ts
```

## 핵심 콘텐츠 구조

### 1. 기분 맞춤 하루 설계 (결과의 주인공)
`src/data/dayDesign.ts` — **운세 종류 × 상태(up/flat/down)** 매트릭스로 42개 설계.
- 운세 종류가 주제와 시간 척도를 결정: **이번 달만 초반/중순/월말(→ 주차별)**, 나머지는 아침/낮/저녁
- 상태(기분 5종 → 3그룹)가 톤을 결정: 기분 좋음=과속 방지·나눔, 보통=작은 실행, 지침/불안/외로움=회복·안정
- 각 설계는 헤드라인(공감 문장) + 시간대별 3단계 + "오늘은 접어둬요"로 구성

### 2. 오늘의 기운 (홈↔결과 연결)
`src/lib/dayVibe.ts` — 날짜만으로 정해지는 하루 키워드(정리/연결/회복 등). 홈의 "오늘의 기운"과
결과 화면 칩에 동일하게 노출돼 화면 간 단절 없이 이어짐. (이번 달 결과에서는 오늘/이번달 모순 방지를 위해 숨김)

### 3. 오늘의 행운 보고서
`src/lib/luck.ts` — 타이밍·행운 색·행운 음식(하루) / 행운의 주·이달의 색·이달의 키워드(이번 달).
색은 토스 팔레트에 맞춰 톤다운, 형광색 배제.

### 4. 심층 리포트 (광고 보상 페이지)
`src/lib/detail.ts` — 항목별 운세를 순위+해석으로(원픽/살살 갈 운), 행운 세트를 "오늘의 행운 미션"
하나로 묶고, 오늘 잘 맞는 띠, 캡처하고 싶은 "오늘의 부적" 문장까지.

### 5. 친구 궁합 (로그인 없는 바이럴 훅)
`src/lib/compat.ts` + `CompatScreen.tsx` — 내 띠 × 상대 띠로 결정적 궁합 점수/코멘트.
"공유하고 열기"(바이럴)와 "광고 보고 열기"(수익) 두 갈래로 잠금 해제, 결과는 친구에게 자랑 공유.

### 6. 쪽지 요정의 편지 (선택적 감성 레이어)
`src/lib/letter.ts` + `data/letterFragments.ts` — 인사×공감×이음말×맺음을 조합한 손편지.
결과 화면에서 원하는 사람만 펼쳐 읽는 보조 콘텐츠(주 콘텐츠는 하루 설계).

### 7. 총운 상위 % 자랑 배지
`src/lib/luck.ts`의 `luckPercentile` — 점수가 좋을수록 "오늘 총운 상위 N%"로 자랑 공유 유도.

## 결과 다양성

결과는 `fortuneType(7) × note(12) × mood(5) × dateSeed` 조합으로 생성됩니다.
행운 세트(색 10 × 숫자 45 × 방향 7 × 시간 6 × 음식 18 × 총운 35) + 하루 설계(42) + 풀이(각 12개 풀)까지
곱해지면 **사실상 매 뽑기가 고유한 결과**가 됩니다.
seed(운세·쪽지·기분·날짜)가 결과의 뼈대를 결정합니다. 다만 결과 템플릿·풀이·하루
설계 등 **일부 문구는 직전 회피(`pickFresh`) 로직**으로 "바로 직전에 본 것"을 피해
돌아가므로, 같은 seed라도 직전 열람 이력에 따라 문구가 달라질 수 있습니다(반복 피로
감소 목적). 궁합(`compat.ts`/`starCompat.ts`)은 직전 회피를 쓰지 않아 같은 날 같은
쌍이면 항상 같은 결과 — 공유·스크린샷 재현이 필요한 곳에만 완전 결정론을 유지합니다.

## 콘텐츠 확장

- **쪽지 추가**: `src/data/notes.ts` + `resultTemplates.ts`의 `NOTE_LEAD`에 오프닝 한 줄
- **운세 결과 다양화**: `src/data/resultTemplates.ts`의 각 `FortuneType` 배열에 variant 추가
- **하루 설계 확장**: `src/data/dayDesign.ts`의 `PLANS[type][state]` 배열에 항목 추가
- **이미지**: 현재는 이모지 기반. 앱 아이콘/쪽지 배경 이미지를 `src/assets/`에 추가 후 컴포넌트 교체

## 앱인토스 배포로 넘어갈 때

프레임워크 독립적 **React + TypeScript + Vite** MVP입니다. `release/LAUNCH.md` 참고.

## 라이선스

내부 프로토타입.
