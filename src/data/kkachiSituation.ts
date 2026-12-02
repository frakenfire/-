// 상황 하나에만 쓰는 까치 질문(12-02 사장님: 질문 부족한 상황들을 채워 줘).
// 고민 단위로 써 둔 질문은 상황과 어긋나서 걸러지면 쉬는 중, 첫 직장, 혼자, 끝난 사이 같은 상황에는
// 거의 남지 않았다(scripts/scan-situation.mts). 여기 질문은 그 상황을 고른 사람에게만 나간다.
//   asks: 내 이야기(한 번 답하면 기억해 두고 다시 안 묻는다). lines 는 kkachiFacts.ts 의 FACT_LINE 과 같은 모양
//   today: 오늘 질문(kkachiTodayGemini.ts 의 KKACHI_TODAY_G 뒤에 붙는다. id 는 g_ 로 시작)
// 글 기준은 kkachiFacts.ts, kkachiToday.ts 와 같다. 테스트도 같은 걸 본다.
import type { Band } from '../lib/timing.ts';
import type { TodayAsk } from './kkachiToday.ts';
import type { ConcernKey } from './concerns.ts';
import { WORK_REST, WORK_START } from './situation/work.ts';
import { WORK_OWN, PEOPLE_NEW } from './situation/ownNew.ts';
import { LOVE_ALONE, LOVE_PAST, LOVE_COUPLE } from './situation/love.ts';

export type SitAsk = { id: string; q: string; k: string; options: string[]; lines: Record<string, Record<Band, string>> };
export type SitPack = { asks: SitAsk[]; today: Omit<TodayAsk, 'skip'>[] };

const SITUATION: Record<string, SitPack> = {
  'work/rest': WORK_REST,
  'work/start': WORK_START,
  'work/own': WORK_OWN,
  'love/alone': LOVE_ALONE,
  'love/past': LOVE_PAST,
  'love/couple': LOVE_COUPLE,
  'people/new': PEOPLE_NEW,
};

// 그 상황이 아닌 나머지 상황은 건너뛰게 한다. 상황 키 목록은 고민마다 고정이라 여기 적어 둔다
const OPTIONS: Record<string, string[]> = {
  work: ['stay', 'rest', 'start', 'own'],
  love: ['alone', 'some', 'couple', 'past'],
  people: ['work', 'friend', 'family', 'new'],
};

/** 상황 전용 질문을 고민별로 펼친다. skip 에는 그 상황을 뺀 나머지가 들어간다 */
export function sitPacks(concern: ConcernKey): { skip: string[]; pack: SitPack }[] {
  return Object.entries(SITUATION)
    .filter(([k]) => k.startsWith(`${concern}/`))
    .map(([k, pack]) => {
      const opt = k.split('/')[1];
      return { skip: (OPTIONS[concern] ?? []).filter((o) => o !== opt), pack };
    });
}
