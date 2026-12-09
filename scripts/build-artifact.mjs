// dist/ 를 한 파일 HTML 로 말아 넣는다 — 아티팩트는 외부 파일을 못 불러오므로
// CSS·JS 는 인라인, 폰트(woff2)는 data URI 로 바꿔 넣는다.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path/posix';

const DIST = 'dist';
// 출력 경로는 반드시 받는다. 기본값(artifact.html) 을 두었더니 실제로
// 세 회차 동안 프로젝트 루트에 쓰고 있었고, 게시한 파일은 옛날 것 그대로였다.
// 조용히 틀린 곳에 쓰느니 멈추는 편이 낫다.
const OUT = process.argv[2];
if (!OUT) {
  console.error('❌ 출력 경로를 주세요:  node scripts/build-artifact.mjs <경로.html>');
  process.exit(1);
}

let html = readFileSync(join(DIST, 'index.html'), 'utf8');
const assets = join(DIST, 'assets');
const files = readdirSync(assets);

const css = files.find((f) => f.endsWith('.css'));
const js = files.find((f) => f.endsWith('.js'));

// 폰트를 data URI 로
let sheet = readFileSync(join(assets, css), 'utf8');
let fonts = 0;
sheet = sheet.replace(/url\(([^)]+\.woff2)\)/g, (_m, p) => {
  const name = p.replace(/^["']|["']$/g, '').split('/').pop();
  const buf = readFileSync(join(assets, name));
  fonts += 1;
  return `url(data:font/woff2;base64,${buf.toString('base64')})`;
});

// 그림(까치·아이콘)도 data URI 로. 안 넣으면 아티팩트에서 /assets/*.webp 를 못 찾아 그림이 깨진다(12-08)
const MIME = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const inlineImages = (code) => code.replace(/\/assets\/([\w.-]+\.(webp|png|jpg|svg))/g, (_m, name, ext) =>
  `data:${MIME[ext]};base64,${readFileSync(join(assets, name)).toString('base64')}`);
sheet = inlineImages(sheet);
const script = inlineImages(readFileSync(join(assets, js), 'utf8'));

// <head>/<body> 는 아티팩트가 감싸 주므로 내용만 남긴다
const title = (html.match(/<title>([^<]*)<\/title>/) ?? [, '까치가 물어다 준 운세'])[1];
const body = (html.match(/<body[^>]*>([\s\S]*?)<\/body>/) ?? [, '<div id="root"></div>'])[1]
  .replace(/<script[\s\S]*?<\/script>/g, '')
  .replace(/<link[^>]*>/g, '');

// 미리보기에만 가짜 토스 상단 바를 단다. 토스 앱에서는 토스가 이 바를 그려 주고, 앱 안에 뒤로가기를
// 그리면 검토에서 반려된다(10-01). ‹ 를 누르면 App 이 듣는 tn-preview-back 신호로 토스 뒤로가기와 같은 길을 간다.
const nav = `<div class="pv-nav"><button type="button" class="pv-back" aria-label="뒤로" onclick="window.dispatchEvent(new Event('tn-preview-back'))">‹</button><b>${title}</b></div>`;
const navCss = `.pv-nav{position:fixed;top:0;left:0;right:0;z-index:999;display:flex;align-items:center;gap:4px;height:48px;padding:0 8px;background:#fff;font:600 17px/25.5px 'Pretendard Variable',sans-serif;color:#191f28}
.pv-back{width:44px;height:44px;border:0;background:none;font-size:32px;line-height:1;color:#191f28;cursor:pointer}
body{padding-top:48px}`;

const out = `<title>${title}</title>
<style>
${sheet}
${navCss}
</style>
${nav}
${body}
<script>window.__TN_PREVIEW = 1;</script>
<script type="module">
${script}
</script>
`;

writeFileSync(OUT, out);
console.log(`✅ ${OUT} — ${(out.length / 1024 / 1024).toFixed(2)}MB · 폰트 ${fonts}개 인라인`);
