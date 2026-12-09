import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tidyAnswer } from './kkachiAI.ts';

test('AI 답에서 틀 문장과 앞 답 되풀이를 뺀다(12-09 하네스)', () => {
  const before = ['밤늦게까지 남아 있으면 피곤해 보일 수 있어요. 오늘은 깔끔한 옷이 좋아요.'];
  const a = '작은 가방이 어울려요. 짐이 많으면 거추장스러워요. 밤늦게까지 남아 있으면 피곤해 보일 수 있어요. 퇴근길에는 안 가 본 길을 걸어 보세요. 68점인 직장운을 보면 내 몫을 챙겨요.';
  assert.equal(tidyAnswer(a, before), '작은 가방이 어울려요. 짐이 많으면 거추장스러워요.');
  // 다 빼면 두 문장도 안 남을 때는 그대로 둔다
  assert.equal(tidyAnswer('퇴근길에 걸어요. 좋아요.', []), '퇴근길에 걸어요. 좋아요.');
});
