import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// storage.ts 는 window.localStorage 를 직접 만진다. 노드에는 없으니 최소한만 세운다.
const store = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
  },
};

const { loadBirth, saveBirth, clearAllData, saveTodayDraw, loadTodayDraw, drawnConcerns, saveTodayChecks, loadTodayChecks, checksOn, updateStreak, peekStreak, shieldCount, shieldUsedOn } =
  await import('./storage.ts');
const { readFileSync } = await import('node:fs');

beforeEach(() => store.clear());

// 성별은 대운이 앞으로 가는지 뒤로 가는지를 가른다. 예전엔 loadBirth 가
// 이 값을 버려서, 새로고침 한 번에 열 해 흐름이 통째로 반대로 섰다.
test('성별이 저장되고 그대로 돌아온다', () => {
  for (const g of ['male', 'female'] as const) {
    saveBirth({ date: '1992-03-03', time: '13:20', name: '김한별', gender: g });
    assert.equal(loadBirth()?.gender, g);
  }
});

test('이름과 성별을 같이 돌려준다', () => {
  saveBirth({ date: '1992-03-03', time: null, name: '김한별', gender: 'female' });
  const b = loadBirth()!;
  assert.equal(b.name, '김한별');
  assert.equal(b.gender, 'female');
  assert.equal(b.time, null);
});

test('넣을 때 쓴 달력이 그대로 돌아온다', () => {
  saveBirth({ date: '1975-06-11', time: '09:00', name: '김한별', gender: 'male', calendar: 'lunar' });
  assert.equal(loadBirth()?.calendar, 'lunar');
  saveBirth({ date: '1975-06-11', time: '09:00', name: '김한별', gender: 'male', calendar: 'solar' });
  assert.equal(loadBirth()?.calendar, 'solar');
});

test('윤달은 음력으로 넣었을 때만 남는다', () => {
  saveBirth({ date: '2023-04-20', time: null, calendar: 'lunar', leap: true });
  assert.equal(loadBirth()?.leap, true);
  // 양력으로 넣었는데 윤달이 붙어 있으면 앞뒤가 안 맞는 값이다. 흘려보낸다.
  saveBirth({ date: '2023-04-20', time: null, calendar: 'solar', leap: true });
  assert.equal(loadBirth()?.leap, undefined);
});

test('이상한 값은 통째로 버린다', () => {
  store.set('tomorrowNoteBirth', JSON.stringify({ date: '1992-03-03', time: '25:00' }));
  assert.equal(loadBirth(), null);
  store.set('tomorrowNoteBirth', JSON.stringify({ date: 42 }));
  assert.equal(loadBirth(), null);
  store.set('tomorrowNoteBirth', '{{{');
  assert.equal(loadBirth(), null);
});

test('모르는 성별 값은 안 받는다', () => {
  store.set('tomorrowNoteBirth', JSON.stringify({ date: '1992-03-03', time: null, gender: 'x' }));
  assert.equal(loadBirth()?.gender, undefined);
});

test('지우면 아무것도 안 남는다', () => {
  saveBirth({ date: '1992-03-03', time: null, name: '김한별', gender: 'male' });
  store.set('todayAnswerLog', '{}'); // 접두사가 다른 키도 같이 지운다
  store.set('otherApp', 'keep');
  clearAllData();
  assert.equal(loadBirth(), null);
  assert.deepEqual([...store.keys()], ['otherApp']);
});

test('태어난 곳이 저장되고 아는 값만 돌아온다', () => {
  saveBirth({ date: '1992-03-03', time: '13:20', place: 'busan' });
  assert.equal(loadBirth()?.place, 'busan');
  // 모르는 값이 남아 있으면 경도가 없는 채로 계산이 서울로 조용히 돌아간다
  store.set('tomorrowNoteBirth', JSON.stringify({ date: '1992-03-03', time: null, place: 'atlantis' }));
  assert.equal(loadBirth()?.place, undefined);
});

// 광고로 다른 고민을 열면 처음 본 고민의 쪽지와 체크가 덮였다. 고민마다 따로 남는다.
test('고민마다 오늘 쪽지와 체크가 따로 남는다', () => {
  const draw = (concernKey: string, noteId: string) =>
    ({ date: '2026-11-18', noteId, fortuneType: 'tomorrow', mood: 'soso', concernKey, option: null });
  saveTodayDraw(draw('love', 'n1'));
  saveTodayChecks({ date: '2026-11-18', done: [0, 2], total: 5, concern: 'love' });
  saveTodayDraw(draw('money', 'n2'));
  saveTodayChecks({ date: '2026-11-18', done: [], total: 5, concern: 'money' });

  assert.equal(loadTodayDraw('2026-11-18', 'love')?.noteId, 'n1');
  assert.equal(loadTodayDraw('2026-11-18')?.noteId, 'n2', '고민을 안 주면 마지막 것');
  assert.deepEqual(drawnConcerns('2026-11-18').sort(), ['love', 'money']);
  assert.deepEqual(loadTodayChecks('2026-11-18', 'love').done, [0, 2]);
  assert.deepEqual(loadTodayChecks('2026-11-18', 'money').done, []);
  assert.equal(checksOn('2026-11-18'), 0);
  // 날이 바뀌면 없는 것으로 본다
  assert.equal(loadTodayDraw('2026-11-19', 'love'), null);
  assert.deepEqual(drawnConcerns('2026-11-19'), []);
});

test('예전 모양(하나짜리) 저장본도 읽는다', () => {
  store.set('tomorrowNoteTodayDraw', JSON.stringify({ date: '2026-11-18', noteId: 'n1', fortuneType: 'tomorrow', mood: 'soso', concernKey: 'love', option: null }));
  store.set('tomorrowNoteChecks', JSON.stringify({ date: '2026-11-18', done: [1], total: 5 }));
  assert.equal(loadTodayDraw('2026-11-18', 'love')?.noteId, 'n1');
  assert.equal(loadTodayDraw('2026-11-18')?.noteId, 'n1');
  assert.equal(checksOn('2026-11-18'), 1);
});

// '다른 사람 정보 넣기' 가 먼저 지우고 화면을 열어서, 뒤로 나가면 내 정보가 사라졌다.
test('다른 사람 정보 넣기는 넣어둔 정보를 지우지 않는다', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const at = app.indexOf('function handleNewPerson');
  assert.ok(at > 0, 'handleNewPerson 을 못 찾았어요');
  const body = app.slice(at, app.indexOf('\n  }', at));
  assert.doesNotMatch(body, /clearBirth|clearAllData|setBirth\(null\)/, '열기만 했는데 정보를 지워요');
  // 새 사람 화면은 빈 칸으로 열린다
  assert.match(app, /initial=\{newPerson \? null : birth\}/);
});

// 보호막: 7일째에 하나 받고, 하루 빠진 날 연속을 이어 준다. 이틀 빠지면 못 막는다
test('보호막은 7일째에 생기고 하루 빠진 연속을 이어 준다', () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, 1 + n)).toISOString().slice(0, 10);
  let s = 0;
  for (let i = 0; i < 7; i += 1) s = updateStreak(day(i), day(i - 1));
  assert.equal(s, 7);
  assert.equal(shieldCount(), 1);
  // day(7) 을 빠지고 day(8) 에 오면 보호막이 막아 준다
  assert.equal(peekStreak(day(8), day(7)), 7);
  assert.equal(updateStreak(day(8), day(7)), 8);
  assert.equal(shieldCount(), 0);
  assert.ok(shieldUsedOn(day(8)));
  // 보호막이 없으면 하루만 빠져도 처음부터
  assert.equal(updateStreak(day(10), day(9)), 1);
});
