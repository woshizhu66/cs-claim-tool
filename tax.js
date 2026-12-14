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
 *   存在数据里（app.js 的 settings.tax），跟着备份文件和云同步；以前只存在这台设备的，第一次打开时搬过去。
 * 按日历里的全部工作算，不管筛的是全部、未申报还是已申报。
 * 规则：rate band 以内 20%、以上 40%，再减去 tax credits；Week 1 每一期单独算（全年额度 ÷ 52 或 12），
 * Cumulative 从 1 月 1 日起累计。USC 全年总收入不超过免缴线全免。PRSI 按周算：一周不超过 €352 不交，
 * €352.01–€424 有递减的 PRSI credit（最多 €12）。这里按干活的那一周（周一到周日）算；雇主按发工资的那一周算，可能晚一两周。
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
  const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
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
        holiday: s.holiday === undefined ? d.holiday : num(s.holiday, 100),
        holidayHist: undefined,          // 下面 setHol 填上（从没改过比例时一直是 undefined，不存）
        custom: cleanCustom(s.custom),
        prior,
      };
    });
    jobs.forEach((job, i) => {
      const s = src[i] && typeof src[i] === 'object' ? src[i] : {};
      if (Array.isArray(s.holidayHist)) setHol(job, s.holidayHist);
    });
    // 「怎么分」那一块填的预计工作量：每种工作有工作的那几周每周多少（小时 / 份）、一年几周；没填过的种类不存
    const plan = {};
    const rp = raw && raw.plan && typeof raw.plan === 'object' ? raw.plan : {};
    for (const k of Object.keys(TYPES)) {
      const v = rp[k];
      if (v && typeof v === 'object') plan[k] = { per: num(v.per, TYPES[k].unit === 'h' ? 168 : 100000), weeks: Math.round(num(v.weeks, 53)) };
    }
    return { jobs, plan };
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
  const ui = { sel: JOB_DEFAULTS.map(() => null), edit: null, year: thisYear(), detailOpen: false, settingsOpen: false, adviceOpen: false };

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
        holBy: new Map(),        // holiday pay 的比例 → 按这个比例算的工资（一期里改过比例时有两个）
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
        p.holBy.set(k, (p.holBy.get(k) || 0) + pay);
        p.holH += q * k;          // 和工资单上的 HOLIDAY PAY HOURS 一样：小时和份数都乘这个比例
        p.qty[e.type] = (p.qty[e.type] || 0) + q;
        p.n++;
        if (!A.isClaimed(e)) p.open++;
        const wk = weekOf(e.date);
        const w = p.weeks.get(wk) || { gross: 0, last: e.date };
        w.gross += pay * (1 + k);
        if (e.date > w.last) w.last = e.date;
        p.weeks.set(wk, w);
      }
      // 所得税和 PRSI。Cumulative 在同一年里从 1 月 1 日累计（加上没记在日历里的那部分）
      const run = new Map();     // 年 → { gross: 到这一期之前的税前, paid: 到这一期之前扣的所得税 }
      for (const p of periods) {
        p.base = round2(p.base);
        // 一期里只有一个比例时和以前一样（工资 × 比例）；这一期里改过比例的，前后两段各按各的
        p.hol = round2([...p.holBy].reduce((sum, [k, b]) => sum + round2(b) * k, 0));
        p.gross = round2(p.base + p.hol);
        let r = run.get(p.year);
        if (!r) { const pr = priorOf(job, p.year); run.set(p.year, (r = { gross: pr.gross, paid: pr.tax })); }
        p.cumBefore = r.gross;
        r.gross += p.gross;
        if (!p.gross) continue;
        if (job.basis === 'week1') {
          p.paye = round2(incomeTax(p.gross, job.band / P, job.credit / P));
        } else {
          const due = round2(incomeTax(r.gross, (job.band * p.idx) / P, (job.credit * p.idx) / P));
          p.paye = round2(due - r.paid);      // 可能是负的：Cumulative 下多扣的这一次发工资时退回
          r.paid = due;
        }
        p.prsi = round2([...p.weeks.values()].reduce((s, w) => s + prsiWeek(w.gross, prsiRate(w.last)), 0));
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
        job, i, ps, pr, base: sum('base'), hol: sum('hol'), holH: sum('holH'),
        gross: sum('gross') + pr.gross, paye: sum('paye') + pr.tax, prsi: sum('prsi') + pr.prsi,
      };
    });
    const tot = f => jobs.reduce((s, j) => s + j[f], 0);
    const gross = tot('gross');
    const credit = settings.jobs.reduce((s, j) => s + j.credit, 0);
    const band = settings.jobs.reduce((s, j) => s + j.band, 0);
    const it = round2(incomeTax(gross, band, credit));
    const usc = round2(uscOf(gross, R));
    const paye = tot('paye'), prsi = tot('prsi');
    return {
      R, jobs, gross, it, usc, paye, prsi,
      base: tot('base'), hol: tot('hol'), holH: tot('holH'), hasPrior: jobs.some(j => j.pr.gross > 0),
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
    const k = job.types.find(x => TYPES[x].unit === 'h' && A.settings.rates[x] > 0);
    return k ? A.settings.rates[k] * (1 + holidayAt(job, ymd(today())) / 100) : 0;
  }
  // 一期用的 holiday pay 比例：这一期里改过比例的写两个（「8.64% / 10%」）；没有工作的写这一期最后一天的
  const holPct = (job, p) => (p.holBy.size ? [...p.holBy.keys()] : [holidayAt(job, p.to) / 100]).map(k => pct(k)).join(' / ');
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

  // 这一期的数字，和工资单一样：工资 + holiday pay = 税前，减去所得税和 PRSI 是到手
  function kvHtml(m, p) {
    const cell = (key, value, sub = '', cls = '') =>
      `<div${cls ? ` class="${cls}"` : ''}><dt>${esc(t(key))}</dt><dd class="num">${esc(value)}${sub ? `<small>${esc(sub)}</small>` : ''}</dd></div>`;
    return `<dl class="tax-kv">` +
      cell('tax.base', money(p.base)) +
      cell('tax.holiday', money(p.hol), t('tax.holSub', { hours: numFmt(p.holH), pct: holPct(m.job, p) })) +
      cell('tax.gross', money(p.gross)) +
      cell('tax.paye', money(p.paye), '', p.paye > 0 ? 'is-bad' : '') +
      cell('tax.prsi', money(p.prsi), '', p.prsi > 0 ? 'is-bad' : '') +
      cell('tax.net', money(p.net), '', 'is-hl') + `</dl>`;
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
    const limit = job.basis === 'week1'
      ? taxFreeUpTo(job.band / P, job.credit / P)
      : taxFreeUpTo((job.band * p.idx) / P, (job.credit * p.idx) / P);
    const left = round2(limit - (job.basis === 'week1' ? p.gross : p.cumBefore + p.gross));
    return left >= 0
      ? `<p class="tax-msg is-ok">${esc(t('tax.below', { amount: money(left), hours: hoursText(left, job) }))}</p>`
      : `<p class="tax-msg is-bad">${esc(t('tax.over', { amount: money(-left), tax: money(Math.max(0, p.paye)) }))}</p>`;
  }

  // 每一周的 PRSI（这一期里按周一到周日分开）；这一期还没有工作、又是今天所在的那一期时写今天这一周
  function weekLines(m, p) {
    const td = ymd(today());
    const list = [...p.weeks.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    if (!list.length) {
      if (td < p.from || td > p.to) return '';
      list.push([weekOf(td), { gross: 0, last: td }]);
    }
    return `<div class="tax-weeks-box"><span class="tax-mini-head">${esc(t('tax.prsiHead'))}</span><ul class="tax-weeks">` +
      list.map(([wk, w]) => {
        const end = shift(wk, 6);
        const week = spanLabel(wk < p.from ? p.from : wk, end > p.to ? p.to : end);
        const g = round2(w.gross);
        return g <= PRSI_FREE
          ? `<li class="is-ok">${esc(t('tax.wkFree', { week, amount: money(g), left: money(round2(PRSI_FREE - g)), hours: hoursText(PRSI_FREE - g, m.job) }))}</li>`
          : `<li class="is-bad">${esc(t('tax.wkPaid', { week, amount: money(g), prsi: money(round2(prsiWeek(g, prsiRate(w.last)))) }))}</li>`;
      }).join('') + `</ul></div>`;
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
    const holSub = [Y.holH > 0 ? t('tax.sHolSub', { hours: numFmt(Y.holH) }) : '', Y.hasPrior ? t('tax.sHolPrior') : '']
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

  // 设置里跟着变的几处：结算期那一行、holiday pay、选的那一年没记在日历里的工资、合计那一行
  function updateSettingsBits() {
    for (const el of $$('[data-job]', box)) {
      const job = settings.jobs[Number(el.dataset.job)];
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
    const credit = settings.jobs.reduce((s, j) => s + j.credit, 0) || R.credit;
    const band = settings.jobs.reduce((s, j) => s + j.band, 0) || R.band;
    const emps = settings.jobs.map((job, i) => {
      const P = PER[job.freq];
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
        job, i, P, n, pp, annual, work, active: annual > 0, cum,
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
    emps.forEach(e => { e.wRec = round2(withheld(e, e.recC, e.recB)); e.wCur = round2(withheld(e, e.job.credit, e.job.band)); });
    const total = act.reduce((s, e) => s + e.annual, 0);
    return {
      emps, act, hist, R, credit, band, needC, needB, cShort, greedy, total,
      it: round2(incomeTax(total, band, credit)), usc: round2(uscOf(total, R)),
      wRec: emps.reduce((s, e) => s + e.wRec, 0), wCur: emps.reduce((s, e) => s + e.wCur, 0),
      same: emps.every(e => Math.abs(e.recC - e.job.credit) <= 20 && Math.abs(e.recB - e.job.band) <= 500),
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
      row('tax.advNow', e => pair(e.job.credit, e.job.band)) +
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

  // 重画建议（输入框没在用时也重建，免得默认值跟不上新记录）
  function renderAdvice() {
    const plan = $('[data-tax-plan]', box), out = $('[data-tax-advice-out]', box);
    if (!plan || !out) return;
    const a = advise();
    if (!plan.contains(document.activeElement)) plan.innerHTML = planInputsHtml(a.hist);
    for (const row of $$('[data-plan]', plan)) {
      const k = row.dataset.plan;
      const job = settings.jobs.find(j => j.types.includes(k));
      const pl = planOf(k, a.hist);
      const y = job && pl.per > 0 && pl.weeks > 0 ? typeYear(k, job, pl) : 0;
      $('[data-plan-sum]', row).textContent = y ? t('tax.advYear', { amount: whole(y) }) : '';
    }
    out.innerHTML = adviceOutHtml(a);
  }

  const adviceHtml = () => `<details class="tax-advice"${ui.adviceOpen ? ' open' : ''}><summary>${esc(t('tax.advTitle'))}</summary>` +
    `<p class="hint">${esc(t('tax.advIntro'))}</p><div class="tax-plan" data-tax-plan></div><div data-tax-advice-out></div></details>`;

  // 「用这个分法」：把上面设置里两个雇主的 credits 和 rate band 换成建议的（先问一下）
  async function applyAdvice() {
    const a = advise();
    if (!a.act.length) return;
    const list = a.emps.filter(e => e.job.types.length)
      .map(e => t('tax.advApplyItem', { name: jobName(e.job, e.i), credit: whole(e.recC), band: whole(e.recB) })).join(t('tax.advJoin'));
    const ok = await A.ask({ title: t('tax.advApply'), text: t('tax.advApplyAsk', { list }), ok: t('tax.advApply') });
    if (!ok) return;
    for (const e of a.emps) {
      settings.jobs[e.i].credit = e.recC;
      settings.jobs[e.i].band = e.recB;
    }
    save();
    const el = $('[data-tax-settings]', box);
    if (el) el.innerHTML = settingsHtml();
    builtSettings = sigOf(settings);
    renderResults();
    A.toast(t('tax.advApplied'));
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
    job.credit = num(v('credit'));
    job.band = num(v('band'));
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
    } else if (el.dataset.tx === 'year') {
      ui.year = Number(el.value) || thisYear();
      renderResults();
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
    uscOf,           // uscOf(全年总收入, ratesFor(年))：全年的 USC
    PER, PRSI_FREE, PRSI_TOP,
    refresh() { if (!page.hidden && !box.hidden && $('[data-tax-emps]', box)) renderResults(); },
    cardExtra: null,
  };
  A.taxKit = kit;

  // 统计页重画完（换了时间段或筛选、记录或单价变了、换了语言、云同步带来了新数据）：跟着重画
  document.addEventListener('claim:stats', render);
})();
