/* 申报统计页的「税后估算」：按爱尔兰 Revenue 的算法，估算每一期工资扣多少税、实际到手多少。
 * · 每个雇主（发工资的一方）一张卡片：默认 Unijobs 发 Invigilation，UCD 发 Demonstration 和 Correction（设置里能改）。
 *   上面的类型筛选只选了一种工作时，只显示发这种工作的那一张。
 * · 每张卡片按这个雇主自己的结算期看：‹ › 和下拉选哪一期（打开时是今天所在的那一期）。
 *   写出这一期的工资、holiday pay（金额和小时）、税前、所得税、PRSI、到手，工作量和还没申报的条数，
 *   离开始扣所得税还差多少（约几小时），以及每一周的 PRSI。
 * · 结算期默认自动：按周发的是周一到周日，按月发的是自然月。工资单上的一期常常是 3、4、5 周，
 *   卡片里「调整日期」照工资单改（存成一段自定义的日期）；前后几期自动让开，
 *   离它不到一周（按周发）/ 两周（按月发）的自动分界并进相邻的一期，免得剩下零碎几天。
 * · 全年：选一年，看税前、holiday pay、全年实际应缴（所得税 + USC）、工资里预扣的、过了年能退多少、PRSI、实际到手；
 *   可以展开每一期的明细，点一行跳到那一期。一期跨年时算在结束的那一年（工资在那一年发，按那一年交税）。
 * · 最下面收起来的「雇主和税务设置」：每个雇主发哪几种工作、按周还是按月发、计税方式（Cumulative / Week 1）、
 *   分到的全年 tax credits 和 rate band、holiday pay 的比例、调整过的结算期，以及某一年没记在日历里的工资。
 *   holiday pay 的比例改了只从生效那天起算（默认今天，可以改日期），以前的工作照旧按原来的比例：
 *   存成一段段 holidayHist，每一条工作按它那天的比例算（holidayAt）。
 *   tax credits 和 rate band 的分配也可以从某天起改（每个月在 Revenue 重新分时）：存成一段段 allocHist，
 *   每一期按它结束那天的分配算（allocAt），以前各期照旧；设置里列出每次修改，可以删掉。
 *   存在数据里（app.js 的 settings.tax），跟着备份文件和云同步；以前只存在这台设备的，第一次打开时搬过去。
 * · 「Tax credits 和 rate band 怎么分」：按这个月（填这个月每个雇主大概发多少工资，算这个月扣得最少的分法）
 *   或按全年（每种工作每周多少、一年几周），写出原因；「用这个分法」从那天起改设置里的分配。
 * 按日历里的全部工作算，不管筛的是全部、未申报还是已申报。
 * 规则：rate band 以内 20%、以上 40%，再减去 tax credits；Week 1 每一期单独算（全年额度 ÷ 52 或 12），
 * Cumulative 从 1 月 1 日起累计。USC 全年总收入不超过免缴线全免。PRSI 按周算：一周不超过 €352 不交，
 * €352.01–€424 有递减的 PRSI credit（最多 €12）。这里按干活的那一周（周一到周日）算；按周发的雇主按发工资的那一周算，可能晚一两周。
 * 按月发的（UCD）一周里交了几张 timesheet 时，只有先交的那张（连同它的 holiday pay）算这一周、有 €352 的免征额；
 * 同一周后交的没有 PRSI week，全额扣（雇员 4.35%，雇主也按高的那一档）——对照 UCD 的工资单：全额扣的正好是
 * 各周后交的那几张 timesheet 的工资（不含 holiday pay），其余都不扣。同一周的小时算一张（几门课的一起），份数每门课、每次交的各算一张，
 * 先后按打勾的日子，同一天打勾的算大的那张先交；对不上时卡片里每一周可以选先交的是哪张（存在 job.first）。
 * 申报建议（claimplan.js）用 runPrsi 按同样的算法算每次发工资报的那些，另外记着之前已经算过的周。
 * holiday pay 和 UCD 工资单一样一行一行算：每一行（小时 / 份数、单价）的数量 × 比例先取两位小数，再乘单价。
 * 工资里的 USC 不另外估：当作和全年应缴的一样。
 * 文字在 tax-lang.js（tax. 开头的词条），样式在 tax.css。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  const page = document.getElementById('page-stats');
  const box = document.getElementById('stats-tax');
  if (!A || !A.payOf || !A.saveTax || !page || !box) return;

  const { t, esc, ymd, parseYmd, addDays, today, isDate, TYPES } = A;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  // 四舍五入到分。加一点点再取整：77.035 在电脑里是 77.03499…，要和工资单一样算成 77.04
  const round2 = n => Math.round(n * 100 + (n < 0 ? -1e-6 : 1e-6)) / 100;
  const OLD_STORE = 'cs-claim-tool:tax';     // 以前只存在这台设备时放在这里

  /* ================= 各年的税率（revenue.ie） ================= */
  // credit / band：单身 PAYE 雇员全年的 tax credits（Personal + Employee）和 20% 的 rate band
  // usc：[这一档到多少为止, 税率]；uscFree：全年总收入不超过它就不交 USC
  // prsi：[从哪天起, 雇员 Class A 的费率]
  const YEARS = {
    2025: {
      credit: 4000, band: 44000, uscFree: 13000,
      usc: [[12012, 0.005], [27382, 0.02], [70044, 0.03], [Infinity, 0.08]],
      prsi: [['2025-01-01', 0.041], ['2025-10-01', 0.042]],
    },
    2026: {
      credit: 4000, band: 44000, uscFree: 13000,
      usc: [[12012, 0.005], [28700, 0.02], [70044, 0.03], [Infinity, 0.08]],
      prsi: [['2026-01-01', 0.042], ['2026-10-01', 0.0435]],
    },
  };
  const KNOWN = Object.keys(YEARS).map(Number);
  // 没有那一年的税率时，用最接近的一年（页面上会说明）
  const ratesFor = y => {
    const k = KNOWN.includes(y) ? y : (y > Math.max(...KNOWN) ? Math.max(...KNOWN) : Math.min(...KNOWN));
    return { ...YEARS[k], year: k };
  };
  const PRSI_FREE = 352, PRSI_TOP = 424, PRSI_CREDIT = 12;
  const PER = { week: 52, month: 12 };       // 一年几期（Week 1 每一期分到全年额度的几分之一）
  const GAP = { week: 7, month: 14 };        // 自动分界离调整过的那一期不到这么多天：并进相邻的一期
  const MAX_DAYS = 186;                      // 调整日期时，一期最长几天

  /* ================= 日期 ================= */
  const days = (a, b) => A.dayDiff(parseYmd(a), parseYmd(b));       // 从 a 到 b 隔几天
  const shift = (s, n) => ymd(addDays(parseYmd(s), n));
  const mondayOf = d => addDays(d, -((d.getDay() + 6) % 7));
  const weekOf = s => ymd(mondayOf(parseYmd(s)));
  const dayOfYear = s => days(`${s.slice(0, 4)}-01-01`, s) + 1;
  const monthEndOf = s => ymd(new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)), 0));
  // 一期有几周：数里面有几个星期一（至少算一周）。整周的一期、自然月都和 UCD 工资单上的 PRSI Weeks 一个数法
  const weeksIn = p => {
    const mon = weekOf(p.from) === p.from ? p.from : shift(weekOf(p.from), 7);
    return mon > p.to ? 1 : Math.floor(days(mon, p.to) / 7) + 1;
  };
  const thisYear = () => today().getFullYear();

  /* ================= 设置 ================= */
  // 两个雇主：UCD 自己的工资单（demonstration、correction，按月发）和 Unijobs（invigilation，按周发）
  const JOB_DEFAULTS = [
    { name: 'UCD', types: ['demonstration', 'correction'], freq: 'month', basis: 'week1', credit: 3200, band: 40000, holiday: 8.64 },
    { name: 'Unijobs', types: ['invigilation'], freq: 'week', basis: 'week1', credit: 800, band: 4000, holiday: 0 },
  ];
  const num = (v, max = 1e7) => {
    if (v === '' || v === null || v === undefined) return 0;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0;
  };

  // holiday pay 的比例可以从某天起改，以前的工作照旧按原来的比例算。存成一段段 { from, pct }：
  // 第一段 from 是 ''（一开始），后面每段从它的日期起生效，按日期排好。只有一段（从没改过）时不存，
  // 数据和以前一样；holiday 一直是最后一段的比例（旧版页面、申报建议只认这一项）
  const HOL_STEPS_MAX = 40;
  function cleanHol(list, holiday) {
    const sorted = (Array.isArray(list) ? list : [])
      .filter(x => x && (x.from === '' || isDate(x.from)) && x.pct !== '' && Number.isFinite(Number(x.pct)))
      .map(x => ({ from: x.from, pct: num(x.pct, 100) }))
      .sort((a, b) => a.from.localeCompare(b.from));       // '' 排在最前
    const out = [];
    for (const x of sorted) {
      if (out.length && out[out.length - 1].from === x.from) out[out.length - 1] = x;   // 同一天的取后一个
      else out.push(x);
    }
    if (!out.length || out[0].from !== '') out.unshift({ from: '', pct: out.length ? out[0].pct : holiday });
    return out.length > HOL_STEPS_MAX ? [out[0], ...out.slice(out.length - HOL_STEPS_MAX + 1)] : out;
  }
  const holSteps = job => job.holidayHist || [{ from: '', pct: job.holiday }];
  // 某一天的 holiday pay 比例（%）：到那天为止最后生效的一段
  function holidayAt(job, date) {
    const st = holSteps(job);
    let pct = st[0].pct;
    for (const x of st) if (x.from <= date) pct = x.pct;
    return pct;
  }
  // 换成新的几段（holiday 跟着最后一段）；只剩一段时不存 holidayHist
  function setHol(job, steps) {
    const st = cleanHol(steps, job.holiday);
    job.holiday = st[st.length - 1].pct;
    job.holidayHist = st.length > 1 ? st : undefined;
  }

  // tax credits 和 rate band 的分配也可以从某天起改（每个月在 Revenue 重新分），以前各期照旧按原来的分配算。
  // 和 holiday pay 一样存成一段段 { from, credit, band }：第一段 from 是 ''，后面每段从它的日期起生效，按日期排好。
  // 只有一段（从没改过）时不存；credit / band 一直是最后一段的（旧版页面、申报建议只认这两项）
  const ALLOC_STEPS_MAX = 60;
  function cleanAlloc(list, credit, band) {
    const ok = v => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));
    const sorted = (Array.isArray(list) ? list : [])
      .filter(x => x && (x.from === '' || isDate(x.from)) && ok(x.credit) && ok(x.band))
      .map(x => ({ from: x.from, credit: num(x.credit), band: num(x.band) }))
      .sort((a, b) => a.from.localeCompare(b.from));
    const out = [];
    for (const x of sorted) {
      if (out.length && out[out.length - 1].from === x.from) out[out.length - 1] = x;   // 同一天的取后一个
      else out.push(x);
    }
    if (!out.length || out[0].from !== '') {
      out.unshift(out.length ? { ...out[0], from: '' } : { from: '', credit, band });
    }
    return out.length > ALLOC_STEPS_MAX ? [out[0], ...out.slice(out.length - ALLOC_STEPS_MAX + 1)] : out;
  }
  const allocSteps = job => job.allocHist || [{ from: '', credit: job.credit, band: job.band }];
  // 某一天的分配 { credit, band }：到那天为止最后生效的一段
  function allocAt(job, date) {
    let a = null;
    for (const x of allocSteps(job)) if (!a || x.from <= date) a = x;
    return { credit: a.credit, band: a.band };
  }
  // 换成新的几段（credit / band 跟着最后一段）；只剩一段时不存 allocHist
  function setAlloc(job, steps) {
    const st = cleanAlloc(steps, job.credit, job.band);
    job.credit = st[st.length - 1].credit;
    job.band = st[st.length - 1].band;
    job.allocHist = st.length > 1 ? st : undefined;
  }
  // 从 from 起换成这个分配（那天已经有一段就换掉它）；和那天本来的一样、那天又没有改过时不加
  function addAlloc(job, from, credit, band) {
    const st = allocSteps(job).map(x => ({ ...x }));
    const k = st.findIndex(x => x.from === from);
    const was = allocAt(job, from);
    if (k < 0 && was.credit === credit && was.band === band) return;
    if (k >= 0) st[k] = { from, credit, band };
    else st.push({ from, credit, band });
    setAlloc(job, st);
  }

  // 调整过的结算期：一段段 { from, to }，按日期排好、互不重叠
  function cleanCustom(list) {
    if (!Array.isArray(list)) return [];
    const sorted = list
      .filter(c => c && isDate(c.from) && isDate(c.to) && c.from <= c.to && days(c.from, c.to) < MAX_DAYS)
      .map(c => ({ from: c.from, to: c.to }))
      .sort((a, b) => a.from.localeCompare(b.from));
    const out = [];
    for (const c of sorted) if (!out.length || c.from > out[out.length - 1].to) out.push(c);
    return out.slice(0, 400);
  }

  // 每周先交的是哪一张 timesheet：{ 那一周的星期一: timesheet 的 key（timesheetKey）}，只存改过的周，留最近 200 周
  function cleanFirst(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return undefined;
    const keys = Object.keys(o).filter(k => isDate(k) && typeof o[k] === 'string' && o[k] && o[k].length <= 120).sort().slice(-200);
    if (!keys.length) return undefined;
    const out = {};
    for (const k of keys) out[k] = o[k];
    return out;
  }

  function clean(raw) {
    const src = raw && Array.isArray(raw.jobs) ? raw.jobs : [];
    const taken = new Set();       // 一种工作只归一个雇主
    const jobs = JOB_DEFAULTS.map((d, i) => {
      const s = src[i] && typeof src[i] === 'object' ? src[i] : {};
      const prior = {};
      if (s.prior && typeof s.prior === 'object') {
        for (const [y, p] of Object.entries(s.prior)) {
          if (/^\d{4}$/.test(y) && p && typeof p === 'object') prior[y] = { gross: num(p.gross), tax: num(p.tax), prsi: num(p.prsi) };
        }
      }
      const types = (Array.isArray(s.types) ? s.types : d.types).filter(k => TYPES[k] && !taken.has(k));
      types.forEach(k => taken.add(k));
      return {
        name: typeof s.name === 'string' ? s.name.trim().slice(0, 40) : d.name,
        types,
        freq: s.freq === 'week' || s.freq === 'month' ? s.freq : d.freq,
        basis: s.basis === 'cum' || s.basis === 'week1' ? s.basis : d.basis,
        credit: s.credit === undefined ? d.credit : num(s.credit),
        band: s.band === undefined ? d.band : num(s.band),
        allocHist: undefined,            // 下面 setAlloc 填上（从没改过分配时一直是 undefined，不存）
        holiday: s.holiday === undefined ? d.holiday : num(s.holiday, 100),
        holidayHist: undefined,          // 下面 setHol 填上（从没改过比例时一直是 undefined，不存）
        custom: cleanCustom(s.custom),
        prior,
        first: cleanFirst(s.first),      // 没改过时是 undefined，不存
      };
    });
    jobs.forEach((job, i) => {
      const s = src[i] && typeof src[i] === 'object' ? src[i] : {};
      if (Array.isArray(s.holidayHist)) setHol(job, s.holidayHist);
      if (Array.isArray(s.allocHist)) setAlloc(job, s.allocHist);
    });
    // 「怎么分」那一块填的预计工作量：每种工作有工作的那几周每周多少（小时 / 份）、一年几周；没填过的种类不存
    const plan = {};
    const rp = raw && raw.plan && typeof raw.plan === 'object' ? raw.plan : {};
    for (const k of Object.keys(TYPES)) {
      const v = rp[k];
      if (v && typeof v === 'object') plan[k] = { per: num(v.per, TYPES[k].unit === 'h' ? 168 : 100000), weeks: Math.round(num(v.weeks, 53)) };
    }
    // 「按这个月」填的：{ 'YYYY-MM': [每个雇主 { pay: 这个月大概工资, weeks: 按周发的分几周 }] }，没填的项不存；只留最近 6 个月
    const months = {};
    const rm = raw && raw.months && typeof raw.months === 'object' && !Array.isArray(raw.months) ? raw.months : {};
    for (const ym of Object.keys(rm).filter(k => /^\d{4}-(0[1-9]|1[0-2])$/.test(k)).sort().slice(-6)) {
      const list = Array.isArray(rm[ym]) ? rm[ym] : [];
      months[ym] = JOB_DEFAULTS.map((d, i) => {
        const x = list[i] && typeof list[i] === 'object' ? list[i] : {};
        const o = {};
        if (x.pay !== undefined && x.pay !== null && x.pay !== '') o.pay = num(x.pay, 1e6);
        if (x.weeks !== undefined && x.weeks !== null && x.weeks !== '') o.weeks = Math.round(num(x.weeks, 6));
        return o;
      });
    }
    return { jobs, plan, months };
  }

  let settings = clean(A.tax);
  // 以前只存在这台设备的设置：数据里还没有时搬过去，然后删掉旧的
  (function adopt() {
    let old = null;
    try { old = JSON.parse(localStorage.getItem(OLD_STORE) || 'null'); } catch { old = null; }
    if (!old) return;
    if (!A.tax) {
      settings = clean(old);
      A.saveTax(JSON.parse(JSON.stringify(settings)));
    }
    try { localStorage.removeItem(OLD_STORE); } catch { /* 忽略 */ }
  })();
  function save() { A.saveTax(JSON.parse(JSON.stringify(settings))); }
  const priorOf = (job, year) => job.prior[year] || { gross: 0, tax: 0, prsi: 0 };

  // sel：每张卡片选的那一期（存那一期里的一天；空的表示今天所在的那一期）。edit：正在调整日期的那一张
  // adviceMode：「怎么分」按这个月（'month'）还是按全年（'year'）；month：按哪个月（'YYYY-MM'，空的是本月）
  const ui = {
    sel: JOB_DEFAULTS.map(() => null), edit: null, year: thisYear(), detailOpen: false, settingsOpen: false, adviceOpen: false,
    adviceMode: 'month', month: null,
  };

  /* ================= 税 ================= */
  // 所得税：rate band 以内 20%，以上 40%，减去 tax credits（不会少于 0）
  const incomeTax = (gross, band, credit) =>
    Math.max(0, 0.2 * Math.min(gross, band) + 0.4 * Math.max(0, gross - band) - credit);
  // 税前挣到多少开始扣所得税
  const taxFreeUpTo = (band, credit) => (credit <= 0.2 * band ? credit / 0.2 : band + (credit - 0.2 * band) / 0.4);

  function uscOf(total, R) {
    if (total <= R.uscFree) return 0;
    let sum = 0, prev = 0;
    for (const [top, rate] of R.usc) {
      sum += Math.max(0, Math.min(total, top) - prev) * rate;
      if (total <= top) break;
      prev = top;
    }
    return sum;
  }

  const prsiRate = day => {
    const R = ratesFor(Number(day.slice(0, 4)));
    return R.prsi.reduce((r, [from, v]) => (day >= from ? v : r), R.prsi[0][1]);
  };
  // 一周的 PRSI：不超过 €352 不交；€352.01–€424 减去 PRSI credit（€12，每多 €6 少 €1）
  function prsiWeek(gross, rate) {
    if (gross <= PRSI_FREE) return 0;
    const credit = gross <= PRSI_TOP ? Math.max(0, PRSI_CREDIT - (gross - 352.01) / 6) : 0;
    return Math.max(0, rate * gross - credit);
  }

  // holiday pay 和 UCD 工资单一样一行一行算（'比例|单位|单价' → { k, rate, q }）：每一行的数量 × 比例先取两位小数，
  // 再乘单价（10 小时 × 8.64% = 0.864 → 0.86 小时，再 × 每小时多少）；一期里改过比例的分开算
  const holLine = (lines, k, unit, rate, q) => {
    const lk = `${k}|${unit}|${rate}`;
    const ln = lines.get(lk) || { k, unit, rate, q: 0 };
    ln.q += q;
    lines.set(lk, ln);
  };
  const holOfLines = lines => round2([...lines.values()].reduce((sum, l) => sum + round2(round2(l.q * l.k) * l.rate), 0));
  // 几条工作的税前（工资 + holiday pay，holiday pay 和工资单一样一行一行算）：申报建议 claimplan.js 算一次发工资用
  function grossOf(job, list) {
    const lines = new Map();
    let base = 0;
    for (const e of list) {
      const pay = A.payOf(e), k = holidayAt(job, e.date) / 100;
      base += pay;
      if (k > 0) holLine(lines, k, TYPES[e.type].unit === 'h' ? 'h' : 'item', rateOfEntry(e), A.qtyOf(e));
    }
    return round2(base + holOfLines(lines));
  }
  // 一条工作的单价（和 app.js 的 rateOf 一样：记录里写了就用记录的，没写用设置里的）
  const rateOfEntry = e => (e.rate !== null && e.rate !== undefined && e.rate !== '' ? Number(e.rate) : Number(A.settings.rates[e.type]) || 0);
  // 一条工作在哪一张 timesheet 里。按月发的（UCD）：同一周的小时（每种工作）算一张——UCD 的工资单上，
  // 一周三门课的小时是一起算的；份数每门课、每次交的各算一张（备注里的课程代码，打勾的日子不同就是分开交的）。
  // 按周发的：一周的都在一起（一期就是一周）。
  // on：交的先后。默认是打勾的那天，打了勾没记日子的（以前的勾）当作最早，还没打勾的当作最后交；申报建议排计划时自己给
  function timesheetOf(job, e, on) {
    if (job.freq !== 'month') return { key: 'week', type: e.type, unit: TYPES[e.type].unit, course: '', on: '' };
    if (on === undefined) on = A.isClaimed(e) ? (isDate(e.claimedOn) ? e.claimedOn : '0') : '~';
    if (TYPES[e.type].unit === 'h') return { key: `${e.type}|h`, type: e.type, unit: 'h', course: '', on };
    const course = A.courseCode ? A.courseCode(e.note) : '';
    return { key: [e.type, course, on].join('|'), type: e.type, unit: 'item', course, on };
  }
  // 把一条工作放进它那一周的那张 timesheet（工资、holiday pay、数量；同一张里最早交的那次算这张的先后）
  function addToWeek(w, job, e, pay, k, q, on) {
    if (e.date > w.last) w.last = e.date;
    const ts = timesheetOf(job, e, on);
    const s = w.sheets.get(ts.key) || { ...ts, base: 0, hol: 0, q: 0 };
    s.base += pay;
    s.hol += pay * k;
    s.q += q;
    if (ts.on < s.on) s.on = ts.on;
    w.sheets.set(ts.key, s);
  }
  // 一周里的几张 timesheet 按交的先后排：设置里选过先交哪张的放第一；其余按打勾的日子，同一天的大的在前
  function sheetOrder(job, wk, w) {
    const list = [...w.sheets.values()].sort((a, b) => a.on.localeCompare(b.on) || b.base - a.base || a.key.localeCompare(b.key));
    const pick = job.first && job.first[wk];
    const k = pick ? list.findIndex(s => s.key === pick) : -1;
    if (k > 0) list.unshift(list.splice(k, 1)[0]);
    return list;
  }
  // 一周的 PRSI：先交的那张连同它的 holiday pay 按一周算（€352 以内不扣、€352.01–€424 有 PRSI credit）；
  // 后交的几张没有 PRSI week，只按工资全额扣（工资单上全额扣的那部分不含 holiday pay）。
  // 结果记在 w 上，卡片里每周的 PRSI 照着写
  function weekPrsi(job, wk, w) {
    const rate = prsiRate(w.last);
    const list = sheetOrder(job, wk, w);
    const first = list[0];
    w.rate = rate;
    w.list = list;
    w.firstAmt = round2(first ? first.base + first.hol : 0);
    w.firstPrsi = prsiWeek(w.firstAmt, rate);
    w.rest = round2(list.slice(1).reduce((s, x) => s + x.base, 0));
    w.restPrsi = rate * w.rest;
    w.prsi = w.firstPrsi + w.restPrsi;
    return w.prsi;
  }
  // 一次发工资里报的这些工作的 PRSI（按月发的雇主；申报建议 claimplan.js 用，和卡片一样的算法）：
  // list：[{ e, on }]，on 是交的先后（小的先交）；used：之前几次发工资已经算过的周——那几周再交的没有免征额，全额扣。
  // 返回 { prsi, weeks: 这次算到的周 }
  function runPrsi(job, list, used) {
    const weeks = new Map();
    for (const { e, on } of list) {
      const wk = weekOf(e.date);
      const w = weeks.get(wk) || { last: e.date, sheets: new Map() };
      addToWeek(w, job, e, A.payOf(e), holidayAt(job, e.date) / 100, A.qtyOf(e), on);
      weeks.set(wk, w);
    }
    let prsi = 0;
    for (const [wk, w] of weeks) {
      prsi += used && used.has(wk)
        ? prsiRate(w.last) * [...w.sheets.values()].reduce((s, x) => s + x.base, 0)
        : weekPrsi(job, wk, w);
    }
    return { prsi, weeks: new Set(weeks.keys()) };
  }

  /* ================= 结算期 ================= */
  // 自动分界（每一期的最后一天）：按周发是每个星期日，按月发是每月最后一天
  function autoEnds(freq, from, to) {
    const out = [];
    const end = parseYmd(to);
    if (freq === 'week') {
      for (let d = addDays(mondayOf(parseYmd(from)), 6); d <= end; d = addDays(d, 7)) out.push(ymd(d));
    } else {
      const a = parseYmd(from);
      for (let m = a.getMonth(), y = a.getFullYear(); new Date(y, m, 1) <= end; m++) out.push(ymd(new Date(y, m + 1, 0)));
    }
    return out;
  }

  // 一个雇主从 from 到 to 的每一期 { from, to, custom }，首尾相接。调整过的那几段原样是一期；
  // 自动分界落在它们里面、或者离它们的头尾太近（剩下零碎几天）时不要
  function periodList(job, from, to) {
    const gap = GAP[job.freq];
    const ends = new Set();
    for (const c of job.custom) { ends.add(shift(c.from, -1)); ends.add(c.to); }
    for (const d of autoEnds(job.freq, from, to)) {
      const skip = job.custom.some(c => {
        if (d >= c.from && d < c.to) return true;
        const before = days(d, shift(c.from, -1));
        const after = days(c.to, d);
        return (before > 0 && before < gap) || (after > 0 && after < gap);
      });
      if (!skip) ends.add(d);
    }
    const out = [];
    let start = from;
    for (const e of [...ends].sort()) {
      if (e < start || e > to) continue;
      out.push({ from: start, to: e });
      start = shift(e, 1);
    }
    if (start <= to) out.push({ from: start, to });
    for (const p of out) p.custom = job.custom.some(c => c.from === p.from && c.to === p.to);
    return out;
  }

  // 算一遍：每个雇主的每一期（工资、holiday pay、税前、所得税、PRSI、到手）。
  // 范围是日历里最早到最晚的那一年、今天和选的年份，前后各多一年
  function compute() {
    const all = A.between('1900-01-01', '9999-12-31');
    const years = [thisYear(), ui.year];
    if (all.length) years.push(Number(all[0].date.slice(0, 4)), Number(all[all.length - 1].date.slice(0, 4)));
    for (const j of settings.jobs) for (const c of j.custom) years.push(Number(c.from.slice(0, 4)), Number(c.to.slice(0, 4)));
    const from = `${Math.min(...years) - 1}-01-01`, to = `${Math.max(...years) + 1}-12-31`;

    return settings.jobs.map((job, i) => {
      const P = PER[job.freq];
      const periods = periodList(job, from, to).map(p => ({
        ...p,
        year: Number(p.to.slice(0, 4)),        // 一期算在结束的那一年
        idx: job.freq === 'month' ? Number(p.to.slice(5, 7)) : Math.min(PER.week, Math.ceil(dayOfYear(p.to) / 7)),
        base: 0, hol: 0, holH: 0, gross: 0, qty: {}, n: 0, open: 0, weeks: new Map(),
        holX: { h: 0, item: 0 },  // holiday pay 多出来的小时（h）和份数（item），分开记
        // 按小时算的工作：小时、工资、用过的单价。holiday pay 除以平均每小时多少 = 相当于几小时的工资（holEq）
        hrs: 0, hPay: 0, hRates: new Set(), rate: 0, holEq: 0,
        // holiday pay 一行一行算（和 UCD 工资单一样）：'比例|单位|单价' → { k, unit, rate, q: 这一期的数量 }
        holLines: new Map(),
        paye: 0, prsi: 0, net: 0, cumBefore: 0,
      }));
      // 记录按日期排好，结算期首尾相接：一路往后放
      let pi = 0;
      for (const e of all) {
        if (!job.types.includes(e.type)) continue;
        while (pi < periods.length - 1 && periods[pi].to < e.date) pi++;
        const p = periods[pi];
        const pay = A.payOf(e), q = A.qtyOf(e);
        const k = holidayAt(job, e.date) / 100;    // 这一天的比例：改比例以前的工作照旧
        p.base += pay;
        // 工资单上 HOLIDAY PAY HOURS 的算法：小时和份数加在一起乘比例（UCD 把份数也当成小时），只用来对工资单
        p.holH += q * k;
        const u = TYPES[e.type].unit === 'h' ? 'h' : 'item';
        p.holX[u] += q * k;
        if (u === 'h' && q > 0) { p.hrs += q; p.hPay += pay; p.hRates.add(round2(pay / q)); }
        if (k > 0) holLine(p.holLines, k, u, rateOfEntry(e), q);
        p.qty[e.type] = (p.qty[e.type] || 0) + q;
        p.n++;
        if (!A.isClaimed(e)) p.open++;
        // 这一周：哪几张 timesheet（各自的工资、holiday pay、数量）
        const wk = weekOf(e.date);
        const w = p.weeks.get(wk) || { last: e.date, sheets: new Map() };
        addToWeek(w, job, e, pay, k, q);
        p.weeks.set(wk, w);
      }
      // 所得税和 PRSI。Cumulative 在同一年里从 1 月 1 日累计（加上没记在日历里的那部分）
      const run = new Map();     // 年 → { gross: 到这一期之前的税前, paid: 到这一期之前扣的所得税 }
      for (const p of periods) {
        p.base = round2(p.base);
        p.hol = holOfLines(p.holLines);
        p.gross = round2(p.base + p.hol);
        // holiday pay 相当于几小时的工资：除以这一期按小时的工作平均每小时多少；这一期只有份数的，按设置里的单价
        p.rate = p.hrs > 0 ? p.hPay / p.hrs : baseRate(job);
        p.holEq = p.rate > 0 ? p.hol / p.rate : 0;
        let r = run.get(p.year);
        if (!r) { const pr = priorOf(job, p.year); run.set(p.year, (r = { gross: pr.gross, paid: pr.tax })); }
        p.cumBefore = r.gross;
        r.gross += p.gross;
        if (!p.gross) continue;
        const al = allocAt(job, p.to);       // 这一期发工资时的分配（改分配以前的各期照旧）
        if (job.basis === 'week1') {
          p.paye = round2(incomeTax(p.gross, al.band / P, al.credit / P));
        } else {
          const due = round2(incomeTax(r.gross, (al.band * p.idx) / P, (al.credit * p.idx) / P));
          p.paye = round2(due - r.paid);      // 可能是负的：Cumulative 下多扣的这一次发工资时退回
          r.paid = due;
        }
        p.prsi = round2([...p.weeks].reduce((s, [wk, w]) => s + weekPrsi(job, wk, w), 0));
        p.net = round2(p.gross - p.paye - p.prsi);
      }
      return { job, i, periods };
    });
  }

  // 某一天落在哪一期（超出范围时取最前或最后一期）
  const indexAt = (periods, day) => {
    const k = periods.findIndex(p => p.from <= day && day <= p.to);
    return k >= 0 ? k : (day < periods[0].from ? 0 : periods.length - 1);
  };
  const selIndex = m => indexAt(m.periods, ui.sel[m.i] || ymd(today()));

  // 一年的合计：结束在这一年的各期，加上没记在日历里的
  function yearTotals(model, year) {
    const R = ratesFor(year);
    const jobs = model.map(({ job, i, periods }) => {
      const ps = periods.filter(p => p.year === year && p.gross > 0);
      const pr = priorOf(job, year);
      const sum = f => ps.reduce((s, p) => s + p[f], 0);
      return {
        job, i, ps, pr, base: sum('base'), hol: sum('hol'), holEq: sum('holEq'),
        // 有 holiday pay 却换算不成小时的期（没有按小时的工作，设置里也没有单价）：合计就改写多出来的小时和份数
        holEqMiss: ps.some(p => p.hol > 0 && !(p.holEq > 0)),
        holXh: ps.reduce((s, p) => s + p.holX.h, 0), holXi: ps.reduce((s, p) => s + p.holX.item, 0),
        gross: sum('gross') + pr.gross, paye: sum('paye') + pr.tax, prsi: sum('prsi') + pr.prsi,
      };
    });
    const tot = f => jobs.reduce((s, j) => s + j[f], 0);
    const gross = tot('gross');
    // 全年的额度：这一年最后的分配加起来（一年里改分配只是在雇主之间挪，合计不变）
    const credit = settings.jobs.reduce((s, j) => s + allocAt(j, `${year}-12-31`).credit, 0);
    const band = settings.jobs.reduce((s, j) => s + allocAt(j, `${year}-12-31`).band, 0);
    const it = round2(incomeTax(gross, band, credit));
    const usc = round2(uscOf(gross, R));
    const paye = tot('paye'), prsi = tot('prsi');
    return {
      R, jobs, gross, it, usc, paye, prsi,
      base: tot('base'), hol: tot('hol'), holEq: tot('holEq'), holEqMiss: jobs.some(j => j.holEqMiss),
      holXh: tot('holXh'), holXi: tot('holXi'),
      hasPrior: jobs.some(j => j.pr.gross > 0),
      refund: round2(paye - it), net: round2(gross - it - usc - prsi),
    };
  }

  /* ================= 格式 ================= */
  const money = n => A.fmtMoney(n);
  const pct = n => new Intl.NumberFormat(A.locale, { style: 'percent', maximumFractionDigits: 2 }).format(n);
  const numFmt = n => A.F.num.format(round2(n));
  const dFmt = withYear => new Intl.DateTimeFormat(A.locale, withYear ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
  const mFmt = () => new Intl.DateTimeFormat(A.locale, { year: 'numeric', month: 'long' });
  const spanLabel = (a, b, withYear = false) => `${dFmt(withYear).format(parseYmd(a))} – ${dFmt(withYear).format(parseYmd(b))}`;
  // 整个自然月写月份，其他写起止日期（跨年或要求时带上年份）
  const periodLabel = (p, withYear = false) => (p.from.slice(8) === '01' && p.to === monthEndOf(p.from)
    ? mFmt().format(parseYmd(p.from))
    : spanLabel(p.from, p.to, withYear || p.from.slice(0, 4) !== p.to.slice(0, 4)));
  const jobName = (job, i) => job.name || t('tax.job', { n: i + 1 });
  const jobMeta = job => `${t(job.freq === 'week' ? 'tax.weekly' : 'tax.monthly')} · ${t(job.basis === 'week1' ? 'tax.week1' : 'tax.cum')}`;
  // 按小时算的那种工作每小时税前多少（含今天的 holiday pay 比例），用来把「还差多少钱」换算成大约几小时
  function hourly(job) {
    return baseRate(job) * (1 + holidayAt(job, ymd(today())) / 100);
  }
  // 设置里这个雇主按小时算的工作每小时多少（不含 holiday pay；没有时是 0）
  function baseRate(job) {
    const k = job.types.find(x => TYPES[x].unit === 'h' && A.settings.rates[x] > 0);
    return k ? A.settings.rates[k] : 0;
  }
  // 小时和份数写在一起（「12 小时 · 30 份」）：{ h, item }，是 0 的不写
  const qtyText = ({ h, item }) => [
    h > 0 ? t('tax.qtyH', { n: numFmt(h) }) : '',
    item > 0 ? t('tax.qtyItem', { n: numFmt(item), count: round2(item) }) : '',
  ].filter(Boolean).join(' · ');
  // 一期里每种工作的数量按单位加起来：{ h: 小时, item: 份数 }
  const qtyByUnit = qty => {
    const o = { h: 0, item: 0 };
    for (const [k, v] of Object.entries(qty)) o[TYPES[k].unit === 'h' ? 'h' : 'item'] += v;
    return o;
  };
  // 一年里用过的比例，按先后：年初那天的，加上这一年里改的
  const yearHol = (job, year) => {
    const ks = [holidayAt(job, `${year}-01-01`)];
    for (const x of holSteps(job)) if (x.from > `${year}-01-01` && x.from <= `${year}-12-31` && x.pct !== ks[ks.length - 1]) ks.push(x.pct);
    return ks;
  };
  const hoursText = (amount, job) => {
    const h = hourly(job);
    return h > 0 ? t('tax.hours', { n: A.F.num.format(Math.floor((amount / h) * 10) / 10) }) : '';
  };
  const chev = '<svg class="i-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3"/></svg>';

  /* ================= 雇主卡片 ================= */
  // 下拉列哪几期：近一年里（结束在一年以内的）有记录的每一期，以后的期有记录也列；
  // 本期和选中的那一期总在里面。新的在前，按年分组；有记录的写上税前多少
  function options(m, sel, cur) {
    const td = today();
    const since = ymd(new Date(td.getFullYear() - 1, td.getMonth(), td.getDate()));
    const groups = new Map();
    for (let k = m.periods.length - 1; k >= 0; k--) {
      const p = m.periods[k];
      const listed = k === cur || k === sel || (p.n > 0 && (k > cur || p.to >= since));
      if (!listed) continue;
      if (!groups.has(p.year)) groups.set(p.year, []);
      const label = [periodLabel(p), p.n ? money(p.gross) : '', k === cur ? t('tax.nowP') : ''].filter(Boolean).join(' · ');
      groups.get(p.year).push(`<option value="${p.from}"${k === sel ? ' selected' : ''}>${esc(label)}</option>`);
    }
    return [...groups].map(([y, opts]) => `<optgroup label="${y}">${opts.join('')}</optgroup>`).join('');
  }

  // 这一期的数字，和工资单一样：工资 + holiday pay = 税前，减去所得税和 PRSI 是到手。
  // 工资下面写实际做的小时和份数，holiday pay 下面写相当于几小时的工资（换算不了时写多出来的小时和份数），
  // 税前下面一整行写 holiday pay 怎么算。
  // 没有 holiday pay 的雇主（比例是 0，例如 Unijobs）不写 holiday pay，税前占两格，到手还在右下角
  function kvHtml(m, p) {
    const cell = (key, value, sub = '', cls = '') =>
      `<div${cls ? ` class="${cls}"` : ''}><dt>${esc(t(key))}</dt><dd class="num">${esc(value)}${sub ? `<small>${esc(sub)}</small>` : ''}</dd></div>`;
    const hasHol = p.hol > 0 || holidayAt(m.job, p.to) > 0;
    const extra = qtyText(p.holX);
    const holSub = p.holEq > 0 ? t('tax.holEq', { n: numFmt(p.holEq) }) : extra ? t('tax.holExtra', { list: extra }) : '';
    return `<dl class="tax-kv">` +
      cell('tax.base', money(p.base), qtyText(qtyByUnit(p.qty))) +
      (hasHol ? cell('tax.holiday', money(p.hol), holSub) : '') +
      cell('tax.gross', money(p.gross), '', hasHol ? '' : 'is-wide') +
      (p.hol > 0 ? holCalcHtml(p) : '') +
      cell('tax.paye', money(p.paye), '', p.paye > 0 ? 'is-bad' : '') +
      cell('tax.prsi', money(p.prsi), '', p.prsi > 0 ? 'is-bad' : '') +
      cell('tax.net', money(p.net), '', 'is-hl') + `</dl>`;
  }

  // 税前下面一整行：Holiday pay 和工资单一样一行一行算（和 compute 一样）：
  // 小时数 × 比例、份数 × 比例各取两位小数，再乘各自的单价加起来（后面括号里写出这两步）。
  // 有份数、或者小时的单价不止一种时，再写按每小时多少算是几小时的工资；
  // 有份数时再写一句工资单上 HOLIDAY PAY HOURS 的数：UCD 把份数也当成小时加进去，(小时 + 份数) × 比例
  function holCalcHtml(p) {
    const lines = [...p.holLines.values()].filter(l => l.q > 0);
    const qty = (n, unit) => (unit === 'h' ? t('tax.qtyH', { n: numFmt(n) }) : t('tax.qtyItem', { n: numFmt(n), count: round2(n) }));
    const parts = lines.map(l => t('tax.calcLine', { qty: qty(round2(l.q * l.k), l.unit), rate: money(l.rate) }));
    let text = t('tax.calcHol', { parts: parts.join(' + '), hol: money(p.hol) }) +
      t('tax.calcFrom', { list: lines.map(l => t('tax.calcFromItem', { qty: qty(l.q, l.unit), pct: pct(l.k), hq: numFmt(round2(l.q * l.k)) })).join(t('tax.advJoin')) });
    if (p.holEq > 0 && (p.holX.item > 0 || p.hRates.size > 1)) {
      text += t(p.hRates.size > 1 ? 'tax.calcEqAvg' : 'tax.calcEq', { rate: money(p.rate), n: numFmt(p.holEq) });
    }
    if (p.holX.item > 0) {
      const w = qtyByUnit(p.qty), ks = [...new Set(lines.map(l => l.k))];
      const sum = ks.length > 1 ? ''
        : t('tax.calcSlipSum', { qty: w.h > 0 ? `(${numFmt(w.h)} + ${numFmt(w.item)})` : numFmt(w.item), pct: pct(ks[0]) });
      text += t('tax.calcSlip', { sum, n: numFmt(p.holH) });
    }
    return `<div class="tax-kv-calc"><dt>${esc(t('tax.holiday'))}</dt><dd>${esc(text)}</dd></div>`;
  }

  function workLine(m, p) {
    if (!p.n) return `<p class="tax-work">${esc(t('tax.noWorkP'))}</p>`;
    const parts = m.job.types.filter(k => p.qty[k]).map(k => `${TYPES[k].label} ${A.fmtQty(k, p.qty[k])}`);
    parts.push(t('cal.records', { n: p.n }));
    if (p.open) parts.push(t('tax.workOpen', { n: p.open }));
    return `<p class="tax-work">${esc(parts.join(' · '))}</p>`;
  }

  // 离开始扣所得税还差多少：Week 1 看这一期本身，Cumulative 看从 1 月 1 日累计到这一期
  function taxLine(m, p) {
    const { job } = m;
    const P = PER[job.freq];
    const al = allocAt(job, p.to);
    const limit = job.basis === 'week1'
      ? taxFreeUpTo(al.band / P, al.credit / P)
      : taxFreeUpTo((al.band * p.idx) / P, (al.credit * p.idx) / P);
    const left = round2(limit - (job.basis === 'week1' ? p.gross : p.cumBefore + p.gross));
    return left >= 0
      ? `<p class="tax-msg is-ok">${esc(t('tax.below', { amount: money(left), hours: hoursText(left, job) }))}</p>`
      : `<p class="tax-msg is-bad">${esc(t('tax.over', { amount: money(-left), tax: money(Math.max(0, p.paye)) }))}</p>`;
  }

  // 一张 timesheet 怎么写：Demonstration 12 小时（€…）、Correction 课程代码 100 份（€…）
  const sheetLabel = s => t('tax.sheet', {
    type: TYPES[s.type].label + (s.course ? ` ${s.course}` : ''),
    qty: s.unit === 'h' ? t('tax.qtyH', { n: numFmt(s.q) }) : t('tax.qtyItem', { n: numFmt(s.q), count: round2(s.q) }),
    amount: money(round2(s.base)),
  });

  // 每一周的 PRSI（这一期里按周一到周日分开）；这一期还没有工作、又是今天所在的那一期时写今天这一周。
  // 一周只有一张 timesheet 时：这周多少钱（含 holiday pay）、扣不扣、离 €352 还差多少。
  // 有几张时：先交的那张加上这周的 holiday pay 扣不扣，后交的几张全额扣多少，旁边选先交的是哪张（照工资单改）
  function weekLines(m, p) {
    const td = ymd(today());
    const list = [...p.weeks.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    if (!list.length) {
      if (td < p.from || td > p.to) return '';
      list.push([weekOf(td), { last: td, sheets: new Map() }]);
    }
    let split = false;
    const items = list.map(([wk, w]) => {
      if (!w.list) weekPrsi(m.job, wk, w);      // 工资是 0 的期 compute 没算到
      const end = shift(wk, 6);
      const week = spanLabel(wk < p.from ? p.from : wk, end > p.to ? p.to : end);
      if (w.list.length < 2) {
        const g = w.firstAmt;
        return g <= PRSI_FREE
          ? `<li class="is-ok">${esc(t('tax.wkFree', { week, amount: money(g), left: money(round2(PRSI_FREE - g)), hours: hoursText(PRSI_FREE - g, m.job) }))}</li>`
          : `<li class="is-bad">${esc(t('tax.wkPaid', { week, amount: money(g), prsi: money(round2(w.prsi)) }))}</li>`;
      }
      split = true;
      const [first, ...rest] = w.list;
      const text = t('tax.wkSplit', {
        week, first: sheetLabel(first), amount: money(w.firstAmt),
        res: w.firstPrsi > 0.004 ? t('tax.wkSplitPaid', { prsi: money(round2(w.firstPrsi)) }) : t('tax.wkSplitFree'),
        rest: rest.map(sheetLabel).join(t('tax.advJoin')), pct: pct(w.rate), prsi: money(round2(w.restPrsi)),
      });
      const opts = w.list.map(s => `<option value="${esc(s.key)}"${s === first ? ' selected' : ''}>${esc(sheetLabel(s))}</option>`).join('');
      return `<li class="${w.prsi > 0.004 ? 'is-bad' : 'is-ok'}"><span>${esc(text)}</span>` +
        `<label class="tax-wk-first"><span>${esc(t('tax.wkFirstPick'))}</span>` +
        `<select class="input" data-tx="first" data-week="${wk}">${opts}</select></label></li>`;
    });
    return `<div class="tax-weeks-box"><span class="tax-mini-head">${esc(t('tax.prsiHead'))}</span><ul class="tax-weeks">` +
      items.join('') + `</ul>` + (split ? `<p class="hint tax-wk-hint">${esc(t('tax.wkOrder'))}</p>` : '') + `</div>`;
  }

  const editWeeks = () => {
    const e = ui.edit;
    return e && isDate(e.from) && isDate(e.to) && e.from <= e.to ? t('tax.weeksN', { n: weeksIn(e) }) : '';
  };
  function editorHtml(p) {
    const e = ui.edit;
    return `<div class="tax-edit" role="group" aria-label="${esc(t('tax.edit'))}"><div class="tax-edit-row">` +
      `<label class="field"><span class="field-label">${esc(t('stats.start'))}</span><input class="input" type="date" data-tx="from" value="${esc(e.from)}"></label>` +
      `<span class="range-sep">${esc(t('stats.to'))}</span>` +
      `<label class="field"><span class="field-label">${esc(t('stats.end'))}</span><input class="input" type="date" data-tx="to" value="${esc(e.to)}"></label>` +
      `<span class="tax-edit-weeks num" data-tx-weeks>${esc(editWeeks())}</span></div>` +
      `<p class="hint">${esc(t('tax.editHint'))}</p><div class="tax-edit-actions">` +
      `<button type="button" class="btn btn-primary btn-sm" data-tx="save">${esc(t('btn.save'))}</button>` +
      `<button type="button" class="btn btn-sm" data-tx="cancel">${esc(t('btn.cancel'))}</button>` +
      (p.custom ? `<button type="button" class="btn btn-sm btn-plain" data-tx="auto">${esc(t('tax.resetOne'))}</button>` : '') +
      `</div></div>`;
  }

  function cardHtml(m) {
    const { job, i, periods } = m;
    const cur = indexAt(periods, ymd(today()));
    const sel = selIndex(m);
    const p = periods[sel];
    const editing = !!(ui.edit && ui.edit.i === i);
    const arrow = (tx, key, off, d) =>
      `<button type="button" class="icon-btn" data-tx="${tx}" aria-label="${esc(t(key))}" title="${esc(t(key))}"${off ? ' disabled' : ''}>` +
      `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg></button>`;
    return `<section class="tax-emp t-${job.types[0]}" data-emp="${i}" aria-labelledby="tax-emp-${i}">` +
      `<header class="tax-emp-head"><h3 id="tax-emp-${i}">${esc(jobName(job, i))}</h3>` +
      `<span class="tax-emp-types">${job.types.map(k => `<span class="t-${k}"><span class="dot"></span>${esc(TYPES[k].label)}</span>`).join('')}</span>` +
      `<span class="tax-emp-meta">${esc(jobMeta(job))}</span></header>` +
      `<div class="tax-nav">${arrow('prev', 'tax.prevP', sel <= 0, 'M10 3L5 8l5 5')}` +
      `<span class="select-wrap plain wide"><select data-tx="pick" aria-label="${esc(t('tax.pickP'))}">${options(m, sel, cur)}</select>${chev}</span>` +
      arrow('next', 'tax.nextP', sel >= periods.length - 1, 'M6 3l5 5-5 5') +
      `<button type="button" class="btn btn-sm" data-tx="now"${sel === cur ? ' disabled' : ''}>${esc(t('tax.nowP'))}</button></div>` +
      `<p class="tax-pmeta"><span class="num">${esc(periodLabel(p, p.year !== thisYear()))}</span>` +
      `<span>${esc(t('tax.weeksN', { n: weeksIn(p) }))}</span>` +
      `<span class="tax-tag${p.custom ? ' is-custom' : ''}">${esc(t(p.custom ? 'tax.customTag' : 'tax.autoTag'))}</span>` +
      `<button type="button" class="link" data-tx="edit" aria-expanded="${editing}">${esc(t('tax.edit'))}</button>` +
      (p.n ? `<button type="button" class="link" data-tx="show">${esc(t('tax.show'))}</button>` : '') + `</p>` +
      (editing ? editorHtml(p) : '') +
      kvHtml(m, p) + workLine(m, p) + taxLine(m, p) + cardExtra(m, p, sel === cur) + weekLines(m, p) +
      `</section>`;
  }

  // 别的文件（例如申报建议）往卡片里加的内容：kit.cardExtra 是一个函数时，把它返回的 HTML 放在所得税那一行下面。
  // 它自己负责转义；出错时只是不加，卡片照常画
  function cardExtra(m, p, current) {
    if (typeof kit.cardExtra !== 'function') return '';
    try {
      return String(kit.cardExtra({ job: m.job, index: m.i, period: p, periods: m.periods, current }) || '');
    } catch (err) {
      console.error(err);
      return '';
    }
  }

  /* ================= 全年 ================= */
  function yearHtml(model, visible) {
    const year = ui.year;
    const Y = yearTotals(model, year);
    const R = Y.R;

    const years = new Set([thisYear(), year]);
    for (const m of model) for (const p of m.periods) if (p.gross > 0) years.add(p.year);
    for (const j of settings.jobs) for (const y of Object.keys(j.prior)) years.add(Number(y));
    const yearOpts = [...years].sort((a, b) => b - a)
      .map(y => `<option value="${y}"${y === year ? ' selected' : ''}>${y}</option>`).join('');

    const stat = (label, value, sub, cls = '') =>
      `<div class="tax-stat${cls}"><span class="tax-stat-label">${esc(label)}</span>` +
      `<span class="tax-stat-value num">${esc(value)}</span>${sub ? `<span class="tax-stat-sub">${esc(sub)}</span>` : ''}</div>`;
    const back = Y.refund >= 0;
    const holX = qtyText({ h: Y.holXh, item: Y.holXi });
    const holEq = Y.holEq > 0 && !Y.holEqMiss ? t('tax.holEq', { n: numFmt(Y.holEq) }) : holX ? t('tax.holExtra', { list: holX }) : '';
    const holSub = [holEq, Y.hasPrior ? t('tax.sHolPrior') : '']
      .filter(Boolean).join(' · ');
    const stats =
      stat(t('tax.sGross'), money(Y.gross), '') +
      stat(t('tax.holiday'), money(Y.hol), holSub) +
      stat(t('tax.sDue'), money(Y.it + Y.usc), t('tax.sDueSub', { it: money(Y.it), usc: Y.usc > 0 ? money(Y.usc) : t('tax.uscExempt') })) +
      stat(t('tax.sPaid'), money(Y.paye), t('tax.sPaidSub')) +
      stat(t(back ? 'tax.sRefund' : 'tax.sOwe'), money(Math.abs(Y.refund)), '', back ? (Y.refund > 0 ? ' is-good' : '') : ' is-bad') +
      stat(t('tax.prsi'), money(Y.prsi), t('tax.sPrsiSub')) +
      stat(t('tax.sNet'), money(Y.net), t('tax.sNetSub'), ' is-hl');

    // 每一期的明细：点一行，那张卡片跳到这一期
    const rows = Y.jobs.flatMap(j => j.ps.map(p => ({ j, p })))
      .sort((a, b) => a.p.from.localeCompare(b.p.from) || a.j.i - b.j.i);
    const priors = Y.jobs.filter(j => j.pr.gross || j.pr.tax || j.pr.prsi);
    const cells = list => list.map(v => `<td class="r num">${esc(money(v))}</td>`).join('');
    const table = !rows.length && !priors.length
      ? `<p class="hint">${esc(t('tax.noPeriodsY', { year }))}</p>`
      : `<div class="table-wrap"><table class="table"><thead><tr><th>${esc(t('tax.thPeriod'))}</th><th>${esc(t('tax.thJob'))}</th>` +
        ['tax.base', 'tax.holiday', 'tax.gross', 'tax.paye', 'tax.prsi', 'tax.net'].map(k => `<th class="r">${esc(t(k))}</th>`).join('') +
        `</tr></thead><tbody>` +
        priors.map(j => `<tr><td>${esc(t('tax.priorRow'))}</td><td>${esc(jobName(j.job, j.i))}</td>` +
          `<td class="r num zero">—</td><td class="r num zero">—</td>` +
          cells([j.pr.gross, j.pr.tax, j.pr.prsi, j.pr.gross - j.pr.tax - j.pr.prsi]) + `</tr>`).join('') +
        rows.map(({ j, p }) => {
          const go = visible.includes(j.i) ? ` data-tx="row" data-emp="${j.i}" data-from="${p.from}" tabindex="0"` : '';
          return `<tr${go}${p.paye > 0 ? ' class="tax-hit"' : ''}><td class="num">${esc(periodLabel(p))}</td><td>${esc(jobName(j.job, j.i))}</td>` +
            cells([p.base, p.hol, p.gross, p.paye, p.prsi, p.net]) + `</tr>`;
        }).join('') +
        `</tbody><tfoot><tr><td colspan="2">${esc(t('th.total'))}</td>` +
        cells([Y.base, Y.hol, Y.gross, Y.paye, Y.prsi, Y.gross - Y.paye - Y.prsi]) +
        `</tr></tfoot></table></div>`;

    const prsiText = R.prsi.length > 1
      ? t('tax.prsiRates', { a: pct(R.prsi[0][1]), b: pct(R.prsi[1][1]), date: dFmt(false).format(parseYmd(R.prsi[1][0])) })
      : pct(R.prsi[0][1]);
    const notes = [
      R.year !== year ? t('tax.ratesFallback', { year, used: R.year }) : '',
      t('tax.rates', {
        year: R.year, free: money(R.uscFree), prsi: prsiText,
        bands: R.usc.map(([, r]) => pct(r)).join(' / '), tops: R.usc.slice(0, -1).map(([top]) => money(top)).join(' / '),
      }),
      t('tax.prsiNote'),
      ...settings.jobs.filter(j => j.types.length && yearHol(j, year).some(k => k > 0)).map(j => {
        const ks = yearHol(j, year), last = ks[ks.length - 1];
        return t('tax.holNote', {
          name: jobName(j, settings.jobs.indexOf(j)), pct: ks.map(k => pct(k / 100)).join(' → '), share: pct(last / (100 + last)),
        });
      }),
      t('tax.crossYear'),
      t('tax.allWork'),
      t('tax.guide'),
    ].filter(Boolean);

    return `<div class="tax-year-head"><h3>${esc(t('tax.yearLabel'))}</h3>` +
      `<span class="select-wrap plain"><select data-tx="year" aria-label="${esc(t('tax.yearAria'))}">${yearOpts}</select>${chev}</span></div>` +
      `<div class="tax-stats">${stats}</div>` +
      `<p class="tax-claim">${esc(t('tax.claim', { next: year + 1, year, last: year + 4 }))}</p>` +
      `<details class="tax-detail"${ui.detailOpen ? ' open' : ''}><summary>${esc(t('tax.detailsHead', { year }))}</summary>${table}</details>` +
      `<ul class="tax-notes">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
  }

  /* ================= 雇主和税务设置（收起来放在最下面） ================= */
  function settingsHtml() {
    const cur = esc(A.settings.currency || '€');
    const sel = (k, value, options) =>
      `<span class="select-wrap plain wide"><select data-k="${k}">` +
      options.map(([v, key]) => `<option value="${v}"${v === value ? ' selected' : ''}>${esc(t(key))}</option>`).join('') +
      `</select>${chev}</span>`;
    const moneyInput = (k, v, step = '1') =>
      `<span class="input-unit"><span>${cur}</span><input type="number" data-k="${k}" min="0" step="${step}" inputmode="decimal" value="${v || ''}" placeholder="0"></span>`;

    const jobs = settings.jobs.map((job, i) => `<div class="tax-jobset" data-job="${i}" role="group" aria-labelledby="tax-job-${i}">` +
      `<h4 id="tax-job-${i}">${esc(t('tax.job', { n: i + 1 }))}</h4>` +
      `<label class="field"><span class="field-label">${esc(t('tax.name'))}</span>` +
      `<input class="input" type="text" data-k="name" maxlength="40" autocomplete="off" value="${esc(job.name)}"></label>` +
      `<div class="field"><span class="field-label">${esc(t('tax.types'))}</span><div class="tax-types">` +
      Object.keys(TYPES).map(k => `<label class="check-row t-${k}"><input type="checkbox" data-k="type" value="${k}"${job.types.includes(k) ? ' checked' : ''}>` +
        `<span class="dot"></span>${esc(TYPES[k].label)}</label>`).join('') + `</div></div>` +
      `<div class="field-row cols-2">` +
      `<label class="field"><span class="field-label">${esc(t('tax.freq'))}</span>${sel('freq', job.freq, [['week', 'tax.weekly'], ['month', 'tax.monthly']])}</label>` +
      `<label class="field"><span class="field-label">${esc(t('tax.basis'))}</span>${sel('basis', job.basis, [['week1', 'tax.week1'], ['cum', 'tax.cum']])}</label>` +
      `</div><div class="field-row cols-2">` +
      `<label class="field"><span class="field-label">${esc(t('tax.credit'))}</span>${moneyInput('credit', job.credit)}</label>` +
      `<label class="field"><span class="field-label">${esc(t('tax.band'))}</span>${moneyInput('band', job.band)}</label>` +
      `</div>` +
      // 改过的分配（updateAlloc 填）：每一段一行，每次修改从哪天起可以照工资单改，也可以删掉
      `<div class="field tax-alloc" data-alloc hidden><span class="field-label">${esc(t('tax.allocHead'))}</span>` +
      `<ul class="tax-hol-past" data-alloc-list></ul><span class="hint">${esc(t('tax.allocHint'))}</span></div>` +
      // holiday pay：框里是现在的比例；改了它就是从今天起换新的比例（旁边的日期可以改），以前的工作照旧。
      // 以前用过的比例列在下面（updateSettingsBits 填），每次修改都可以删掉
      `<div class="field tax-hol"><label class="field-label" for="tax-hol-${i}">${esc(t('tax.holiday'))}</label>` +
      `<div class="tax-hol-now"><span class="input-unit"><input id="tax-hol-${i}" type="number" data-k="holiday" min="0" max="100" step="0.01" inputmode="decimal" value="${job.holiday || ''}" placeholder="0"><span class="unit">%</span></span>` +
      `<label class="tax-hol-from" data-hol-from hidden><span>${esc(t('tax.holFrom'))}</span>` +
      `<input class="input" type="date" data-k="hol-from" value=""></label>` +
      `<button type="button" class="icon-btn tax-hol-del" data-tx="holDel" data-hol-last hidden aria-label="${esc(t('tax.holUndo'))}" title="${esc(t('tax.holUndo'))}">${ICON_X}</button></div>` +
      `<ul class="tax-hol-past" data-hol-past hidden></ul>` +
      `<span class="hint">${esc(t('tax.holidayHint'))} ${esc(t('tax.holChangeHint'))}</span></div>` +
      `<div class="field"><span class="field-label">${esc(t('tax.periodSet'))}</span>` +
      `<div class="tax-pset"><span data-pset></span>` +
      `<button type="button" class="btn btn-sm btn-plain" data-tx="resetAll" hidden>${esc(t('tax.resetAll'))}</button></div>` +
      `<span class="hint">${esc(t('tax.periodSetHint'))}</span></div>` +
      `<details class="tax-prior"><summary class="tax-prior-title"></summary>` +
      `<p class="hint">${esc(t('tax.priorDesc'))}</p><div class="field-row cols-3">` +
      `<label class="field"><span class="field-label">${esc(t('tax.priorGross'))}</span>${moneyInput('prior-gross', 0, '0.01')}</label>` +
      `<label class="field"><span class="field-label">${esc(t('tax.priorTax'))}</span>${moneyInput('prior-tax', 0, '0.01')}</label>` +
      `<label class="field"><span class="field-label">${esc(t('tax.priorPrsi'))}</span>${moneyInput('prior-prsi', 0, '0.01')}</label>` +
      `</div></details></div>`).join('');

    return `<details class="tax-settings"${ui.settingsOpen ? ' open' : ''}><summary>${esc(t('tax.jobs'))}</summary>` +
      `<p class="muted">${esc(t('tax.jobsDesc'))}</p><div class="tax-jobs">${jobs}</div><p class="hint" data-tax-sum></p></details>`;
  }

  const ICON_X = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  const dayText = d => dFmt(true).format(parseYmd(d));

  // holiday pay 那一格：框里现在的比例、从哪天起，以及以前用过的比例（每一段一行，改过的可以删掉）
  function updateHol(el, job) {
    const st = holSteps(job), last = st[st.length - 1];
    const pctIn = $('[data-k="holiday"]', el), fromIn = $('[data-k="hol-from"]', el);
    if (document.activeElement !== pctIn && num(pctIn.value, 100) !== job.holiday) pctIn.value = job.holiday || '';
    $('[data-hol-from]', el).hidden = !last.from;
    $('[data-hol-last]', el).hidden = !last.from;
    if (document.activeElement !== fromIn) fromIn.value = last.from;
    const past = st.slice(0, -1).map((x, n) => {
      const until = shift(st[n + 1].from, -1);
      const text = x.from
        ? t('tax.holSpan', { pct: pct(x.pct / 100), from: dayText(x.from), to: dayText(until) })
        : t('tax.holUntil', { pct: pct(x.pct / 100), date: dayText(until) });
      return `<li><span>${esc(text)}</span>` + (n ? `<button type="button" class="icon-btn tax-hol-del" data-tx="holDel" data-step="${n}" ` +
        `aria-label="${esc(t('tax.holDel'))}" title="${esc(t('tax.holDel'))}">${ICON_X}</button>` : '') + '</li>';
    }).join('');
    const ul = $('[data-hol-past]', el);
    ul.hidden = !past;
    if (ul.innerHTML !== past) ul.innerHTML = past;
  }

  // 一个雇主改过的分配：第一段「到某天为止」，后面每次修改「从 [日期] 起」，日期可以照工资单改，也可以删掉。
  // 正在改某个日期时先不重建（会把输入框换掉），force 时一定重建
  function updateAlloc(el, job, force = false) {
    const wrap = $('[data-alloc]', el);
    const st = allocSteps(job);
    wrap.hidden = st.length < 2;
    const ul = $('[data-alloc-list]', wrap);
    if (!force && ul.contains(document.activeElement)) return;
    const pair = x => t('tax.allocPair', { credit: whole(x.credit), band: whole(x.band) });
    const name = jobName(job, Number(el.dataset.job));
    const html = st.length < 2 ? '' : st.map((x, n) => {
      if (!n) return `<li><span>${esc(t('tax.allocUntil', { date: dayText(shift(st[1].from, -1)), list: pair(x) }))}</span></li>`;
      // 「从 {date} 起：…」拆成日期前后两段，日期换成输入框；只能在前后两次修改之间
      const [pre, post = ''] = t('tax.allocFrom', { list: pair(x) }).split('{date}');
      const min = n > 1 ? ` min="${shift(st[n - 1].from, 1)}"` : '';
      const max = st[n + 1] ? ` max="${shift(st[n + 1].from, -1)}"` : '';
      return `<li><label class="tax-alloc-from"><span>${esc(pre.trim())}</span>` +
        `<input class="input" type="date" data-alloc-date="${x.from}" value="${x.from}"${min}${max} aria-label="${esc(t('tax.allocDateAria', { name }))}"></label>` +
        `<span>${esc(post.trim())}</span>` +
        `<button type="button" class="icon-btn tax-hol-del" data-tx="allocDel" data-date="${x.from}" ` +
        `aria-label="${esc(t('tax.allocDel'))}" title="${esc(t('tax.allocDel'))}">${ICON_X}</button></li>`;
    }).join('');
    if (ul.innerHTML !== html) ul.innerHTML = html;
  }

  // 设置里跟着变的几处：credits 和 rate band 的框、改过的分配、结算期那一行、holiday pay、选的那一年没记在日历里的工资、合计那一行
  function updateSettingsBits() {
    for (const el of $$('[data-job]', box)) {
      const job = settings.jobs[Number(el.dataset.job)];
      // 删掉或挪了一次修改后，框里换成最后这一段的（正在打字的那个框不动）
      for (const f of ['credit', 'band']) {
        const input = $(`[data-k="${f}"]`, el);
        if (document.activeElement !== input && num(input.value) !== job[f]) input.value = job[f] || '';
      }
      updateAlloc(el, job);
      updateHol(el, job);
      $('[data-pset]', el).textContent = t(job.freq === 'week' ? 'tax.periodAutoWeek' : 'tax.periodAutoMonth') +
        (job.custom.length ? ` · ${t('tax.customN', { n: job.custom.length })}` : '');
      $('[data-tx="resetAll"]', el).hidden = !job.custom.length;
      const p = priorOf(job, ui.year);
      for (const f of ['gross', 'tax', 'prsi']) {
        const input = $(`[data-k="prior-${f}"]`, el);
        if (document.activeElement !== input) input.value = p[f] || '';
      }
      $('.tax-prior-title', el).textContent = t('tax.prior', { year: ui.year });
    }
    const sum = $('[data-tax-sum]', box);
    if (!sum) return;
    const R = ratesFor(ui.year);
    const credit = settings.jobs.reduce((s, j) => s + j.credit, 0);
    const band = settings.jobs.reduce((s, j) => s + j.band, 0);
    sum.classList.toggle('tax-off', Math.abs(credit - R.credit) > 0.5 || Math.abs(band - R.band) > 0.5);
    sum.textContent = t('tax.sum', { credit: money(credit), band: money(band) }) + ' ' +
      t('tax.sumStd', { year: R.year, credit: money(R.credit), band: money(R.band) });
  }

  /* ================= 怎么分：tax credits 和 rate band ================= */
  // 按每种工作预计每周干多少、一年几周，建议两个雇主各分多少 tax credits 和 rate band：
  // · 分配只改变每一期工资里先扣多少，全年该交的税按全年总收入算，过了年多退少补。
  // · 一个雇主「一分不扣」要的：Week 1 是有工资的那一期税前 × 一年期数（rate band），再乘 20%（credits）；
  //   Cumulative 是全年从它那里拿的税前（再乘 20%）。
  // · credits 够：各自给足，剩下的按需要的比例分作余量。不够：Week 1 下没发工资的期分到的 credits 用不上，
  //   先填满一年里有工资的期占比高的那个（UCD 大半年都有工资，Unijobs 只有考试那几周），剩下的给另一个；
  //   用得上的程度一样（例如都是 Cumulative）就按需要的比例分。
  // · rate band 够：各自给足，剩下的按比例分，哪一期都不按 40% 扣；不够就按比例分。
  // 没有预计工作的雇主先不分。取整：credits 到 €10、rate band 到 €100，最后一个拿剩下的，合计不变
  const yearAgo = () => { const td = today(); return ymd(new Date(td.getFullYear() - 1, td.getMonth(), td.getDate())); };
  // 过去一年的记录：每种工作有几周干过、这几周平均每周多少
  function planHistory() {
    const weeks = {};
    for (const k of Object.keys(TYPES)) weeks[k] = new Map();
    for (const e of A.between(yearAgo(), ymd(today()))) {
      const w = weekOf(e.date);
      weeks[e.type].set(w, (weeks[e.type].get(w) || 0) + A.qtyOf(e));
    }
    const out = {};
    for (const [k, m] of Object.entries(weeks)) {
      const sum = [...m.values()].reduce((a, b) => a + b, 0);
      out[k] = { per: m.size ? Math.round((sum / m.size) * 10) / 10 : 0, weeks: m.size };
    }
    return out;
  }
  const planOf = (k, hist) => settings.plan[k] || hist[k];
  const typeYear = (k, job, pl) => pl.per * pl.weeks * (A.settings.rates[k] || 0) * (1 + holidayAt(job, ymd(today())) / 100);

  function advise() {
    const hist = planHistory();
    const R = ratesFor(thisYear());
    const td = ymd(today());
    // 一共有多少：各雇主最后这次修改以后的加起来（各雇主改分配的日子可以不一样，某一天的加起来不一定是全部）
    const credit = settings.jobs.reduce((s, j) => s + j.credit, 0) || R.credit;
    const band = settings.jobs.reduce((s, j) => s + j.band, 0) || R.band;
    const emps = settings.jobs.map((job, i) => {
      const P = PER[job.freq];
      const cur = allocAt(job, td);            // 现在的分配
      let annual = 0, wk = 0;
      const work = [];
      for (const k of job.types) {
        const pl = planOf(k, hist);
        if (!(pl.per > 0 && pl.weeks > 0)) continue;
        annual += typeYear(k, job, pl);
        wk = Math.max(wk, pl.weeks);
        work.push({ k, ...pl });
      }
      const n = !annual ? 0 : job.freq === 'week' ? Math.min(52, wk) : Math.min(12, Math.ceil((wk * 12) / 52));
      const pp = n ? annual / n : 0;           // 有工资的那几期，平均每期税前
      const cum = job.basis === 'cum';
      return {
        job, i, P, n, pp, annual, work, active: annual > 0, cum, cur,
        eff: cum ? 1 : n / P,                  // 分到的 credits 有多少能用上
        needC: cum ? 0.2 * annual : 0.2 * pp * P,
        needB: cum ? annual : pp * P,
        recC: 0, recB: 0,
      };
    });
    const act = emps.filter(e => e.active).sort((a, b) => b.eff - a.eff);
    const needC = act.reduce((s, e) => s + e.needC, 0);
    const needB = act.reduce((s, e) => s + e.needB, 0);
    const cShort = needC > credit;
    const greedy = cShort && act.length > 1 && act[0].eff - act[act.length - 1].eff > 1e-9;
    if (act.length) {
      if (!cShort) act.forEach(e => { e.recC = e.needC + (credit - needC) * (e.needC / needC); });
      else if (!greedy) act.forEach(e => { e.recC = (credit * e.needC) / needC; });
      else {
        let rem = credit;
        act.forEach(e => { e.recC = Math.min(e.needC, rem); rem -= e.recC; });
      }
      act.forEach(e => { e.recB = needB <= band ? e.needB + (band - needB) * (e.needB / needB) : (band * e.needB) / needB; });
      // 取整：前面的往上取整（先填满的那个一定够），最后一个拿剩下的
      let cLeft = credit, bLeft = band;
      act.forEach((e, k) => {
        if (k === act.length - 1) { e.recC = cLeft; e.recB = bLeft; return; }
        e.recC = Math.min(cLeft, greedy ? Math.ceil(e.recC / 10) * 10 : Math.round(e.recC / 10) * 10);
        e.recB = Math.min(bLeft, Math.round(e.recB / 100) * 100);
        cLeft -= e.recC;
        bLeft -= e.recB;
      });
    }
    // 一年里工资里预计扣多少所得税：Week 1 每一期单独算；Cumulative 按全年算
    const withheld = (e, C, B) => (!e.active ? 0
      : e.cum ? incomeTax(e.annual, B, C) : e.n * incomeTax(e.pp, B / e.P, C / e.P));
    emps.forEach(e => { e.wRec = round2(withheld(e, e.recC, e.recB)); e.wCur = round2(withheld(e, e.cur.credit, e.cur.band)); });
    const total = act.reduce((s, e) => s + e.annual, 0);
    return {
      emps, act, hist, R, credit, band, needC, needB, cShort, greedy, total, from: effFrom(thisYm()),
      it: round2(incomeTax(total, band, credit)), usc: round2(uscOf(total, R)),
      wRec: emps.reduce((s, e) => s + e.wRec, 0), wCur: emps.reduce((s, e) => s + e.wCur, 0),
      same: emps.every(e => Math.abs(e.recC - e.cur.credit) <= 20 && Math.abs(e.recB - e.cur.band) <= 500),
    };
  }

  /* ---------- 按这个月：填这个月每个雇主大概发多少工资，算这个月工资里扣得最少的分法 ---------- */
  // 可以每个月在 Revenue 重新分一次。分配只决定工资里先扣多少（全年该交的过了年多退少补），所以按这个月的工资分。
  // · Week 1：一个雇主这个月用得上的 = 分到的全年额度 × 这个月发几次 ÷ 一年期数（按月发 1/12；按周发每次 1/52，
  //   这个月发 4 或 5 次）。这个比例 e 就是分给它的每 €1 这个月值多少。
  //   每次税前 g：rate band 要 g × 一年期数（都在 20% 以内），有了足够的 band 再要 20% 那么多的 credits 才一分不扣。
  // · Cumulative：从 1 月 1 日累计，到这个月能用全年额度的 期数/一年期数（e），按到这个月底累计的税前算；
  //   分得比现在少会把以前少扣的补扣回去。这个月没工资的 Cumulative 雇主不动。
  // · 先分 rate band 再分 credits：够就各自给足，剩下的按现在的分法比例分（有工资的多一点余量，没工资的也留一份）。
  //   band 不够：先给 e 大的（每 €1 这个月用得上最多），e 都一样时按需要的比例分。
  //   credits 不够：每次 €10 给这个月能少扣最多的那个。每个雇主这个月扣的税随 credits 增加省得越来越少（凸的），
  //   所以这样一点点分下来这个月扣的最少；几周多少一样时就是按 e 从大到小填满。
  // · 取整：credits 到 €10、rate band 到 €100，不少于这个月要的，最后一个拿剩下的，合计不变
  const ymOf = d => ymd(d).slice(0, 7);
  const thisYm = () => ymOf(today());
  const nextYm = () => { const td = today(); return ymOf(new Date(td.getFullYear(), td.getMonth() + 1, 1)); };
  const advMonth = () => (ui.month === nextYm() ? ui.month : thisYm());     // 本月或下个月（过了月底回到本月）
  // 新分法从哪天起（一期按它结束那天的分配算，所以只管结束在这天以后的几期）：下个月从 1 号起；
  // 这个月从一周以前起，但不早于 1 号——按周发的工资一般晚一周才发，上周的工资今天改还来得及，更早的已经发了
  const effFrom = ym => {
    const s = `${ym}-01`, back = ymd(addDays(today(), -7));
    return s > back ? s : back;
  };

  function adviseMonth() {
    const ym = advMonth();
    const start = `${ym}-01`, end = monthEndOf(start), from = effFrom(ym);
    const year = Number(ym.slice(0, 4));
    const R = ratesFor(year);
    const saved = settings.months[ym] || [];
    const emps = compute().map(({ job, i, periods }) => {
      const P = PER[job.freq];
      const cur = allocAt(job, from);
      // 这个月发的工资：结束在这个月的各期（按周发的一般 4 或 5 期），这个月里只算 from 以后结束的。
      // 没填过时用日历里记了的那几期，每期按实际的税前（几周多少不一样时，最多的那一周决定要多少）；
      // 填过的按填的平均分到每周
      const ps = periods.filter(p => p.to >= from && p.to <= end);
      const worked = ps.filter(p => p.n > 0);
      const sv = job.types.length ? saved[i] || {} : { pay: 0 };
      const typed = sv.pay !== undefined || sv.weeks !== undefined;
      const k = holidayAt(job, end) / 100;
      let pay, gs;
      if (!typed) {
        pay = round2(worked.reduce((s, p) => s + p.base, 0));
        gs = worked.map(p => p.gross);
      } else {
        pay = sv.pay !== undefined ? sv.pay : round2(worked.reduce((s, p) => s + p.base, 0));
        const n = job.freq === 'week' ? (sv.weeks !== undefined ? sv.weeks : worked.length || ps.length) : 1;
        gs = n > 0 && pay > 0 ? Array(n).fill(round2((pay * (1 + k)) / n)) : [];
      }
      // 按周发的、日历里这个月还没记的：周数框里先写这个月有几周
      const n = gs.length || (job.freq === 'week' ? (typed && sv.weeks !== undefined ? sv.weeks : ps.length) : 1);
      const gross = round2(gs.reduce((s, g) => s + g, 0));
      const cum = job.basis === 'cum';
      const max = gs.length ? Math.max(...gs) : 0;
      const x = {
        job, i, P, cur, pay, n, gs, max, gross, cum, active: gross > 0,
        even: gs.every(g => Math.abs(g - gs[0]) < 0.005),
        e: 0, G: 0, before: 0, paid: 0, idx: 0, recC: 0, recB: 0,
      };
      if (cum) {
        // 同一年里这个月以前的各期，加上没记在日历里的
        const pr = priorOf(job, year);
        const prev = periods.filter(p => p.year === year && p.to < from);
        x.before = pr.gross + prev.reduce((s, p) => s + p.gross, 0);
        x.paid = pr.tax + prev.reduce((s, p) => s + p.paye, 0);
        x.idx = ps.length ? ps[ps.length - 1].idx
          : job.freq === 'month' ? Number(ym.slice(5)) : Math.min(PER.week, Math.ceil(dayOfYear(end) / 7));
        x.e = x.idx / P;
        if (x.active) x.G = (x.before + gross) / x.e;
      } else if (x.active) {
        x.e = gs.length / P;
        x.G = max * P;                // 最多的那一期也都在 rate band 以内
      }
      return x;
    });

    // 一共有多少：各雇主最后这次修改以后的加起来（各雇主改分配的日子可以不一样，某一天的加起来不一定是全部）
    const credit = emps.reduce((s, x) => s + x.job.credit, 0) || R.credit;
    const band = emps.reduce((s, x) => s + x.job.band, 0) || R.band;
    // 不动的：按 Cumulative 累计、这个月又没工资的（分少了下次发工资时会补扣以前的）
    const keep = emps.filter(x => x.cum && !x.active);
    keep.forEach(x => { x.recC = x.cur.credit; x.recB = x.cur.band; });
    const flex = emps.filter(x => !x.cum || x.active);
    const act = flex.filter(x => x.active).sort((a, b) => b.e - a.e);
    const poolC = Math.max(0, credit - keep.reduce((s, x) => s + x.recC, 0));
    const poolB = Math.max(0, band - keep.reduce((s, x) => s + x.recB, 0));
    const ranked = act.length > 1 && act[0].e - act[act.length - 1].e > 1e-9;
    const idle = flex.filter(x => !x.active && x.job.types.length);

    // 这个月工资里扣的所得税：Week 1 每期单独算；Cumulative 是到这个月底累计该扣的减去以前扣了的（可能是负的，退回）
    const wOf = (x, Cr, Bd) => (!x.active ? 0 : x.cum
      ? incomeTax(x.before + x.gross, Bd * x.e, Cr * x.e) - x.paid
      : x.gs.reduce((s, g) => s + incomeTax(g, Bd / x.P, Cr / x.P), 0));

    // 分一种额度：够就各自给足，剩下的按现在的分法比例分（现在都是 0 时按这个月要的比例）。
    // 不够时 short(pool, need) 来分
    function split(key, pool, needOf, curOf, short) {
      const need = act.reduce((s, x) => s + needOf(x), 0);
      if (need <= pool) {
        act.forEach(x => { x[key] = needOf(x); });
        const byCur = flex.reduce((s, x) => s + curOf(x), 0) > 0;
        const list = byCur ? flex : act;
        const w = byCur ? curOf : needOf;
        const tot = list.reduce((s, x) => s + w(x), 0);
        if (tot > 0) list.forEach(x => { x[key] += ((pool - need) * w(x)) / tot; });
        return { need, short: false };
      }
      short(pool, need);
      return { need, short: true };
    }
    // rate band 不够：按 e 从大到小填满（e 都一样时按要的比例）
    const needBOf = x => x.G;
    const B = split('recB', poolB, needBOf, x => x.cur.band, (pool, need) => {
      if (ranked) {
        let rem = pool;
        act.forEach(x => { x.recB = Math.min(x.G, rem); rem -= x.recB; });
      } else {
        act.forEach(x => { x.recB = (pool * x.G) / need; });
      }
    });
    // 有了分到的 band 以后，这个月一分不扣还要多少 credits：最多的那一期一分不扣要的（band 不够的那部分按 40% 扣，要多一倍）
    const needCOf = x => Math.max(0, 0.4 * x.G - 0.2 * Math.min(x.recB, x.G));
    // credits 不够：每次 €10 给这个月能少扣最多的那个（几周多少不一样时，少的那几周先扣到 0，后面每 €1 能省的就少了）；
    // 一样多时给还差得比例大的。每个雇主扣的税随 credits 增加越省越少，这样一点点分下来这个月扣的最少
    const C = split('recC', poolC, needCOf, x => x.cur.credit, pool => {
      const need = new Map(act.map(x => [x, needCOf(x)]));
      const left = x => (need.get(x) > 0 ? (need.get(x) - x.recC) / need.get(x) : 0);
      act.forEach(x => { x.recC = 0; });
      for (let rem = pool; rem > 1e-9;) {
        const s = Math.min(10, rem);
        let best = null, gain = 0;
        for (const x of act) {
          const d = wOf(x, x.recC, x.recB) - wOf(x, x.recC + s, x.recB);
          if (d > gain + 1e-9 || (best && d > 1e-9 && Math.abs(d - gain) <= 1e-9 && left(x) > left(best))) { best = x; gain = d; }
        }
        if (!best) break;
        best.recC += s;
        rem -= s;
      }
    });

    // 取整：前面的不少于这个月要的，最后一个拿剩下的（有工资的按 e 排在前面，没工资的在后面）
    const order = [...act, ...flex.filter(x => !x.active)];
    function roundAll(key, total, step, needOf) {
      let left = total;
      order.forEach((x, k) => {
        if (k === order.length - 1) { x[key] = round2(Math.max(0, left)); return; }
        let v = Math.round(x[key] / step) * step;
        const need = x.active ? needOf(x) : 0;
        if (v < need && x[key] >= need - 0.005) v = Math.ceil(need / step - 1e-9) * step;
        x[key] = Math.max(0, Math.min(left, v));
        left -= x[key];
      });
    }
    const needB0 = new Map(act.map(x => [x, needBOf(x)]));
    const needC0 = new Map(act.map(x => [x, needCOf(x)]));
    act.forEach(x => { x.needC = needC0.get(x); });        // 有了分到的 band 以后，这个月一分不扣要的 credits
    roundAll('recB', poolB, 100, x => needB0.get(x));
    roundAll('recC', poolC, 10, x => needC0.get(x));

    emps.forEach(x => { x.wRec = round2(wOf(x, x.recC, x.recB)); x.wCur = round2(wOf(x, x.cur.credit, x.cur.band)); });
    const wRec = round2(emps.reduce((s, x) => s + x.wRec, 0));
    const wCur = round2(emps.reduce((s, x) => s + x.wCur, 0));
    return {
      month: true, ym, start, end, from, R, emps, act, keep, flex, idle, credit, band, poolC, poolB, ranked,
      needB: B.need, bShort: B.short, needC: C.need, cShort: C.short,
      wRec, wCur, same: wCur - wRec < 0.5,
    };
  }

  const whole = n => money(Math.round(n)).replace(/[.,]00(?=\D*$)/, '');
  // 预计工作量的输入框：每种工作一行（每周多少 × 一年几周），后面写这一种一年大约多少
  function planInputsHtml(hist) {
    return Object.keys(TYPES).map(k => {
      const job = settings.jobs.find(j => j.types.includes(k));
      const pl = planOf(k, hist);
      const T = TYPES[k];
      return `<div class="tax-plan-row t-${k}" data-plan="${k}">` +
        `<span class="tax-plan-name"><span class="dot"></span>${esc(T.label)}` +
        `<small>${esc(job ? jobName(job, settings.jobs.indexOf(job)) : t('tax.advNoJob'))}</small></span>` +
        `<span class="input-unit"><input type="number" data-pk="per" min="0" step="0.5" inputmode="decimal" value="${pl.per || ''}" placeholder="0"` +
        ` aria-label="${esc(t(T.unit === 'h' ? 'tax.advHoursWk' : 'tax.advItemsWk'))} · ${esc(T.label)}"><span class="unit">${esc(t(T.unit === 'h' ? 'tax.advHoursWk' : 'tax.advItemsWk'))}</span></span>` +
        `<span class="tax-plan-x" aria-hidden="true">×</span>` +
        `<span class="input-unit"><input type="number" data-pk="weeks" min="0" max="53" step="1" inputmode="numeric" value="${pl.weeks || ''}" placeholder="0"` +
        ` aria-label="${esc(t('tax.advWeeksYr'))} · ${esc(T.label)}"><span class="unit">${esc(t('tax.advWeeksYr'))}</span></span>` +
        `<span class="tax-plan-sum num" data-plan-sum></span></div>`;
    }).join('') +
      `<p class="hint tax-plan-hint">${esc(t('tax.advFromHist'))} <button type="button" class="link" data-tx="advHist">${esc(t('tax.advHist'))}</button></p>`;
  }

  function adviceOutHtml(a) {
    if (!a.act.length) return `<p class="hint">${esc(t('tax.advEmpty'))}</p>`;
    const cols = a.emps.filter(e => e.job.types.length);
    const per = e => t(e.job.freq === 'week' ? 'tax.advPerWeek' : 'tax.advPerMonth');
    const periods = e => t(e.job.freq === 'week' ? 'tax.advNWeeks' : 'tax.advNMonths', { n: e.n });
    const pair = (c, b) => `${whole(c)} / ${whole(b)}`;
    const row = (key, f, cls = '') => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${esc(t(key))}</th>` +
      cols.map(e => `<td class="r num">${esc(e.active || key === 'tax.advNow' || key === 'tax.advRec' ? f(e) : '—')}</td>`).join('') + `</tr>`;
    const table = `<div class="table-wrap"><table class="table tax-adv-table"><thead><tr><th></th>` +
      cols.map(e => `<th class="r">${esc(jobName(e.job, e.i))}</th>`).join('') + `</tr></thead><tbody>` +
      row('tax.advPay', e => t('tax.advPayV', { pay: money(e.pp), per: per(e) })) +
      row('tax.advPeriods', periods) +
      row('tax.advNeed', e => pair(e.needC, e.needB)) +
      row('tax.advRec', e => pair(e.recC, e.recB), 'tax-adv-rec') +
      row('tax.advNow', e => pair(e.cur.credit, e.cur.band)) +
      row('tax.advWith', e => `${money(e.wRec)} / ${money(e.wCur)}`) +
      `</tbody></table></div>`;

    // 原因
    const name = e => jobName(e.job, e.i);
    const workText = e => e.work.map(w => t('tax.advWork', {
      type: TYPES[w.k].label, qty: A.fmtQty(w.k, w.per), weeks: w.weeks,
    })).join(t('tax.advJoin'));
    const reasons = [];
    reasons.push(t('tax.advR0', {
      total: whole(a.total), it: money(a.it),
      usc: a.usc > 0 ? t('tax.advUsc', { usc: money(a.usc) }) : t('tax.advUscFree', { free: whole(a.R.uscFree) }),
    }));
    for (const e of a.act) {
      reasons.push(e.cum
        ? t('tax.advRCum', { name: name(e), work: workText(e), annual: whole(e.annual), credit: whole(e.needC), band: whole(e.needB) })
        : t('tax.advRW1', { name: name(e), work: workText(e), periods: periods(e), per: per(e), pay: money(e.pp), credit: whole(e.needC), band: whole(e.needB) }));
    }
    for (const e of a.emps) if (e.job.types.length && !e.active) reasons.push(t('tax.advRIdle', { name: name(e) }));
    if (!a.cShort) {
      reasons.push(t('tax.advRCOk', { total: whole(a.credit), need: whole(a.needC), spare: whole(a.credit - a.needC) }));
    } else if (a.greedy) {
      const [first, ...rest] = a.act;
      const second = rest[rest.length - 1];
      reasons.push(t('tax.advRCGreedy', {
        total: whole(a.credit), need: whole(a.needC), first: name(first), second: name(second),
        share1: pct(first.eff), share2: pct(second.eff), fill: whole(first.recC), rest: whole(a.credit - first.recC),
      }));
    } else if (a.act.length > 1) {
      reasons.push(t('tax.advRCProp', { total: whole(a.credit), need: whole(a.needC) }));
    } else {
      reasons.push(t('tax.advRCOne', { total: whole(a.credit), need: whole(a.needC), name: name(a.act[0]) }));
    }
    reasons.push(t(a.needB <= a.band ? 'tax.advRBOk' : 'tax.advRBShort', { total: whole(a.band), need: whole(a.needB) }));
    const refund = round2(a.wRec - a.it);
    reasons.push(refund >= 0
      ? t('tax.advRRes', { rec: money(a.wRec), cur: money(a.wCur), it: money(a.it), refund: money(refund) })
      : t('tax.advRResOwe', { rec: money(a.wRec), cur: money(a.wCur), it: money(a.it), owe: money(-refund) }));
    if (a.same) reasons.push(t('tax.advRSame'));
    const w1 = a.act.filter(e => !e.cum);
    if (w1.length) reasons.push(t('tax.advRBasis', { names: w1.map(name).join(t('tax.advJoin')) }));
    reasons.push(t('tax.advRPrsi'));
    reasons.push(t('tax.advRHow', { year: thisYear() }));

    return table + `<ul class="tax-adv-why">${reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` +
      `<div class="tax-adv-actions"><button type="button" class="btn btn-sm" data-tx="advApply"${a.same ? ' disabled' : ''}>${esc(t('tax.advApply'))}</button></div>`;
  }

  // 按这个月的输入框：每个雇主一行（这个月大概工资；按周发的再填分几周），后面写税前多少
  function monthInputsHtml(a) {
    const cur = esc(A.settings.currency || '€');
    return a.emps.filter(x => x.job.types.length).map(x => {
      const name = jobName(x.job, x.i);
      const week = x.job.freq === 'week';
      return `<div class="tax-plan-row is-month t-${x.job.types[0]}" data-mplan="${x.i}">` +
        `<span class="tax-plan-name"><span class="dot"></span>${esc(name)}` +
        `<small>${esc(x.job.types.map(k => TYPES[k].label).join(' · '))}</small></span>` +
        `<span class="input-unit"><span>${cur}</span><input type="number" data-mk="pay" min="0" step="1" inputmode="decimal" value="${x.pay || ''}" placeholder="0"` +
        ` aria-label="${esc(t('tax.advPayM', { name }))}"><span class="unit">${esc(t('tax.advPayUnit'))}</span></span>` +
        (week
          ? `<span class="tax-plan-x">${esc(t('tax.advOver'))}</span>` +
            `<span class="input-unit"><input type="number" data-mk="weeks" min="0" max="6" step="1" inputmode="numeric" value="${x.n || ''}" placeholder="0"` +
            ` aria-label="${esc(t('tax.advWeeksAria', { name }))}"><span class="unit">${esc(t('tax.advWeeksM'))}</span></span>`
          : `<span class="tax-plan-x" aria-hidden="true"></span><span class="tax-plan-once">${esc(t('tax.advOnce'))}</span>`) +
        `<span class="tax-plan-sum num" data-mplan-sum></span></div>`;
    }).join('') +
      `<p class="hint tax-plan-hint">${esc(t('tax.advMonthHint'))}` +
      (a.from > a.start ? ` ${esc(t('tax.advMonthFrom', { date: dayText(a.from) }))}` : '') +
      ` <button type="button" class="link" data-tx="advMonthRec">${esc(t('tax.advMonthRec'))}</button></p>`;
  }

  // 按这个月的结果：表（这个月税前、用得上全年额度的几分之几、要的、建议的、现在的、这个月扣的）和原因
  function monthOutHtml(a) {
    if (!a.act.length) return `<p class="hint">${esc(t('tax.advEmptyM'))}</p>`;
    const cols = a.emps.filter(x => x.job.types.length);
    const name = x => jobName(x.job, x.i);
    const pair = (c, b) => `${whole(c)} / ${whole(b)}`;
    const frac = x => `${x.cum ? x.idx : x.n}/${x.P}`;
    const share = x => t('tax.advShareV', { frac: frac(x), pct: pct(x.e) });
    const row = (key, f, cls = '', all = false) => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${esc(t(key))}</th>` +
      cols.map(x => `<td class="r num">${esc(all || x.active ? f(x) : '—')}</td>`).join('') + `</tr>`;
    const table = `<div class="table-wrap"><table class="table tax-adv-table"><thead><tr><th></th>` +
      cols.map(x => `<th class="r">${esc(name(x))}</th>`).join('') + `</tr></thead><tbody>` +
      row('tax.advGrossRowM', x => (x.cum || x.gs.length === 1 ? money(x.gross)
        : x.even ? t('tax.advPerTimes', { pay: money(x.gs[0]), n: x.gs.length }) : x.gs.map(money).join(' + '))) +
      row('tax.advShareRowM', share) +
      row('tax.advNeed', x => pair(0.2 * x.G, x.G)) +
      row('tax.advRec', x => pair(x.recC, x.recB), 'tax-adv-rec', true) +
      row('tax.advNow', x => pair(x.cur.credit, x.cur.band), '', true) +
      row('tax.advWithM', x => `${money(x.wRec)} / ${money(x.wCur)}`) +
      `</tbody></table></div>`;

    const reasons = [t('tax.advMR0')];
    for (const x of a.act) {
      const v = { name: name(x), gross: money(x.gross), share: share(x), credit: whole(0.2 * x.G), band: whole(x.G) };
      if (x.cum) reasons.push(t('tax.advMRCum', { ...v, total: money(x.before + x.gross), paid: money(x.paid) }));
      else if (x.n === 1) reasons.push(t('tax.advMRW1One', v));
      else {
        const each = x.even ? t('tax.advEachEven', { pay: money(x.gs[0]) }) : t('tax.advEachMax', { pay: money(x.max) });
        reasons.push(t('tax.advMRW1', { ...v, n: x.gs.length, each, P: x.P }));
      }
    }
    for (const x of a.emps) {
      if (!x.job.types.length || x.active) continue;
      reasons.push(x.cum
        ? t('tax.advMRIdleCum', { name: name(x), credit: whole(x.cur.credit), band: whole(x.cur.band) })
        : t('tax.advMRIdle', { name: name(x) }));
    }
    reasons.push(a.bShort
      ? t('tax.advMRBShort', { total: whole(a.poolB), need: whole(a.needB) })
      : t('tax.advMRBOk', { total: whole(a.poolB), need: whole(a.needB), spare: whole(a.poolB - a.needB) }));
    if (!a.cShort) {
      reasons.push(t(a.idle.length ? 'tax.advMRCOkIdle' : 'tax.advMRCOk', { total: whole(a.poolC), need: whole(a.needC), spare: whole(a.poolC - a.needC) }));
    } else {
      // credits 不够：照结果说（给足了的、没给足的）
      const filled = a.act.filter(x => x.recC >= x.needC - 10);
      const rest = a.act.filter(x => !filled.includes(x));
      const got = a.act.filter(x => x.recC > 0);
      const base = { total: whole(a.poolC), need: whole(a.needC) };
      if (got.length <= 1) {
        const x = got[0] || a.act[0];
        reasons.push(t('tax.advRCOne', { ...base, need: whole(x.needC), name: name(x) }));
      } else if (!a.ranked && a.act.every(x => x.cum || x.even)) {
        reasons.push(t('tax.advRCProp', base));
      } else if (filled.length && rest.length === 1) {
        const first = filled[0], second = rest[0];
        const v = { ...base, first: name(first), second: name(second), share1: share(first), fill: whole(first.recC), rest: whole(a.poolC - first.recC) };
        if (first.e > second.e + 1e-9) {
          reasons.push(t('tax.advMRCGreedy', { ...v, share2: share(second) }));
        } else {
          // 几次工资多少不一样：少的那几次一分不扣以后，再给它只有还在扣税的那几次用得上
          const m = second.gs.filter(g => incomeTax(g, second.recB / second.P, second.recC / second.P) > 0.004).length;
          reasons.push(t('tax.advMRCGreedyUneven', { ...v, share2: t('tax.advShareV', { frac: `${m}/${second.P}`, pct: pct(m / second.P) }) }));
        }
      } else {
        reasons.push(t('tax.advMRCMix', {
          ...base, list: a.act.map(x => t('tax.advMRCMixItem', { name: name(x), credit: whole(x.recC) })).join(t('tax.advJoin')),
        }));
      }
    }
    reasons.push(t('tax.advMRRes', { rec: money(a.wRec), cur: money(a.wCur) }));
    if (a.same) reasons.push(t('tax.advMRSame'));
    const zero = a.idle.filter(x => !x.cum && x.recC < 1);
    if (zero.length && !a.same) reasons.push(t('tax.advMRZero', { names: zero.map(name).join(t('tax.advJoin')) }));
    reasons.push(t('tax.advMRNext'));
    const w1 = a.act.filter(x => !x.cum);
    if (w1.length) reasons.push(t('tax.advRBasis', { names: w1.map(name).join(t('tax.advJoin')) }));
    reasons.push(t('tax.advRPrsi'));
    reasons.push(t('tax.advMRHow', { year: a.ym.slice(0, 4), month: mFmt().format(parseYmd(a.start)), date: dayText(a.from) }));

    return table + `<ul class="tax-adv-why">${reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` +
      `<div class="tax-adv-actions"><button type="button" class="btn btn-sm" data-tx="advApply"${a.same ? ' disabled' : ''}>${esc(t('tax.advApply'))}</button></div>`;
  }

  // 按哪个月：本月和下个月
  const monthOptions = ym => [thisYm(), nextYm()].map((v, k) =>
    `<option value="${v}"${v === ym ? ' selected' : ''}>${esc(t(k ? 'tax.advNextM' : 'tax.advThisM', { month: mFmt().format(parseYmd(`${v}-01`)) }))}</option>`).join('');

  // 重画建议（输入框没在用时也重建，免得默认值跟不上新记录；换了模式或月份时一定重建）
  function renderAdvice() {
    const plan = $('[data-tax-plan]', box), out = $('[data-tax-advice-out]', box);
    if (!plan || !out) return;
    const month = ui.adviceMode === 'month';
    for (const b of $$('[data-tx="advMode"]', box)) b.setAttribute('aria-pressed', String((b.dataset.mode === 'month') === month));
    const intro = $('[data-adv-intro]', box);
    if (intro) intro.textContent = t(month ? 'tax.advMonthIntro' : 'tax.advIntro');
    const pick = $('[data-tx="advMonth"]', box);
    if (pick) {
      pick.closest('[data-adv-month]').hidden = !month;
      if (document.activeElement !== pick) pick.innerHTML = monthOptions(advMonth());
    }
    if (month) {
      const a = adviseMonth();
      const key = `month|${a.ym}`;
      if (plan.dataset.key !== key || !plan.contains(document.activeElement)) {
        plan.innerHTML = monthInputsHtml(a);
        plan.dataset.key = key;
      }
      for (const row of $$('[data-mplan]', plan)) {
        const x = a.emps[Number(row.dataset.mplan)];
        $('[data-mplan-sum]', row).textContent = !x.active ? ''
          : x.job.freq !== 'week' || x.gs.length < 2 ? t('tax.advGrossM', { gross: money(x.gross) })
          : t(x.even ? 'tax.advGrossW' : 'tax.advGrossMax', { gross: money(x.gross), per: money(x.even ? x.gs[0] : x.max) });
      }
      out.innerHTML = monthOutHtml(a);
      return;
    }
    const a = advise();
    if (plan.dataset.key !== 'year' || !plan.contains(document.activeElement)) {
      plan.innerHTML = planInputsHtml(a.hist);
      plan.dataset.key = 'year';
    }
    for (const row of $$('[data-plan]', plan)) {
      const k = row.dataset.plan;
      const job = settings.jobs.find(j => j.types.includes(k));
      const pl = planOf(k, a.hist);
      const y = job && pl.per > 0 && pl.weeks > 0 ? typeYear(k, job, pl) : 0;
      $('[data-plan-sum]', row).textContent = y ? t('tax.advYear', { amount: whole(y) }) : '';
    }
    out.innerHTML = adviceOutHtml(a);
  }

  // 上面一行：按这个月 / 按全年，按这个月时选哪个月
  const adviceHtml = () => `<details class="tax-advice"${ui.adviceOpen ? ' open' : ''}><summary>${esc(t('tax.advTitle'))}</summary>` +
    `<div class="tax-adv-top"><div class="segmented" role="group" aria-label="${esc(t('tax.advModeAria'))}">` +
    `<button type="button" data-tx="advMode" data-mode="month" aria-pressed="${ui.adviceMode === 'month'}">${esc(t('tax.advModeMonth'))}</button>` +
    `<button type="button" data-tx="advMode" data-mode="year" aria-pressed="${ui.adviceMode !== 'month'}">${esc(t('tax.advModeYear'))}</button></div>` +
    `<span class="select-wrap plain" data-adv-month${ui.adviceMode === 'month' ? '' : ' hidden'}>` +
    `<select data-tx="advMonth" aria-label="${esc(t('tax.advMonth'))}">${monthOptions(advMonth())}</select>${chev}</span></div>` +
    `<p class="hint" data-adv-intro></p><div class="tax-plan" data-tax-plan></div><div data-tax-advice-out></div></details>`;

  // 「用这个分法」：从那天起（按这个月：这个月从今天、下个月从 1 号；按全年：从今天）把设置里每个雇主的
  // credits 和 rate band 换成建议的，以前各期照旧（先问一下）
  async function applyAdvice() {
    const a = ui.adviceMode === 'month' ? adviseMonth() : advise();
    if (!a.act.length) return;
    const list = a.emps.filter(e => e.job.types.length)
      .map(e => t('tax.advApplyItem', { name: jobName(e.job, e.i), credit: whole(e.recC), band: whole(e.recB) })).join(t('tax.advJoin'));
    const date = dayText(a.from);
    const ok = await A.ask({ title: t('tax.advApply'), text: t('tax.advApplyAskFrom', { list, date }), ok: t('tax.advApply') });
    if (!ok) return;
    for (const e of a.emps) addAlloc(settings.jobs[e.i], a.from, e.recC, e.recB);
    save();
    const el = $('[data-tax-settings]', box);
    if (el) el.innerHTML = settingsHtml();
    builtSettings = sigOf(settings);
    renderResults();
    A.toast(t('tax.advAppliedFrom', { date }));
  }

  /* ================= 重画 ================= */
  let builtFor = '', builtSettings = '';
  const sigOf = v => JSON.stringify(v);

  function build() {
    box.innerHTML = `<div class="card tax-card">` +
      `<div class="tax-head"><h2>${esc(t('tax.title'))}</h2><p class="hint">${esc(t('tax.intro'))}</p></div>` +
      `<div class="tax-emps" data-tax-emps></div><div class="tax-year" data-tax-year></div>` +
      `<div data-tax-advice>${adviceHtml()}</div><div data-tax-settings>${settingsHtml()}</div></div>`;
    builtSettings = sigOf(settings);
  }

  // 重画会换掉按下的按钮：键盘焦点放回同一张卡片里的同一个
  function focusKey() {
    const a = document.activeElement;
    if (!a || !box.contains(a) || !a.dataset || !a.dataset.tx) return null;
    const card = a.closest('.tax-emp');
    return { tx: a.dataset.tx, emp: card ? card.dataset.emp : null };
  }
  function restoreFocus(k) {
    if (!k) return;
    const scope = k.emp !== null ? $(`.tax-emp[data-emp="${k.emp}"]`, box) : box;
    const el = scope && $(`[data-tx="${k.tx}"]`, scope);
    if (el && !el.disabled) el.focus();
  }

  function renderResults() {
    const model = compute();
    const f = A.filter;
    const visible = model.filter(m => m.job.types.length && (!f || m.job.types.includes(f)));
    const focus = focusKey();
    $('[data-tax-emps]', box).innerHTML = visible.length ? visible.map(cardHtml).join('')
      : `<p class="hint">${esc(f && !model.some(m => m.job.types.includes(f)) ? t('tax.noneFor', { type: TYPES[f].label }) : t('tax.noTypes'))}</p>`;
    $('[data-tax-year]', box).innerHTML = yearHtml(model, visible.map(m => m.i));
    updateSettingsBits();
    renderAdvice();
    restoreFocus(focus);
  }

  function render() {
    if (page.hidden) return;
    settings = clean(A.tax);           // 云同步、别的标签页、导入备份都可能换掉
    box.hidden = false;
    // 换了语言、货币（或第一次画）：整块重建；设置被别处改了：只重建设置。正在那里打字时先不动
    const sig = `${A.locale}|${t('tax.title')}|${A.settings.currency}`;
    if (sig !== builtFor && !box.contains(document.activeElement)) {
      builtFor = sig;
      build();
    } else if (sigOf(settings) !== builtSettings) {
      const el = $('[data-tax-settings]', box);
      if (el && !el.contains(document.activeElement)) {
        el.innerHTML = settingsHtml();
        builtSettings = sigOf(settings);
      }
    }
    renderResults();
  }

  /* ================= 事件 ================= */
  function readJob(el) {
    const job = settings.jobs[Number(el.dataset.job)];
    const v = k => $(`[data-k="${k}"]`, el).value;
    job.name = v('name').trim().slice(0, 40);
    job.freq = v('freq') === 'week' ? 'week' : 'month';
    job.basis = v('basis') === 'cum' ? 'cum' : 'week1';
    // credits 和 rate band：框里是最后这次修改以后的分配（没改过时就是全部），改的只是这一段，以前各期照旧
    const credit = num(v('credit')), band = num(v('band'));
    if (credit !== job.credit || band !== job.band) {
      const st = allocSteps(job).map(x => ({ ...x }));
      Object.assign(st[st.length - 1], { credit, band });
      setAlloc(job, st);
    }
    readHol(job, v('holiday'), v('hol-from'));
    const prior = { gross: num(v('prior-gross')), tax: num(v('prior-tax')), prsi: num(v('prior-prsi')) };
    if (prior.gross || prior.tax || prior.prsi) job.prior[ui.year] = prior;
    else delete job.prior[ui.year];
  }
  // holiday pay：先看日期（挪最后这次修改从哪天起），再看比例。比例和现在的不一样时：最后这次修改是今天或以后才生效的，
  // 直接改它；不然从今天起加一段新的。改回和前一段一样时这次修改作废。以前的工作都照旧
  function readHol(job, pctText, fromText) {
    const st = holSteps(job).map(x => ({ ...x }));
    const last = st[st.length - 1];
    if (last.from && isDate(fromText) && fromText !== last.from && fromText > st[st.length - 2].from) last.from = fromText;
    const want = num(pctText, 100);
    if (want !== last.pct) {
      const td = ymd(today());
      if (last.from && last.from >= td) last.pct = want;
      else st.push({ from: td, pct: want });
      if (st.length > 1 && st[st.length - 1].pct === st[st.length - 2].pct) st.pop();
    }
    setHol(job, st);
  }

  function commit() {
    save();
    builtSettings = sigOf(settings);
    renderResults();
  }

  // 改一次修改从哪天起（照工资单：第一张用上新分配的工资单，那一期里的哪天都行）。
  // 只在前后两次修改之间才算数；打字打到一半的日期先不管，离开输入框时再检查（见 focusout）。
  // 输入框不换掉，只把它记的日期跟着改，好继续打字
  function moveAlloc(el) {
    const job = settings.jobs[Number(el.closest('[data-job]').dataset.job)];
    const st = allocSteps(job).map(x => ({ ...x }));
    const n = st.findIndex(x => x.from === el.dataset.allocDate);
    const to = el.value;
    if (n < 1 || to === st[n].from || !isDate(to) || to <= st[n - 1].from || (st[n + 1] && to >= st[n + 1].from)) return;
    st[n].from = to;
    setAlloc(job, st);
    el.dataset.allocDate = to;
    const del = el.closest('li').querySelector('[data-tx="allocDel"]');
    if (del) del.dataset.date = to;
    commit();
  }

  // 照工资单调整一期的日期：和它重叠的其他调整过的期让开，原来这一期的那一段换成新的
  function saveEdit(m, old) {
    const { from, to } = ui.edit;
    if (!isDate(from) || !isDate(to) || from > to || days(from, to) >= MAX_DAYS) {
      A.toast(t('tax.badRange'));
      return;
    }
    const job = settings.jobs[m.i];
    const kept = [];
    for (const c of job.custom) {
      if (c.from === old.from && c.to === old.to) continue;
      if (c.to < from || c.from > to) { kept.push(c); continue; }
      if (c.from < from) kept.push({ from: c.from, to: shift(from, -1) });
      if (c.to > to) kept.push({ from: shift(to, 1), to: c.to });
    }
    kept.push({ from, to });
    job.custom = cleanCustom(kept);
    ui.sel[m.i] = from;
    ui.edit = null;
    commit();
    A.toast(t('tax.savedP'));
  }

  function pickRow(row) {
    const i = Number(row.dataset.emp);
    ui.sel[i] = row.dataset.from;
    ui.edit = null;
    renderResults();
    const card = $(`.tax-emp[data-emp="${i}"]`, box);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  box.addEventListener('click', async ev => {
    const el = ev.target.closest('[data-tx]');
    if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
    const tx = el.dataset.tx;
    if (tx === 'row') { pickRow(el); return; }
    if (tx === 'holDel') {
      // 删掉一次修改：那一段并回前一段的比例（最后一次的就回到修改以前）
      const j = Number(el.closest('[data-job]').dataset.job);
      const job = settings.jobs[j];
      const st = holSteps(job).map(x => ({ ...x }));
      const n = el.dataset.step ? Number(el.dataset.step) : st.length - 1;
      if (n < 1 || n >= st.length) return;
      st.splice(n, 1);
      setHol(job, st);
      commit();
      // 框里换成现在的比例（焦点可能还在框里，updateHol 不会去动它），再把焦点放回去
      const input = $(`[data-job="${j}"] [data-k="holiday"]`, box);
      if (input) { input.value = settings.jobs[j].holiday || ''; input.focus(); }
      return;
    }
    if (tx === 'advHist') {
      settings.plan = {};
      save();
      builtSettings = sigOf(settings);
      const plan = $('[data-tax-plan]', box);
      if (plan) plan.innerHTML = '';
      renderAdvice();
      return;
    }
    if (tx === 'advApply') { await applyAdvice(); return; }
    if (tx === 'advMode') {
      ui.adviceMode = el.dataset.mode === 'year' ? 'year' : 'month';
      renderAdvice();
      return;
    }
    if (tx === 'advMonthRec') {
      // 这个月填过的都不要了，回到日历里这个月记的
      delete settings.months[advMonth()];
      save();
      builtSettings = sigOf(settings);
      const plan = $('[data-tax-plan]', box);
      if (plan) plan.dataset.key = '';
      renderAdvice();
      return;
    }
    if (tx === 'allocDel') {
      // 删掉这个雇主的一次修改：那一段并回前一段的分配（框里的数跟着换，见 updateSettingsBits）
      const jobEl = el.closest('[data-job]');
      const j = Number(jobEl.dataset.job);
      const job = settings.jobs[j];
      setAlloc(job, allocSteps(job).filter(x => x.from !== el.dataset.date));
      commit();
      updateAlloc(jobEl, job, true);
      const next = $('[data-tx="allocDel"]', jobEl) || $('[data-k="credit"]', jobEl);
      if (next) next.focus();
      return;
    }
    if (tx === 'resetAll') {
      const j = Number(el.closest('[data-job]').dataset.job);
      const ok = await A.ask({
        title: t('tax.resetAll'), text: t('tax.resetAllAsk', { name: jobName(settings.jobs[j], j) }),
        ok: t('tax.resetAll'), danger: true,
      });
      if (!ok) return;
      settings.jobs[j].custom = [];
      ui.sel[j] = null;
      if (ui.edit && ui.edit.i === j) ui.edit = null;
      commit();
      return;
    }
    const card = el.closest('.tax-emp');
    if (!card) return;
    const i = Number(card.dataset.emp);
    const m = compute()[i];
    const sel = selIndex(m);
    const p = m.periods[sel];
    if (tx === 'prev' || tx === 'next') {
      const k = Math.max(0, Math.min(m.periods.length - 1, sel + (tx === 'prev' ? -1 : 1)));
      ui.sel[i] = m.periods[k].from;
      ui.edit = null;
    } else if (tx === 'now') {
      ui.sel[i] = null;
      ui.edit = null;
    } else if (tx === 'edit') {
      ui.edit = ui.edit && ui.edit.i === i ? null : { i, from: p.from, to: p.to };
    } else if (tx === 'cancel') {
      ui.edit = null;
    } else if (tx === 'save') {
      saveEdit(m, p);
      return;
    } else if (tx === 'auto') {
      const job = settings.jobs[i];
      job.custom = job.custom.filter(c => !(c.from === p.from && c.to === p.to));
      ui.sel[i] = p.from;
      ui.edit = null;
      commit();
      A.toast(t('tax.autoDone'));
      return;
    } else if (tx === 'show') {
      // 统计页换成这一期；现在的类型筛选会把这个雇主的工作筛掉时，换成它发的那一种（发好几种时换成全部）
      const f = A.filter;
      A.showRange(p.from, p.to, !f || m.job.types.includes(f) ? undefined : (m.job.types.length === 1 ? m.job.types[0] : ''));
      return;
    } else {
      return;
    }
    renderResults();
    if (tx === 'edit' && ui.edit) {
      const input = $(`.tax-emp[data-emp="${i}"] [data-tx="from"]`, box);
      if (input) input.focus();
    }
  });

  box.addEventListener('keydown', ev => {
    const row = ev.target.closest && ev.target.closest('tr[data-tx="row"]');
    if (row && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); pickRow(row); }
  });

  box.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.tx === 'pick') {
      ui.sel[Number(el.closest('.tax-emp').dataset.emp)] = el.value;
      ui.edit = null;
      renderResults();
    } else if (el.dataset.tx === 'first') {
      // 这一周先交的是哪张 timesheet：存起来（跟着备份和云同步），这一期的 PRSI 跟着重算
      const job = settings.jobs[Number(el.closest('.tax-emp').dataset.emp)];
      if (job && isDate(el.dataset.week)) {
        job.first = { ...(job.first || {}), [el.dataset.week]: el.value };
        job.first = cleanFirst(job.first);
        commit();
      }
    } else if (el.dataset.tx === 'year') {
      ui.year = Number(el.value) || thisYear();
      renderResults();
    } else if (el.dataset.tx === 'advMonth') {
      ui.month = /^\d{4}-\d{2}$/.test(el.value) ? el.value : null;
      renderAdvice();
    } else if (el.dataset.k === 'type') {
      // 一种工作只归一个雇主：在这里勾上，就从另一个那里拿掉
      const i = Number(el.closest('[data-job]').dataset.job);
      settings.jobs.forEach((job, j) => {
        job.types = job.types.filter(k => k !== el.value);
        if (j === i && el.checked) job.types.push(el.value);
        if (j !== i && el.checked) {
          const other = $(`[data-job="${j}"] [data-k="type"][value="${el.value}"]`, box);
          if (other) other.checked = false;
        }
      });
      commit();
    }
  });

  box.addEventListener('input', ev => {
    const el = ev.target;
    if (el.dataset.pk) {
      const row = el.closest('[data-plan]');
      settings.plan[row.dataset.plan] = {
        per: num($('[data-pk="per"]', row).value, TYPES[row.dataset.plan].unit === 'h' ? 168 : 100000),
        weeks: Math.round(num($('[data-pk="weeks"]', row).value, 53)),
      };
      save();
      builtSettings = sigOf(settings);
      renderAdvice();
      return;
    }
    if (el.dataset.allocDate !== undefined) {
      moveAlloc(el);
      return;
    }
    if (el.dataset.mk) {
      // 按这个月：这一行的工资（和分几周）存在这个月下面；按月发的只存工资
      const row = el.closest('[data-mplan]');
      const i = Number(row.dataset.mplan);
      const ym = advMonth();
      const list = settings.months[ym] || JOB_DEFAULTS.map(() => ({}));
      const o = { pay: num($('[data-mk="pay"]', row).value, 1e6) };
      const wk = $('[data-mk="weeks"]', row);
      if (wk) o.weeks = Math.round(num(wk.value, 6));
      list[i] = o;
      settings.months = { ...settings.months, [ym]: list };
      save();
      builtSettings = sigOf(settings);
      renderAdvice();
      return;
    }
    if (el.dataset.tx === 'from' || el.dataset.tx === 'to') {
      if (ui.edit) ui.edit[el.dataset.tx] = el.value;
      const w = $('[data-tx-weeks]', box);
      if (w) w.textContent = editWeeks();
      return;
    }
    const job = el.closest('[data-job]');
    if (!job || !el.dataset.k || el.dataset.k === 'type') return;
    readJob(job);
    commit();
  });

  // 改完一次修改的日期、离开输入框时：日期不对（不在前后两次修改之间）就回到原来的，再重建这个雇主的列表
  // （晚一点、焦点不在列表里时才重建，免得刚按下的删除按钮被换掉）
  box.addEventListener('focusout', ev => {
    const el = ev.target;
    if (!el.dataset || el.dataset.allocDate === undefined) return;
    if (el.value !== el.dataset.allocDate) {
      el.value = el.dataset.allocDate;
      A.toast(t('tax.allocBadDate'));
    }
    const jobEl = el.closest('[data-job]');
    setTimeout(() => {
      const ul = jobEl && jobEl.isConnected && $('[data-alloc-list]', jobEl);
      if (ul && !ul.contains(document.activeElement)) updateAlloc(jobEl, settings.jobs[Number(jobEl.dataset.job)], true);
    }, 200);
  });

  box.addEventListener('toggle', ev => {
    if (ev.target.classList.contains('tax-settings')) ui.settingsOpen = ev.target.open;
    else if (ev.target.classList.contains('tax-detail')) ui.detailOpen = ev.target.open;
    else if (ev.target.classList.contains('tax-advice')) ui.adviceOpen = ev.target.open;
  }, true);

  // 给别的文件用的只读接口（申报建议等）：整理过的设置副本，算结算期和税的几个函数；
  // compute 按现在的设置算出每个雇主的每一期（见上面 compute）；refresh 重画卡片（统计页开着时）；
  // cardExtra 见上面的 cardExtra
  const kit = {
    get settings() { return clean(A.tax); },
    compute() { settings = clean(A.tax); return compute(); },
    periodList, incomeTax, taxFreeUpTo, prsiWeek, prsiRate, weeksIn, ratesFor, jobName, hourly,
    holidayAt,       // holidayAt(job, 'YYYY-MM-DD')：那一天的 holiday pay 比例（%），改比例以前的工作照旧用原来的
    allocAt,         // allocAt(job, 'YYYY-MM-DD')：那一天的 { credit, band }（一期按它结束那天的算）；job.credit / band 是最后一次修改以后的
    uscOf,           // uscOf(全年总收入, ratesFor(年))：全年的 USC
    // runPrsi(job, [{ e, on }], 之前已经算过的周)：一次发工资里报的这些的 PRSI（按月发：每周只有先交的那张有 €352 的免征额）；
    // weekOf('YYYY-MM-DD')：那一周的星期一
    runPrsi, weekOf,
    grossOf,         // grossOf(job, [记录])：这几条的税前（holiday pay 一行一行算，和工资单一样）
    PER, PRSI_FREE, PRSI_TOP,
    refresh() { if (!page.hidden && !box.hidden && $('[data-tax-emps]', box)) renderResults(); },
    cardExtra: null,
  };
  A.taxKit = kit;

  // 统计页重画完（换了时间段或筛选、记录或单价变了、换了语言、云同步带来了新数据）：跟着重画
  document.addEventListener('claim:stats', render);
})();
