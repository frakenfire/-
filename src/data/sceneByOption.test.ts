import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENE_BY_OPTION } from './sceneByOption.ts';

// 11-25 점검: 고민 단위 문장이 상황과 안 맞아 혼자인 사람에게 '그 사람', 쉬는 사람에게 '회의' 가 나갔다.
// 상황별 문장에는 그 상황에 없는 사람과 자리가 나오면 안 된다.
const NOT_FOR: Record<string, RegExp> = {
  'love/alone': /그 사람|상대|연인|데이트/,
  'work/rest': /회의|상사|팀장|동료|출근|회사 업무/,
  'work/start': /회의|상사|팀장|동료|출근|이직/,
  'people/new': /가까운 사람|오랜 친구|가족/,
};

test('상황별 문장에 그 상황에 없는 사람이나 자리가 안 나온다', () => {
  const bad: string[] = [];
  for (const [k, re] of Object.entries(NOT_FOR)) {
    for (const [g, r] of Object.entries(SCENE_BY_OPTION[k] ?? {})) {
      for (const t of [r.head, r.scene, r.act, ...r.up, ...r.down]) if (t && re.test(t)) bad.push(`${k}/${g}: ${t}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('상황별 문장은 칸이 비지 않는다', () => {
  for (const [k, groups] of Object.entries(SCENE_BY_OPTION)) {
    for (const [g, r] of Object.entries(groups)) {
      assert.ok(r.head && r.scene && r.act, `${k}/${g} 문장 빔`);
      assert.ok(r.up.length && r.down.length, `${k}/${g} 이유 빔`);
    }
  }
});
