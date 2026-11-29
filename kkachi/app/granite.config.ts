import { defineConfig } from '@apps-in-toss/web-framework/config';

// 까치가 물어다 준 운세 — 앱인토스 묶음(.ait) 설정.
//
// 까치는 소스 없이 빌드된 HTML 한 장(아티팩트)으로만 남아 있다. 그래서 '빌드' 는
// 받은 원본에 kkachi/build.mjs 로 고친 것과 새 기능을 끼워 넣고, 토스용으로
// 미리보기 가짜 상단바를 뺀 index.html 을 dist 에 쓰는 일이다.
//
//   cd kkachi/app && npx ait build      → todaymyheart.ait
//   npx ait deploy                       → 콘솔에 업로드(배포 키 필요: npx ait token add)
//
// appName 은 콘솔 앱 ID 와 글자 하나까지 같아야 한다(옛 앱과 같은 앱이다).
// displayName 은 콘솔 '한국어 앱 이름' 과 같아야 한다. 다르면 반려 1순위.
export default defineConfig({
  appName: 'todaymyheart',
  web: {
    host: 'localhost',
    port: 5173,
    commands: {
      dev: 'node ../build.mjs ../../release/kkachi/kkachi-v80-before.html dist/index.html --toss',
      build: 'node ../build.mjs ../../release/kkachi/kkachi-v80-before.html dist/index.html --toss',
    },
  },
  permissions: [],
  outdir: 'dist',
  brand: {
    displayName: '까치가 물어다 준 운세',
    icon: 'https://static.toss.im/appsintoss/placeholder-today-note.png',
    primaryColor: '#3182f6',
  },
  webViewProps: {
    type: 'partner',
    // 결과 화면에서 당겨서 새로고침하면 방금 본 답이 사라진다(옛 앱과 같은 이유)
    pullToRefreshEnabled: false,
  },
});
