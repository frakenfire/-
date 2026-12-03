import type { ConcernKey } from '../concerns.ts';
import partA from './partA.ts';
import partB from './partB.ts';
import { clashes } from '../situationClash.ts';

// 뽑은 쪽지가 오늘 무엇을 말하는가.
//
// 결과 화면에는 쪽지 이름만 떠 있었다. 고민 풀이는 달과 해 단위라 한 달 내내
// 거의 같은 화면이었고, 그래서 매일 뽑아도 뽑은 게 화면을 바꾸지 않았다.
// 쪽지 서른여섯 장 x (고민 여섯 + 고민 없이 뽑기) 마다 오늘 할 말을 따로 쓴다.
// 하루에 보이는 쪽지 여섯 장이 날마다 바뀌니 이 줄도 날마다 바뀐다.
export type NoteTodayKey = ConcernKey | 'none';

export const NOTE_TODAY: Record<string, Record<NoteTodayKey, string>> = { ...partA, ...partB };

// 쪽지마다 성격이 하나 있다(COPY_STYLE v4). 결과 화면에 이 이름표가 쪽지 한마디와 함께 뜬다.
//   응원: 오늘 작게 해 볼 일을 권한다
//   주의: 오늘 무엇을 조심할지 말한다
//   행운: 오늘 무엇을 하기 괜찮은 때인지 말한다
//   소식: 무엇이 조금씩 움직이거나 달라질 수 있는지 말한다(합격, 연락 같은 사건은 예언하지 않는다)
// 같은 쪽지는 고민이 달라도 같은 성격을 지킨다. 서른여섯 장을 아홉 장씩 나눴다.
export type NoteKind = '응원' | '주의' | '행운' | '소식';

export const NOTE_KIND: Record<string, NoteKind> = {
  rise: '응원', cleanup: '응원', smallWin: '응원', courage: '응원', firstStep: '응원',
  kindWord: '응원', steadyStep: '응원', braveNo: '응원', tinyJoy: '응원',
  slowly: '주의', saveMoney: '주의', careful: '주의', rest: '주의', deepBreath: '주의',
  quietDay: '주의', sharpEye: '주의', letGo: '주의', lockIn: '주의',
  open: '행운', contact: '행운', timing: '행운', spark: '행운', focus: '행운',
  warmHome: '행운', newRoad: '행운', teamUp: '행운', flowerDay: '행운',
  help: '소식', light: '소식', sticker: '소식', reunion: '소식', gift: '소식',
  luckyCoin: '소식', bigSmile: '소식', sunnyMind: '소식', goodNews: '소식',
};

// 고민 한 칸은 그 고민의 네 상황 누구에게나 맞게 쓴다. 그래도 맞출 수 없는
// 칸만 상황별로 덮는다. 끝난 사이가 남은 사람에게 '마음 가는 사람에게 먼저
// 연락하세요' 가 가면 헤어진 사람에게 연락하라는 말로 읽힌다.
const BY_OPTION: Record<string, Record<string, string>> = {
  'love/past': {
    courage: '지난 사이에 하고 싶던 말은 오늘 보내기보다 메모장에 먼저 적어 보세요. 다 쓰고 나면 굳이 보내지 않아도 괜찮다는 마음이 들 수 있어요.',
    contact: '지난 사이 이야기는 그 사람보다 편한 친구에게 꺼낼 때 오늘 마음이 한결 편해지기 쉬워요. 친구에게 먼저 연락해서 이야기를 들어 줄 시간이 있는지 물어보세요.',
    firstStep: '지난 사이에서 벗어나고 싶다면 오늘 그 사람과의 대화방 알림부터 꺼 보세요. 알림이 없으면 대화방을 여는 횟수가 자연스럽게 줄어요.',
    kindWord: '지난 사이 일로 나를 탓하는 말은 오늘 잠시 멈춰 보세요. 친구가 같은 일을 겪었다면 해 줄 말을 나에게도 해 주는 게 좋아요.',
    quietDay: '지난 사이 소식이 궁금해도 오늘은 그 사람 프로필을 찾아보지 않는 게 좋아요. 한 번 열어 보면 하루 내내 그 생각에 머물기 쉬워요.',
    newRoad: '지난 사이를 친구 입장에서 바라보면 오늘은 생각이 한결 차분해지기 쉬워요. 친구가 같은 일을 겪었다면 어떤 말을 해 줄지 적어 보세요.',
    letGo: '지난 사이를 오늘 한 번에 끝내려 하면 마음만 더 지칠 수 있어요. 그 사람 답을 기다리며 대화방을 여닫는 일만 오늘 멈춰 보세요.',
  },
  // 혼자인 사람에게 '그 사람에게 보내세요' 가 가면 받을 사람이 없다.
  'love/alone': {
    courage: '오늘은 친구에게 괜찮은 사람을 소개해 달라고 먼저 말해 보세요. 주변에 만나 볼 만한 사람이 있는지 가볍게 물어봐도 충분해요.',
    contact: '오래 연락하지 않은 친구에게 먼저 연락하면 오늘은 대화가 잘 이어지기 쉬워요. 만나게 되면 요즘 괜찮은 사람이 있는지도 물어보세요.',
    kindWord: '혼자인 걸 내 탓으로 돌리는 말은 오늘 잠시 멈춰 보세요. 친구에게 해 줄 다정한 말을 오늘은 나에게 해 주는 게 좋아요.',
    quietDay: '연애에 별다른 소식이 없으면 오늘은 괜히 조급해지기 쉬워요. 조급한 마음에 아무 만남이나 잡기보다 마음이 가는 자리만 골라 보세요.',
    newRoad: '내 연애를 친구 입장에서 바라보면 오늘은 생각이 한결 분명해지기 쉬워요. 친구가 내 상황이라면 어떤 말을 해 줄지 적어 보세요.',
    letGo: '연애를 서두르면 오늘은 될 일도 늦어질 수 있어요. 소개를 부탁해 둔 친구에게 다시 묻기보다 친구의 답을 기다려 보세요.',
  },
  // 썸은 오늘의 답이 '먼저 보내세요' 인 날이 많다. 연락을 막지 말고 재촉만 막는다.
  'love/some': {
    quietDay: '연락이 뜸하다고 오늘 이유를 캐물으면 대화가 끊기기 쉬워요. 이유를 묻는 대신 그 사람에게 오늘 하루가 어땠는지 묻는 연락을 먼저 보내 보세요.',
  },
  // 새 사람에게 '오래 못 한 말, 뜸했던 사람' 은 없다.
  'people/new': {
    contact: '새로 알게 된 사람에게 오늘 먼저 인사를 보내면 반갑게 이어지기 쉬워요. 오늘 나눈 이야기가 즐거웠다고 짧게 보내도 충분해요.',
    courage: '새로 알게 된 사람에게 오늘은 먼저 같이 하자고 말을 건네 보세요. 함께 갈 장소까지 정해서 말하면 상대도 답하기 편해요.',
    reunion: '새로 만난 사람과 아는 사람이 겹친다는 이야기가 오늘 나올 수 있어요. 겹치는 사람 이야기는 좋은 말만 하고 넘어가는 게 좋아요.',
    sunnyMind: '처음에 어색하던 사람이 오늘은 편하게 느껴질 수 있어요. 다음에 만나면 그 사람에게 지난번보다 편해졌다는 말을 먼저 건네 보세요.',
  },
  'people/family': {
    saveMoney: '가족 일에 생각보다 큰돈이 나갈 수 있는 날이에요. 보탤 금액은 그 자리에서 정하기보다 내일 알려 주겠다고 말하고 하루 미뤄 보세요.',
  },
  // 외로운 사람에게 '집에서 혼자 편하게' 만 주면 오늘의 답(연락하세요)과 엇갈린다.
  'mind/lonely': {
    warmHome: '사람 많은 자리보다 편한 사람과 단둘이 있을 때 오늘은 덜 외롭기 쉬워요. 집에 있더라도 그 사람과 통화하며 저녁을 보내 보세요.',
  },
};

// again: 어제 같은 고민으로 같은 쪽지를 뽑았다. 어제와 같은 한마디가 또 나오지 않게 다른 문장을 고른다(12-03)
export function noteTodayOf(noteId: string, concern: ConcernKey | null, optionKey: string | null = null, again = false): string | null {
  if (again) {
    const first = noteTodayOf(noteId, concern, optionKey);
    // 다른 고민 칸의 문장은 그 고민 얘기라 쓰지 않는다. 고민 문장 대신 고민 없는 문장, 그것도 같으면 그대로
    const pool = [NOTE_TODAY[noteId]?.[concern ?? 'none'], NOTE_TODAY[noteId]?.none]
      .filter((t): t is string => !!t && t !== first && !(concern && clashes(concern, optionKey, t)));
    return pool[0] ?? first;
  }
  const over = concern && optionKey ? BY_OPTION[`${concern}/${optionKey}`]?.[noteId] : undefined;
  if (over) return over;
  const own = NOTE_TODAY[noteId]?.[concern ?? 'none'] ?? null;
  // 고른 상황에 없는 자리(쉬는 사람에게 '동료', 혼자인 사람에게 '그 사람')를 말하면 고민 없는 쪽지 말로 대신한다(12-02)
  if (concern && own && clashes(concern, optionKey, own)) return NOTE_TODAY[noteId]?.none ?? null;
  return own;
}
