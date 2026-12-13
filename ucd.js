/* UCD 校历 + 爱尔兰公共假日（bank holiday）。
 * 日历页用它标出教学周、复习周、考试、停课自习期、圣诞闭校和公共假日。没有任何外部依赖；
 * 只在更新日期时联网：用户在设置里点「立即更新」，或者发布到网上后每周自动问一次自己的网站（见后面的 update() 和 auto()）。
 *
 * 数据来源（2026-12-07 从官网核对）：
 *   学期日期  UCD Academic Council「Term Dates」，2025/26 – 2030/31 六个学年
 *             https://www.ucd.ie/students/keydates/  →  “2025 - 2031 Academic Calendars”
 *   圣诞闭校  UCD HR「Christmas Closure Dates」
 *             https://www.ucd.ie/hr/a-z/christmasclosuredates/
 *   公共假日  按爱尔兰法定规则逐年计算（不用每年更新），算出来的日期和校历脚注里列的一致
 * UCD 注明「All dates are subject to change」。
 *
 * 怎么保持最新：
 *   学期日期  官网 Key Dates 页面上嵌着一个学校自己维护的公开日历，有三条路把它取回来：
 *             · 发布到网上时：网站的 /api/ucd（_worker.js）代取，不用密钥；页面每周自己更新一次（auto()），
 *               设置里的「立即更新」也走这条路；
 *             · 本机打开时的「立即更新」：网页用用户填的 Google 日历 API 密钥直接取（update()），存在浏览器里；
 *             · update-ucd.ps1（计划任务每周跑，也可以双击 update-ucd.cmd）：取回来写成 ucd-live.js。
 *             这几份数据谁新用谁，live() 核对之后用它改写下面的 TERMS。都没有、断网、或者官网的写法
 *             认不出来，就照旧用内置的这张表。
 *   公共假日  按规则算，不用更新；更新时顺带对一遍，法律新增了假日会自动补上。
 *   圣诞闭校  官网没有可以自动读取的数据（只有网页，而且不让脚本访问），要手动改 CLOSURES。
 * 手动改的时候只动 TERMS 和 CLOSURES 两张表，照着官网表格一行一行对。
 */
(() => {
  'use strict';

  /* ================= 学期日期（每格是「开始/结束」，两头都算） ================= */
  // span 整个学期（只作记录）；orientation 迎新；teach 教学（春季被两周自习期分成两段）；
  // study 实践 / 自习期；revision 复习周；exams 考试
  const TERMS = {
    '2025/26': {
      autumn: { span: '2025-09-01/2026-01-18', orientation: '2025-09-01/2025-09-05', teach: ['2025-09-08/2025-11-28'], revision: '2025-11-29/2025-12-05', exams: '2025-12-06/2025-12-20' },
      spring: { span: '2026-01-19/2026-05-17', teach: ['2026-01-19/2026-03-06', '2026-03-23/2026-04-24'], study: '2026-03-09/2026-03-22', revision: '2026-04-25/2026-05-01', exams: '2026-05-02/2026-05-16' },
      summer: { span: '2026-05-18/2026-08-30', teach: ['2026-05-18/2026-08-07'], revision: '2026-08-08/2026-08-14', exams: '2026-08-15/2026-08-22' },
    },
    '2026/27': {
      autumn: { span: '2026-08-31/2027-01-17', orientation: '2026-08-31/2026-09-04', teach: ['2026-09-07/2026-11-27'], revision: '2026-11-28/2026-12-04', exams: '2026-12-05/2026-12-19' },
      spring: { span: '2027-01-18/2027-05-16', teach: ['2027-01-18/2027-03-05', '2027-03-22/2027-04-23'], study: '2027-03-08/2027-03-21', revision: '2027-04-24/2027-04-30', exams: '2027-05-01/2027-05-15' },
      summer: { span: '2027-05-17/2027-08-29', teach: ['2027-05-17/2027-08-06'], revision: '2027-08-07/2027-08-13', exams: '2027-08-14/2027-08-21' },
    },
    '2027/28': {
      autumn: { span: '2027-08-30/2028-01-16', orientation: '2027-08-30/2027-09-03', teach: ['2027-09-06/2027-11-26'], revision: '2027-11-27/2027-12-03', exams: '2027-12-04/2027-12-18' },
      spring: { span: '2028-01-17/2028-05-14', teach: ['2028-01-17/2028-03-03', '2028-03-20/2028-04-21'], study: '2028-03-06/2028-03-19', revision: '2028-04-22/2028-04-28', exams: '2028-04-29/2028-05-13' },
      summer: { span: '2028-05-15/2028-09-03', teach: ['2028-05-15/2028-08-04'], revision: '2028-08-05/2028-08-11', exams: '2028-08-12/2028-08-19' },
    },
    '2028/29': {
      autumn: { span: '2028-09-04/2029-01-21', orientation: '2028-09-04/2028-09-08', teach: ['2028-09-11/2028-12-01'], revision: '2028-12-02/2028-12-08', exams: '2028-12-09/2028-12-22' },
      spring: { span: '2029-01-22/2029-05-20', teach: ['2029-01-22/2029-03-09', '2029-03-26/2029-04-27'], study: '2029-03-12/2029-03-25', revision: '2029-04-28/2029-05-04', exams: '2029-05-05/2029-05-19' },
      summer: { span: '2029-05-21/2029-09-02', teach: ['2029-05-21/2029-08-10'], revision: '2029-08-11/2029-08-17', exams: '2029-08-18/2029-08-25' },
    },
    '2029/30': {
      autumn: { span: '2029-09-03/2030-01-20', orientation: '2029-09-03/2029-09-07', teach: ['2029-09-10/2029-11-30'], revision: '2029-12-01/2029-12-07', exams: '2029-12-08/2029-12-22' },
      spring: { span: '2030-01-21/2030-05-19', teach: ['2030-01-21/2030-03-08', '2030-03-25/2030-04-26'], study: '2030-03-11/2030-03-24', revision: '2030-04-27/2030-05-03', exams: '2030-05-04/2030-05-18' },
      summer: { span: '2030-05-20/2030-09-01', teach: ['2030-05-20/2030-08-09'], revision: '2030-08-10/2030-08-16', exams: '2030-08-17/2030-08-24' },
    },
    '2030/31': {
      autumn: { span: '2030-09-02/2031-01-19', orientation: '2030-09-02/2030-09-06', teach: ['2030-09-09/2030-11-29'], revision: '2030-11-30/2030-12-06', exams: '2030-12-07/2030-12-21' },
      spring: { span: '2031-01-20/2031-05-18', teach: ['2031-01-20/2031-03-07', '2031-03-24/2031-04-25'], study: '2031-03-10/2031-03-23', revision: '2031-04-26/2031-05-02', exams: '2031-05-03/2031-05-17' },
      // 官网只写到「September 2031」，没给具体的结束日期，这里先按 8 月底
      summer: { span: '2031-05-19/2031-08-31', teach: ['2031-05-19/2031-08-08'], revision: '2031-08-09/2031-08-15', exams: '2031-08-16/2031-08-23' },
    },
  };

  /* ================= 圣诞闭校 ================= */
  // 照官网原样写：[Closes（最后一个开放日）, Opens（重新开放的那天）]，中间的日子全校关闭
  const CLOSURES = [
    ['2025-12-23', '2026-01-02'],
    ['2026-12-23', '2027-01-04'],
    ['2027-12-23', '2028-01-04'],
    ['2028-12-22', '2029-01-02'],
  ];

  /* ================= 日期小工具（一律用 YYYY-MM-DD 字符串） ================= */
  const pad = n => String(n).padStart(2, '0');
  const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;                       // m：1–12
  const toUTC = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const add = (s, n) => new Date(toUTC(s) + n * 86400000).toISOString().slice(0, 10);
  const diff = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
  const dow = s => new Date(toUTC(s)).getUTCDay();                            // 0 = 周日

  /* ================= 把上面的表摊平成一串「阶段」 ================= */
  // terms 一开始就是上面那张表；官网日历同步来的日期（最后面的 live()）会改写其中对得上的学期
  const pristine = () => JSON.parse(JSON.stringify(TERMS));
  let terms = pristine();
  // PERIODS 的每一项：{ kind, from, to, tri, year, base }；teach / summer 的 base 是这一段之前已经上过几周课
  let PERIODS = [], BREAKS = [], FIRST = '', LAST = '';
  function rebuild() {
    PERIODS = [];
    for (const [year, tris] of Object.entries(terms)) {
      for (const [tri, T] of Object.entries(tris)) {
        const push = (kind, range, extra) => {
          if (!range) return;
          const [from, to] = range.split('/');
          PERIODS.push({ kind, from, to, tri, year, ...extra });
        };
        push('orientation', T.orientation);
        let base = 0;
        for (const block of T.teach) {
          const [from, to] = block.split('/');
          const weeks = Math.ceil((diff(from, to) + 1) / 7);
          push(tri === 'summer' ? 'summer' : 'teach', block, { base, weeks });
          base += weeks;
        }
        push('study', T.study);
        push('revision', T.revision);
        push('exams', T.exams);
      }
    }
    PERIODS.sort((a, b) => (a.from < b.from ? -1 : 1));

    // 两个阶段之间空出 5 天以上（考完试到下学期开课、暑期考完到迎新周），算「无教学」；
    // 空了一个半月以上只能是中间缺数据，不标
    BREAKS = [];
    for (let i = 1; i < PERIODS.length; i++) {
      const prev = PERIODS[i - 1], next = PERIODS[i], gap = diff(prev.to, next.from) - 1;
      if (gap >= 5 && gap <= 45) BREAKS.push({ kind: 'break', from: add(prev.to, 1), to: add(next.from, -1) });
    }
    FIRST = PERIODS[0].from;
    LAST = PERIODS.reduce((max, p) => (p.to > max ? p.to : max), FIRST);
  }
  rebuild();
  const CLOSED = CLOSURES.map(([closes, opens]) => ({ kind: 'closed', from: add(closes, 1), to: add(opens, -1) }));
  const has = (p, d) => d >= p.from && d <= p.to;

  /* ================= 爱尔兰公共假日（按规则计算，哪一年都能算） ================= */
  // 复活节星期日（公历，Meeus / Jones / Butcher 算法）
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return ymd(y, Math.floor(n / 31), (n % 31) + 1);
  }
  const firstMonday = (y, m) => { const s = ymd(y, m, 1); return add(s, (8 - dow(s)) % 7); };
  const lastMondayOfOctober = y => { const s = ymd(y, 10, 31); return add(s, -((dow(s) + 6) % 7)); };
  // St Brigid's Day：2 月第一个星期一；2 月 1 日正好是星期五时就放那天（2023 年起）
  const stBrigid = y => { const s = ymd(y, 2, 1); return dow(s) === 5 ? s : firstMonday(y, 2); };

  // type：'public' 法定公共假日；'ucd' 不是法定假日，但 UCD 全体教职工放假（Good Friday）
  const holidayCache = new Map();
  const extraHolidays = new Map();      // 年份 → 规则里没有、更新脚本从网上对出来的假日（见 live()）
  function ruleHolidays(y) {
    const e = easter(y);
    return [
      [ymd(y, 1, 1), "New Year's Day"],
      y >= 2023 ? [stBrigid(y), "St Brigid's Day"] : null,
      [ymd(y, 3, 17), "St Patrick's Day"],
      [add(e, -2), 'Good Friday', 'ucd'],
      [add(e, 1), 'Easter Monday'],
      [firstMonday(y, 5), 'May Bank Holiday'],
      [firstMonday(y, 6), 'June Bank Holiday'],
      [firstMonday(y, 8), 'August Bank Holiday'],
      [lastMondayOfOctober(y), 'October Bank Holiday'],
      [ymd(y, 12, 25), 'Christmas Day'],
      [ymd(y, 12, 26), "St Stephen's Day"],
    ].filter(Boolean).map(([date, name, type = 'public']) => ({ date, name, type }));
  }
  function holidaysOf(y) {
    if (holidayCache.has(y)) return holidayCache.get(y);
    const list = [...ruleHolidays(y), ...(extraHolidays.get(y) || [])].sort((a, b) => (a.date < b.date ? -1 : 1));
    holidayCache.set(y, list);
    return list;
  }
  const holidayOn = d => holidaysOf(+d.slice(0, 4)).find(h => h.date === d) || null;

  /* ================= 对外的接口 ================= */
  // 某一天处在哪个阶段：闭校优先，其次是校历上的阶段，都不是再看是不是两个学期之间的空档
  function periodOn(d) {
    const p = CLOSED.find(x => has(x, d)) || PERIODS.find(x => has(x, d)) || BREAKS.find(x => has(x, d));
    if (!p) return null;
    const out = { kind: p.kind, from: p.from, to: p.to };
    if (p.kind === 'teach' || p.kind === 'summer') out.week = p.base + Math.floor(diff(p.from, d) / 7) + 1;
    out.key = `${p.kind}|${p.from}|${out.week || ''}`;    // 同一个阶段（教学周则同一周）的日子 key 相同
    return out;
  }

  window.UCD = {
    link: 'https://www.ucd.ie/students/keydates/',
    get first() { return FIRST; },
    get last() { return LAST; },
    covers: d => d >= FIRST && d <= LAST,
    // 最近一次和官网日历同步的日期（YYYY-MM-DD）；没同步过是 ''
    get synced() { return synced; },
    // 同步的结果，调试用：{ applied: ['2026/27 spring', …], rejected: […], holidays: n }
    get liveInfo() { return liveInfo; },
    live,
    // 设置里的「立即更新」：联网取回最新日期，成功后返回 liveInfo，失败抛出带 code 的 Error。
    // needsKey 为 false 时不用密钥（update('')，由网站代取）；为 true 时要传用户填的 Google 日历 API 密钥
    update,
    get needsKey() { return !serverUrl(); },
    // 发布到网上的页面太久没更新时自己更新一次，见 auto()
    auto,
    getKey: () => read(KEY_STORE) || '',
    setKey: value => write(KEY_STORE, String(value || '').trim()),

    // { period: { kind, from, to, week?, key } | null, holiday: { date, name, type } | null }
    day: d => ({ period: d >= FIRST && d <= LAST ? periodOn(d) : null, holiday: holidayOn(d) }),

    // 一段日期里出现的所有阶段和假日，按开始日期排好：
    // { kind, from, to, a?, b? }（a–b 是这段教学的周次）或 { kind: 'hol', from, to, name, type }
    between(from, to) {
      const out = [];
      for (const p of [...PERIODS, ...BREAKS, ...CLOSED]) {
        if (p.to < from || p.from > to) continue;
        const item = { kind: p.kind, from: p.from, to: p.to };
        if (p.weeks) { item.a = p.base + 1; item.b = p.base + p.weeks; }
        out.push(item);
      }
      for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) {
        for (const h of holidaysOf(y)) {
          if (h.date >= from && h.date <= to) out.push({ kind: 'hol', from: h.date, to: h.date, name: h.name, type: h.type });
        }
      }
      return out.sort((a, b) => (a.from === b.from ? (a.to < b.to ? 1 : -1) : (a.from < b.from ? -1 : 1)));
    },

    holidaysOf,
  };

  /* ================= 官网日历同步（ucd-live.js，由 update-ucd.ps1 生成） ================= */
  // 官网 Key Dates 页面上嵌着一个学校自己维护的公开日历，日期一改它就跟着改。网页不能直接读它（浏览器的
  // 跨域限制），所以由 update-ucd.ps1 下载、挑出和学期有关的事件写成 ucd-live.js，再调用这里的 live()。
  // 事件标题是人手填的，每年写法都不太一样（Teaching term begins / Start of teaching term / Exams /
  // Spring Exam Session…），所以只按关键词认，认出来的日期还要过 mergeTerm() 里的那几条规律
  //（周一开课、周五停课、12 周左右、复习周紧跟停课、考试紧跟复习周）才用，过不了就保持内置的表不动。
  let synced = '', liveStamp = '', liveInfo = null;
  const isDate = s => typeof s === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s) && !Number.isNaN(toUTC(s)) && add(s, 0) === s;   // 13 月 45 日这种不算
  const NOISE = /timetable|results?\b|grade|release|registration|deadline|publish|\bfees?\b|board|script|viewing|appeal/i;
  function kindOf(title) {
    if (NOISE.test(title)) return null;
    if (/orientation/i.test(title)) return 'orientation';
    if (/fieldwork|study\s+period/i.test(title)) return /\bend\b/i.test(title) ? 'studyEnd' : 'study';
    if (/^\s*revision/i.test(title)) return 'revision';
    if (/teaching\s+terms?/i.test(title)) {
      if (/\bends?\b/i.test(title)) return 'teachEnd';
      return /begin|start|resume/i.test(title) ? 'teachStart' : 'teachSpan';
    }
    return /exam/i.test(title) ? 'exams' : null;
  }

  // 这类事件落在这个日期，属于哪个学年的哪个学期：[学年, 学期]；对不上返回 null
  const acad = y => `${y}/${String(y + 1).slice(2)}`;
  function slotOf(kind, d) {
    const y = +d.slice(0, 4), md = d.slice(5);
    const within = (a, b) => md >= a && md <= b;
    if (kind === 'orientation') return within('08-15', '09-30') ? [acad(y), 'autumn'] : null;
    if (kind === 'study' || kind === 'studyEnd') return within('02-15', '04-15') ? [acad(y - 1), 'spring'] : null;
    if (kind === 'teachStart' || kind === 'teachSpan') {
      if (within('08-20', '10-15')) return [acad(y), 'autumn'];
      if (within('01-05', '04-15')) return [acad(y - 1), 'spring'];
      if (within('05-05', '06-15')) return [acad(y - 1), 'summer'];
      return null;
    }
    // 停课、复习周、考试
    if (within('11-10', '12-31')) return [acad(y), 'autumn'];
    if (within('04-01', '05-31')) return [acad(y - 1), 'spring'];
    if (within('07-15', '08-31')) return [acad(y - 1), 'summer'];
    return null;
  }

  const days = r => diff(r[0], r[1]) + 1;
  const earliest = list => list.map(r => r[0]).sort()[0];
  const latest = list => list.map(r => r[1]).sort().pop();
  const onOrBefore = (d, wd) => add(d, -((dow(d) - wd + 7) % 7));     // 不晚于 d 的最近一个星期 wd
  const onOrAfter = (d, wd) => add(d, (wd - dow(d) + 7) % 7);         // 不早于 d 的最近一个星期 wd

  // 把官网日历里某个学期的事件 g，叠到内置的那一行 base（新学年没有）上，得出新的一行；过不了核对返回 null
  function mergeTerm(tri, g, base) {
    const cut = s => (s ? s.split('/') : null);
    const b = base || {};
    const blocks = (b.teach || []).map(cut);
    let start = blocks.length ? blocks[0][0] : null;
    let end = blocks.length ? blocks[blocks.length - 1][1] : null;
    let study = cut(b.study), revision = cut(b.revision), exams = cut(b.exams);

    // 开课：最早的那个「begins / starts」（春季 3 月那个是停课后复课，不算）；停课：最晚的那个「ends」
    const spans = g.teachSpan || [];
    const starts = [...(g.teachStart || []), ...spans].filter(r => tri !== 'spring' || r[0].slice(5) <= '02-20');
    if (starts.length) start = earliest(starts);
    const ends = [...(g.teachEnd || []), ...spans.filter(r => days(r) > 7)];
    if (ends.length) end = latest(ends);

    if (g.study) {
      study = [earliest(g.study), latest([...g.study, ...(g.studyEnd || [])])];
      study[1] = onOrAfter(study[1], 0);                              // 只写到星期五的，补到星期日
    }
    if (g.revision) revision = [earliest(g.revision), latest(g.revision)];
    // 考试：只要复习周（没有就看停课）之后的，挨着的几段连成一段
    if (g.exams) {
      const after = revision ? revision[0] : end;
      const list = g.exams.filter(r => !after || r[0] > after).sort((p, q) => (p[0] < q[0] ? -1 : 1));
      if (list.length) {
        exams = list[0].slice();
        for (const r of list) if (diff(exams[1], r[0]) <= 3 && r[1] > exams[1]) exams[1] = r[1];
      }
    }
    // 缺的那几样，能从别的推出来就推
    if (revision && exams && revision[0] === revision[1]) revision[1] = add(exams[0], -1);    // 只标了第一天
    if (!end && revision) end = onOrBefore(add(revision[0], -1), 5);
    if (!revision && end && exams) revision = [add(end, 1), add(exams[0], -1)];
    if (revision && end && diff(end, revision[0]) > 1 && diff(end, revision[0]) <= 3) revision[0] = add(end, 1);   // 写成周一开始的，补上周末
    if (!start || !end || !revision || !exams || (tri === 'spring' && !study)) return null;

    const teach = study
      ? [[start, onOrBefore(add(study[0], -1), 5)], [onOrAfter(add(study[1], 1), 1), end]]
      : [[start, end]];
    const weeks = teach.reduce((sum, r) => sum + Math.ceil(days(r) / 7), 0);
    const ok = dow(start) === 1 && dow(end) === 5 && teach.every(r => r[0] < r[1]) &&
      weeks >= 11 && weeks <= 13 &&
      (!study || (dow(study[0]) === 1 && days(study) >= 12 && days(study) <= 16)) &&
      diff(end, revision[0]) === 1 && days(revision) >= 5 && days(revision) <= 9 &&
      diff(revision[1], exams[0]) >= 1 && diff(revision[1], exams[0]) <= 3 &&
      days(exams) >= 5 && days(exams) <= 23;
    if (!ok) return null;

    const join = r => r.join('/');
    const row = { ...b, teach: teach.map(join) };
    if (study) row.study = join(study);
    row.revision = join(revision);
    row.exams = join(exams);
    if (!row.orientation && g.orientation) {
      const o = [earliest(g.orientation), latest(g.orientation)];
      if (o[1] < start && diff(o[1], start) <= 10 && days(o) <= 7) row.orientation = join(o);
    }
    return row;
  }

  // data：{ fetched: 'YYYY-MM-DD', events: [[from, to, 标题], …], holidays: [[date, 名字], …] }
  // 这些都来自网上，所以每一项都先验格式；标题只拿来按关键词认，不会显示到页面上
  function live(data) {
    if (!data || typeof data !== 'object') return;
    // 「立即更新」取回来的和 ucd-live.js 里的是两份数据，谁新用谁；每次都从内置的表重新叠
    const stamp = typeof data.stamp === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}$/.test(data.stamp) && isDate(data.stamp.slice(0, 10))
      ? data.stamp
      : (isDate(data.fetched) ? data.fetched : '');
    if (stamp < liveStamp) return;
    liveStamp = stamp;
    terms = pristine();
    const got = new Map();
    for (const ev of Array.isArray(data.events) ? data.events : []) {
      if (!Array.isArray(ev) || !isDate(ev[0]) || !isDate(ev[1]) || ev[1] < ev[0] || typeof ev[2] !== 'string') continue;
      const kind = kindOf(ev[2]);
      const slot = kind && slotOf(kind, ev[0]);
      if (!slot) continue;
      const id = slot.join(' ');
      if (!got.has(id)) got.set(id, { year: slot[0], tri: slot[1] });
      const g = got.get(id);
      (g[kind] || (g[kind] = [])).push([ev[0], ev[1]]);
    }

    const applied = [], rejected = [];
    for (const [id, g] of got) {
      const base = terms[g.year] && terms[g.year][g.tri];
      const row = mergeTerm(g.tri, g, base);
      if (!row) { rejected.push(id); continue; }
      if (base && JSON.stringify(row) === JSON.stringify(base)) continue;      // 和内置的一样，不用动
      (terms[g.year] || (terms[g.year] = {}))[g.tri] = row;
      applied.push(id);
    }
    rebuild();

    // 公共假日：规则已经算出来的那些不动，只补上规则里没有的（法律新增的、某一年临时加的）
    extraHolidays.clear();
    let added = 0;
    for (const h of Array.isArray(data.holidays) ? data.holidays : []) {
      if (!Array.isArray(h) || !isDate(h[0]) || typeof h[1] !== 'string' || !h[1].trim()) continue;
      const y = +h[0].slice(0, 4);
      if (ruleHolidays(y).some(x => x.date === h[0])) continue;
      if (!extraHolidays.has(y)) extraHolidays.set(y, []);
      if (extraHolidays.get(y).some(x => x.date === h[0])) continue;
      extraHolidays.get(y).push({ date: h[0], name: h[1].trim().slice(0, 60), type: 'public' });
      added++;
    }
    holidayCache.clear();

    synced = stamp.slice(0, 10);
    liveInfo = { applied, rejected, holidays: added };
  }

  /* ================= 设置里的「立即更新」，和发布到网上后的自动更新 ================= */
  // 网页读不了官网日历的订阅源（浏览器的跨域限制），所以有两条路：
  //   · 网站这边代取：发布到网上、和 _worker.js 放在一起时，问 /api/ucd 就行。公开数据，不用密钥，访客什么都
  //     不用填，请求里也不带任何和用户有关的东西；太久没更新时页面会自己悄悄更新一次（auto()）。
  //   · 用户自己的 Google 日历 API 密钥：本机打开（没有服务器可问）、或者网站那边没有 /api/ucd 时用。Google
  //     日历的接口允许网页读公开日历，只是要带密钥。密钥由用户自己在 Google Cloud 申请（免费），填在设置里，
  //     只存在这个浏览器的 localStorage，除了 googleapis.com 不会发到别处，也不进备份文件。
  // 取回来的数据和 update-ucd.ps1 写的是同一种格式，同样存在 localStorage，下次打开页面直接用。
  const CALENDAR = 'ucd.ie_u67l34eds02jahsfir3ngknju0@group.calendar.google.com';     // 官网 Key Dates 页面上嵌的那个日历
  const EVENTS_API = 'https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(CALENDAR) + '/events';
  const HOLIDAYS_API = 'https://date.nager.at/api/v3/PublicHolidays/';
  const DATA_STORE = 'cs-claim-tool:ucd-live', KEY_STORE = 'cs-claim-tool:ucd-key';
  const WANTED = /teach|revision|exam|study|fieldwork|orientation/i;                  // 只留和学期有关的事件

  function read(name) { try { return localStorage.getItem(name); } catch { return null; } }
  function write(name, value) {
    try { if (value) localStorage.setItem(name, value); else localStorage.removeItem(name); } catch { /* 存不了就算了 */ }
  }

  // 失败时抛出的 Error 带 code：'key' 密钥不对或者没启用 Calendar API；'net' 断网或其他问题；
  // 'none' 这个网站没有代取服务（之后 needsKey 变成 true，改用密钥）
  const failure = code => Object.assign(new Error('UCD update failed: ' + code), { code });
  async function getJSON(url, headers) {
    let res;
    try { res = await fetch(url, { headers, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' }); }
    catch { throw failure('net'); }
    if ([400, 401, 403].includes(res.status)) throw failure('key');
    if (!res.ok) throw failure('net');
    try { return await res.json(); } catch { throw failure('net'); }
  }

  // 代取服务的地址：和云同步在同一个地方（sync-config.js 里的 endpoint 是 …/api/sync，校历是它旁边的 …/api/ucd）。
  // 本机打开（双击 index.html，或本机的预览服务）而且没有填完整地址时，没有服务器可问，返回 ''。
  const IS_LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  let serverGone = false;            // 问过了，那边没有 /api/ucd（比如网站放在只有静态文件的地方）
  function serverUrl() {
    if (serverGone) return '';
    try {
      const sync = window.CLAIM_SYNC && typeof window.CLAIM_SYNC.endpoint === 'string' ? window.CLAIM_SYNC.endpoint : '';
      const url = new URL('ucd', new URL(sync || '/api/sync', location.href));
      if (!/^https?:$/.test(url.protocol)) return '';
      if (IS_LOCAL && url.origin === location.origin) return '';
      return url.href;
    } catch { return ''; }
  }

  // 向代取服务要数据：{ events, holidays }。不带密钥、不带 cookie、不带来源页
  async function fromServer(url) {
    let res;
    try { res = await fetch(url, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' }); }
    catch { throw failure('net'); }
    let body = null;
    try { body = await res.json(); } catch { /* 回来的不是 JSON，下面处理 */ }
    if (!res.ok || !body || !Array.isArray(body.events)) {
      // 404 / 405，或者回来的根本不是这个接口的数据（静态网站常把不认识的地址都回成首页）：那边没有代取服务
      if (res.ok || res.status === 404 || res.status === 405) { serverGone = true; throw failure('none'); }
      throw failure('net');
    }
    const strings = n => x => Array.isArray(x) && x.length === n && x.every(s => typeof s === 'string');
    return {
      events: body.events.filter(strings(3)).slice(0, 500).map(e => [e[0], e[1], e[2].slice(0, 120)]),
      holidays: Array.isArray(body.holidays) ? body.holidays.filter(strings(2)).slice(0, 100) : null,
    };
  }

  // key 为空：问代取服务；有 key：用它直接问 Google
  // 现在几点：按设置里选的时区（app.js 的 ClaimApp.now），app.js 还没加载时用这台设备的时间
  const nowHere = () => (window.ClaimApp && window.ClaimApp.now ? window.ClaimApp.now() : new Date());

  async function update(key) {
    key = String(key || '').trim();
    const server = key ? '' : serverUrl();
    if (!key && !server) throw failure('key');
    const now = nowHere();
    const today = ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const stamp = today + 'T' + [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join(':');
    if (server) {
      const got = await fromServer(server);
      if (!got.events.length) throw failure('net');
      const data = { fetched: today, stamp, events: got.events };
      if (got.holidays) data.holidays = got.holidays;
      write(DATA_STORE, JSON.stringify(data));
      live(data);
      return liveInfo;
    }
    const firstYear = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;   // 当前学年从 8 月 1 日算起

    const events = [];
    let pageToken = '';
    for (let page = 0; page < 5; page++) {
      const query = new URLSearchParams({
        timeMin: firstYear + '-08-01T00:00:00Z', singleEvents: 'true', maxResults: '2500',
        fields: 'items(summary,status,start,end),nextPageToken',
      });
      if (pageToken) query.set('pageToken', pageToken);
      const body = await getJSON(EVENTS_API + '?' + query, { 'X-Goog-Api-Key': key });   // 密钥放在请求头里，不进网址
      for (const it of Array.isArray(body.items) ? body.items : []) {
        if (!it || it.status === 'cancelled' || typeof it.summary !== 'string' || !WANTED.test(it.summary)) continue;
        const start = it.start || {}, end = it.end || {};
        const from = String(start.date || start.dateTime || '').slice(0, 10);
        let to = String(end.date || end.dateTime || '').slice(0, 10);
        if (!isDate(from)) continue;
        if (!isDate(to)) to = from;
        else if (start.date && end.date) to = add(to, -1);               // 全天事件写的结束日是「次日」
        if (to < from) to = from;
        events.push([from, to, it.summary.trim().slice(0, 120)]);
      }
      pageToken = typeof body.nextPageToken === 'string' ? body.nextPageToken : '';
      if (!pageToken) break;
    }
    if (!events.length) throw failure('net');

    // 公共假日顺带对一遍；对不上（接口连不上、变了）就不带，页面照样按规则算
    let holidays = [];
    try {
      for (let y = now.getFullYear(); y <= now.getFullYear() + 2; y++) {
        const list = await getJSON(HOLIDAYS_API + y + '/IE');
        for (const h of Array.isArray(list) ? list : []) {
          if (h && h.global && Array.isArray(h.types) && h.types.includes('Public') && typeof h.name === 'string') holidays.push([h.date, h.name]);
        }
      }
    } catch { holidays = null; }

    const data = { fetched: today, stamp, events };
    if (holidays) data.holidays = holidays;
    write(DATA_STORE, JSON.stringify(data));
    live(data);
    return liveInfo;
  }

  // 发布到网上的页面：超过 AUTO_DAYS 天没更新过，就悄悄更新一次，访客不用去设置里点。
  // 本机打开时什么也不做（那边有计划任务和「立即更新」）。失败了不提示，一天最多试一次。
  // 返回 Promise<是否更新了>，更新了的话调用方重画一下页面。
  const AUTO_DAYS = 7, TRIED_STORE = 'cs-claim-tool:ucd-tried';
  async function auto() {
    if (!serverUrl()) return false;
    const now = nowHere();
    const today = ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
    if (synced && diff(synced, today) < AUTO_DAYS) return false;
    if (read(TRIED_STORE) === today) return false;
    write(TRIED_STORE, today);
    try { await update(''); return true; } catch { return false; }
  }

  // 上一次「立即更新」取回来的数据
  try {
    const saved = JSON.parse(read(DATA_STORE) || 'null');
    if (saved) live(saved);
  } catch { /* 存坏了就当没有 */ }

  /* ================= 界面文字（并进 i18n 的词典，键名都以 ucd. 开头） ================= */
  // 假日名称用官方英文名，不翻译（和 Invigilation / Demonstration / Correction 一样）
  const KEYS = [
    'card',          // 侧栏卡片标题
    'teachWeek',     // 教学第 n 周
    'teaching',      // 一整段教学（第 a–b 周）
    'summerWeek',    // 夏季学期第 n 周
    'summer',        // 夏季学期（第 a–b 周）
    'orientation', 'study', 'revision', 'exams',
    'break',         // 两个学期之间：无教学
    'closed',        // UCD 闭校
    'bankHoliday',   // 公共假日
    'source', 'noData',
    'setting', 'settingDesc',
    'updated',       // 卡片底部：最近一次和官网同步的日期
    // 设置里的「立即更新」
    'updateNow', 'updating', 'updateDone',
    'keyLabel', 'keyHint', 'keyHow',
    'errKey',        // Google 不认这个密钥
    'errNet',        // 断网或其他原因没更新成
  ];
  const TEXT = {
    'zh-CN': ['UCD 校历', '教学第 {n} 周', '教学周（第 {a}–{b} 周）', '夏季学期第 {n} 周', '夏季学期（第 {a}–{b} 周）', '迎新周', '实践 / 自习期（停课）', '复习周', '考试', '无教学', 'UCD 闭校', '公共假日', '来源：UCD 官方校历，日期可能调整。', '这段时间没有 UCD 校历数据。', 'UCD 校历', '在日历里显示教学周、考试、假期和爱尔兰公共假日。', '更新于 {date}', '立即更新', '正在更新…', '已按官网日历更新。', 'Google 日历 API 密钥', '「立即更新」需要一个免费的 Google Cloud API 密钥，并且要启用 Google Calendar API。密钥只保存在这个浏览器里。', '怎么获取密钥', 'Google 没有接受这个密钥。请检查密钥是否正确，以及是否已启用 Google Calendar API。', '更新没有成功。请检查网络后再试一次。'],
    'zh-TW': ['UCD 校曆', '教學第 {n} 週', '教學週（第 {a}–{b} 週）', '夏季學期第 {n} 週', '夏季學期（第 {a}–{b} 週）', '新生週', '實習 / 自習期（停課）', '複習週', '考試', '無教學', 'UCD 關閉', '國定假日', '來源：UCD 官方校曆，日期可能調整。', '這段時間沒有 UCD 校曆資料。', 'UCD 校曆', '在日曆中顯示教學週、考試、假期和愛爾蘭國定假日。', '更新於 {date}', '立即更新', '正在更新…', '已依官網行事曆更新。', 'Google 日曆 API 金鑰', '「立即更新」需要一組免費的 Google Cloud API 金鑰，並且要啟用 Google Calendar API。金鑰只會儲存在這個瀏覽器裡。', '如何取得金鑰', 'Google 沒有接受這組金鑰。請檢查金鑰是否正確，以及是否已啟用 Google Calendar API。', '更新沒有成功。請檢查網路後再試一次。'],
    en: ['UCD calendar', 'Teaching week {n}', 'Teaching, weeks {a}–{b}', 'Summer trimester · week {n}', 'Summer trimester, weeks {a}–{b}', 'Orientation', 'Fieldwork / study period', 'Revision week', 'Exams', 'No teaching', 'UCD closed', 'Bank holiday', 'Source: UCD term dates. Dates may change.', 'No UCD calendar data for these dates.', 'UCD academic calendar', 'Show teaching weeks, exams, breaks and Irish bank holidays in the calendar.', 'Updated {date}', 'Update now', 'Updating…', 'Updated from the UCD calendar.', 'Google Calendar API key', 'Update now needs a free Google Cloud API key with the Google Calendar API enabled. The key stays in this browser.', 'How to get a key', 'Google did not accept this key. Check the key and that the Google Calendar API is enabled for it.', 'The update did not go through. Check your internet connection and try again.'],
    ja: ['UCD 学年暦', '授業 第{n}週', '授業（第{a}〜{b}週）', '夏学期 第{n}週', '夏学期（第{a}〜{b}週）', 'オリエンテーション', 'フィールドワーク／自習期間', '復習週間', '試験', '授業なし', 'UCD 休業', '祝日', '出典：UCD の学年暦。日程は変更されることがあります。', 'この期間の UCD 学年暦データはありません。', 'UCD 学年暦', '授業週・試験・休暇とアイルランドの祝日をカレンダーに表示します。', '{date} 更新', '今すぐ更新', '更新中…', 'UCD のカレンダーから更新しました。', 'Google カレンダー API キー', '「今すぐ更新」には、Google Calendar API を有効にした無料の Google Cloud API キーが必要です。キーはこのブラウザーにのみ保存されます。', 'キーの取得方法', 'Google がこのキーを受け付けませんでした。キーが正しいか、Google Calendar API が有効になっているか確認してください。', '更新できませんでした。インターネット接続を確認して、もう一度お試しください。'],
    ko: ['UCD 학사일정', '수업 {n}주차', '수업 ({a}–{b}주차)', '여름 학기 {n}주차', '여름 학기 ({a}–{b}주차)', '오리엔테이션', '현장학습 / 자율학습 기간', '복습 주간', '시험', '수업 없음', 'UCD 휴무', '공휴일', '출처: UCD 학사일정. 날짜는 변경될 수 있습니다.', '이 기간의 UCD 학사일정 데이터가 없습니다.', 'UCD 학사일정', '수업 주차, 시험, 방학과 아일랜드 공휴일을 달력에 표시합니다.', '{date} 업데이트', '지금 업데이트', '업데이트 중…', 'UCD 캘린더에서 업데이트했습니다.', 'Google 캘린더 API 키', '“지금 업데이트”에는 Google Calendar API가 사용 설정된 무료 Google Cloud API 키가 필요합니다. 키는 이 브라우저에만 저장됩니다.', '키 발급 방법', 'Google이 이 키를 받아들이지 않았습니다. 키가 올바른지, Google Calendar API가 사용 설정되어 있는지 확인하세요.', '업데이트하지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요.'],
    fr: ['Calendrier UCD', 'Semaine de cours {n}', 'Cours, semaines {a}–{b}', 'Trimestre d’été · semaine {n}', 'Trimestre d’été, semaines {a}–{b}', 'Orientation', 'Période de terrain / d’étude', 'Semaine de révision', 'Examens', 'Pas de cours', 'UCD fermé', 'Jour férié', 'Source : calendrier universitaire de l’UCD. Les dates peuvent changer.', 'Pas de données du calendrier UCD pour ces dates.', 'Calendrier universitaire UCD', 'Afficher dans le calendrier les semaines de cours, les examens, les pauses et les jours fériés irlandais.', 'Mis à jour le {date}', 'Mettre à jour', 'Mise à jour…', 'Mis à jour à partir du calendrier de l’UCD.', 'Clé API Google Agenda', '« Mettre à jour » nécessite une clé API Google Cloud gratuite avec l’API Google Calendar activée. La clé reste dans ce navigateur.', 'Comment obtenir une clé', 'Google n’a pas accepté cette clé. Vérifiez la clé et que l’API Google Calendar est bien activée.', 'La mise à jour n’a pas abouti. Vérifiez votre connexion Internet et réessayez.'],
    de: ['UCD-Kalender', 'Vorlesungswoche {n}', 'Vorlesungen, Woche {a}–{b}', 'Sommertrimester · Woche {n}', 'Sommertrimester, Woche {a}–{b}', 'Orientierung', 'Exkursions- / Lernphase', 'Wiederholungswoche', 'Prüfungen', 'Vorlesungsfrei', 'UCD geschlossen', 'Feiertag', 'Quelle: Semestertermine der UCD. Termine können sich ändern.', 'Für diese Tage liegen keine UCD-Kalenderdaten vor.', 'Akademischer Kalender der UCD', 'Vorlesungswochen, Prüfungen, Pausen und irische Feiertage im Kalender anzeigen.', 'Aktualisiert am {date}', 'Jetzt aktualisieren', 'Wird aktualisiert…', 'Aus dem UCD-Kalender aktualisiert.', 'Google-Kalender-API-Schlüssel', '„Jetzt aktualisieren“ benötigt einen kostenlosen Google-Cloud-API-Schlüssel mit aktivierter Google Calendar API. Der Schlüssel bleibt in diesem Browser.', 'So erhalten Sie einen Schlüssel', 'Google hat diesen Schlüssel nicht akzeptiert. Prüfen Sie den Schlüssel und ob die Google Calendar API aktiviert ist.', 'Die Aktualisierung hat nicht geklappt. Prüfen Sie die Internetverbindung und versuchen Sie es erneut.'],
    es: ['Calendario UCD', 'Semana lectiva {n}', 'Clases, semanas {a}–{b}', 'Trimestre de verano · semana {n}', 'Trimestre de verano, semanas {a}–{b}', 'Orientación', 'Periodo de prácticas / estudio', 'Semana de repaso', 'Exámenes', 'Sin clases', 'UCD cerrada', 'Festivo', 'Fuente: calendario académico de UCD. Las fechas pueden cambiar.', 'No hay datos del calendario de UCD para estas fechas.', 'Calendario académico de UCD', 'Mostrar en el calendario las semanas lectivas, los exámenes, los descansos y los festivos de Irlanda.', 'Actualizado el {date}', 'Actualizar ahora', 'Actualizando…', 'Actualizado desde el calendario de UCD.', 'Clave de API de Google Calendar', '«Actualizar ahora» necesita una clave de API gratuita de Google Cloud con la API de Google Calendar habilitada. La clave se queda en este navegador.', 'Cómo obtener una clave', 'Google no aceptó esta clave. Comprueba la clave y que la API de Google Calendar esté habilitada.', 'No se pudo actualizar. Comprueba tu conexión a Internet e inténtalo de nuevo.'],
    vi: ['Lịch UCD', 'Tuần học {n}', 'Giảng dạy, tuần {a}–{b}', 'Học kỳ hè · tuần {n}', 'Học kỳ hè, tuần {a}–{b}', 'Tuần định hướng', 'Giai đoạn thực địa / tự học', 'Tuần ôn tập', 'Thi', 'Không có lớp', 'UCD đóng cửa', 'Ngày lễ', 'Nguồn: lịch học kỳ của UCD. Ngày có thể thay đổi.', 'Không có dữ liệu lịch UCD cho những ngày này.', 'Lịch học của UCD', 'Hiển thị tuần học, kỳ thi, kỳ nghỉ và ngày lễ của Ireland trên lịch.', 'Cập nhật {date}', 'Cập nhật ngay', 'Đang cập nhật…', 'Đã cập nhật từ lịch của UCD.', 'Khóa API Google Calendar', '“Cập nhật ngay” cần một khóa API Google Cloud miễn phí đã bật Google Calendar API. Khóa chỉ được lưu trong trình duyệt này.', 'Cách lấy khóa', 'Google không chấp nhận khóa này. Hãy kiểm tra khóa và việc đã bật Google Calendar API hay chưa.', 'Cập nhật không thành công. Hãy kiểm tra kết nối Internet rồi thử lại.'],
    th: ['ปฏิทิน UCD', 'สัปดาห์เรียนที่ {n}', 'การเรียนการสอน สัปดาห์ที่ {a}–{b}', 'ภาคฤดูร้อน · สัปดาห์ที่ {n}', 'ภาคฤดูร้อน สัปดาห์ที่ {a}–{b}', 'ปฐมนิเทศ', 'ช่วงภาคสนาม / ศึกษาด้วยตนเอง', 'สัปดาห์ทบทวน', 'สอบ', 'ไม่มีการเรียนการสอน', 'UCD ปิดทำการ', 'วันหยุดราชการ', 'ที่มา: กำหนดการภาคเรียนของ UCD วันที่อาจเปลี่ยนแปลงได้', 'ไม่มีข้อมูลปฏิทิน UCD สำหรับช่วงวันที่นี้', 'ปฏิทินการศึกษา UCD', 'แสดงสัปดาห์เรียน การสอบ ช่วงพัก และวันหยุดราชการของไอร์แลนด์ในปฏิทิน', 'อัปเดตเมื่อ {date}', 'อัปเดตตอนนี้', 'กำลังอัปเดต…', 'อัปเดตจากปฏิทินของ UCD แล้ว', 'คีย์ API ของ Google Calendar', '“อัปเดตตอนนี้” ต้องใช้คีย์ API ของ Google Cloud (ฟรี) ที่เปิดใช้ Google Calendar API แล้ว คีย์จะเก็บไว้ในเบราว์เซอร์นี้เท่านั้น', 'วิธีขอคีย์', 'Google ไม่ยอมรับคีย์นี้ โปรดตรวจสอบคีย์และตรวจว่าเปิดใช้ Google Calendar API แล้ว', 'อัปเดตไม่สำเร็จ โปรดตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง'],
    id: ['Kalender UCD', 'Minggu kuliah {n}', 'Perkuliahan, minggu {a}–{b}', 'Trimester musim panas · minggu {n}', 'Trimester musim panas, minggu {a}–{b}', 'Orientasi', 'Masa kerja lapangan / belajar mandiri', 'Minggu tenang', 'Ujian', 'Tidak ada kuliah', 'UCD tutup', 'Hari libur nasional', 'Sumber: kalender akademik UCD. Tanggal dapat berubah.', 'Tidak ada data kalender UCD untuk tanggal ini.', 'Kalender akademik UCD', 'Tampilkan minggu kuliah, ujian, jeda, dan hari libur nasional Irlandia di kalender.', 'Diperbarui {date}', 'Perbarui sekarang', 'Memperbarui…', 'Diperbarui dari kalender UCD.', 'Kunci API Google Calendar', '“Perbarui sekarang” memerlukan kunci API Google Cloud gratis dengan Google Calendar API yang diaktifkan. Kunci hanya disimpan di browser ini.', 'Cara mendapatkan kunci', 'Google tidak menerima kunci ini. Periksa kuncinya dan pastikan Google Calendar API sudah diaktifkan.', 'Pembaruan tidak berhasil. Periksa koneksi internet Anda lalu coba lagi.'],
    ms: ['Kalendar UCD', 'Minggu kuliah {n}', 'Pengajaran, minggu {a}–{b}', 'Trimester musim panas · minggu {n}', 'Trimester musim panas, minggu {a}–{b}', 'Orientasi', 'Tempoh kerja lapangan / belajar sendiri', 'Minggu ulang kaji', 'Peperiksaan', 'Tiada kuliah', 'UCD ditutup', 'Cuti umum', 'Sumber: kalendar akademik UCD. Tarikh mungkin berubah.', 'Tiada data kalendar UCD untuk tarikh ini.', 'Kalendar akademik UCD', 'Paparkan minggu kuliah, peperiksaan, cuti dan cuti umum Ireland dalam kalendar.', 'Dikemas kini {date}', 'Kemas kini sekarang', 'Mengemas kini…', 'Dikemas kini daripada kalendar UCD.', 'Kunci API Google Calendar', '“Kemas kini sekarang” memerlukan kunci API Google Cloud percuma dengan Google Calendar API didayakan. Kunci hanya disimpan dalam pelayar ini.', 'Cara mendapatkan kunci', 'Google tidak menerima kunci ini. Semak kunci dan pastikan Google Calendar API telah didayakan.', 'Kemas kini tidak berjaya. Semak sambungan Internet anda dan cuba lagi.'],
    fil: ['Kalendaryo ng UCD', 'Linggo ng klase {n}', 'Klase, linggo {a}–{b}', 'Summer trimester · linggo {n}', 'Summer trimester, linggo {a}–{b}', 'Oryentasyon', 'Panahon ng fieldwork / pag-aaral', 'Linggo ng pagrerepaso', 'Mga pagsusulit', 'Walang klase', 'Sarado ang UCD', 'Pista opisyal', 'Pinagmulan: mga petsa ng termino ng UCD. Maaaring magbago ang mga petsa.', 'Walang datos ng kalendaryo ng UCD para sa mga petsang ito.', 'Akademikong kalendaryo ng UCD', 'Ipakita sa kalendaryo ang mga linggo ng klase, pagsusulit, bakasyon at mga pista opisyal ng Ireland.', 'Na-update noong {date}', 'I-update ngayon', 'Ina-update…', 'Na-update mula sa kalendaryo ng UCD.', 'Google Calendar API key', 'Kailangan ng “I-update ngayon” ng libreng Google Cloud API key na naka-enable ang Google Calendar API. Sa browser na ito lang nakatago ang key.', 'Paano kumuha ng key', 'Hindi tinanggap ng Google ang key na ito. Suriin ang key at kung naka-enable ang Google Calendar API.', 'Hindi natuloy ang update. Suriin ang koneksyon sa internet at subukan muli.'],
    hi: ['UCD कैलेंडर', 'शिक्षण सप्ताह {n}', 'शिक्षण, सप्ताह {a}–{b}', 'ग्रीष्म त्रैमासिक · सप्ताह {n}', 'ग्रीष्म त्रैमासिक, सप्ताह {a}–{b}', 'ओरिएंटेशन', 'फ़ील्डवर्क / अध्ययन अवधि', 'पुनरावृत्ति सप्ताह', 'परीक्षाएँ', 'कोई कक्षा नहीं', 'UCD बंद', 'सार्वजनिक अवकाश', 'स्रोत: UCD की सत्र तिथियाँ। तिथियाँ बदल सकती हैं।', 'इन तिथियों के लिए UCD कैलेंडर का डेटा नहीं है।', 'UCD शैक्षणिक कैलेंडर', 'कैलेंडर में शिक्षण सप्ताह, परीक्षाएँ, अवकाश और आयरलैंड के सार्वजनिक अवकाश दिखाएँ।', '{date} को अपडेट किया गया', 'अभी अपडेट करें', 'अपडेट हो रहा है…', 'UCD कैलेंडर से अपडेट किया गया।', 'Google Calendar API कुंजी', '“अभी अपडेट करें” के लिए Google Cloud की एक मुफ़्त API कुंजी चाहिए, जिसमें Google Calendar API चालू हो। कुंजी केवल इसी ब्राउज़र में रहती है।', 'कुंजी कैसे पाएँ', 'Google ने यह कुंजी स्वीकार नहीं की। कुंजी जाँचें और देखें कि Google Calendar API चालू है या नहीं।', 'अपडेट नहीं हो सका। अपना इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।'],
    bn: ['UCD ক্যালেন্ডার', 'পাঠদান সপ্তাহ {n}', 'পাঠদান, সপ্তাহ {a}–{b}', 'গ্রীষ্মকালীন ট্রাইমেস্টার · সপ্তাহ {n}', 'গ্রীষ্মকালীন ট্রাইমেস্টার, সপ্তাহ {a}–{b}', 'ওরিয়েন্টেশন', 'ফিল্ডওয়ার্ক / অধ্যয়নকাল', 'পুনরালোচনা সপ্তাহ', 'পরীক্ষা', 'ক্লাস নেই', 'UCD বন্ধ', 'সরকারি ছুটি', 'সূত্র: UCD-এর টার্মের তারিখ। তারিখ পরিবর্তিত হতে পারে।', 'এই তারিখগুলোর জন্য UCD ক্যালেন্ডারের তথ্য নেই।', 'UCD একাডেমিক ক্যালেন্ডার', 'ক্যালেন্ডারে পাঠদান সপ্তাহ, পরীক্ষা, বিরতি ও আয়ারল্যান্ডের সরকারি ছুটি দেখান।', '{date} তারিখে হালনাগাদ', 'এখনই হালনাগাদ করুন', 'হালনাগাদ হচ্ছে…', 'UCD ক্যালেন্ডার থেকে হালনাগাদ করা হয়েছে।', 'Google Calendar API কী', '“এখনই হালনাগাদ করুন”-এর জন্য Google Cloud-এর একটি বিনামূল্যের API কী লাগবে, যাতে Google Calendar API চালু আছে। কী শুধু এই ব্রাউজারেই থাকে।', 'কী কীভাবে পাবেন', 'Google এই কী গ্রহণ করেনি। কী ঠিক আছে কি না এবং Google Calendar API চালু আছে কি না দেখুন।', 'হালনাগাদ করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।'],
    ta: ['UCD நாட்காட்டி', 'கற்பித்தல் வாரம் {n}', 'கற்பித்தல், வாரங்கள் {a}–{b}', 'கோடை பருவம் · வாரம் {n}', 'கோடை பருவம், வாரங்கள் {a}–{b}', 'அறிமுக வாரம்', 'களப்பணி / படிப்புக் காலம்', 'மீள்பார்வை வாரம்', 'தேர்வுகள்', 'வகுப்புகள் இல்லை', 'UCD மூடப்பட்டுள்ளது', 'பொது விடுமுறை', 'மூலம்: UCD பருவத் தேதிகள். தேதிகள் மாறக்கூடும்.', 'இந்தத் தேதிகளுக்கு UCD நாட்காட்டித் தரவு இல்லை.', 'UCD கல்வி நாட்காட்டி', 'கற்பித்தல் வாரங்கள், தேர்வுகள், இடைவேளைகள் மற்றும் அயர்லாந்து பொது விடுமுறைகளை நாட்காட்டியில் காட்டு.', '{date} அன்று புதுப்பிக்கப்பட்டது', 'இப்போதே புதுப்பி', 'புதுப்பிக்கிறது…', 'UCD நாட்காட்டியிலிருந்து புதுப்பிக்கப்பட்டது.', 'Google Calendar API விசை', '“இப்போதே புதுப்பி” என்பதற்கு Google Calendar API இயக்கப்பட்ட இலவச Google Cloud API விசை தேவை. விசை இந்த உலாவியில் மட்டுமே சேமிக்கப்படும்.', 'விசையைப் பெறுவது எப்படி', 'Google இந்த விசையை ஏற்கவில்லை. விசை சரியானதா, Google Calendar API இயக்கப்பட்டுள்ளதா என்று சரிபார்க்கவும்.', 'புதுப்பிக்க முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.'],
    si: ['UCD දින දර්ශනය', 'ඉගැන්වීම් සතිය {n}', 'ඉගැන්වීම්, සති {a}–{b}', 'ගිම්හාන වාරය · සතිය {n}', 'ගිම්හාන වාරය, සති {a}–{b}', 'හඳුන්වාදීමේ සතිය', 'ක්ෂේත්‍ර වැඩ / අධ්‍යයන කාලය', 'පුනරීක්ෂණ සතිය', 'විභාග', 'ඉගැන්වීම් නැත', 'UCD වසා ඇත', 'රජයේ නිවාඩු දිනය', 'මූලාශ්‍රය: UCD වාර දින. දින වෙනස් විය හැක.', 'මෙම දින සඳහා UCD දින දර්ශන දත්ත නැත.', 'UCD අධ්‍යයන දින දර්ශනය', 'ඉගැන්වීම් සති, විභාග, විවේක සහ අයර්ලන්තයේ රජයේ නිවාඩු දින දර්ශනයේ පෙන්වන්න.', '{date} දින යාවත්කාලීන කළා', 'දැන් යාවත්කාලීන කරන්න', 'යාවත්කාලීන වෙමින්…', 'UCD දින දර්ශනයෙන් යාවත්කාලීන කළා.', 'Google Calendar API යතුර', '“දැන් යාවත්කාලීන කරන්න” සඳහා Google Calendar API සක්‍රීය කළ නොමිලේ Google Cloud API යතුරක් අවශ්‍යයි. යතුර මෙම බ්‍රව්සරයේ පමණක් තබා ගැනේ.', 'යතුරක් ලබා ගන්නේ කෙසේද', 'Google මෙම යතුර පිළිගත්තේ නැත. යතුර නිවැරදිද, Google Calendar API සක්‍රීයද යන්න පරීක්ෂා කරන්න.', 'යාවත්කාලීන කිරීමට නොහැකි විය. අන්තර්ජාල සම්බන්ධතාව පරීක්ෂා කර නැවත උත්සාහ කරන්න.'],
    ar: ['تقويم UCD', 'أسبوع التدريس {n}', 'التدريس، الأسابيع {a}–{b}', 'الفصل الصيفي · الأسبوع {n}', 'الفصل الصيفي، الأسابيع {a}–{b}', 'أسبوع التعريف', 'فترة العمل الميداني / الدراسة', 'أسبوع المراجعة', 'الامتحانات', 'لا يوجد تدريس', 'UCD مغلقة', 'عطلة رسمية', 'المصدر: مواعيد الفصول في UCD. قد تتغير التواريخ.', 'لا توجد بيانات لتقويم UCD لهذه التواريخ.', 'التقويم الأكاديمي لـ UCD', 'عرض أسابيع التدريس والامتحانات وفترات التوقف والعطل الرسمية الأيرلندية في التقويم.', 'آخر تحديث: {date}', 'تحديث الآن', 'جارٍ التحديث…', 'تم التحديث من تقويم UCD.', 'مفتاح Google Calendar API', 'يحتاج «تحديث الآن» إلى مفتاح API مجاني من Google Cloud مع تفعيل Google Calendar API. يبقى المفتاح في هذا المتصفح فقط.', 'كيفية الحصول على مفتاح', 'لم يقبل Google هذا المفتاح. تحقق من المفتاح ومن تفعيل Google Calendar API.', 'لم يكتمل التحديث. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.'],
    he: ['לוח UCD', 'שבוע הוראה {n}', 'הוראה, שבועות {a}–{b}', 'טרימסטר קיץ · שבוע {n}', 'טרימסטר קיץ, שבועות {a}–{b}', 'שבוע אוריינטציה', 'תקופת עבודת שטח / לימוד עצמי', 'שבוע חזרה', 'בחינות', 'אין הוראה', 'UCD סגורה', 'חג רשמי', 'מקור: מועדי הטרימסטרים של UCD. התאריכים עשויים להשתנות.', 'אין נתוני לוח UCD לתאריכים אלה.', 'לוח השנה האקדמי של UCD', 'הצגת שבועות הוראה, בחינות, הפסקות וחגים רשמיים באירלנד בלוח השנה.', 'עודכן ב־{date}', 'עדכון עכשיו', 'מעדכן…', 'עודכן מלוח השנה של UCD.', 'מפתח API של Google Calendar', '„עדכון עכשיו” דורש מפתח API חינמי של Google Cloud שבו Google Calendar API מופעל. המפתח נשמר בדפדפן הזה בלבד.', 'איך משיגים מפתח', 'Google לא קיבל את המפתח הזה. בדקו את המפתח ושה־Google Calendar API מופעל.', 'העדכון לא הצליח. בדקו את החיבור לאינטרנט ונסו שוב.'],
    fa: ['تقویم UCD', 'هفتهٔ آموزشی {n}', 'آموزش، هفته‌های {a}–{b}', 'ترم تابستان · هفتهٔ {n}', 'ترم تابستان، هفته‌های {a}–{b}', 'هفتهٔ معارفه', 'دورهٔ کار میدانی / مطالعه', 'هفتهٔ مرور', 'امتحانات', 'بدون کلاس', 'UCD تعطیل است', 'تعطیل رسمی', 'منبع: تاریخ‌های ترم UCD. تاریخ‌ها ممکن است تغییر کنند.', 'برای این تاریخ‌ها دادهٔ تقویم UCD موجود نیست.', 'تقویم آموزشی UCD', 'نمایش هفته‌های آموزشی، امتحانات، وقفه‌ها و تعطیلات رسمی ایرلند در تقویم.', 'به‌روزرسانی: {date}', 'به‌روزرسانی اکنون', 'در حال به‌روزرسانی…', 'از تقویم UCD به‌روز شد.', 'کلید API تقویم Google', '«به‌روزرسانی اکنون» به یک کلید API رایگان Google Cloud نیاز دارد که Google Calendar API در آن فعال باشد. کلید فقط در همین مرورگر می‌ماند.', 'چگونه کلید بگیریم', 'Google این کلید را نپذیرفت. کلید و فعال بودن Google Calendar API را بررسی کنید.', 'به‌روزرسانی انجام نشد. اتصال اینترنت را بررسی کنید و دوباره امتحان کنید.'],
    ur: ['UCD کیلنڈر', 'تدریسی ہفتہ {n}', 'تدریس، ہفتے {a}–{b}', 'موسمِ گرما کا ٹرائمسٹر · ہفتہ {n}', 'موسمِ گرما کا ٹرائمسٹر، ہفتے {a}–{b}', 'تعارفی ہفتہ', 'فیلڈ ورک / مطالعے کا دورانیہ', 'اعادے کا ہفتہ', 'امتحانات', 'کوئی کلاس نہیں', 'UCD بند ہے', 'سرکاری تعطیل', 'ماخذ: UCD کی ٹرم کی تاریخیں۔ تاریخیں بدل سکتی ہیں۔', 'ان تاریخوں کے لیے UCD کیلنڈر کا ڈیٹا موجود نہیں۔', 'UCD تعلیمی کیلنڈر', 'کیلنڈر میں تدریسی ہفتے، امتحانات، وقفے اور آئرلینڈ کی سرکاری تعطیلات دکھائیں۔', 'تازہ کاری: {date}', 'ابھی تازہ کریں', 'تازہ کاری جاری ہے…', 'UCD کیلنڈر سے تازہ کر دیا گیا۔', 'Google Calendar API کلید', '«ابھی تازہ کریں» کے لیے Google Cloud کی ایک مفت API کلید درکار ہے جس میں Google Calendar API فعال ہو۔ کلید صرف اسی براؤزر میں رہتی ہے۔', 'کلید کیسے حاصل کریں', 'Google نے یہ کلید قبول نہیں کی۔ کلید اور Google Calendar API کے فعال ہونے کی جانچ کریں۔', 'تازہ کاری نہیں ہو سکی۔ اپنا انٹرنیٹ کنکشن جانچیں اور دوبارہ کوشش کریں۔'],
    it: ['Calendario UCD', 'Settimana di lezione {n}', 'Lezioni, settimane {a}–{b}', 'Trimestre estivo · settimana {n}', 'Trimestre estivo, settimane {a}–{b}', 'Orientamento', 'Periodo di tirocinio / studio', 'Settimana di ripasso', 'Esami', 'Nessuna lezione', 'UCD chiusa', 'Giorno festivo', 'Fonte: calendario accademico dell’UCD. Le date possono cambiare.', 'Nessun dato del calendario UCD per queste date.', 'Calendario accademico dell’UCD', 'Mostra nel calendario le settimane di lezione, gli esami, le pause e i giorni festivi irlandesi.', 'Aggiornato il {date}', 'Aggiorna ora', 'Aggiornamento…', 'Aggiornato dal calendario dell’UCD.', 'Chiave API di Google Calendar', '«Aggiorna ora» richiede una chiave API gratuita di Google Cloud con l’API Google Calendar abilitata. La chiave resta in questo browser.', 'Come ottenere una chiave', 'Google non ha accettato questa chiave. Controlla la chiave e che l’API Google Calendar sia abilitata.', 'Aggiornamento non riuscito. Controlla la connessione a Internet e riprova.'],
    pt: ['Calendário UCD', 'Semana letiva {n}', 'Aulas, semanas {a}–{b}', 'Trimestre de verão · semana {n}', 'Trimestre de verão, semanas {a}–{b}', 'Orientação', 'Período de trabalho de campo / estudo', 'Semana de revisão', 'Exames', 'Sem aulas', 'UCD fechada', 'Feriado', 'Fonte: calendário académico da UCD. As datas podem mudar.', 'Não há dados do calendário da UCD para estas datas.', 'Calendário académico da UCD', 'Mostrar no calendário as semanas letivas, os exames, as pausas e os feriados da Irlanda.', 'Atualizado a {date}', 'Atualizar agora', 'A atualizar…', 'Atualizado a partir do calendário da UCD.', 'Chave de API do Google Calendar', '«Atualizar agora» precisa de uma chave de API gratuita do Google Cloud com a API do Google Calendar ativada. A chave fica neste navegador.', 'Como obter uma chave', 'O Google não aceitou esta chave. Verifique a chave e se a API do Google Calendar está ativada.', 'A atualização não foi concluída. Verifique a ligação à Internet e tente novamente.'],
    nl: ['UCD-kalender', 'Lesweek {n}', 'Onderwijs, week {a}–{b}', 'Zomertrimester · week {n}', 'Zomertrimester, week {a}–{b}', 'Introductieweek', 'Veldwerk- / studieperiode', 'Herhalingsweek', 'Tentamens', 'Geen onderwijs', 'UCD gesloten', 'Feestdag', 'Bron: trimesterdata van UCD. Data kunnen wijzigen.', 'Geen UCD-kalendergegevens voor deze data.', 'Academische kalender van UCD', 'Toon lesweken, tentamens, pauzes en Ierse feestdagen in de kalender.', 'Bijgewerkt op {date}', 'Nu bijwerken', 'Bezig met bijwerken…', 'Bijgewerkt vanuit de UCD-kalender.', 'API-sleutel voor Google Calendar', '‘Nu bijwerken’ heeft een gratis Google Cloud-API-sleutel nodig waarvoor de Google Calendar API is ingeschakeld. De sleutel blijft in deze browser.', 'Zo krijg je een sleutel', 'Google heeft deze sleutel niet geaccepteerd. Controleer de sleutel en of de Google Calendar API is ingeschakeld.', 'Het bijwerken is niet gelukt. Controleer je internetverbinding en probeer het opnieuw.'],
    sv: ['UCD-kalender', 'Undervisningsvecka {n}', 'Undervisning, vecka {a}–{b}', 'Sommartrimester · vecka {n}', 'Sommartrimester, vecka {a}–{b}', 'Introduktion', 'Fältarbete / självstudier', 'Repetitionsvecka', 'Tentor', 'Ingen undervisning', 'UCD stängt', 'Helgdag', 'Källa: UCD:s terminsdatum. Datumen kan ändras.', 'Det finns inga UCD-kalenderdata för dessa datum.', 'UCD:s akademiska kalender', 'Visa undervisningsveckor, tentor, uppehåll och irländska helgdagar i kalendern.', 'Uppdaterad {date}', 'Uppdatera nu', 'Uppdaterar…', 'Uppdaterad från UCD:s kalender.', 'API-nyckel för Google Kalender', '”Uppdatera nu” kräver en kostnadsfri API-nyckel från Google Cloud med Google Calendar API aktiverat. Nyckeln stannar i den här webbläsaren.', 'Så skaffar du en nyckel', 'Google godtog inte nyckeln. Kontrollera nyckeln och att Google Calendar API är aktiverat.', 'Uppdateringen gick inte igenom. Kontrollera internetanslutningen och försök igen.'],
    da: ['UCD-kalender', 'Undervisningsuge {n}', 'Undervisning, uge {a}–{b}', 'Sommertrimester · uge {n}', 'Sommertrimester, uge {a}–{b}', 'Introduktion', 'Feltarbejde / selvstudium', 'Repetitionsuge', 'Eksamener', 'Ingen undervisning', 'UCD lukket', 'Helligdag', 'Kilde: UCD’s semesterdatoer. Datoerne kan ændre sig.', 'Der er ingen UCD-kalenderdata for disse datoer.', 'UCD’s akademiske kalender', 'Vis undervisningsuger, eksamener, pauser og irske helligdage i kalenderen.', 'Opdateret {date}', 'Opdater nu', 'Opdaterer…', 'Opdateret fra UCD’s kalender.', 'API-nøgle til Google Kalender', '“Opdater nu” kræver en gratis API-nøgle fra Google Cloud med Google Calendar API aktiveret. Nøglen bliver i denne browser.', 'Sådan får du en nøgle', 'Google accepterede ikke nøglen. Tjek nøglen, og at Google Calendar API er aktiveret.', 'Opdateringen lykkedes ikke. Tjek internetforbindelsen, og prøv igen.'],
    nb: ['UCD-kalender', 'Undervisningsuke {n}', 'Undervisning, uke {a}–{b}', 'Sommertrimester · uke {n}', 'Sommertrimester, uke {a}–{b}', 'Introduksjon', 'Feltarbeid / selvstudium', 'Repetisjonsuke', 'Eksamener', 'Ingen undervisning', 'UCD stengt', 'Helligdag', 'Kilde: UCDs semesterdatoer. Datoene kan endres.', 'Det finnes ingen UCD-kalenderdata for disse datoene.', 'UCDs akademiske kalender', 'Vis undervisningsuker, eksamener, pauser og irske helligdager i kalenderen.', 'Oppdatert {date}', 'Oppdater nå', 'Oppdaterer…', 'Oppdatert fra UCDs kalender.', 'API-nøkkel for Google Kalender', '«Oppdater nå» krever en gratis API-nøkkel fra Google Cloud med Google Calendar API aktivert. Nøkkelen blir værende i denne nettleseren.', 'Slik får du en nøkkel', 'Google godtok ikke nøkkelen. Kontroller nøkkelen og at Google Calendar API er aktivert.', 'Oppdateringen gikk ikke gjennom. Kontroller internettforbindelsen og prøv igjen.'],
    fi: ['UCD-kalenteri', 'Opetusviikko {n}', 'Opetus, viikot {a}–{b}', 'Kesälukukausi · viikko {n}', 'Kesälukukausi, viikot {a}–{b}', 'Orientaatio', 'Kenttätyö- / opiskelujakso', 'Kertausviikko', 'Tentit', 'Ei opetusta', 'UCD suljettu', 'Yleinen vapaapäivä', 'Lähde: UCD:n lukukausien päivämäärät. Päivämäärät voivat muuttua.', 'Näille päiville ei ole UCD:n kalenteritietoja.', 'UCD:n akateeminen kalenteri', 'Näytä kalenterissa opetusviikot, tentit, tauot ja Irlannin yleiset vapaapäivät.', 'Päivitetty {date}', 'Päivitä nyt', 'Päivitetään…', 'Päivitetty UCD:n kalenterista.', 'Google Kalenterin API-avain', '”Päivitä nyt” vaatii ilmaisen Google Cloudin API-avaimen, jossa Google Calendar API on käytössä. Avain pysyy tässä selaimessa.', 'Näin saat avaimen', 'Google ei hyväksynyt tätä avainta. Tarkista avain ja että Google Calendar API on otettu käyttöön.', 'Päivitys ei onnistunut. Tarkista internetyhteys ja yritä uudelleen.'],
    pl: ['Kalendarz UCD', 'Tydzień zajęć {n}', 'Zajęcia, tygodnie {a}–{b}', 'Trymestr letni · tydzień {n}', 'Trymestr letni, tygodnie {a}–{b}', 'Tydzień wprowadzający', 'Okres zajęć terenowych / nauki własnej', 'Tydzień powtórkowy', 'Egzaminy', 'Brak zajęć', 'UCD zamknięty', 'Dzień ustawowo wolny', 'Źródło: kalendarz akademicki UCD. Daty mogą ulec zmianie.', 'Brak danych kalendarza UCD dla tych dat.', 'Kalendarz akademicki UCD', 'Pokazuj w kalendarzu tygodnie zajęć, egzaminy, przerwy i irlandzkie dni ustawowo wolne.', 'Zaktualizowano {date}', 'Aktualizuj teraz', 'Aktualizowanie…', 'Zaktualizowano z kalendarza UCD.', 'Klucz API Kalendarza Google', '„Aktualizuj teraz” wymaga bezpłatnego klucza API Google Cloud z włączonym Google Calendar API. Klucz pozostaje w tej przeglądarce.', 'Jak uzyskać klucz', 'Google nie przyjął tego klucza. Sprawdź klucz i to, czy Google Calendar API jest włączone.', 'Aktualizacja się nie powiodła. Sprawdź połączenie z internetem i spróbuj ponownie.'],
    cs: ['Kalendář UCD', 'Týden výuky {n}', 'Výuka, týdny {a}–{b}', 'Letní trimestr · týden {n}', 'Letní trimestr, týdny {a}–{b}', 'Orientační týden', 'Období praxe / samostudia', 'Opakovací týden', 'Zkoušky', 'Bez výuky', 'UCD zavřeno', 'Státní svátek', 'Zdroj: akademický kalendář UCD. Termíny se mohou změnit.', 'Pro tato data nejsou k dispozici údaje kalendáře UCD.', 'Akademický kalendář UCD', 'Zobrazovat v kalendáři týdny výuky, zkoušky, přestávky a irské státní svátky.', 'Aktualizováno {date}', 'Aktualizovat teď', 'Aktualizuje se…', 'Aktualizováno z kalendáře UCD.', 'Klíč API Kalendáře Google', '„Aktualizovat teď“ vyžaduje bezplatný klíč API služby Google Cloud se zapnutým Google Calendar API. Klíč zůstává v tomto prohlížeči.', 'Jak získat klíč', 'Google tento klíč nepřijal. Zkontrolujte klíč a zda je zapnuté Google Calendar API.', 'Aktualizace se nezdařila. Zkontrolujte připojení k internetu a zkuste to znovu.'],
    sk: ['Kalendár UCD', 'Týždeň výučby {n}', 'Výučba, týždne {a}–{b}', 'Letný trimester · týždeň {n}', 'Letný trimester, týždne {a}–{b}', 'Orientačný týždeň', 'Obdobie praxe / samoštúdia', 'Opakovací týždeň', 'Skúšky', 'Bez výučby', 'UCD zatvorené', 'Štátny sviatok', 'Zdroj: akademický kalendár UCD. Termíny sa môžu zmeniť.', 'Pre tieto dátumy nie sú k dispozícii údaje kalendára UCD.', 'Akademický kalendár UCD', 'Zobrazovať v kalendári týždne výučby, skúšky, prestávky a írske štátne sviatky.', 'Aktualizované {date}', 'Aktualizovať teraz', 'Aktualizuje sa…', 'Aktualizované z kalendára UCD.', 'Kľúč API Kalendára Google', '„Aktualizovať teraz“ vyžaduje bezplatný kľúč API služby Google Cloud so zapnutým Google Calendar API. Kľúč zostáva v tomto prehliadači.', 'Ako získať kľúč', 'Google tento kľúč neprijal. Skontrolujte kľúč a či je zapnuté Google Calendar API.', 'Aktualizácia sa nepodarila. Skontrolujte pripojenie na internet a skúste to znova.'],
    hu: ['UCD-naptár', '{n}. oktatási hét', 'Oktatás, {a}–{b}. hét', 'Nyári trimeszter · {n}. hét', 'Nyári trimeszter, {a}–{b}. hét', 'Orientáció', 'Terepmunka / önálló tanulás', 'Ismétlő hét', 'Vizsgák', 'Nincs oktatás', 'A UCD zárva', 'Munkaszüneti nap', 'Forrás: a UCD tanévbeosztása. A dátumok változhatnak.', 'Ezekre a napokra nincs UCD-naptáradat.', 'A UCD tanévnaptára', 'Az oktatási hetek, vizsgák, szünetek és az ír munkaszüneti napok megjelenítése a naptárban.', 'Frissítve: {date}', 'Frissítés most', 'Frissítés…', 'Frissítve a UCD naptárából.', 'Google Naptár API-kulcs', 'A „Frissítés most” gombhoz ingyenes Google Cloud API-kulcs kell, amelynél engedélyezve van a Google Calendar API. A kulcs ebben a böngészőben marad.', 'Hogyan szerezhető kulcs', 'A Google nem fogadta el ezt a kulcsot. Ellenőrizze a kulcsot, és hogy engedélyezve van-e a Google Calendar API.', 'A frissítés nem sikerült. Ellenőrizze az internetkapcsolatot, majd próbálja újra.'],
    ro: ['Calendar UCD', 'Săptămâna de curs {n}', 'Cursuri, săptămânile {a}–{b}', 'Trimestrul de vară · săptămâna {n}', 'Trimestrul de vară, săptămânile {a}–{b}', 'Orientare', 'Perioadă de practică / studiu', 'Săptămâna de recapitulare', 'Examene', 'Fără cursuri', 'UCD închis', 'Sărbătoare legală', 'Sursa: calendarul academic UCD. Datele se pot schimba.', 'Nu există date din calendarul UCD pentru aceste zile.', 'Calendarul academic UCD', 'Afișează în calendar săptămânile de curs, examenele, pauzele și sărbătorile legale din Irlanda.', 'Actualizat la {date}', 'Actualizează acum', 'Se actualizează…', 'Actualizat din calendarul UCD.', 'Cheie API Google Calendar', '„Actualizează acum” are nevoie de o cheie API Google Cloud gratuită, cu Google Calendar API activat. Cheia rămâne în acest browser.', 'Cum obții o cheie', 'Google nu a acceptat această cheie. Verifică cheia și dacă Google Calendar API este activat.', 'Actualizarea nu a reușit. Verifică conexiunea la internet și încearcă din nou.'],
    ru: ['Календарь UCD', 'Учебная неделя {n}', 'Занятия, недели {a}–{b}', 'Летний триместр · неделя {n}', 'Летний триместр, недели {a}–{b}', 'Ознакомительная неделя', 'Период практики / самоподготовки', 'Неделя повторения', 'Экзамены', 'Занятий нет', 'UCD закрыт', 'Государственный праздник', 'Источник: академический календарь UCD. Даты могут измениться.', 'Для этих дат нет данных календаря UCD.', 'Академический календарь UCD', 'Показывать в календаре учебные недели, экзамены, перерывы и государственные праздники Ирландии.', 'Обновлено {date}', 'Обновить сейчас', 'Обновление…', 'Обновлено из календаря UCD.', 'Ключ API Google Календаря', 'Для кнопки «Обновить сейчас» нужен бесплатный ключ API Google Cloud с включённым Google Calendar API. Ключ хранится только в этом браузере.', 'Как получить ключ', 'Google не принял этот ключ. Проверьте ключ и включён ли Google Calendar API.', 'Обновить не удалось. Проверьте подключение к интернету и попробуйте ещё раз.'],
    uk: ['Календар UCD', 'Навчальний тиждень {n}', 'Заняття, тижні {a}–{b}', 'Літній триместр · тиждень {n}', 'Літній триместр, тижні {a}–{b}', 'Ознайомчий тиждень', 'Період практики / самопідготовки', 'Тиждень повторення', 'Іспити', 'Занять немає', 'UCD зачинено', 'Державне свято', 'Джерело: академічний календар UCD. Дати можуть змінитися.', 'Для цих дат немає даних календаря UCD.', 'Академічний календар UCD', 'Показувати в календарі навчальні тижні, іспити, перерви та державні свята Ірландії.', 'Оновлено {date}', 'Оновити зараз', 'Оновлення…', 'Оновлено з календаря UCD.', 'Ключ API Google Календаря', 'Для кнопки «Оновити зараз» потрібен безкоштовний ключ API Google Cloud з увімкненим Google Calendar API. Ключ зберігається лише в цьому браузері.', 'Як отримати ключ', 'Google не прийняв цей ключ. Перевірте ключ і чи ввімкнено Google Calendar API.', 'Оновити не вдалося. Перевірте підключення до інтернету та спробуйте ще раз.'],
    bg: ['Календар на UCD', 'Учебна седмица {n}', 'Занятия, седмици {a}–{b}', 'Летен триместър · седмица {n}', 'Летен триместър, седмици {a}–{b}', 'Въвеждаща седмица', 'Период за практика / самоподготовка', 'Седмица за преговор', 'Изпити', 'Няма занятия', 'UCD е затворен', 'Официален празник', 'Източник: академичният календар на UCD. Датите може да се променят.', 'Няма данни от календара на UCD за тези дати.', 'Академичен календар на UCD', 'Показване в календара на учебните седмици, изпитите, почивките и официалните празници в Ирландия.', 'Актуализирано на {date}', 'Актуализиране сега', 'Актуализира се…', 'Актуализирано от календара на UCD.', 'API ключ за Google Календар', '„Актуализиране сега“ изисква безплатен API ключ от Google Cloud с включен Google Calendar API. Ключът остава в този браузър.', 'Как да получите ключ', 'Google не прие този ключ. Проверете ключа и дали Google Calendar API е включен.', 'Актуализирането не успя. Проверете интернет връзката и опитайте отново.'],
    hr: ['UCD kalendar', 'Tjedan nastave {n}', 'Nastava, tjedni {a}–{b}', 'Ljetni trimestar · tjedan {n}', 'Ljetni trimestar, tjedni {a}–{b}', 'Uvodni tjedan', 'Razdoblje terenske nastave / učenja', 'Tjedan ponavljanja', 'Ispiti', 'Nema nastave', 'UCD zatvoren', 'Državni praznik', 'Izvor: akademski kalendar UCD-a. Datumi se mogu promijeniti.', 'Nema podataka UCD kalendara za ove datume.', 'Akademski kalendar UCD-a', 'Prikaži u kalendaru tjedne nastave, ispite, stanke i irske državne praznike.', 'Ažurirano {date}', 'Ažuriraj sada', 'Ažuriranje…', 'Ažurirano iz UCD kalendara.', 'API ključ za Google kalendar', '„Ažuriraj sada” treba besplatan Google Cloud API ključ s uključenim Google Calendar API-jem. Ključ ostaje u ovom pregledniku.', 'Kako dobiti ključ', 'Google nije prihvatio ovaj ključ. Provjerite ključ i je li Google Calendar API uključen.', 'Ažuriranje nije uspjelo. Provjerite internetsku vezu i pokušajte ponovno.'],
    el: ['Ημερολόγιο UCD', 'Εβδομάδα διδασκαλίας {n}', 'Διδασκαλία, εβδομάδες {a}–{b}', 'Θερινό τρίμηνο · εβδομάδα {n}', 'Θερινό τρίμηνο, εβδομάδες {a}–{b}', 'Εβδομάδα προσανατολισμού', 'Περίοδος εργασίας πεδίου / μελέτης', 'Εβδομάδα επανάληψης', 'Εξετάσεις', 'Χωρίς μαθήματα', 'Το UCD είναι κλειστό', 'Αργία', 'Πηγή: ακαδημαϊκό ημερολόγιο του UCD. Οι ημερομηνίες μπορεί να αλλάξουν.', 'Δεν υπάρχουν δεδομένα ημερολογίου UCD για αυτές τις ημερομηνίες.', 'Ακαδημαϊκό ημερολόγιο UCD', 'Εμφάνιση στο ημερολόγιο των εβδομάδων διδασκαλίας, των εξετάσεων, των διακοπών και των αργιών της Ιρλανδίας.', 'Ενημερώθηκε στις {date}', 'Ενημέρωση τώρα', 'Γίνεται ενημέρωση…', 'Ενημερώθηκε από το ημερολόγιο του UCD.', 'Κλειδί API Google Calendar', 'Η «Ενημέρωση τώρα» χρειάζεται ένα δωρεάν κλειδί API του Google Cloud με ενεργοποιημένο το Google Calendar API. Το κλειδί μένει σε αυτό το πρόγραμμα περιήγησης.', 'Πώς να αποκτήσετε κλειδί', 'Η Google δεν δέχτηκε αυτό το κλειδί. Ελέγξτε το κλειδί και ότι το Google Calendar API είναι ενεργοποιημένο.', 'Η ενημέρωση δεν ολοκληρώθηκε. Ελέγξτε τη σύνδεση στο διαδίκτυο και δοκιμάστε ξανά.'],
    tr: ['UCD takvimi', 'Ders haftası {n}', 'Dersler, {a}–{b}. haftalar', 'Yaz dönemi · {n}. hafta', 'Yaz dönemi, {a}–{b}. haftalar', 'Oryantasyon', 'Saha çalışması / çalışma dönemi', 'Tekrar haftası', 'Sınavlar', 'Ders yok', 'UCD kapalı', 'Resmî tatil', 'Kaynak: UCD dönem tarihleri. Tarihler değişebilir.', 'Bu tarihler için UCD takvim verisi yok.', 'UCD akademik takvimi', 'Ders haftalarını, sınavları, araları ve İrlanda resmî tatillerini takvimde göster.', 'Güncellendi: {date}', 'Şimdi güncelle', 'Güncelleniyor…', 'UCD takviminden güncellendi.', 'Google Takvim API anahtarı', '“Şimdi güncelle” için Google Calendar API etkinleştirilmiş ücretsiz bir Google Cloud API anahtarı gerekir. Anahtar yalnızca bu tarayıcıda saklanır.', 'Anahtar nasıl alınır', 'Google bu anahtarı kabul etmedi. Anahtarı ve Google Calendar API’nin etkin olduğunu kontrol edin.', 'Güncelleme tamamlanamadı. İnternet bağlantınızı kontrol edip yeniden deneyin.'],
  };

  // 这个文件排在 i18n.js 和 lang/ 里所有语言之后加载，所以各语言的词典都已经在了
  const dicts = (window.I18N && window.I18N.strings) || {};
  for (const [code, row] of Object.entries(TEXT)) {
    if (!dicts[code]) continue;
    KEYS.forEach((k, i) => { dicts[code]['ucd.' + k] = row[i]; });
  }
})();
