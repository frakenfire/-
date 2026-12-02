// 까치가 날마다 하나씩 묻는 내 이야기(11-24 사장님: 나의 정보가 쌓여야 한다).
// 고민마다 여덟 개(11-24 사장님: 금방 바닥나면 안 된다, 매일 새로워야 한다). 한 번 답한 건 다시 묻지 않고,
// 다음 날부터 '기억하고 있어요' 에 꺼낸다. 실명, 회사명, 금액, 병명은 묻지 않는다.
// k 는 기억 목록에 붙는 짧은 이름표다.
import { sitPacks } from './kkachiSituation.ts';
import type { ConcernKey } from './concerns.ts';

// skip: 이 질문이 안 맞는 상황 키. 고른 상황과 겹치거나 말이 안 되는 질문을 거른다
export type KkachiAsk = { id: string; skip?: string[]; q: string; k: string; options: string[] };

export const KKACHI_ASK: Record<ConcernKey, KkachiAsk[]> = {
  love: [
    { id: 'meet', skip: ['alone', 'past', 'couple'], q: '그 사람과는 어디에서 처음 알게 됐어요?', k: '알게 된 곳', options: ['회사나 학교', '친구 소개', '앱이나 모임'] },
    { id: 'first', skip: ['alone', 'past', 'couple'], q: '연락은 주로 누가 먼저 하는 편이에요?', k: '먼저 연락하는 사람', options: ['내가 먼저', '그 사람이 먼저', '반반'] },
    { id: 'long', skip: ['alone', 'past', 'couple'], q: '알고 지낸 지는 얼마나 됐어요?', k: '알고 지낸 기간', options: ['한 달 안', '석 달 안', '그보다 오래'] },
    { id: 'lastSeen', skip: ['alone', 'couple', 'past'], q: '그 사람을 마지막으로 만난 건 언제예요?', k: '마지막으로 본 때', options: ['이번 주', '이번 달', '한참 전'] },
    { id: 'confess', skip: ['alone', 'couple', 'past'], q: '그 사람에게 마음을 표현해 본 적이 있어요?', k: '마음을 말한 적', options: ['아직 없어', '돌려서 해 봤어', '직접 말했어'] },
    { id: 'call', skip: ['alone', 'past', 'couple'], q: '그 사람은 나를 주로 어떻게 불러요?', k: '나를 부르는 말', options: ['이름으로', '별명으로', '님이나 직함으로'] },
    { id: 'alone', skip: ['alone', 'couple', 'past'], q: '그 사람과 둘이서만 만나 본 적이 있어요?', k: '둘이서 만난 적', options: ['아직 없어', '한두 번', '자주 만나'] },
    { id: 'known', skip: ['alone', 'past', 'couple'], q: '주변 사람들도 두 사람 사이를 알고 있어요?', k: '둘 사이를 아는 사람', options: ['아무도 몰라', '친한 친구만', '다 알아'] },
  ],
  work: [
    { id: 'years', skip: ['rest', 'start', 'own'], q: '지금 하는 일은 몇 년째 하고 있어요?', k: '지금 일 경력', options: ['1년 안', '3년 안', '그보다 오래'] },
    { id: 'when', skip: ['rest', 'start', 'own'], q: '회사를 옮긴다면 언제쯤으로 생각하고 있어요?', k: '이직 시기', options: ['올해 안', '내년', '아직 몰라'] },
    { id: 'size', skip: ['rest', 'start', 'own'], q: '지금 회사는 어느 정도 규모예요?', k: '회사 규모', options: ['작은 회사', '중간쯤', '큰 회사'] },
    { id: 'boss', skip: ['rest', 'start', 'own'], q: '팀장님과는 사이가 어떤 편이에요?', k: '팀장님과의 사이', options: ['편해', '그냥 그래', '불편해'] },
    { id: 'late', skip: ['rest', 'start', 'own'], q: '야근은 얼마나 자주 해요?', k: '야근', options: ['거의 안 해', '가끔', '거의 매일'] },
    { id: 'moved', skip: ['start', 'own'], q: '지금까지 회사를 옮겨 본 적이 있어요?', k: '이직 경험', options: ['처음 회사야', '한 번', '여러 번'] },
    { id: 'pay', skip: ['rest', 'start', 'own'], q: '지금 받는 연봉에는 만족하는 편이에요?', k: '연봉 만족', options: ['만족해', '조금 아쉬워', '많이 부족해'] },
  ],
  money: [
    { id: 'left', q: '생활비를 쓰고 나면 한 달에 남는 돈이 어느 정도예요?', k: '한 달에 남는 돈', options: ['거의 없어', '조금 남아', '넉넉해'] },
    { id: 'talk', q: '돈 문제는 주로 누구와 상의해요?', k: '돈 얘기 하는 사람', options: ['가족', '친구', '혼자 정해'] },
    { id: 'card', q: '평소에는 어떤 카드를 주로 써요?', k: '주로 쓰는 카드', options: ['체크카드', '신용카드', '둘 다'] },
    { id: 'ledger', q: '쓴 돈을 따로 기록해 두는 편이에요?', k: '쓴 돈 기록', options: ['매일 적어', '가끔 봐', '안 적어'] },
    { id: 'spare', q: '갑자기 돈이 나갈 때 쓸 비상금이 있어요?', k: '비상금', options: ['넉넉히 있어', '조금 있어', '없어'] },
    { id: 'lent', q: '빌려주고 아직 돌려받지 못한 돈이 있어요?', k: '못 받은 돈', options: ['없어', '있어'] },
    { id: 'bigbuy', skip: ['big'], q: '요즘 사려고 마음먹은 비싼 물건이 있어요?', k: '사려는 큰 물건', options: ['있어', '없어'] },
  ],
  people: [
    { id: 'long', skip: ['new'], q: '그 사람과 알고 지낸 지 얼마나 됐어요?', k: '알고 지낸 기간', options: ['1년 안', '몇 년', '아주 오래'] },
    { id: 'clash', skip: ['new'], q: '그 사람과 의견이 부딪히면 보통 어떻게 해요?', k: '의견이 부딪힐 때', options: ['참아', '말해', '피해'] },
    { id: 'lastTalk', skip: ['new'], q: '그 사람과 마지막으로 제대로 이야기를 나눈 건 언제예요?', k: '마지막 대화', options: ['요 며칠 사이', '한 달쯤 전', '한참 전'] },
    { id: 'start', skip: ['new'], q: '이번 일은 누가 먼저 서운하게 했다고 느껴요?', k: '먼저 서운하게 한 사람', options: ['그 사람', '나', '잘 모르겠어'] },
    { id: 'often', q: '그 사람과는 얼마나 자주 마주쳐요?', k: '보는 횟수', options: ['매일', '가끔', '거의 안 봐'] },
    { id: 'mid', skip: ['new'], q: '두 사람 사이에 끼어 있는 다른 사람이 있어요?', k: '사이에 낀 사람', options: ['있어', '없어'] },
    { id: 'want', skip: ['new'], q: '그 사람과 앞으로 어떻게 지내고 싶어요?', k: '바라는 사이', options: ['다시 가까이', '적당히', '멀어지고 싶어'] },
  ],
  health: [
    { id: 'move', q: '운동은 얼마나 자주 하는 편이에요?', k: '운동', options: ['안 해', '가끔', '꾸준히'] },
    { id: 'sleep', q: '보통 몇 시에 잠들어요?', k: '잠드는 시간', options: ['12시 전', '1시쯤', '2시 넘어'] },
    { id: 'meal', q: '식사는 끼니마다 잘 챙겨 먹는 편이에요?', k: '끼니', options: ['세 끼 다', '한 끼는 걸러', '대충 때워'] },
    { id: 'coffee', q: '커피는 하루에 얼마나 마셔요?', k: '커피', options: ['안 마셔', '한두 잔', '세 잔 넘게'] },
    { id: 'sit', q: '하루 중에 앉아 있는 시간이 긴 편이에요?', k: '앉아 있는 시간', options: ['많이 움직여', '반반', '종일 앉아 있어'] },
    { id: 'checkup', q: '마지막으로 건강검진을 받은 건 언제예요?', k: '마지막 건강검진', options: ['올해', '2년 넘었어', '기억 안 나'] },
    { id: 'drink', q: '술은 얼마나 자주 마시는 편이에요?', k: '술', options: ['안 마셔', '가끔', '자주'] },
  ],
  mind: [
    { id: 'share', q: '힘든 일을 털어놓을 사람이 곁에 있어요?', k: '털어놓을 사람', options: ['있어', '없어'] },
    { id: 'rest', q: '쉬는 날에는 주로 어디에서 시간을 보내요?', k: '쉬는 날', options: ['집에', '밖에', '일하는 중'] },
    { id: 'heavy', q: '하루 중 마음이 가장 무거운 때는 언제예요?', k: '마음 무거운 때', options: ['아침', '저녁', '자기 전'] },
    { id: 'vent', q: '힘들 때는 주로 어떻게 풀어요?', k: '힘들 때 푸는 법', options: ['혼자 삭여', '누구한테 말해', '뭘 사거나 먹어'] },
    { id: 'since', q: '이런 마음이 든 건 언제부터예요?', k: '이런 마음이 든 때', options: ['요 며칠', '몇 달째', '꽤 오래'] },
    { id: 'phone', q: '혼자 있을 때 휴대폰은 얼마나 보는 편이에요?', k: '혼자 있을 때 휴대폰', options: ['잠깐씩', '자꾸 손이 가', '손에서 안 놔'] },
    { id: 'hobby', q: '요즘 즐겨 하는 취미가 있어요?', k: '취미', options: ['있어', '예전엔 있었어', '없어'] },
  ],
};

// 상황 하나에만 쓰는 질문을 붙인다(12-02, kkachiSituation.ts)
for (const c of Object.keys(KKACHI_ASK) as ConcernKey[]) {
  for (const { skip, pack } of sitPacks(c)) KKACHI_ASK[c].push(...pack.asks.map(({ id, q, k, options }) => ({ id, skip, q, k, options })));
}
