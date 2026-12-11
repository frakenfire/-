// 12-11 반려: "유저가 예상하기 어려운 시점에 광고가 노출돼요".
// 누르면 쪽지 광고가 이어지는 버튼에는 누르기 전에 '광고' 표시가 있어야 한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const chat = readFileSync('src/components/KkachiChat.tsx', 'utf8');
const home = readFileSync('src/screens/HomeScreen.tsx', 'utf8');
const app = readFileSync('src/App.tsx', 'utf8');

test('분야 상황 고르기 버튼에 광고 표시', () => {
  assert.equal((chat.match(/options=\{(?:optionAsk\(c, dateKey\)\.)?(?:oa\.)?options\} ad=\{(?:adNext|!!p\.adNext)\}/g) ?? []).length, 3);
});

test('바로 광고로 가는 이어서 할래 버튼에 광고 표시', () => {
  assert.match(chat, /ad=\{adNext && followOpt \? `\$\{followLabel\} 이야기 이어서 할래`/);
});

test('처음 온 사람: 입력 화면 버튼과 정보 확인 시트에 광고 표시(74 반려)', () => {
  assert.match(app, /ctaLabel=\{birthNext === 'concern' \|\| birthFromFlow \? \(noteAdNext \? <><AdBadge label="광고" \/> 오늘 쪽지 열기<\/>/);
  assert.match(app, /<WhoSheet\s+ad=\{noteAdNext\}/);
});

test('홈 오늘 쪽지 열기 버튼에 광고 표시', () => {
  assert.match(home, /adNext \? <><AdBadge label="광고" \/> 오늘 쪽지 열기<\/>/);
  assert.match(app, /adNext=\{noteAdNext\}\n?\s*[\s\S]*<HomeScreen|<HomeScreen[\s\S]*?adNext=\{noteAdNext\}/);
});
