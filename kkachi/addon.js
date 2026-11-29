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

  const FREE = 3;
  const PER_AD = 3;
  const MAX_ADS = 4;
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
      out.push({ k: [['오늘은 뭐가 궁금해요?', `하루 ${FREE}번은 무료로 물어볼 수 있어요.`]] });
    } else {
      out.push({ f: 'happy', k: [[`${who}반가워요. 까치예요.`, dp ? `${cx.name ? `${cx.name}님` : '내'} 사주는 제가 기억하고 있어요. ${dp.name}, ${ieyo(dp.nick)}.` : '사주는 제가 기억하고 있어요.']] });
      out.push({ k: [['궁금한 주제를 고르거나 직접 써서 물어보세요.', `하루 ${FREE}번은 무료이고, 그다음엔 짧은 광고를 보면 ${PER_AD}번 더 물어볼 수 있어요.`]] });
    }
    return out.map((x) => ({ f: x.f, k: x.k[0] }));
  }

  // ── 그리기 ──────────────────────────────────────────────
  function Parts({ parts }) {
    return h(
      React.Fragment,
      null,
      parts.map((p, i) =>
        typeof p === 'string'
          ? sents(p).map((s, j) => h('span', { className: 'kc-s', key: `${i}-${j}` }, s))
          : h(
              'span',
              { className: 'kc-s kc-why', key: `${i}-k` },
              p.k ? h('b', { className: 'kc-k' }, p.k) : null,
              (p.v || []).map((s, j) => h('span', { className: 'kc-s', key: j }, s)),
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

  function Memory({ cx, mem, streak }) {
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
        push(q.label, [{ k: [FAIL] }], () => ({}));
        return;
      }
      D.At('kk_talk_q', { q: q.id });
      remember(q.label);
      push(
        q.label,
        bubbles.map((k, i) => ({ k, f: i === 0 ? q.face ?? 'base' : undefined })),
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
        setSt((s) => ({ ...s, log: [...s.log, { k: [FAIL] }] }));
        setShown((n) => n + 1);
        return;
      }
      D.At('kk_talk_ai', { ok: 1 });
      remember(text);
      setSt((s) => ({ ...s, used: s.used + 1, next: res.next || [], log: [...s.log, { k: [res.a], ai: true, f: 'base' }] }));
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
        setSt((s) => ({ ...s, bonus: s.bonus + 1 }));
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
          { key: 'quota', face: D.et.base },
          canAd
            ? h(Parts, { parts: ['오늘 무료 질문을 다 썼어요.', `짧은 광고를 끝까지 보면 ${PER_AD}번 더 물어볼 수 있어요.`, '광고를 안 봐도 오늘 쪽지는 그대로 볼 수 있어요.'] })
            : h(Parts, { parts: ['오늘 질문은 여기까지예요.', `내일 새 쪽지를 열면 다시 ${FREE}번은 무료로 물어볼 수 있어요.`] }),
        ),
      );
      if (adFail && canAd) tail.push(h(D.i5, { key: 'adfail', face: null }, '광고를 불러오지 못했어요. 한 번 더 눌러 주세요.'));
      tail.push(h(D.f5, { key: 'adpick', options: canAd ? [P_AD] : [], onPick: watchAd, onStop: stop }));
    } else if (idle && mode === 'input') {
      tail.push(h(AskBox, { key: 'ask', onSend: askAi, onCancel: () => setMode('menu') }));
    } else if (idle) {
      const topic = topics.find((t) => t.key === mode);
      const open = topic ? topic.qs.filter((q) => !st.asked.includes(q.id)) : [];
      let options;
      if (mode === 'ai') options = [...(st.next || []).slice(0, 2), P_OTHER, P_ASK];
      else if (topic && open.length) options = [...open.map((q) => q.label), ...(topic.key === 'me' && st.asked.includes('me.who') ? [P_SHARE] : []), P_OTHER, P_ASK];
      else options = [...topics.map((t) => t.label), P_ASK];
      if (st.used > 0) tail.push(h('p', { className: 'kc-left', key: 'left' }, '남은 질문 ', h('b', { className: 'num' }, left), '번'));
      tail.push(
        h(D.f5, {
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
            return askAi(v);
          },
        }),
      );
    }

    return h(
      D.Mn,
      null,
      h(
        'div',
        { className: 'kkt' },
        h('div', { className: 'kkt-hero' }, h('h2', { className: 'h2' }, '까치랑 이야기'), h('p', { className: 'kkt-hero__sub' }, '내 사주로 계산한 것만 답해 드려요.')),
        h(Memory, { cx, mem, streak }),
        h(
          'section',
          { className: 'kc', 'aria-label': '까치랑 이야기', 'aria-live': 'polite' },
          st.log.slice(0, shown).map((it, i) =>
            it.m
              ? h(D.h5, { key: i, text: it.m })
              : h(
                  D.i5,
                  { key: i, face: it.f ? D.et[it.f] ?? D.et.base : null },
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
      h('div', { className: 'kkt-home__row' }, h(D.vo, { src: D.et.base, size: 48, className: 'kkt-home__bird' }), h('p', { className: 'kkt-home__line' }, line)),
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
        h('p', { className: 'kkt-home__line' }, '오늘 쪽지 말고도 궁금한 게 있나요? 타고난 성향, 지금 대운, 올해와 내년, 좋은 달까지 내 사주로 답해 드려요.'),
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

  const api = { SCREEN, Screen, HomeCard, ResultCard, test: { makeCx, topicsOf, answerOf, aiContext, greeting, FREE, PER_AD, MAX_ADS } };
  // 점검 스크립트(check-talk.mjs)가 답을 전수 검사할 때만 꺼내 쓴다. 평소에는 아무것도 밖에 내놓지 않는다.
  if (typeof window !== 'undefined' && window.__KK_TEST__) {
    window.__KK = api;
    window.__KKD = D;
  }
  return api;
})(b, { Mn, vo, et, i5, u5, h5, f5, Bl, ve, ut, wt, At, rl, Ac, vc, Ea, Uu, t5, lA, zs, Tl, Wl, gA, Cn });
