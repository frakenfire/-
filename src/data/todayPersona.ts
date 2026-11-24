import type { ConcernKey } from './concerns.ts';
import type { GodGroup } from '../lib/tenGods.ts';
import type { Band } from '../lib/timing.ts';

// 홈 카드의 오늘 한 줄 (2026-11-24 COPY_STUDY_v7 6절로 바꿈).
// 예전 '오늘의 나: ~하는 사람' 은 하루 기운을 사람의 정체성처럼 붙여서 헷갈렸다.
// 이제 키워드 칩(주관, 표현, 실속, 책임, 배움) 하나와 '~하기 좋은 날' 한 줄로 쓴다.
// 고른 고민 × 오늘 사주에서 힘을 받는 무리로 고른다. 십성 판정은 그대로다.
// 무리 뜻: self 내 힘과 고집, output 말과 표현, wealth 실속과 챙김, authority 약속과 책임, support 배움과 쉼.
const KEYWORD: Record<GodGroup, string> = {
  self: '주관',
  output: '표현',
  wealth: '실속',
  authority: '책임',
  support: '배움',
};

const PERSONA: Record<ConcernKey, Record<GodGroup, string>> = {
  work: {
    self: '내 생각대로 밀고 나가기 좋은 날',
    output: '실력과 아이디어를 보여 주기 좋은 날',
    wealth: '조건을 꼼꼼히 따져 보기 좋은 날',
    authority: '맡은 일을 마무리하기 좋은 날',
    support: '배우고 준비하기 좋은 날',
  },
  money: {
    self: '내 기준대로 돈을 관리하기 좋은 날',
    output: '내 재주를 수입으로 바꾸기 좋은 날',
    wealth: '새는 돈을 찾아 막기 좋은 날',
    authority: '계획한 만큼만 쓰기 좋은 날',
    support: '조언을 듣고 차분히 정하기 좋은 날',
  },
  love: {
    self: '내 마음에 솔직해지기 좋은 날',
    output: '먼저 말을 걸어 보기 좋은 날',
    wealth: '작은 마음까지 챙기기 좋은 날',
    authority: '약속을 지키며 믿음을 쌓기 좋은 날',
    support: '서두르지 않고 기다리기 좋은 날',
  },
  people: {
    self: '내 편이 되어 준 사람을 챙기기 좋은 날',
    output: '분위기를 부드럽게 풀기 좋은 날',
    wealth: '실속 있게 어울리기 좋은 날',
    authority: '서로 예의를 지키기 좋은 날',
    support: '상대 이야기를 끝까지 들어 주기 좋은 날',
  },
  health: {
    self: '내 몸의 신호에 귀 기울이기 좋은 날',
    output: '땀을 흘리며 몸을 풀기 좋은 날',
    wealth: '먹는 것부터 챙기기 좋은 날',
    authority: '생활 리듬을 바로잡기 좋은 날',
    support: '푹 쉬면서 체력을 채우기 좋은 날',
  },
  mind: {
    self: '마음 가는 대로 정해 보기 좋은 날',
    output: '마음을 말로 꺼내 보기 좋은 날',
    wealth: '할 일을 하나씩 줄여 가기 좋은 날',
    authority: '나만의 기준을 세우기 좋은 날',
    support: '마음을 편히 쉬게 하기 좋은 날',
  },
};

/** 홈 카드와 공유 글의 한 줄. 저장 데이터의 persona 칸에 이 줄이 들어간다 */
export function personaOf(concern: ConcernKey, group: GodGroup): string {
  return PERSONA[concern][group];
}

/** 한 줄에 맞는 키워드 칩. 예전 저장분('~하는 사람')처럼 모르는 줄이면 null */
export function personaKeyword(line: string | null | undefined): string | null {
  if (!line) return null;
  for (const byGroup of Object.values(PERSONA)) {
    for (const [group, text] of Object.entries(byGroup)) {
      if (text === line) return KEYWORD[group as GodGroup];
    }
  }
  return null;
}

// 고민 점수의 등급말. 숫자 옆에 한 단어가 있어야 '이게 높은 건가' 가 안 생긴다.
export const BAND_LABEL: Record<Band, string> = { good: '해볼 만한 날', ok: '무난한 날', hard: '조심할 날' };
