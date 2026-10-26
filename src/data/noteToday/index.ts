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
    courage: '지난 사이에 하고 싶던 말이 있다면 보내지 말고 메모장에 적어 보세요. 적고 나면 마음이 조금 정리돼요.',
    contact: '지난 사이 얘기는 그 사람보다 편한 친구에게 꺼내기 괜찮은 때예요. 친구와 이야기하다 보면 생각이 덜 복잡해져요.',
    firstStep: '지난 사이에서 멀어지고 싶다면 그 사람과의 대화방 알림부터 꺼 보세요. 작은 일이지만 대화방을 열어 보는 일이 줄어요.',
  },
};

export function noteTodayOf(noteId: string, concern: ConcernKey | null, optionKey: string | null = null): string | null {
  const over = concern && optionKey ? BY_OPTION[`${concern}/${optionKey}`]?.[noteId] : undefined;
  return over ?? NOTE_TODAY[noteId]?.[concern ?? 'none'] ?? null;
}
