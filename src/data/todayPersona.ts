import type { ConcernKey } from './concerns.ts';
import type { GodGroup } from '../lib/tenGods.ts';
import type { Band } from '../lib/timing.ts';

// '오늘의 나' 이름표 (리뉴얼 2026-10-19).
// 결과 맨 위에 한 줄로 크게 둔다. 캡처해서 보내고 싶은 한 줄이 퍼진다는 조사 결과를 따랐다.
// 고른 고민 × 오늘 사주에서 힘을 받는 무리(나, 표현, 실속, 책임, 배움)로 고른다.
// 무리 뜻: self 내 힘과 고집, output 말과 표현, wealth 실속과 챙김, authority 약속과 책임, support 배움과 쉼.
const PERSONA: Record<ConcernKey, Record<GodGroup, string>> = {
  work: {
    self: '내 기준을 세우는 사람',
    output: '내 실력을 보여 주는 사람',
    wealth: '조건을 꼼꼼히 따지는 사람',
    authority: '맡은 일을 끝까지 해내는 사람',
    support: '배우면서 때를 기다리는 사람',
  },
  money: {
    self: '내 지갑을 내가 지키는 사람',
    output: '재주로 돈길을 내는 사람',
    wealth: '새는 돈을 찾아내는 사람',
    authority: '계획대로 쓰는 사람',
    support: '조언을 듣고 움직이는 사람',
  },
  love: {
    self: '내 마음에 솔직한 사람',
    output: '먼저 말을 거는 사람',
    wealth: '작은 것까지 챙기는 사람',
    authority: '약속을 지키는 사람',
    support: '기다릴 줄 아는 사람',
  },
  people: {
    self: '내 편을 지키는 사람',
    output: '분위기를 푸는 사람',
    wealth: '실속 있게 어울리는 사람',
    authority: '선을 지키는 사람',
    support: '끝까지 들어 주는 사람',
  },
  health: {
    self: '내 몸 신호를 듣는 사람',
    output: '땀으로 푸는 사람',
    wealth: '먹는 것부터 챙기는 사람',
    authority: '생활 리듬을 지키는 사람',
    support: '푹 쉬어 가는 사람',
  },
  mind: {
    self: '마음 가는 대로 정하는 사람',
    output: '마음을 말로 꺼내는 사람',
    wealth: '할 일을 하나씩 줄이는 사람',
    authority: '스스로 기준을 정하는 사람',
    support: '마음을 쉬게 두는 사람',
  },
};

export function personaOf(concern: ConcernKey, group: GodGroup): string {
  return PERSONA[concern][group];
}

// 고민 점수의 등급말. 숫자 옆에 한 단어가 있어야 '이게 높은 건가' 가 안 생긴다.
export const BAND_LABEL: Record<Band, string> = { good: '해볼 만해요', ok: '무난해요', hard: '조심할 때예요' };
