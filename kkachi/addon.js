// 까치랑 이야기 — 까치 빌드에 얹는 대화방.
//
// 까치 빌드는 소스 없이 묶인 HTML 한 장으로만 남아 있다. 그래서 이 파일을
// build.mjs 가 묶음 안에 그대로 끼워 넣는다. React 와 엔진·말풍선 부품은
// 묶음 안의 것을 넘겨받아 쓴다(D). 풀이 문장은 새로 짓지 않는다 —
// 전부 까치 엔진(zs)이 내 사주로 계산한 값이다. 여기서 쓰는 글은 인사와
// 잇는 말뿐이다.
//
// 이 방은 오늘 쪽지를 연 사람에게만 열린다. 매일 쪽지를 여는 것(광고)이 이 앱의
// 입구이고, 다시 오게 만드는 이유다. 홈에서 방으로 바로 가는 길을 내면 쪽지를
// 건너뛰게 된다. 그래서 길은 하나다:
//   홈 → 오늘 쪽지 열기(광고) → 쪽지와 까치 첫 대화 → 까치랑 더 이야기(이 방)
// 날이 바뀌면 방은 다시 잠기고, 새 쪽지를 열어야 열린다.
//
// 방 안에서는 까치가 내 사주를 기억한 채로 타고난 성향, 대운, 올해와 내년,
// 좋은 달, 고민별 조언에 답한다. 하루 FREE 번은 그냥 답하고, 그 뒤로는
// 광고 한 번에 PER_AD 번씩 더 답한다.
//
// 글과 버튼은 투명도 없이 바로 그린다. 차례 넘김은 setTimeout 으로 한다.
// 토스 웹뷰는 광고나 화면 가림에 애니메이션과 requestAnimationFrame 을 멈춘다.
const __KK = (function (React, D) {
  const h = React.createElement;
  const { useState, useEffect, useRef, useMemo } = React;

  // 한도 — 계속 채팅하는 방이 아니다. 하루 무료 3번, 그다음은 사용자가 '▷광고' 버튼을
  // 눌러 광고를 끝까지 봐야 2번씩 열린다. 광고는 하루 2번까지(최대 7번). 쪽지 속 대화의
  // 원래 규칙(무료 3번 + 광고 1번에 2번)과 같은 결로 맞췄다.
  const FREE = 3;
  const PER_AD = 2;
  const MAX_ADS = 2;
  const DAY_MAX = FREE + PER_AD * MAX_ADS;
  const SCREEN = 'kktalk';
  const LUCK = { love: '연애운', work: '직장운', money: '금전운', people: '대인운', health: '건강운', mind: '마음운' };
  const BAND = { good: '좋은 편이에요', ok: '무난한 편이에요', hard: '조심할 때예요' };
  const T_ME = '나에 대해';
  const T_TIME = '대운과 오늘';
  const P_OTHER = '다른 주제 보기';
  const P_ASK = '직접 물어볼래';
  const P_SHARE = '내 사주 친구한테 보내기';
  const P_AD = `광고 보고 ${PER_AD}번 더 물어보기`;
  const P_MORE = '더 물어볼래';
  const P_HOME = '홈으로 갈래';
  const STOP = '오늘은 그만할래';
  const FAIL = '지금은 답을 가져오지 못했어요. 잠시 뒤에 다시 물어봐 주세요.';
  const DISCLAIMER = '사주를 바탕으로 재미로 풀어 본 내용이에요.\n이직이나 투자, 건강처럼 중요한 결정은 실제 상황과 조건을 함께 확인한 뒤에 내리는 게 좋아요.';

  // ── 까치 표정 ──────────────────────────────────────────
  // 그림은 여섯 가지다: 기본, 기쁨, 차분, 걱정, 하트, 지침. 전에는 대화 내내 거의
  // 기본 얼굴 하나였다. 까치가 하는 말에 맞춰 얼굴을 고른다. 쪽지 속 대화(p5)도
  // 이 함수를 쓴다(build.mjs 가 말풍선 그리는 자리에서 부른다).
  const FACES = () => ({ base: D.et.base, happy: D.et.happy, calm: D.et.calm, careful: D.et.careful, love: D.et.love, tired: D.tired });
  function textOf(node, depth = 0) {
    if (node == null || node === false || depth > 6) return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map((n) => textOf(n, depth + 1)).join(' ');
    if (typeof node === 'object') {
      if (node.k !== undefined || node.v !== undefined) return `${node.k ?? ''} ${textOf(node.v, depth + 1)}`;
      const pr = node.props || {};
      return `${pr.text ? textOf(pr.text, depth + 1) : ''} ${textOf(pr.children, depth + 1)}`;
    }
    return '';
  }
  // 한 문장의 분위기
  function moodOne(raw, concernKey) {
    // "2점 떨어졌지만 충분히 좋은 편이에요" — '~지만' 앞쪽은 빼고 본다
    // "미루지 말고", "걱정할 날은 아니에요", "무리하지 않는 선에서" — 부정·권하는 말은 걱정이 아니다
    const t = raw
      .replace(/[^.?!\n]*지만[\s,]*/g, ' ')
      .replace(/(미루|걱정하|무리하|피하|서두르)지 (말|않)[가-힣]*/g, ' ')
      .replace(/걱정할 [가-힣]+(은|는) 아니[가-힣]*/g, ' ')
      .replace(/(걱정|조심)(은|할 일은) (없|아니)[가-힣]*/g, ' ');
    if (!t.trim()) return 'base';
    // 헤어지는 인사는 하트 얼굴(아끼는 마음), 반가움·칭찬은 웃는 얼굴
    if (/여기까지 할게요|응원할게요|다시 만나요|또 만나요/.test(t)) return 'love';
    if (/잘하셨어요|역시 그렇군요|반가워요|또 왔네요|선물로/.test(t)) return 'happy';
    if (/못했어요|불러오지|조심|피하는 게|피해요|미루|조금 약한|떨어졌|떨어지|낮아|하락|걱정|불안|아픈|통증|부딪히/.test(t)) return 'careful';
    if (/지쳤|피곤|푹 쉬|일찍 쉬|잠들|잠자는|수면|쉬는 날/.test(t)) return 'tired';
    if (concernKey === 'love' && /연락|마음|다가|설레|사이|인연/.test(t)) return 'love';
    // 까치가 되묻는 말은 귀 기울이는 얼굴
    if (/여쭤볼게요|어땠어요\?|있었죠\?|궁금한 거 있어요\?|할까요\?|볼까요\?|기다릴까요\?/.test(t)) return 'calm';
    if (/좋아요|좋은 날|좋은 편|해 볼 만한|올랐|높아|상승|강점|앞서/.test(t)) return 'happy';
    if (/괜찮아요|천천히|쉬어|그렇군요|기억해 둘게요|알겠어요|차분|선에서/.test(t)) return 'calm';
    return 'base';
  }
  // 말풍선 전체의 분위기 — 첫 문장이 정한다(까치가 먼저 꺼내는 말이 그 답의 표정). 첫 문장이
  // 밋밋하면 다음 문장을 본다.
  function mood(node, concernKey) {
    const all = textOf(node);
    if (!all.trim()) return 'base';
    for (const sent of all.split(/(?<=[.?!])\s+|\n+/)) {
      const m = moodOne(sent, concernKey);
      if (m !== 'base') return m;
    }
    return 'base';
  }
  const faceOf = (node, concernKey) => FACES()[mood(node, concernKey)] ?? D.et.base;

  // ── 한국어 줄바꿈 ──────────────────────────────────────
  // 브라우저는 화면 폭만 보고 띄어쓰기 자리에서 끊는다. 그래서 "돌아오는 / 건 2028년이에요",
  // "볼 수 / 있을 것 같아요", "바뀐 / 일이" 처럼 붙어야 할 말이 갈라지고, 문장 끝
  // "있어요." 하나만 다음 줄에 떨어졌다. 끊으면 안 되는 띄어쓰기를 줄바꿈 없는 공백(U+00A0)
  // 으로 바꿔 한 덩이로 묶는다. 글자는 그대로라 읽기·복사에는 차이가 없다.
  //   - 앞말에 기대는 말(건·것·수·때·데·줄·뿐…)은 앞말에 붙인다
  //   - 보조 동사(있어요·보세요·두세요·않아요·싶어…)는 앞말에 붙인다
  //   - 한 글자 낱말(그·더·잘·안·새·첫…)은 뒷말에 붙인다
  //   - 두 글자 이하 낱말과 문장 끝 짧은 낱말은 앞말에 붙인다
  // 한 덩이가 너무 길어지면(11자 넘음) 묶지 않는다. 줄이 넘쳐 가로로 삐져나가지 않게.
  // 앞말에 기대는 말: 낱말 전체가 이것(+조사)일 때만. '바뀐'·'지금' 같은 낱말은 안 걸리게
  const BOUND = /^(건|것|거|걸|게|수|데|줄|뿐|채|적|리|때|만큼|대로|듯|척|뻔)(은|는|이|가|을|를|도|만|에|로|과|와|에는|에도|이에요|예요|이다)?[.,?!]?$/;
  // 보조 동사: 앞말 끝과 짝이 맞을 때만 ("써 보세요", "하지 않아요", "할 수 있어요", "하고 싶어요")
  const AUX_PAIRS = [
    [/^(보|봐|두|둬|주|줘|드리|드려|드릴|버리|버려|놓|가|와|오)/, /(어|아|여|해|워|와|봐|줘|둬|져|려|혀|쳐|겨)$/],
    [/^(않|못)/, /지$/],
    [/^(있|없)/, /(수|고|어|아|여|해|혀|져)$/],
    [/^싶/, /고$/],
  ];
  const isAux = (prev, next) => AUX_PAIRS.some(([n, p]) => n.test(next) && p.test(prev));
  const hangul = (w) => w.replace(/[^가-힣0-9A-Za-z]/g, '');
  function wrapKo(text) {
    if (!text || text.length < 8 || !/[가-힣]/.test(text) || !text.includes(' ')) return text;
    return text
      .split('\n')
      .map((line) => {
        const w = line.split(' ');
        if (w.length < 3) return line;
        const glue = new Array(w.length - 1).fill(false);
        for (let i = 0; i < w.length - 1; i += 1) {
          const a = hangul(w[i]);
          const b2 = hangul(w[i + 1]);
          if (!a || !b2) continue;
          if (/[.?!,]$/.test(w[i])) continue; // 문장·쉼표가 끝난 자리는 끊어도 된다
          if (BOUND.test(w[i + 1])) glue[i] = true;
          else if (isAux(a, b2)) glue[i] = true;
          else if (a.length === 1 && !/[0-9]/.test(a)) glue[i] = true;
          else if (a.length <= 3 && /(과|와)$/.test(a) && b2.length <= 4) glue[i] = true; // "일과 책임이"
          else if (a.length >= 2 && !/[을를]$/.test(a) && [4, 8].includes((a.charCodeAt(a.length - 1) - 0xac00) % 28) && b2.length <= 3 && !/[0-9]/.test(b2)) glue[i] = true; // "쉬운 날이라", "바뀐 일이"
        }
        // 문장 끝 짧은 낱말("있어요.", "좋아요.")이 혼자 떨어지지 않게
        // 글자 마디 끝이 공백이면(뒤에 숫자 마디가 이어지는 자리) 그 공백은 건드리지 않는다.
        // 전에는 "보면 " + "2" + "번 더…" 가 통째로 묶여 말풍선 밖으로 삐져나갔다.
        const lastIdx = w.length - 1;
        const lastLen = hangul(w[lastIdx]).length;
        if (lastLen >= 1 && lastLen <= 4 && hangul(w[lastIdx - 1]).length && !/[.?!,]$/.test(w[lastIdx - 1])) glue[lastIdx - 1] = true;
        // 묶음이 너무 길면 풀어 준다
        let out = w[0];
        let run = hangul(w[0]).length;
        for (let i = 1; i < w.length; i += 1) {
          const len = hangul(w[i]).length;
          if (glue[i - 1] && run + len <= 11) {
            out += ' ' + w[i];
            run += len;
          } else {
            out += ' ' + w[i];
            run = len;
          }
        }
        return out;
      })
      .join('\n')
      // 아이폰(WebKit)은 '28%' 와 뒤따르는 쉼표 사이에서 줄을 바꿔 ', 나무' 처럼 쉼표로 줄이 시작했다.
      // 보이지 않는 이음 글자(U+2060)로 붙인다
      .replace(/([%)\]])(?=[,.])/g, '$1⁠');
  }
  // 화면에 그려지는 글자 마디마다 한 번씩 적용한다. React 가 글자를 바꾸면 다시 적용한다.
  function installWrap() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const SKIP = /^(INPUT|TEXTAREA|SCRIPT|STYLE|CODE|PRE)$/;
    const fix = (node) => {
      const p = node.parentElement;
      // 버튼 글자는 짧아서 묶을 필요가 없고, 누를 때 글자로 찾는 코드와 어긋날 수 있어 건드리지 않는다
      if (!p || SKIP.test(p.tagName) || p.isContentEditable || p.closest('button, summary, [role="button"]')) return;
      const v = node.nodeValue;
      const nv = wrapKo(v);
      if (nv !== v) node.nodeValue = nv;
      // 아이폰(WebKit)의 고른 줄바꿈(text-wrap: pretty·balance)은 '28%' 뒤 쉼표 앞에서 줄을 바꾼다.
      // 이음 글자로도 안 막혀서, '%' 가 든 문단만 보통 줄바꿈으로 돌린다
      // (까치 대화방처럼 직접 그리는 글은 숫자+% 를 줄바꿈 금지 조각으로 감싸므로 그대로 둔다)
      if (/\d%/.test(nv) && !p.closest('.kk-nw')) {
        let blk = p;
        while (blk && blk !== document.body && getComputedStyle(blk).display.startsWith('inline')) blk = blk.parentElement;
        if (blk && !blk.hasAttribute('data-kk-plain')) blk.setAttribute('data-kk-plain', '');
      }
    };
    const walk = (root) => {
      if (root.nodeType === 3) return fix(root);
      if (root.nodeType !== 1 || SKIP.test(root.tagName)) return;
      const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n = it.nextNode();
      while (n) {
        fix(n);
        n = it.nextNode();
      }
    };
    // 고를 버튼 위 안내 한 줄: 질문을 고르는지, 대답을 고르는지에 따라 말이 다르다
    const hintOf = (box) => {
      // 직접 써서 묻는 칸의 '보내기' 와 광고 버튼은 글자만 봐도 알 수 있어 안내를 달지 않는다
      if (box.closest('.kc-ask')) return '';
      const all = [...box.querySelectorAll(':scope > .kc-pick')];
      const picks = all.filter((b) => !b.querySelector('.ad-notice'));
      if (!picks.length) return '';
      // 광고 버튼과 '이제 됐어' 가 같이 있으면 대답이 아니라 고르기다
      if (picks.length < all.length) return '👇 하나를 눌러 주세요';
      if (box.closest('.kkt-picks--grid')) return '👇 궁금한 주제를 눌러 보세요';
      if (picks.some((b) => /\?\s*$/.test(b.textContent || ''))) return '👇 궁금한 걸 눌러 보세요';
      return '👇 눌러서 대답해 주세요';
    };
    const tagPicks = (root) => {
      root.querySelectorAll('.kc-picks').forEach((box) => {
        const h = hintOf(box);
        if (!h) box.removeAttribute('data-hint');
        else if (box.getAttribute('data-hint') !== h) box.setAttribute('data-hint', h);
      });
    };
    const start = () => {
      const root = document.getElementById('root') || document.body;
      walk(root);
      tagPicks(root);
      new MutationObserver((list) => {
        let added = false;
        for (const m of list) {
          if (m.type === 'characterData') fix(m.target);
          else {
            m.addedNodes.forEach(walk);
            added = true;
          }
        }
        if (added) tagPicks(root);
      }).observe(root, { childList: true, subtree: true, characterData: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
  installWrap();

  // ── 저장 ────────────────────────────────────────────────
  const load = (k, fb) => {
    try {
      const v = D.ut(k);
      return v ? JSON.parse(v) ?? fb : fb;
    } catch {
      return fb;
    }
  };
  const save = (k, v) => {
    try {
      D.wt(k, JSON.stringify(v));
    } catch {
      /* 저장이 막힌 웹뷰에서도 대화는 이어진다 */
    }
  };
  const talkKey = (dateKey) => `kk:talk:${dateKey}`;
  const MEM_KEY = 'kk:mem';
  const dayLabel = (key) => {
    const [, m, d] = String(key).split('-');
    return `${Number(m)}월 ${Number(d)}일`;
  };
  const leftOf = (st) => FREE + (st?.bonus ?? 0) * PER_AD - (st?.used ?? 0);
  const eun = (w) => D.ve(w, '은는');
  const iga = (w) => D.ve(w, '이가');
  const ieyo = (w) => D.ve(w, ['이에요', '예요']);
  const sents = (text) => D.Bl(String(text ?? ''));
  const clean = (list) => list.filter((b) => Array.isArray(b) && b.length && b.every((p) => (typeof p === 'string' ? p.trim() : p && (p.k || p.v))));
  const kv = (k, v) => ({ k, v: Array.isArray(v) ? v.filter(Boolean) : sents(v) });

  // ── 내 사주로 계산한 재료 ────────────────────────────────
  function makeCx({ input, pillars, gender, name, dateKey, draw }) {
    const cache = {};
    const get = (c) => {
      if (!cache[c]) {
        const timing = D.lA(input, pillars, gender ?? null, c);
        // 오늘 같은 고민으로 쪽지를 뽑았으면 그때 고른 상황까지 맞춘다.
        // 안 맞추면 쪽지에 적힌 오늘 할 일과 여기서 말하는 오늘 할 일이 달라진다.
        const option = draw && draw.concernKey === c ? draw.option ?? null : null;
        cache[c] = { timing, read: D.zs(pillars, timing, c, option, dateKey, name ?? null) };
      }
      return cache[c];
    };
    return { name: name ?? null, dateKey, read: (c) => get(c).read, timing: (c) => get(c).timing };
  }

  // ── 질문 목록 ────────────────────────────────────────────
  // 한 질문은 말풍선 여러 개로 답한다. 말풍선은 문장(글)과 {k, v}(작은 제목 + 글)의 줄이다.
  function meQuestions(cx) {
    const base = cx.read('work');
    const ch = base.chart;
    const dp = ch.dayPillar;
    const who = cx.name ? `${cx.name}님은` : '태어난 날로 보면';
    const qs = [];
    qs.push({
      id: 'me.who',
      label: '나는 어떤 사람이야?',
      face: 'happy',
      build: () =>
        dp
          ? [[`${who} ${ieyo(dp.name)}.`, `${ieyo(dp.nick)}.`], [dp.line], [ch.dayMaster]]
          : [[ch.dayMaster], [ch.strength]],
    });
    if (dp) {
      qs.push({
        id: 'me.strong',
        label: '내 강점이랑 약점은 뭐야?',
        build: () => [['강점부터 말할게요.', dp.strong], ['조심할 점도 있어요.', dp.watch], [ch.strength]],
      });
    }
    qs.push({
      id: 'me.need',
      label: '나한테 필요한 기운은 뭐야?',
      build: () => {
        const els = [...ch.elements].sort((a, b) => b.pct - a.pct);
        const list = els.map((e) => `${e.el} ${e.pct}%`).join(', ');
        return [
          [`내 사주의 다섯 기운은 ${list}예요.`],
          [`가장 필요한 기운은 ${ieyo(ch.usefulEl)}.`, ch.useful],
          [ch.season],
        ];
      },
    });
    qs.push({
      id: 'me.pillars',
      label: '내 여덟 글자를 알려줘',
      build: () => {
        const ps = ch.pillars;
        const line = ps.map((p, i) => (i === ps.length - 1 ? `${eun(p.k)} ${ieyo(p.stem + p.branch)}.` : `${eun(p.k)} ${p.stem}${p.branch}`)).join(', ');
        // 두 자리가 같은 성향이면 풀이 문장도 같다. 같은 말을 두 번 하지 않게 한데 묶는다.
        const groups = [];
        for (const p of ps) {
          const g = groups.find((x) => x.trait === p.trait);
          if (g) g.names.push(`${p.k} ${p.stem}${p.branch}`);
          else groups.push({ trait: p.trait, names: [`${p.k} ${p.stem}${p.branch}`] });
        }
        const out = [[line], groups.map((g) => kv(g.names.join(', '), g.trait))];
        if (ps.length < 4) out.push(['태어난 시각을 몰라서 해와 달, 날 여섯 글자로 봤어요.']);
        return out;
      },
    });
    qs.push({
      id: 'me.star',
      label: '내 사주에 있는 별은 뭐야?',
      build: () => {
        const out = [];
        if (ch.sinsal && ch.sinsal.length) {
          out.push([`타고난 별이 ${ch.sinsal.length}개 보여요.`]);
          out.push(ch.sinsal.map((x) => kv(`${x.at}의 ${x.name}`, x.v)));
        } else {
          out.push(['내 사주에는 따로 이름 붙은 별이 보이지 않아요.', '별이 없는 사주도 많고, 그게 나쁜 건 아니에요.']);
        }
        if (ch.gongmang) out.push([ch.gongmang]);
        return out;
      },
    });
    if (base.name && base.name.letters && base.name.letters.length) {
      qs.push({
        id: 'me.name',
        label: '내 이름은 사주랑 잘 맞아?',
        build: () => {
          const ls = base.name.letters;
          const line = ls.map((x, i) => (i === ls.length - 1 ? `${eun(x.ch)} ${x.el} 소리예요.` : `${eun(x.ch)} ${x.el}`)).join(', ');
          return [[`이름 소리를 다섯 기운으로 나누면 ${line}`], [base.name.verdict], [base.name.flow]];
        },
      });
    }
    return qs;
  }

  function timeQuestions(cx) {
    const base = cx.read('work');
    const qs = [];
    qs.push({
      id: 'time.decade',
      label: '지금 내 대운은 어떤 때야?',
      build: () => {
        const dc = base.decade;
        if (!dc || !dc.rows || !dc.rows.length) return [[base.daeunLine || '아직 첫 대운이 시작되기 전이에요. 대운은 태어난 해와 성별로 정해진 나이부터 십 년씩 이어져요.']];
        const head = dc.rows.slice(0, 4);
        const tail = dc.rows.slice(4);
        return [
          [`지금의 대운은 ${dc.span}예요.`, dc.head],
          head.map((r) => kv(r.k, r.v)),
          [...tail.map((r) => kv(r.k, r.v)), ...(dc.next ? [dc.next] : [])],
        ];
      },
    });
    qs.push({
      id: 'time.today',
      label: '오늘은 나한테 어떤 날이야?',
      build: () => {
        const tm = base.todayMeet;
        const out = [[`오늘은 ${String(tm.step).replace(/[.]$/, '')}.`, tm.stepLine]];
        const seen = new Set();
        const rows = (tm.rows || []).filter((r) => (seen.has(r.v) ? false : seen.add(r.v)));
        if (rows.length) out.push(rows.map((r) => kv(`${r.k}: ${r.rel}`, r.v)));
        else if (tm.quiet) out.push([tm.quiet]);
        return out;
      },
    });
    return qs;
  }

  function topicQuestions(cx, c) {
    const L = LUCK[c];
    const pre = `${c}.`;
    return [
      {
        id: `${pre}shape`,
        label: `${iga(cx.read(c).shape.head)} 궁금해`,
        build: () => {
          const rows = cx.read(c).shape.rows;
          return [rows.slice(0, 3).map((r) => kv(r.k, r.v)), rows.slice(3).map((r) => kv(r.k, r.v))];
        },
      },
      {
        id: `${pre}today`,
        label: `오늘 ${L}은 어때?`,
        build: () => {
          const r = cx.read(c);
          const sv = r.selves[0];
          const td = r.todayDecision;
          return [
            [`오늘 ${L}은 ${sv.score}점이에요.`, sv.line, ...(sv.vs ? [sv.vs] : [])],
            [kv('오늘 할 일', [td.do.action, ...sents(td.do.why)])],
            [kv('오늘 하지 말아야 할 일', [td.dont.action, ...sents(td.dont.why)])],
          ];
        },
      },
      {
        id: `${pre}now`,
        label: `요즘 내 ${L}은 왜 이래?`,
        build: () => {
          const now = cx.read(c).now;
          const out = [];
          if (now.situation) out.push([now.situation]);
          for (const row of now.rows) out.push([kv(row.label ? `${row.k} (${row.label})` : row.k, row.v)]);
          return out;
        },
      },
      {
        id: `${pre}year`,
        label: `올해랑 내년 ${L}은 어때?`,
        build: () => {
          const r = cx.read(c);
          const ys = cx.timing(c).years;
          const out = [
            r.yearLines.map((y, i) => kv(y.k, [...(ys[i] ? [`${y.label} ${L}은 ${ys[i].score}점으로 ${BAND[y.bandKey] ?? BAND.ok}.`] : []), ...sents(y.v)])),
          ];
          if (r.yearGap) out.push([r.yearGap]);
          for (const row of r.yearCompare || []) out.push([kv(`${row.k}: 올해`, row.thisYear), kv(`${row.k}: 내년`, row.nextYear)]);
          return out;
        },
      },
      {
        id: `${pre}month`,
        label: `${L} 좋은 달은 언제야?`,
        build: () => {
          const r = cx.read(c);
          const t = cx.timing(c);
          const act = (k) => r.when.find((w) => w.k === k)?.act ?? '';
          const out = [];
          if (t.bestMonth) out.push([`앞으로 열두 달 중에는 ${t.bestMonth.label}이 ${t.bestMonth.score}점으로 가장 좋아요.`, act('가장 좋은 때')]);
          if (t.hardMonth && t.hardMonth.label !== t.bestMonth?.label) out.push([`${t.hardMonth.label}은 ${t.hardMonth.score}점으로 가장 낮아요.`, act('피할 때')]);
          if (t.thisMonth) out.push([`이번 달은 ${t.thisMonth.score}점이에요.`, r.slots[0]?.good ?? act('이번 달')]);
          return out;
        },
      },
      {
        id: `${pre}do`,
        label: `지금 ${L}에 뭘 하면 좋아?`,
        build: () => {
          const dc = cx.read(c).decision;
          const v = sents(dc.verdict);
          const out = [v.slice(0, 3)];
          if (v.length > 3) out.push(v.slice(3));
          out.push(dc.dos.map((x, i) => kv(`지금 할 일 ${i + 1}`, [x, ...sents(dc.doWhys?.[i] ?? '')])));
          out.push([kv('하지 않는 게 좋은 일', dc.donts)]);
          return out;
        },
      },
    ];
  }

  function topicsOf(cx) {
    return [
      { key: 'me', label: T_ME, qs: meQuestions(cx) },
      { key: 'time', label: T_TIME, qs: timeQuestions(cx) },
      ...D.Tl.map((c) => ({ key: c.key, label: c.label, qs: topicQuestions(cx, c.key) })),
    ];
  }

  // 엔진의 여러 칸이 같은 문장을 돌려줄 때가 있다(예: 오늘 기운과 태어난 자리 관계가
  // 같은 풀이로 떨어질 때). 한 답 안에서 같은 문장은 처음 한 번만 말한다.
  function answerOf(q) {
    const seen = new Set();
    const fresh = (line) => {
      const key = String(line).trim();
      if (key.length <= 12) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    };
    const bubbles = q.build().map((b) =>
      b
        .map((p) => {
          if (typeof p === 'string') return sents(p).filter(fresh).join(' ');
          if (!p) return p;
          return { k: p.k, v: (p.v || []).filter(fresh) };
        })
        .filter((p) => (typeof p === 'string' ? p && p.trim() : p && (p.k ? p.v.length : p.v && p.v.length))),
    );
    return clean(bubbles);
  }

  // 직접 쓴 질문은 서버의 AI 가 답한다. 내 사주에서 계산한 것만 자료로 넘긴다.
  function aiContext(cx, asked) {
    const base = cx.read('work');
    const ch = base.chart;
    const dp = ch.dayPillar;
    const lines = [
      `오늘 날짜: ${dayLabel(cx.dateKey)}. 자료의 날짜는 모두 오늘 이후다`,
      '고민: 사주 전반(홈의 까치랑 이야기 방)',
      cx.name ? `이름: ${cx.name}` : '',
      dp ? `타고난 일주(성향, 오늘 날 아님): ${dp.name}, ${dp.nick}` : '',
      `타고난 성향: ${ch.dayMaster}`,
      dp ? `강점: ${dp.strong} / 조심할 점: ${dp.watch}` : '',
      `가장 필요한 기운: ${ch.usefulEl}`,
      base.decade ? `지금 대운: ${base.decade.span}. ${base.decade.head}` : '',
    ];
    for (const c of D.Tl) {
      const r = cx.read(c.key);
      const t = cx.timing(c.key);
      lines.push(
        `${LUCK[c.key]}: 오늘 ${r.selves[0].score}점` +
          (t.years[0] ? `, 올해 ${t.years[0].score}점` : '') +
          (t.years[1] ? `, 내년 ${t.years[1].score}점` : '') +
          (t.bestMonth ? `, 가장 좋은 달 ${t.bestMonth.label}` : '') +
          (t.hardMonth ? `, 피할 달 ${t.hardMonth.label}` : ''),
      );
    }
    if (asked.length) lines.push(`오늘 사용자가 까치에게 물었던 것: ${asked.join(' / ')}`);
    return lines.filter(Boolean).join('\n');
  }

  // ── 인사 — 기억하고 있다는 걸 먼저 보여 준다 ─────────────
  function greeting(cx, mem) {
    const dp = cx.read('work').chart.dayPillar;
    const who = cx.name ? `${cx.name}님, ` : '';
    const past = Object.keys(mem.d || {}).filter((d) => d < cx.dateKey).sort();
    const lastDay = past[past.length - 1];
    const lastQ = lastDay ? mem.d[lastDay][mem.d[lastDay].length - 1] : null;
    const out = [];
    if (lastDay && lastQ) {
      out.push({ f: 'happy', k: [[`${who}또 왔네요. 까치예요.`, `${dayLabel(lastDay)}에는 이걸 물어봤어요.`, kv('지난번 질문', lastQ)]] });
      out.push({ k: [['오늘은 뭐가 궁금해요?', `하루 ${FREE}번은 무료예요.`]] });
    } else {
      out.push({ f: 'happy', k: [[`${who}반가워요. 까치예요.`, dp ? `${cx.name ? `${cx.name}님` : '내'} 사주는 제가 기억하고 있어요. ${dp.name}, ${ieyo(dp.nick)}.` : '사주는 제가 기억하고 있어요.']] });
      out.push({ k: [['궁금한 주제를 골라 보세요.', `하루 ${FREE}번은 무료이고, 광고를 보면 ${PER_AD}번씩 더 물어볼 수 있어요.`, `하루에 ${DAY_MAX}번까지예요.`]] });
    }
    return out.map((x) => ({ f: x.f, k: x.k[0] }));
  }

  // ── 그리기 ──────────────────────────────────────────────
  // '28%,' '10%예요.' 처럼 숫자+% 덩어리는 한 줄에 둔다. 아이폰(WebKit)이 % 뒤에서 줄을 바꿔
  // 쉼표나 '예요' 가 다음 줄 첫머리로 가는 일이 있었다(이음 글자로도 안 막힘)
  const NW = /((?:[가-힣A-Za-z]{1,4}[  ])?\d+(?:\.\d+)?%[^\s ]*)/;
  const nw = (s) => (typeof s === 'string' && NW.test(s) ? s.split(NW).map((x, k) => (k % 2 ? h('span', { className: 'kk-nw', key: k }, x) : x)) : s);
  function Parts({ parts }) {
    return h(
      React.Fragment,
      null,
      parts.map((p, i) =>
        typeof p === 'string'
          ? sents(p).map((s, j) => h('span', { className: 'kc-s', key: `${i}-${j}` }, nw(s)))
          : h(
              'span',
              { className: 'kc-s kc-why', key: `${i}-k` },
              p.k ? h('b', { className: 'kc-k' }, p.k) : null,
              (p.v || []).map((s, j) => h('span', { className: 'kc-s', key: j }, nw(s))),
            ),
      ),
    );
  }

  function AskBox({ onSend, onCancel }) {
    const [v, setV] = useState('');
    const ok = v.trim().length >= 2;
    const send = () => ok && onSend(v.trim().slice(0, 120));
    return h(
      'div',
      { className: 'kc-ask' },
      h('input', {
        className: 'kc-ask__in',
        value: v,
        maxLength: 120,
        placeholder: '내 사주로 궁금한 걸 물어보세요',
        'aria-label': '까치에게 물어볼 말',
        onChange: (e) => setV(e.target.value),
        onKeyDown: (e) => {
          if (e.key === 'Enter') send();
        },
        autoFocus: true,
      }),
      h(
        'div',
        { className: 'kc-picks' },
        h('button', { type: 'button', className: 'kc-pick', onClick: send, disabled: !ok }, '보내기'),
        h('button', { type: 'button', className: 'kc-stop', onClick: onCancel }, '안 물을래'),
      ),
    );
  }

  function Memory({ cx, mem, streak, st }) {
    const dp = cx.read('work').chart.dayPillar;
    const days = Object.keys(mem.d || {}).sort();
    const total = days.reduce((n, d) => n + mem.d[d].length, 0);
    const recent = days
      .flatMap((d) => mem.d[d].map((q) => ({ d, q })))
      .slice(-3)
      .reverse();
    return h(
      'section',
      { className: 'kkt-mem', 'aria-label': '까치가 기억하는 것' },
      h('p', { className: 'kkt-mem__head' }, '까치가 기억하는 것'),
      h(
        'ul',
        { className: 'kkt-mem__list' },
        h('li', null, h('b', null, cx.name ? `${cx.name}님` : '내 사주'), dp ? ` ${dp.name}, ${dp.nick}` : ''),
        h(
          'li',
          { className: 'kkt-mem__quota' },
          '오늘 남은 질문 ',
          h('b', { className: 'num' }, Math.max(0, leftOf(st))),
          '번',
          st && st.bonus < MAX_ADS ? ` · 광고로 ${(MAX_ADS - st.bonus) * PER_AD}번 더` : ' · 오늘 광고는 다 봤어요',
        ),
        streak > 0 ? h('li', null, '출석 ', h('b', { className: 'num' }, streak), '일째') : null,
        total > 0
          ? h('li', null, '지금까지 물어본 것 ', h('b', { className: 'num' }, total), '개')
          : h('li', null, '아직 물어본 게 없어요. 물어본 건 여기에 남겨 둘게요.'),
        recent.map((x, i) => h('li', { className: 'kkt-mem__q', key: i }, `${dayLabel(x.d)} ${x.q}`)),
      ),
    );
  }

  function Talk(props) {
    const { birth, input, pillars, dateKey, draw, streak = 0, onHome, toast } = props;
    const name = birth?.name ?? null;
    const gender = birth?.gender ?? null;
    const drawKey = draw ? `${draw.concernKey}/${draw.option ?? ''}` : '';
    const cx = useMemo(() => makeCx({ input, pillars, gender, name, dateKey, draw }), [input, pillars, gender, name, dateKey, drawKey]);
    const topics = useMemo(() => topicsOf(cx), [cx]);
    const [mem, setMem] = useState(() => load(MEM_KEY, { d: {} }));
    const [st, setSt] = useState(() => {
      const saved = load(talkKey(dateKey), null);
      if (saved && Array.isArray(saved.log) && saved.log.length) return { asked: [], next: [], used: 0, bonus: 0, ended: false, ...saved };
      return { log: greeting(cx, load(MEM_KEY, { d: {} })), asked: [], next: [], used: 0, bonus: 0, ended: false };
    });
    // 다시 들어온 대화는 다 보여 주고, 새 대화는 인사부터 한 줄씩 보여 준다.
    const fresh = useRef(!load(talkKey(dateKey), null));
    const [shown, setShown] = useState(() => (fresh.current ? 0 : st.log.length));
    const [mode, setMode] = useState('menu');
    const [busy, setBusy] = useState(false);
    const [adBusy, setAdBusy] = useState(false);
    const [adFail, setAdFail] = useState(false);
    const touched = useRef(false);
    const endRef = useRef(null);

    useEffect(() => {
      save(talkKey(dateKey), st);
    }, [st, dateKey]);
    useEffect(() => {
      D.At('kk_talk_open', { returning: fresh.current ? 0 : 1 });
      D.Ea('concern');
    }, []);
    useEffect(() => {
      if (shown >= st.log.length) return undefined;
      const prev = st.log[shown - 1];
      const len = prev && prev.k ? JSON.stringify(prev.k).length : 0;
      const t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 350 : Math.min(1700, 650 + len * 6));
      return () => window.clearTimeout(t);
    }, [shown, st.log.length]);
    useEffect(() => {
      if (!touched.current) return undefined;
      const t = window.setTimeout(() => endRef.current?.scrollIntoView({ block: 'end' }), 60);
      return () => window.clearTimeout(t);
    }, [shown, busy, mode, st.ended, adFail]);

    const left = leftOf(st);
    const idle = shown >= st.log.length && !busy;
    const remember = (label) => {
      setMem((m) => {
        const d = { ...(m.d || {}) };
        d[dateKey] = [...(d[dateKey] || []), label];
        const keep = Object.keys(d).sort().slice(-30);
        const next = { d: Object.fromEntries(keep.map((k) => [k, d[k]])) };
        save(MEM_KEY, next);
        return next;
      });
    };
    // 내 말은 바로 보이고, 까치 답은 한 줄씩 차례로 나온다.
    const push = (mine, answers, patch) => {
      touched.current = true;
      setShown(st.log.length + (mine ? 1 : 0));
      setSt((s) => ({ ...s, ...patch(s), log: [...s.log, ...(mine ? [{ m: mine }] : []), ...answers] }));
    };

    const ask = (q) => {
      let bubbles;
      try {
        bubbles = answerOf(q);
      } catch (e) {
        bubbles = [];
        D.At('kk_talk_error', { q: q.id, message: String(e && e.message).slice(0, 120) });
      }
      if (!bubbles.length) {
        push(q.label, [{ k: [FAIL], f: 'careful' }], () => ({}));
        return;
      }
      D.At('kk_talk_q', { q: q.id });
      remember(q.label);
      push(
        q.label,
        bubbles.map((k, i) => ({ k, f: i === 0 ? q.face ?? mood(bubbles, q.id.split('.')[0]) : undefined })),
        (s) => ({ used: s.used + 1, asked: [...s.asked, q.id], next: [] }),
      );
    };

    const askAi = async (text) => {
      touched.current = true;
      setMode('ai');
      setShown(st.log.length + 1);
      setSt((s) => ({ ...s, log: [...s.log, { m: text }] }));
      setBusy(true);
      let res = null;
      try {
        const history = [];
        for (let i = 0; i < st.log.length; i += 1) if (st.log[i].ai && st.log[i - 1]?.m) history.push({ q: st.log[i - 1].m, a: st.log[i].k.join(' ') });
        const asked = st.log.filter((x) => x.m).map((x) => x.m);
        res = await D.t5(text, aiContext(cx, asked), history);
      } catch {
        res = null;
      }
      setBusy(false);
      if (!res) {
        D.At('kk_talk_ai', { ok: 0 });
        setSt((s) => ({ ...s, log: [...s.log, { k: [FAIL], f: 'careful' }] }));
        setShown((n) => n + 1);
        return;
      }
      D.At('kk_talk_ai', { ok: 1 });
      remember(text);
      setSt((s) => ({ ...s, used: s.used + 1, next: res.next || [], log: [...s.log, { k: [res.a], ai: true, f: mood(res.a, draw?.concernKey) }] }));
      setShown((n) => n + 1);
    };

    const stop = () => {
      touched.current = true;
      D.At('kk_talk_stop', { used: st.used });
      push(
        STOP,
        [{ f: 'happy', k: ['알겠어요.', '오늘 이야기는 여기까지 할게요.', st.used > 0 ? '물어본 건 제가 기억해 둘게요.' : '궁금한 게 생기면 언제든 다시 와요.', '내일 새 쪽지로 또 만나요.'] }],
        () => ({ ended: true }),
      );
    };

    const watchAd = async () => {
      if (adBusy) return;
      touched.current = true;
      setAdBusy(true);
      let r = null;
      try {
        r = await D.rl('concern');
      } catch {
        r = null;
      }
      setAdBusy(false);
      const ok = !!r && (D.Ac(r) || D.vc(r));
      D.At('kk_talk_ad', { ok: ok ? 1 : 0 });
      if (ok) {
        setAdFail(false);
        // 광고를 끝까지 본 사람에게 까치가 고맙다고 하고, 몇 번 더 생겼는지 바로 알려 준다.
        // 광고가 '통행료' 가 아니라 까치에게 질문을 더 받아 온 일로 느껴지게.
        touched.current = true;
        setSt((s) => {
          const bonus = s.bonus + 1;
          const more = MAX_ADS - bonus;
          return {
            ...s,
            bonus,
            log: [...s.log, { f: 'happy', k: ['고마워요!', `질문 ${PER_AD}번이 더 생겼어요.`, more > 0 ? `오늘은 광고로 ${more}번 더 받을 수 있어요.` : '오늘 받을 수 있는 질문은 이게 마지막이에요.', '이제 무엇이 궁금해요?'] }],
          };
        });
        setShown((n) => n + 1);
      } else setAdFail(true);
    };

    const share = async () => {
      const dp = cx.read('work').chart.dayPillar;
      const text = dp
        ? `[까치가 물어다 준 운세] 내 사주는 ${dp.name}래요.\n${ieyo(dp.nick)}.\n${dp.line}\n\n내 사주는 어떤지 까치한테 물어보기`
        : '[까치가 물어다 준 운세] 까치가 내 사주를 봐 줬어요.\n\n내 사주는 어떤지 까치한테 물어보기';
      let r = 'failed';
      try {
        r = await D.Uu(text);
      } catch {
        r = 'failed';
      }
      D.At('kk_talk_share', { outcome: r });
      if (r === 'shared') toast?.('친구에게 보냈어요');
      else if (r === 'copied') toast?.('공유 문구를 복사했어요');
      else if (r === 'failed') toast?.('공유하지 못했어요. 다시 눌러 주세요');
    };

    // 머리 까치 얼굴 — 지금까지 보인 까치 말 중 마지막 것의 얼굴. 생각 중이면 기본 얼굴
    const lastBird = [...st.log.slice(0, shown)].reverse().find((x) => !x.m);
    const heroFace = busy ? 'base' : st.ended ? 'happy' : lastBird?.f ?? 'happy';

    // ── 지금 누를 수 있는 것 ──
    const tail = [];
    if (busy || (shown < st.log.length && !st.log[shown].m)) {
      tail.push(h(D.u5, { key: 'typing' }));
    } else if (idle && st.ended) {
      tail.push(
        h(D.f5, {
          key: 'ended',
          options: [P_MORE, P_HOME],
          onStop: null,
          onPick: (v) => {
            touched.current = true;
            if (v === P_HOME) return onHome?.();
            setMode('menu');
            return setSt((s) => ({ ...s, ended: false }));
          },
        }),
      );
    } else if (idle && left <= 0) {
      const canAd = st.bonus < MAX_ADS;
      tail.push(
        h(
          D.i5,
          { key: 'quota', face: canAd ? D.et.calm : D.tired },
          canAd
            ? h(Parts, { parts: [st.bonus ? `광고로 받은 질문도 다 썼어요.` : '오늘 무료 질문을 다 썼어요.', `아래 광고 버튼을 눌러 짧은 광고를 끝까지 보면 ${PER_AD}번 더 물어볼 수 있어요.`, `오늘은 광고로 ${MAX_ADS - st.bonus}번 더 받을 수 있어요.`, '광고를 안 봐도 오늘 쪽지는 그대로 볼 수 있어요.'] })
            : h(Parts, { parts: [`오늘 물어볼 수 있는 ${DAY_MAX}번을 다 썼어요.`, '오늘 질문은 여기까지예요.', `내일 새 쪽지를 열면 다시 ${FREE}번은 무료로 물어볼 수 있어요.`] }),
        ),
      );
      if (adFail && canAd) tail.push(h(D.i5, { key: 'adfail', face: D.et.careful }, '광고를 불러오지 못했어요. 한 번 더 눌러 주세요.'));
      tail.push(h(D.f5, { key: 'adpick', options: canAd ? [P_AD] : [], onPick: watchAd, onStop: stop }));
    } else if (idle && mode === 'input') {
      tail.push(h(AskBox, { key: 'ask', onSend: askAi, onCancel: () => setMode('menu') }));
    } else if (idle) {
      const topic = topics.find((t) => t.key === mode);
      const open = topic ? topic.qs.filter((q) => !st.asked.includes(q.id)) : [];
      let options;
      if (mode === 'ai') options = [...(st.next || []).slice(0, 2), P_OTHER];
      else if (topic && open.length) options = [...open.map((q) => q.label), ...(topic.key === 'me' && st.asked.includes('me.who') ? [P_SHARE] : []), P_OTHER];
      else options = topics.map((t) => t.label);
      if (st.used > 0) tail.push(h('p', { className: 'kc-left', key: 'left' }, '남은 질문 ', h('b', { className: 'num' }, left), '번'));
      const grid = !topic && mode !== 'ai';
      tail.push(
        h('div', { className: grid ? 'kkt-picks kkt-picks--grid' : 'kkt-picks kkt-picks--list', key: `wrap-${mode}-${st.asked.length}` }, h(D.f5, {
          key: `picks-${mode}-${st.asked.length}`,
          options,
          onStop: stop,
          onPick: (v) => {
            touched.current = true;
            if (v === P_ASK) return setMode('input');
            if (v === P_OTHER) return setMode('menu');
            if (v === P_SHARE) return share();
            if (mode === 'ai' && (st.next || []).includes(v)) return askAi(v);
            const t = topics.find((x) => x.label === v);
            if (t) return setMode(t.key);
            const q = topic?.qs.find((x) => x.label === v);
            if (q) return ask(q);
            // 모르는 버튼은 아무것도 하지 않는다(예전엔 AI 로 넘겼다 — 대화방은 AI 를 부르지 않는다)
            return undefined;
          },
        })),
      );
    }

    return h(
      D.Mn,
      null,
      h(
        'div',
        { className: 'kkt' },
        h(
          'div',
          { className: 'kkt-hero' },
          h('span', { className: 'kkt-hero__bird', key: heroFace }, h(D.vo, { src: FACES()[heroFace] ?? D.et.base, size: 72 })),
          h('div', { className: 'kkt-hero__text' }, h('h2', { className: 'h2' }, '까치랑 이야기'), h('p', { className: 'kkt-hero__sub' }, '내 사주로 계산한 것만 답해 드려요.')),
        ),
        h(Memory, { cx, mem, streak, st }),
        h(
          'section',
          { className: 'kc', 'aria-label': '까치랑 이야기', 'aria-live': 'polite' },
          st.log.slice(0, shown).map((it, i) =>
            it.m
              ? h(D.h5, { key: i, text: it.m })
              : h(
                  D.i5,
                  { key: i, face: it.f ? FACES()[it.f] ?? D.et.base : null },
                  h(Parts, { parts: it.k }),
                  it.ai ? h('span', { className: 'kc-s kc-hint' }, 'AI 답변') : null,
                ),
          ),
          tail,
          h('div', { ref: endRef, className: 'kc-end' }),
        ),
        h('p', { className: 'disclaimer' }, DISCLAIMER),
      ),
    );
  }

  // 홈 카드 — 방으로 가는 문이 아니라 쪽지로 보내는 안내다.
  // 오늘 쪽지를 아직 안 열었으면 잠겨 있고, 버튼은 쪽지 여는 길로 간다.
  // 쪽지를 연 날에만 방으로 들어가는 버튼이 된다.
  function HomeCard({ ready, noted, userName, dateKey, go, onStart }) {
    const open = !!ready && !!noted;
    const st = open ? load(talkKey(dateKey), null) : null;
    const left = leftOf(st);
    const line = open
      ? `오늘 쪽지를 열었어요. ${userName ? `${userName}님` : '내'} 사주로 더 궁금한 걸 까치한테 물어보세요.`
      : '오늘 쪽지를 열면 까치랑 더 이야기할 수 있어요. 타고난 성향부터 올해 운, 좋은 달까지 내 사주로 답해 드려요.';
    const sub = !open ? '까치랑 이야기는 오늘 쪽지를 연 뒤에 열려요.' : left > 0 ? `오늘 물어볼 수 있는 질문이 ${left}번 남았어요.` : '오늘은 짧은 광고를 보면 더 물어볼 수 있어요.';
    return h(
      'section',
      { className: open ? 'sec-card kkt-home' : 'sec-card kkt-home kkt-home--locked', id: 'home-talk', 'aria-label': '까치랑 이야기' },
      h('p', { className: 'cat4__head' }, '까치랑 이야기'),
      h('div', { className: 'kkt-home__row' }, h(D.vo, { src: open ? D.et.happy : D.et.base, size: 48, className: 'kkt-home__bird' }), h('p', { className: 'kkt-home__line' }, sents(line).map((x, i) => h('span', { className: 'sent', key: i }, x)))),
      h('button', { type: 'button', className: 'btn btn--weak kkt-home__cta', onClick: () => (open ? go() : onStart()) }, open ? '까치랑 더 이야기하기' : '오늘 쪽지 먼저 열기'),
      h('p', { className: 'kkt-home__sub' }, sub),
    );
  }

  // 쪽지 결과 화면 — 까치 첫 대화가 끝난 자리에 놓는다. 여기가 방의 정문이다.
  function ResultCard({ dateKey, go }) {
    const left = leftOf(load(talkKey(dateKey), null));
    return h(
      'section',
      { className: 'sec-card kkt-home kkt-home--result', id: 'result-talk', 'aria-label': '까치랑 더 이야기하기' },
      h('p', { className: 'cat4__head' }, '까치랑 더 이야기하기'),
      h(
        'div',
        { className: 'kkt-home__row' },
        h(D.vo, { src: D.et.happy, size: 48, className: 'kkt-home__bird' }),
        h('p', { className: 'kkt-home__line' }, sents('오늘 쪽지 말고도 궁금한 게 있나요? 타고난 성향, 지금 대운, 올해와 내년, 좋은 달까지 내 사주로 답해 드려요.').map((x, i) => h('span', { className: 'sent', key: i }, x))),
      ),
      h('button', { type: 'button', className: 'btn btn--primary kkt-home__cta', onClick: go }, '까치한테 더 물어보기'),
      h('p', { className: 'kkt-home__sub' }, left > 0 ? `오늘 물어볼 수 있는 질문이 ${left}번 남았어요.` : '오늘은 짧은 광고를 보면 더 물어볼 수 있어요.'),
    );
  }

  // 방은 사주가 있고 오늘 쪽지를 연 사람에게만 열린다.
  // 어떤 길로 들어왔든 여기서 한 번 더 막는다. 빈 화면 대신 돌아갈 길을 준다.
  function Screen(props) {
    const noBirth = !props.input || !props.pillars;
    if (noBirth || !props.draw) {
      return h(
        D.Mn,
        null,
        h(
          'div',
          { className: 'empty-state' },
          h('p', { className: 'empty-state__title' }, noBirth ? '생일을 먼저 넣어 주세요' : '오늘 쪽지를 먼저 열어 주세요'),
          h('p', { className: 'empty-state__desc' }, noBirth ? '까치는 내 사주를 보고 이야기해요.' : '까치랑 이야기는 오늘 쪽지를 연 뒤에 열려요.'),
          h('button', { type: 'button', className: 'btn btn--primary', onClick: props.onHome }, '처음으로'),
        ),
      );
    }
    return h(Talk, { ...props, key: props.dateKey });
  }

  // ── 쪽지 속 대화: 까치의 첫마디를 AI 가 매번 새로 쓴다 ─────────
  // 정해진 답(맞아/아니, 고른 계획, 어제 결과, 끝인사)은 같은 상황이면 늘 같은 말이었다.
  // 답을 통째로 AI 에게 다시 쓰게 했더니 쪽지의 구체적인 조언이 빠졌다(2026-11-29 실제 서버로 확인).
  // 그래서 사용자가 고른 말에 반응하는 첫마디 한 문장만 AI 가 그 사람 사주를 녹여 매번 새로 쓰고,
  // 조언 알맹이(점수·할 일)는 원래 문장 그대로 붙인다. 늦거나(7초) 이상한 답이면 원래 문장만 쓴다.
  // 한 번 정한 첫마디는 그날 저장해서 다시 그려도(새로고침 포함) 같다.
  // AI 비용: 하루 VARY_MAX 번까지(질문 답 5번과 따로). 서버도 기기당 하루 40번에서 끊는다.
  const VARY_MAX = 8;
  const VARY_WAIT = 7000;
  const VARY_TAG = '[까치 첫마디] ';
  const varyRun = new Map();
  const VARY_BOOT = Date.now();
  const hashOf = (s) => {
    let x = 0;
    for (let i = 0; i < s.length; i += 1) x = (x * 31 + s.charCodeAt(i)) | 0;
    return (x >>> 0).toString(36);
  };
  const flat = (s) => String(s).replace(/[\s ⁠]+/g, ' ').trim();
  // AI 가 쓴 첫마디: 첫 문장만 쓰고, 숫자·질문·조언·엉뚱한 말이 섞이면 버린다
  function firstLine(out, name = '') {
    const one = flat(out || '').split(/(?<=[.!])\s+/)[0] || '';
    if (one.length < 8 || one.length > 70) return '';
    // 원래 맞장구를 그대로 따라 쓴 말은 새 첫마디가 아니다
    if (/^(좋아요|역시 그렇군요|그렇군요|잘하셨어요|알겠어요|괜찮아요)[.!,]?$/.test(one)) return '';
    if (/\d|\?|[A-Za-z]{2,}|보세요|하세요|마세요|물어|어제 나눈|대화를|AI|인공지능|죄송|깨져|다시 적어/.test(one)) return '';
    // 이름은 '홍길동님'처럼 님을 붙여 부른다('길동이의' 같은 반말 호칭은 버린다)
    // (네 글자 이름은 뒤 두 글자로 본다. 이름 글자는 정규식 기호로 쓰이지 않게 막는다)
    const given = (name.length >= 3 ? name.slice(-2) : name).replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
    if (given && new RegExp(given + '(?![ \\u00a0]?님)').test(one)) return '';
    if (/[~…ㅋㅎ]|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(one)) return '';
    // 쪽지의 판단(좋은 날·약한 날, 하라·미루라)은 뒤에 붙는 원래 문장이 말한다. 첫마디가 따로 판단하면 버린다
    if (/좋은 날|나쁜 날|약한|강한|쉬어|미루|서두|도전|추천|기운이 (좋|나쁘)/.test(one)) return '';
    // 존댓말로 끝나야 한다("좋네." 같은 반말은 버린다)
    if (!/(요|니다|님)[.!]?$/.test(one)) return '';
    return /[.!]$/.test(one) ? one : one + '.';
  }
  // 원래 답 맨 앞의 짧은 맞장구("좋아요.", "역시 그렇군요.")는 AI 첫마디가 대신한다. 남는 게 없으면 원래 말 그대로
  const bodyOf = (text) => text.replace(/^(좋아요|역시 그렇군요|그렇군요|잘하셨어요|알겠어요|괜찮아요)(?=[.!,\s]|$)[.!,]?\s*/, '').trim() || text;
  // 이 말에 첫마디를 붙여도 되는가: AI 답(stagger 표시), 오류·광고·남은 횟수 안내는 그대로 둔다
  function canVary(v) {
    if (Array.isArray(v)) return false;
    if (v && typeof v === 'object' && v.props && 'stagger' in v.props) return false;
    const t = flat(textOf(v));
    return t.length >= 12 && !/못했어요|광고|남은 질문|무료 질문/.test(t);
  }
  function Vary({ orig, ctx }) {
    const text = flat(textOf(orig));
    const key = `vary:${ctx.dateKey}:${hashOf(text + '|' + (ctx.said ?? ''))}`;
    const [got, setGot] = React.useState(() => load(key, null));
    React.useEffect(() => {
      if (got != null) return undefined;
      let alive = true;
      const done = (v) => {
        save(key, v);
        if (alive) setGot(v);
      };
      let run = varyRun.get(key);
      if (!run) {
        const nKey = `vary:n:${ctx.dateKey}`;
        const n = load(nKey, 0);
        // 새로고침하면 지난 대화가 한꺼번에 다시 그려진다. 그때 그려진 말은 AI 를 부르지 않는다(한도를 한 번에 다 쓰지 않게)
        if (n >= VARY_MAX || Date.now() - VARY_BOOT < 1500) run = Promise.resolve('');
        else {
          save(nKey, n + 1);
          const q = `${VARY_TAG}사용자가 방금 "${ctx.said ?? ''}"라고 골랐어. 까치가 그 말에 반응하는 첫마디 한 문장만 존댓말로 써 줘. 15~40자, 따뜻하게, 사용자 사주를 살짝 녹여도 좋아. 점수·숫자·조언·질문은 쓰지 마. 반말 쓰지 말고 '요'로 끝내 줘. 이름을 부르면 '님'을 붙여. 그 한 문장만 써 줘.`;
          const c = `${ctx.info ?? ''}
까치가 이어서 할 말: ${bodyOf(text)}`;
          let call;
          try {
            call = D.t5(q, c, []);
          } catch {
            call = Promise.resolve(null);
          }
          run = Promise.race([call, new Promise((r) => setTimeout(() => r(null), VARY_WAIT))]).then((r) => firstLine(r && r.a, ctx.name ?? ''));
        }
        varyRun.set(key, run);
      }
      run.then(done, () => done(''));
      return () => {
        alive = false;
      };
    }, [key]);
    // 기다리는 동안은 말풍선 안에 '쓰는 중' 점 세 개
    if (got == null) return h('span', { className: 'kc-typing kk-vary-wait', 'aria-label': '까치가 쓰는 중' }, h('i'), h('i'), h('i'));
    if (!got) return orig;
    const body = bodyOf(text) || text;
    return h(
      React.Fragment,
      null,
      h('span', { className: 'kc-s kk-varied' }, got),
      sents(body).map((s, i) => h('span', { className: 'kc-s', key: i }, nw(s))),
    );
  }

  const api = { SCREEN, Screen, HomeCard, ResultCard, mood, faceOf, Vary, canVary, test: { firstLine, bodyOf, makeCx, topicsOf, answerOf, aiContext, greeting, FREE, PER_AD, MAX_ADS, DAY_MAX } };
  // 점검 스크립트(check-talk.mjs)가 답을 전수 검사할 때만 꺼내 쓴다. 평소에는 아무것도 밖에 내놓지 않는다.
  if (typeof window !== 'undefined' && window.__KK_TEST__) {
    window.__KK = api;
    window.__KKD = D;
  }
  return api;
})(b, { Mn, vo, et, tired: _b, i5, u5, h5, f5, Bl, ve, ut, wt, At, rl, Ac, vc, Ea, Uu, t5, lA, zs, Tl, Wl, gA, Cn });
