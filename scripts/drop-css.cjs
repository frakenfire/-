// 안 쓰는 CSS 클래스를 지운다. check:deadcss 가 알려준 이름을 그대로 넘긴다.
//   node scripts/drop-css.cjs 클래스1 클래스2 ...
// 여러 선택자가 묶인 규칙은 죽은 선택자만 떼고, 다 죽었으면 규칙째 지운다.
const fs = require('fs');
const postcss = require('postcss');
const dead = process.argv.slice(2);
const p = 'src/styles/globals.css';
const root = postcss.parse(fs.readFileSync(p, 'utf8'));
const isDead = (sel) => dead.some((c) => new RegExp(`\\.${c}(?![\\w-])`).test(sel));
let n = 0;
root.walkRules((r) => {
  const keep = r.selectors.filter((s) => !isDead(s));
  if (keep.length === r.selectors.length) return;
  n++;
  if (keep.length) r.selectors = keep; else r.remove();
});
root.walkAtRules((a) => { if (a.nodes && a.nodes.length === 0) a.remove(); });
fs.writeFileSync(p, root.toString());
console.log('rules touched', n);
