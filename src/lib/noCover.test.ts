// 12-14 76 반려: "본문이 버튼에 가려져 있어요". 대화 위에 떠 있던 동그란 '맨 아래로' 버튼이 쪽지 글을 덮었다.
// 화면에 떠 있는(fixed) 건 어둡게 덮는 아래 시트와 잠깐 뜨는 토스트만 둔다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('글 위에 떠 있는 버튼이 없다', () => {
  const css = readFileSync('src/styles/globals.css', 'utf8');
  const fixed = [...css.matchAll(/([^{}]+)\{[^}]*position:\s*fixed/g)].map((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim());
  assert.deepEqual(fixed, ['.who-sheet', '.toast']);
  assert.ok(!readFileSync('src/components/KkachiChat.tsx', 'utf8').includes('createPortal'));
});
