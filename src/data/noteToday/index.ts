import type { ConcernKey } from '../concerns.ts';
import partA from './partA.ts';
import partB from './partB.ts';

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
    courage: '지난 사이에 하고 싶던 말은 오늘 보내지 말고 메모장에 쓰세요. 다 쓰고 나면 보낼 필요가 없다는 게 보여요.',
    contact: '오늘은 지난 사이 얘기를 그 사람 말고 편한 친구에게 꺼내면 잘 풀려요. 친구에게 먼저 연락해서 그 얘기를 들어 줄 시간이 있는지 물어보세요.',
    firstStep: '지난 사이에서 벗어나려면 오늘 그 사람과의 대화방 알림부터 끄세요. 그날부터 대화방을 여는 횟수가 줄어요.',
    kindWord: '지난 사이 일로 나를 탓하는 말은 오늘 멈추세요. 친구가 같은 일을 겪었다면 해 줄 말을 나에게 해 주세요.',
    quietDay: '지난 사이 소식이 궁금해도 오늘은 그 사람 프로필을 찾아보지 마세요. 한 번 열면 하루가 그 생각으로 끝나요.',
    newRoad: '오늘은 지난 사이를 친구 입장에서 보면 답이 나와요. 친구가 같은 일을 겪었다면 뭐라고 해 줄지 적어 보세요.',
    letGo: '지난 사이를 오늘 한 번에 끝내려고 하면 마음만 더 지쳐요. 그 사람 답을 기다리며 대화방을 여닫는 일만 오늘 멈추세요.',
  },
  // 혼자인 사람에게 '그 사람에게 보내세요' 가 가면 받을 사람이 없다.
  'love/alone': {
    courage: '오늘은 친구에게 소개해 달라고 먼저 말하세요. 주변에 괜찮은 사람이 있는지 친구에게 가볍게 물어보면 돼요.',
    contact: '오늘은 오래 연락 안 한 친구에게 먼저 연락하면 대화가 잘 이어져요. 만나게 되면 요즘 괜찮은 사람 있는지도 물어보세요.',
    kindWord: '혼자인 걸 내 탓으로 돌리는 말은 오늘 멈추세요. 친구에게 해 줄 말을 오늘은 나에게 해 주세요.',
    quietDay: '연애 쪽으로 아무 일이 없어서 오늘은 괜히 조급해져요. 조급한 마음에 아무 만남이나 잡지 마세요.',
    newRoad: '오늘은 내 연애를 친구 입장에서 보면 답이 나와요. 친구가 내 상황이라면 뭐라고 해 줄지 적어 보세요.',
    letGo: '연애를 서두르면 오늘은 될 일도 늦어져요. 소개를 부탁해 둔 친구에게 어떻게 됐는지 다시 묻지 말고 친구의 답을 기다리세요.',
  },
  // 썸은 오늘의 답이 '먼저 보내세요' 인 날이 많다. 연락을 막지 말고 재촉만 막는다.
  'love/some': {
    quietDay: '연락이 뜸하다고 오늘 이유를 캐물으면 대화가 거기서 끊겨요. 그 사람에게 이유를 묻는 대신 오늘 하루가 어땠는지 묻는 연락을 먼저 보내세요.',
  },
  // 새 사람에게 '오래 못 한 말, 뜸했던 사람' 은 없다.
  'people/new': {
    contact: '오늘 새로 알게 된 사람에게 먼저 보낸 인사는 반갑게 이어져요. 그 사람에게 오늘 나눈 얘기가 즐거웠다는 인사를 짧게 보내면 돼요.',
    courage: '새로 알게 된 사람에게 오늘은 먼저 같이 하자고 말을 거세요. 그 사람에게 같이 갈 장소까지 정해서 말하면 돼요.',
    reunion: '오늘은 새로 만난 사람과 아는 사람이 겹친다는 얘기가 나와요. 겹치는 사람 얘기는 좋은 말만 하고 넘어가세요.',
    sunnyMind: '처음에 어색하던 사람이 오늘은 편하게 느껴져요. 다음에 보면 그 사람에게 지난번보다 편해졌다는 말을 먼저 건네세요.',
  },
  'people/family': {
    saveMoney: '오늘은 가족 일에 생각보다 큰돈이 나가요. 보탤 금액은 그 자리에서 정하지 말고 가족에게 내일 금액을 알려 주겠다고 말하고 하루 미루세요.',
  },
  // 외로운 사람에게 '집에서 혼자 편하게' 만 주면 오늘의 답(연락하세요)과 엇갈린다.
  'mind/lonely': {
    warmHome: '오늘은 사람 많은 자리보다 편한 사람 한 명과 있을 때 덜 외로워요. 집에 있더라도 그 사람과 통화하며 저녁을 보내세요.',
  },
};

export function noteTodayOf(noteId: string, concern: ConcernKey | null, optionKey: string | null = null): string | null {
  const over = concern && optionKey ? BY_OPTION[`${concern}/${optionKey}`]?.[noteId] : undefined;
  return over ?? NOTE_TODAY[noteId]?.[concern ?? 'none'] ?? null;
}
