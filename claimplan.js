/* 申报建议：在税后估算（tax.js）每个雇主的卡片里，本期那一期下面，建议这期报哪几条、其余按计划在学期截止前报完，
 * 让 PRSI 扣得尽量少、每一次发的工资尽量不被扣：
 * · 候选：这个雇主发的、还没打勾申报的、日期不晚于本期最后一天的记录：之前几期留下没报的全部算上（界面上写明有几条、最早哪天），
 *   本期还没到日子的也算（一定会有）；从最早的开始，一条不拆。
 * · 这期已经报了多少：打勾的那天（claimedOn，app.js 记下）落在本期的；以前打的勾没有日期，工作日期在本期的才算。
 *   工资算在申报那天所在的那一期发（过了雇主的截止时间会晚一期，这里不管）。结算期用 tax.js 的（包括照工资单调整过的）。
 * · 每期不扣的上限 L：
 *   - PRSI 不累计，也不退：一周不超过 €352 不扣，€352.01–€424 有递减的 PRSI credit（最多 €12，每多 €6 少 €1）。
 *     按周发的（Unijobs）一期就是一周，L 不超过 €352。
 *     按月发的（UCD）不是按一期算：对照 UCD 的工资单，PRSI 按干活的那一周、按 timesheet 算——
 *     每周只有先交的那张（同一周的小时算一张，连同它的 holiday pay）有 €352 的免征额，同一周后交的、或者那一周
 *     在之前的工资里已经算过的，全额扣。所以按月发的没有每期的 PRSI 上限，L 只看所得税；每次发工资的 PRSI 用
 *     tax.js 的 runPrsi 按这次报的那几条算，并记着之前已经算过的周（used）。同一周的工作（小时、correction）
 *     要放在同一期报（分开报，后报的全额扣；一起报时大的那张先交），所以排计划时同一周的也连成一组（unitsOf）。
 *     连成的一组比到截止为止每一期的上限都大时，放到以后也一样被扣，就这一期单独报。
 *     以前按月发的门槛是 €352 × 52 / 12 = €1,525.33（下面 BrightPay、Zellis 的说法），和 UCD 的工资单对不上，不用了。
 *     来源：BrightPay 2026 PRSI 说明（https://www.brightpay.ie/docs/2026/payroll-deductions/prsi/）：
 *     「PRSI is always deducted on a Week One/Month One basis」，credit 从 €352.01 起、到 €424 递减完；
 *     Zellis《Tax Facts Ireland》2026 年 1 月版：Class A 雇员 4.2%，门槛 €352 / €1,525（周 / 月），
 *     credit 适用于每周 €352.01–€424 或每月 €1,525.01–€1,837，2026 年 10 月起所有 PRSI 费率加 0.15%（4.35%）。
 *     费率本身用 tax.js 的 prsiRate（gov.ie 的表）。
 *   - 所得税：Week 1（Week 1 / Month 1）每期单独算，全年的 tax credits 和 rate band 按 ÷52 或 ÷12 分到每一期，不累计；
 *     多扣的雇主不能在工资里退，要等过了年报税（Income Tax Return）后 Revenue 才退。
 *     来源：Revenue「Week 1 basis」（https://www.revenue.ie/en/jobs-and-pensions/starting-your-first-job/week-1-basis.aspx）：
 *     credits 和 rate band「not backdated to 1 January and do not accumulate」，雇主「cannot make any refunds of Income Tax or USC」。
 *     所以 Week 1 下 L 还要不超过这一期不扣所得税的额度（没有 credit 时看 20% 换 40% 的那一点）。
 *     Cumulative 从 1 月 1 日累计，一次多扣的今年后面发工资时会调回来（不用等到明年）；为了每一次拿到的都不被扣，
 *     L 也不超过今年到这一期为止的额度减去之前已经发的（1 月时很少）。这部分额度已经用完了就只看 PRSI。
 *   - 2026 年的 credit（Personal €2,000 + Employee €2,000）、rate band（单身 €44,000）见 Revenue 税率表
 *     （https://www.revenue.ie/en/personal-tax-credits-reliefs-and-exemptions/tax-relief-charts/index.aspx）；
 *     这里用的是用户在「雇主和税务设置」里分给每个雇主的那一份。
 *   - USC（Week 1 下也按期扣）不算在内，和 tax.js 一样。
 * · 学期截止：每条工作最晚在它那个学期的截止月报完（默认秋季学期来年 1 月、春季学期 5 月、夏季学期 9 月，卡片里能改）。
 * · 计划（plan）：把待报的和日历里以后几期已经记下的，从本期排到各自的截止期。先求每期都不扣（不超过 L），
 *   做不到时只求不扣 PRSI（Week 1 多扣的所得税过了年会退，PRSI 不退），还做不到时多出来的全放在本期（只一期扣 PRSI）。
 *   到了截止的一定报；同一课程号的 demonstration 同一期一起报；其余按截止早、日期早的先放，放不下的跳过。
 * · 对比两种报法：现在全部报（以后几期的在自己那一期报）/ 按计划；以及全部退税以后的到手。
 * · 过去的一期：那一期报的（打勾的日子在那一期）有没有超过上限、会扣多少所得税和 PRSI、哪些能退。以后的一期只提示回到本期。
 * 只给建议，不自动改数据：用户点「标为已申报」并确认后，才把建议的那几条打勾（记今天的日期）。
 * 文字在 claimplan-lang.js（cp. 开头的词条），样式在 claimplan.css。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  const K = A && A.taxKit;
  const box = document.getElementById('stats-tax');
  if (!A || !K || !box) return;

  const { t, esc, ymd, parseYmd, today, isDate, TYPES } = A;
  const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const floor2 = n => Math.floor(n * 100 + 1e-6) / 100;
  const money = n => A.fmtMoney(round2(n));
  const MONTH = 52 / 12;                 // 按月发：每周的门槛和 credit 乘这个数（tax.js 太旧、没有 runPrsi 时才用）
  const LIST_MAX = 40;                   // 建议的记录最多列出几条
  const BIG = 1e9;                       // 没有上限时当作这么多（不用 Infinity：上限要加加减减）

  /* ================= 每一期扣多少 ================= */
  const factor = job => (job.freq === 'week' ? 1 : MONTH);
  // 按月发的 PRSI 按干活的那一周、按 timesheet 算（tax.js 的 runPrsi），和报在哪一期无关
  const byWeek = job => job.freq === 'month' && typeof K.runPrsi === 'function';
  // 一期的 PRSI（按周发的；按月发而 tax.js 没有 runPrsi 时把门槛和 credit 乘 52/12）
  const prsiOf = (job, gross, day) => {
    const f = factor(job);
    return gross > 0 ? f * K.prsiWeek(gross / f, K.prsiRate(day)) : 0;
  };
  // 一次发工资报的这些（[{ e, gross, on }]，on 是交的先后）的 PRSI；used：之前几次发工资已经算过的周
  const prsiRun = (job, p, list, used) => {
    if (!list.length) return 0;
    if (!byWeek(job)) return prsiOf(job, list.reduce((s, c) => s + c.gross, 0), p.to);
    return K.runPrsi(job, list.map(c => ({ e: c.e, on: c.on })), used).prsi;
  };
  // 记住这次发工资报到的周（按月发的：以后再报这几周的，没有免征额）
  const markUsed = (job, used, list) => { if (byWeek(job)) for (const c of list) used.add(K.weekOf(c.e.date)); };
  // 已经打勾的那条交的先后：打勾的那天；以前的勾没有日期，当作最早
  const onOf = e => (isDate(e.claimedOn) ? e.claimedOn : '0');
  const pctFmt = n => new Intl.NumberFormat(A.locale, { style: 'percent', maximumFractionDigits: 2 }).format(n);
  // 这一期用的 tax credits 和 rate band：按这一期结束那天生效的分配（tax.js 的 allocAt，和它自己的算法一样；
  // 分配可以从某天起改，以前的期照旧、以后的期按改了以后的）。没有 allocAt 时用设置里现在的
  const allocOf = (job, p) => (typeof K.allocAt === 'function' ? K.allocAt(job, p.to) : job);
  // 一期的所得税。Week 1：这一期单独算。Cumulative：到这一期为止累计的额度，ytd 是今年这一期之前已经发的
  function payeOf(job, p, gross, ytd) {
    const P = K.PER[job.freq];
    const al = allocOf(job, p);
    if (job.basis === 'week1') return K.incomeTax(gross, al.band / P, al.credit / P);
    return K.incomeTax(ytd + gross, (al.band * p.idx) / P, (al.credit * p.idx) / P);
  }
  // 几条的税前：tax.js 有 grossOf 时 holiday pay 和工资单一样一行一行算，否则一条一条加
  const grossSum = (job, list) => (typeof K.grossOf === 'function' ? K.grossOf(job, list.map(c => c.e))
    : round2(list.reduce((s, c) => s + c.gross, 0)));
  // 一次发工资：这一期已经报的 before 再加上 add（都是 [{ e, gross, on }]）：多扣多少（所得税、PRSI），到手多少。
  // used：之前几次发工资已经算过 PRSI 的周（按月发的用）
  function extra(job, p, before, add, ytd, used) {
    const base = grossSum(job, before), g = round2(grossSum(job, [...before, ...add]) - base);
    const paye = round2(payeOf(job, p, base + g, ytd) - payeOf(job, p, base, ytd));
    const prsi = round2(prsiRun(job, p, [...before, ...add], used) - prsiRun(job, p, before, used));
    return { gross: g, paye, prsi, net: round2(g - paye - prsi) };
  }
  const addUp = (a, b) => ({ gross: a.gross + b.gross, paye: a.paye + b.paye, prsi: a.prsi + b.prsi, net: a.net + b.net });
  const ZERO = { gross: 0, paye: 0, prsi: 0, net: 0 };

  // 一期不扣的上限：PRSI 的门槛，和这一期开始扣所得税的那一点，取小的。
  // Week 1：这一期单独的额度（没有 credit 时用 20% 换 40% 的那一点）。
  // Cumulative：今年到这一期为止的额度减去之前已经发的 ytd（1 月时很少，12 月时很多）；已经用完了就只看 PRSI，反正都要扣
  // 按月发的（byWeek）没有每期的 PRSI 上限，L 只看所得税；所得税也不用管时（额度用完了）L 是 BIG
  function limitsOf(job, p, ytd) {
    const P = K.PER[job.freq];
    const prsi = byWeek(job) ? BIG : floor2(K.PRSI_FREE * factor(job));
    const al = allocOf(job, p);
    let paye = Infinity;
    if (job.basis === 'week1') {
      const free = K.taxFreeUpTo(al.band / P, al.credit / P);
      const band = al.band / P;
      paye = free > 0 ? floor2(free) : band > 0 ? floor2(band) : Infinity;
    } else {
      const room = K.taxFreeUpTo((al.band * p.idx) / P, (al.credit * p.idx) / P) - ytd;
      if (room > 0) paye = floor2(room);
    }
    return { prsi, paye, L: Math.min(prsi, paye) };
  }

  /* ================= 记录 ================= */
  const claimDay = e => (isDate(e.claimedOn) ? e.claimedOn : e.date);
  // 税前 = 工资 + holiday pay；holiday pay 的比例用那一天生效的（tax.js 有 holidayAt 时），否则用现在的
  const holidayPct = (job, date) => (typeof K.holidayAt === 'function' ? K.holidayAt(job, date) : job.holiday);
  const grossOf = (job, e) => round2(A.payOf(e) * (1 + holidayPct(job, e.date) / 100));
  const priorGross = (job, year) => (job.prior && job.prior[year] ? job.prior[year].gross || 0 : 0);

  // 同一课程号的 demonstration 要在同一期全部报或者全部不报（用户的要求）；按月发的，同一周的工作（小时和 correction）
  // 也要在同一期报：分到两次发工资，后报的那部分那一周已经算过，没有 €352 的免征额；一起报时大的那张先交，扣得最少。
  // 连在一起的合成一组，其他每条自己一组；按日期排好（list 本来就是按日期排的，一组的位置是它最早那条的位置）
  const courseKey = e => (e.type === 'demonstration' && A.courseCode ? A.courseCode(e.note) : '');
  const linkKeys = (job, e) => {
    const out = [];
    const code = courseKey(e);
    if (code) out.push(`c:${code}`);
    if (byWeek(job)) out.push(`w:${K.weekOf(e.date)}`);
    return out;
  };
  function unitsOf(list, job) {
    const parent = list.map((_, i) => i);
    const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const owner = new Map();             // 连起来的键（课程、周）→ 最先有它的那一条
    list.forEach((c, i) => {
      for (const key of linkKeys(job, c.e)) {
        if (!owner.has(key)) { owner.set(key, i); continue; }
        const a = find(owner.get(key)), b = find(i);
        if (a !== b) parent[Math.max(a, b)] = Math.min(a, b);
      }
    });
    const byRoot = new Map(), out = [];
    list.forEach((c, i) => {
      const r = find(i);
      let u = byRoot.get(r);
      if (!u) { u = { id: `u:${list[r].id}`, items: [], gross: 0, codes: [], keys: new Set() }; byRoot.set(r, u); out.push(u); }
      u.items.push(c);
      u.gross = round2(u.gross + c.gross);
      const code = courseKey(c.e);
      if (code && !u.codes.includes(code)) u.codes.push(code);
      for (const key of linkKeys(job, c.e)) u.keys.add(key);
    });
    for (const u of out) {
      u.code = u.codes.join(t('tax.advJoin'));
      // 不只是一门课的 demonstration：几门课、或者 correction 因为在同一周连在一起
      u.linked = u.items.length > 1 && (u.codes.length > 1 || u.items.some(c => !courseKey(c.e)));
    }
    return out;
  }

  // 从最早的开始，放进还剩 room 的这一期：放不下的跳过。empty：这一期还没报过；最早的那条一条就超过上限时单独报它
  function pick(list, room, L, empty) {
    if (empty && list.length && list[0].gross > L) return { out: [list[0]], sum: list[0].gross };
    const out = [];
    let sum = 0;
    for (const c of list) {
      if (sum + c.gross <= room + 0.005) { out.push(c); sum += c.gross; }
    }
    return { out, sum: round2(sum) };
  }

  /* ================= 学期截止 ================= */
  // 每个学期的工作最晚在哪个月的最后一期报完（设置存在 app.js 的 settings.claimPlan，跟着备份和云同步）。
  // 默认：秋季学期（9–12 月）来年 1 月，春季学期（1–5 月）5 月，夏季学期（6–8 月）9 月；可以在卡片里改
  const SEMS = { autumn: { end: 12, opts: [12, 1, 2, 3] }, spring: { end: 5, opts: [5, 6, 7, 8] }, summer: { end: 8, opts: [8, 9, 10, 11] } };
  const CUT_DEFAULT = { autumn: 1, spring: 5, summer: 9 };
  const semOf = date => { const m = Number(date.slice(5, 7)); return m >= 9 ? 'autumn' : m <= 5 ? 'spring' : 'summer'; };
  function cutoffs() {
    const c = A.claimPlan || {};
    const out = {};
    for (const k of Object.keys(SEMS)) out[k] = SEMS[k].opts.includes(c[k]) ? c[k] : CUT_DEFAULT[k];
    return out;
  }
  // 一条工作最晚哪天要报完：它那个学期最后一个月（含）以后，第一个「截止月」的最后一天
  function cutoffOf(date, cut) {
    const sem = semOf(date), y = Number(date.slice(0, 4)), m = cut[sem];
    return ymd(new Date(m < SEMS[sem].end ? y + 1 : y, m, 0));
  }
  // 某一天落在哪一期（列表之前算第一期，之后算 periods.length）
  const idxOf = (periods, day) => {
    const i = periods.findIndex(x => x.from <= day && day <= x.to);
    return i >= 0 ? i : (day < periods[0].from ? 0 : periods.length);
  };

  /* ================= 本期：申报计划 ================= */
  // 把还没报的工作（之前几期留下的、本期的、日历里以后几期已经记下的）排到从本期到学期截止的各期里：
  // · 每条最早在它自己那一期（以前的在本期）报，最晚在它学期截止那一期报；同一课程号的 demonstration 同一期一起报。
  // · 一期一期往后排，每期先算「这一期至少要报多少」：之后每期 s 按它自己的上限 C(s) 放，到每个截止期还放不下的，这一期就得报
  //   need(C) = max over 截止期 d [截止在 d 以前的全部 − (C(这一期+1) + … + C(d))]。
  //   每期的上限按那一期结束那天生效的 tax credits 和 rate band 算（tax.js 里分配可以从某天起改），所以以后几期可以和本期不一样。
  // · 先求每期都不扣（C = 不扣所得税和 PRSI 的上限 L）；做不到时退一步只求不扣 PRSI（C = PRSI 的门槛），这期多报一点
  //   （Week 1 下多扣的所得税过了年会退，PRSI 不退）；还做不到时 PRSI 躲不开，多出来的全放在这一期，只有一期扣 PRSI，扣得最少。
  // · 到了截止那一期的一定报；本期已经报了一部分的课程，剩下的本期报。其余按截止早的、日期早的先放，放不下的跳过。
  function plan(ctx) {
    const { job, periods } = ctx;
    const p = ctx.period;
    const k = periods.findIndex(x => x.from === p.from);
    const last = periods.length - 1;
    const cut = cutoffs();
    const mine = A.between('1900-01-01', '9999-12-31').filter(e => job.types.includes(e.type));

    let already = 0, alreadyN = 0, ytd = priorGross(job, p.year);
    const yearStart = `${p.year}-01-01`;
    const startedNow = new Set();         // 这一期已经报了一部分的课程、周（linkKeys；剩下的也要这一期报）
    const alreadyList = [];               // 这一期已经报的（算 PRSI 时它们先交）
    const used0 = new Set();              // 之前几期已经算过 PRSI 的周（按月发的：那几周再报的全额扣）
    const items = [];
    for (const e of mine) {
      if (A.isClaimed(e)) {
        const d = claimDay(e);
        if (d >= p.from && d <= p.to) {
          const g = grossOf(job, e);
          already += g;
          alreadyN++;
          alreadyList.push({ e, gross: g, on: onOf(e) });
          for (const key of linkKeys(job, e)) startedNow.add(key);
        } else if (d < p.from) {
          if (d >= yearStart) ytd += grossOf(job, e);
          markUsed(job, used0, [{ e }]);
        }
        continue;
      }
      const at = idxOf(periods, e.date);
      if (at > last) continue;            // 比结算期列表还远的以后再说
      const cd = cutoffOf(e.date, cut);
      const dl = Math.min(last, idxOf(periods, cd));
      items.push({ e, id: e.id, gross: grossOf(job, e), r: Math.max(k, at), dl: Math.max(k, dl), cd, overdue: dl < k });
    }
    already = alreadyList.length ? grossSum(job, alreadyList) : 0;

    const lim = limitsOf(job, p, ytd);
    const room = Math.max(0, round2(lim.L - already));
    const cands = items.filter(x => x.r === k);          // 现在就能报的（本期和之前几期留下的）
    const future = items.filter(x => x.r > k);           // 日历里以后几期已经记下的
    const total = round2(cands.reduce((s, c) => s + c.gross, 0));
    const res = { job, p, lim, already, alreadyN, room, cands, total, future, cut };
    if (!cands.length) return res;
    res.earlier = cands.filter(c => c.e.date < p.from);
    res.overdue = cands.filter(c => c.overdue);

    // 排计划
    // 以后每期能放多少：Week 1 按那一期自己的 L（和之前报了多少无关）；Cumulative 的所得税额度跟着前面报多少变，只按 PRSI 的门槛。
    // pre*[s] 是从本期到第 s 期的合计，第 t+1 期到第 d 期的合计 = pre[d] − pre[t]
    const preL = [], preR = [];
    for (let s = k, sl = 0, sr = 0; s <= last; s++) {
      const Ls = limitsOf(job, periods[s], 0);
      sl += job.basis === 'week1' ? Ls.L : Ls.prsi;
      sr += Ls.prsi;
      preL[s] = sl;
      preR[s] = sr;
    }
    const capTo = (pre, t, d) => (d > t ? pre[d] - pre[t] : 0);
    // 这一组到它截止为止，以后哪一期放得下（不超过那一期自己的上限）
    const fitsLater = (u, t) => {
      for (let s = t + 1; s <= Math.min(u.dl, last); s++) if (u.gross <= limitsOf(job, periods[s], 0).L + 0.005) return true;
      return false;
    };
    const remaining = new Set(items);
    const sched = [];
    const used = new Set(used0);          // 排到这一期为止，已经算过 PRSI 的周
    let yr = p.year, y = ytd;
    for (let t = k; t <= last && remaining.size; t++) {
      const q = periods[t];
      if (q.year !== yr) { yr = q.year; y = priorGross(job, yr); }
      const base = t === k ? already : 0;
      const before = t === k ? alreadyList : [];
      const L = limitsOf(job, q, y);
      const rem = [...remaining];
      const dls = [...new Set(rem.map(x => x.dl))].sort((a, b) => a - b);
      const need = pre => {
        let worst = 0;
        for (const d of dls) {
          const w = rem.reduce((s, x) => (x.dl <= d ? s + x.gross : s), 0);
          worst = Math.max(worst, w - capTo(pre, t, d));
        }
        return worst;
      };
      const roomP = Math.max(0, L.L - base), roomR = Math.max(0, L.prsi - base);
      const a = need(preL), b = need(preR);
      const target = a <= roomP + 0.005 ? roomP : b <= roomR + 0.005 ? Math.min(roomR, Math.max(a, roomP)) : b;

      const units = unitsOf(rem.filter(x => x.r <= t), job).map(u => ({
        ...u, dl: Math.min(...u.items.map(x => x.dl)),
      }));
      // 这一期已经报了一部分的课程、周：剩下的也这一期报
      const startedHere = u => t === k && [...u.keys].some(key => startedNow.has(key));
      const must = units.filter(u => u.dl <= t || startedHere(u));
      const rest = units.filter(u => !must.includes(u)).sort((u, v) => u.dl - v.dl);   // sort 是稳定的：同一截止的按日期
      const mustSum = round2(must.reduce((s, u) => s + u.gross, 0));
      let picked;
      if (b > roomR + 0.005) {
        // PRSI 躲不开：只让这一期扣。之后几期按 PRSI 的门槛还放得下的（每组不超过门槛、截止来得及）留到以后，
        // 从截止最晚、日期最新的开始留；其余全在这一期报
        const fut = rem.filter(x => x.r > t);
        const keep = [];
        const later = rest.filter(u => u.gross <= L.prsi + 0.005)
          .sort((u, v) => v.dl - u.dl || v.items[v.items.length - 1].e.date.localeCompare(u.items[u.items.length - 1].e.date));
        for (const u of later) {
          const trial = [...keep, u];
          const fits = dls.filter(d => d > t).every(d =>
            fut.reduce((s2, x) => (x.dl <= d ? s2 + x.gross : s2), 0) + trial.reduce((s2, v) => (v.dl <= d ? s2 + v.gross : s2), 0)
              <= capTo(preR, t, d) + 0.005);
          if (fits) keep.push(u);
        }
        picked = [...must, ...rest.filter(u => !keep.includes(u))];
      } else {
        picked = [...must, ...pick(rest, Math.max(0, target - mustSum), Infinity, false).out];
        // 一组比到它截止为止每一期的上限都大（同一门课、同一周的连在一起时常有）：放到以后也一样被扣，只是晚拿钱。
        // 这一期还空着时，最早的那组就这一期单独报（「一组就超过上限：单独报它」）
        if (!picked.length && !base) {
          const lone = rest.find(u => u.gross > L.L + 0.005 && !fitsLater(u, t));
          if (lone) picked = [lone];
        }
      }
      const sum = round2(picked.reduce((s2, u) => s2 + u.gross, 0));
      // 这次一起交的（同一天，同一周里大的那张先交）
      const add = picked.flatMap(u => u.items).map(c => ({ e: c.e, gross: c.gross, on: '~' }));
      sched.push({ t, q, units: picked, sum, n: add.length, ded: extra(job, q, before, add, y, used) });
      markUsed(job, used, [...before, ...add]);
      if (t === k) res.forced = must.filter(startedHere).map(u => ({ code: u.code, n: u.items.length }));
      y += base + sum;
      for (const u of picked) for (const x of u.items) remaining.delete(x);
    }

    const flat = list => list.flatMap(u => u.items).sort((a, b) => a.e.date.localeCompare(b.e.date));
    const first = sched[0];
    const nowUnits = first.units;
    res.now = flat(nowUnits);
    res.nowSum = first.sum;
    const nowIds = new Set(res.now.map(c => c.id));
    res.rest = cands.filter(c => !nowIds.has(c.id));
    res.restSum = round2(total - first.sum);
    res.forced = res.forced || [];
    const candUnits = unitsOf(cands, job);
    res.groups = candUnits.filter(u => u.code && u.items.length > 1).length;
    res.linked = candUnits.some(u => u.linked);    // 有几门课、correction 因为在同一周连在一起
    // 这期报的只有一组，而且它自己就超过上限
    res.big = nowUnits.length === 1 && nowUnits[0].gross > lim.L + 0.005;
    res.bigCode = res.big ? nowUnits[0].code : '';
    res.bigLinked = res.big && nowUnits[0].linked;
    res.sched = sched.filter(x => x.sum > 0);
    res.doneBy = res.sched.length ? res.sched[res.sched.length - 1].q.to : p.to;
    // 现在待报的里，按计划要到下一年才发的（算那一年的收入）
    const later = sched.filter(x => x.q.year > p.year).flatMap(x => flat(x.units)).filter(c => c.r === k);
    res.nextYear = later.length ? { n: later.length, year: sched.find(x => x.q.year > p.year).q.year } : null;

    // 两种报法：现在全部报（以后几期的在自己那一期报）/ 按计划
    const allSched = [];
    const usedAll = new Set(used0);
    yr = p.year; y = ytd;
    for (let t = k; t <= last; t++) {
      const q = periods[t];
      if (q.year !== yr) { yr = q.year; y = priorGross(job, yr); }
      const base = t === k ? already : 0;
      const before = t === k ? alreadyList : [];
      const add = (t === k ? cands : future.filter(x => x.r === t)).map(c => ({ e: c.e, gross: c.gross, on: '~' }));
      const sum = round2(add.reduce((s, c) => s + c.gross, 0));
      if (t > k && !sum) continue;
      allSched.push({ q, sum, ded: extra(job, q, before, add, y, usedAll) });
      markUsed(job, usedAll, [...before, ...add]);
      y += base + sum;
    }
    const sumDed = list => list.reduce((acc, x) => addUp(acc, x.ded), ZERO);
    res.all = { now: allSched[0].ded, later: sumDed(allSched.slice(1)) };
    res.rec = { now: first.ded, later: sumDed(sched.slice(1)) };
    res.allSched = allSched;
    res.final = finalOf(ctx, res);
    return res;
  }

  /* ================= 全部退税以后 ================= */
  // 过了年 Revenue 复核完，Week 1 多扣的所得税都退回来：最后真正交的是全年应缴的所得税和 USC，加上不退的 PRSI。
  // 全年收入按日历里那一年的全部工作（所有雇主，和 tax.js 的全年估算一样）加上没记在日历里的；
  // 计划里的这些工作先拿掉，再按每种报法算进发工资的那一年。credits 和 rate band 是那一年各雇主的合计
  // （和 tax.js 一样取每个雇主那年 12 月 31 日的分配；一年里改分配只是在雇主之间挪，合计不变）
  function finalOf(ctx, res) {
    const S = K.settings;
    const yearAlloc = y => S.jobs.reduce((a, j) => {
      const al = typeof K.allocAt === 'function' ? K.allocAt(j, `${y}-12-31`) : j;
      return { credit: a.credit + al.credit, band: a.band + al.band };
    }, { credit: 0, band: 0 });
    const { credit, band } = yearAlloc(Number(res.p.to.slice(0, 4)));
    const base = new Map();
    const put = (y, v) => base.set(y, (base.get(y) || 0) + v);
    for (const m of K.compute()) for (const q of m.periods) if (q.gross) put(q.year, q.gross);
    for (const j of S.jobs) for (const [y, pr] of Object.entries(j.prior || {})) put(Number(y), (pr && pr.gross) || 0);
    // tax.js 把这些工作算在工作日期那一期结束的那一年
    for (const c of [...res.cands, ...res.future]) {
      const q = ctx.periods.find(x => x.from <= c.e.date && c.e.date <= x.to);
      put(q ? q.year : Number(c.e.date.slice(0, 4)), -c.gross);
    }
    const usc = (x, y) => (typeof K.uscOf === 'function' ? K.uscOf(x, K.ratesFor(y)) : 0);
    const owed = (x, y) => { const a = yearAlloc(y); return { it: K.incomeTax(x, a.band, a.credit), usc: usc(Math.max(0, x), y) }; };
    const free = K.taxFreeUpTo(band, credit);      // 这一年的全年收入到这里为止不交所得税
    // 一种报法：list 是每一期 { q, sum, ded }，按发工资的那一年加起来
    function way(list) {
      const adds = new Map();
      for (const x of list) adds.set(x.q.year, (adds.get(x.q.year) || 0) + x.sum);
      const prsi = list.reduce((s, x) => s + x.ded.prsi, 0);
      let it = 0, u = 0, at40 = 0, over = 0;
      const years = [];
      for (const [y, add] of adds) {
        if (!(add > 0)) continue;
        const b = Math.max(0, base.get(y) || 0), tot = b + add;
        const { credit, band } = yearAlloc(y), free = K.taxFreeUpTo(band, credit);
        const before = owed(b, y), after = owed(tot, y);
        it += after.it - before.it;
        u += after.usc - before.usc;
        const hi = Math.max(0, tot - band) - Math.max(0, b - band);      // 这些工资里落在 40% 那一档的
        const ov = Math.max(0, tot - free) - Math.max(0, b - free);      // 这些工资里超过免税额、要交所得税的
        at40 += hi;
        over += ov;
        // 这一年的 credits 有没有用不完（credits 不能挪到别的年份）
        const unused = Math.max(0, credit - (0.2 * Math.min(tot, band) + 0.4 * Math.max(0, tot - band)));
        const R = K.ratesFor(y);
        years.push({ y, hi, ov, unused, uscCross: b <= R.uscFree && tot > R.uscFree, free: R.uscFree });
      }
      const gross = [...adds.values()].reduce((s, v) => s + v, 0);
      return {
        prsi: round2(prsi), it: round2(it), usc: round2(u), at40: round2(at40), over: round2(over), years,
        net: round2(gross - prsi - it - u),
      };
    }
    return { all: way(res.allSched), rec: way(res.sched), free, hasUsc: typeof K.uscOf === 'function' };
  }

  /* ================= 画出来 ================= */
  const ui = { open: {} };               // 收起来的那几块展开着没有（卡片每次重画都会换掉）
  // 每个雇主的整块申报建议收起来没有：记在这台设备上（不跟着备份和同步），刷新后还是那样
  const OPEN_KEY = 'cs-claim-tool:claimplan-open';
  try {
    const saved = JSON.parse(localStorage.getItem(OPEN_KEY) || '{}');
    for (const [k, v] of Object.entries(saved)) if (/^card-\d+$/.test(k) && typeof v === 'boolean') ui.open[k] = v;
  } catch (e) { /* 忽略 */ }
  const saveOpen = () => {
    const out = {};
    for (const [k, v] of Object.entries(ui.open)) if (/^card-\d+$/.test(k)) out[k] = v;
    try { localStorage.setItem(OPEN_KEY, JSON.stringify(out)); } catch (e) { /* 忽略 */ }
  };
  const lastPick = {};                   // 每张卡片现在建议的那几条（点「标为已申报」时用）

  const dFmt = () => new Intl.DateTimeFormat(A.locale, { day: 'numeric', month: 'short' });
  const hoursOf = (job, amount) => {
    const h = K.hourly(job);
    return h > 0 && amount > 0 ? t('cp.hours', { n: A.F.num.format(Math.floor((amount / h) * 10) / 10) }) : '';
  };
  // 一个雇主的整块：标题行是开关（默认展开）；收起时标题下面留一句结论
  const card = (i, title, brief, cls, inner) => {
    const key = `card-${i}`;
    return `<details class="cp" data-cp-emp="${i}" data-cp-d="${key}"${ui.open[key] !== false ? ' open' : ''}>` +
      `<summary class="cp-head"><h4>${esc(title)}</h4><span class="cp-tag">${esc(t('cp.tag'))}</span>` +
      (brief ? `<span class="cp-brief ${cls}">${esc(brief)}</span>` : '') +
      `</summary><div class="cp-body">${inner}</div></details>`;
  };
  const details = (key, summary, body, cls = '') =>
    `<details class="cp-more${cls}" data-cp-d="${key}"${ui.open[key] ? ' open' : ''}><summary>${esc(summary)}</summary>${body}</details>`;

  // 列表里的一条：日期、类型（有课程代码时跟在后面）、数量、税前
  const entryLi = ({ e, gross }) => {
    const code = A.courseCode ? A.courseCode(e.note) : '';
    return `<li><span class="num">${esc(dFmt().format(parseYmd(e.date)))}</span>` +
      `<span class="t-${e.type}"><span class="dot"></span>${esc(TYPES[e.type].label + (code ? ` · ${code}` : ''))}</span>` +
      `<span class="num">${esc(A.fmtQty(e.type, A.qtyOf(e)))}</span><span class="num cp-amt">${esc(money(gross))}</span></li>`;
  };

  function listHtml(res, i) {
    const items = res.now.slice(0, LIST_MAX).map(entryLi).join('');
    const more = res.now.length > LIST_MAX ? `<li class="cp-muted">${esc(t('cp.moreN', { n: res.now.length - LIST_MAX }))}</li>` : '';
    return details(`list-${i}`, t('cp.list', { n: res.now.length }), `<ul class="cp-list">${items}${more}</ul>`);
  }

  // 对比表：报法（下面一行小字写扣掉的所得税和 PRSI）、这期到手、之后到手、共到手。卡片窄，只放四列
  function tableHtml(res) {
    const w1 = res.job.basis === 'week1';
    const row = (label, s) => {
      const tot = addUp(s.now, s.later);
      const cut = [
        tot.paye > 0.004 ? `${t(w1 ? 'cp.thTaxW1' : 'cp.thTaxCum')} ${money(tot.paye)}` : '',
        tot.prsi > 0.004 ? `${t('cp.thPrsi')} ${money(tot.prsi)}` : '',
      ].filter(Boolean).join(' · ');
      return `<tr><th scope="row">${esc(label)}<small class="${cut ? 'cp-bad' : 'cp-ok'}">${esc(cut || t('cp.cutNone'))}</small></th>` +
        [s.now.net, s.later.net].map(v => `<td class="r num">${v ? esc(money(v)) : '—'}</td>`).join('') +
        `<td class="r num cp-net">${esc(money(tot.net))}</td></tr>`;
    };
    const rows = [row(t('cp.rowAll'), res.all), row(t('cp.rowRec'), res.rec)];
    return `<div class="table-wrap cp-table"><table class="table"><thead><tr><th>${esc(t('cp.thWay'))}</th>` +
      `<th class="r">${esc(t('cp.thNow'))}</th><th class="r">${esc(t('cp.thLater'))}</th>` +
      `<th class="r">${esc(t('cp.thNet'))}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  }

  // 全部退税以后两种报法比一比：PRSI、全年所得税、全年 USC、最后到手；再用大白话说差在哪里
  function finalHtml(res) {
    const F = res.final;
    if (!F) return '';
    const a = F.all, r = F.rec;
    const nums = (x, y) => `<td class="r num">${esc(money(x))}</td><td class="r num">${esc(money(y))}</td>`;
    const rows = [[t('cp.thPrsi'), a.prsi, r.prsi], [t('cp.rowTax'), a.it, r.it]];
    if (F.hasUsc) rows.push([t('cp.rowUsc'), a.usc, r.usc]);
    const table = `<div class="table-wrap cp-table"><table class="table"><thead><tr><th></th>` +
      `<th class="r">${esc(t('cp.rowAll'))}</th><th class="r">${esc(t('cp.colRec'))}</th></tr></thead><tbody>` +
      rows.map(([label, x, y]) => `<tr><th scope="row">${esc(label)}</th>${nums(x, y)}</tr>`).join('') +
      `</tbody><tfoot><tr class="cp-final"><th scope="row">${esc(t('cp.rowFinal'))}</th>${nums(a.net, r.net)}</tr></tfoot></table></div>`;

    const diff = round2(r.net - a.net);
    const verdict = !res.rest.length && Math.abs(diff) < 0.005 ? t('cp.finalSameAll') : Math.abs(diff) < 0.005 ? t('cp.finalSame')
      : diff > 0 ? t('cp.finalMore', { diff: money(diff) }) : t('cp.finalLess', { diff: money(-diff) });

    // 差在哪里：只写两种报法不一样的那几样
    const why = [];
    const ways = [[a, r, t('cp.rowAll')], [r, a, t('cp.colRec')]];
    const top = (list, f) => list.reduce((m, v) => (v[f] > m[f] ? v : m));
    for (const [x, other, way] of ways) {
      if (!(x.it > other.it + 0.5)) continue;
      // 多交的所得税：落进 40% 那一档，或者那一年超过了 credits 能抵的部分（按 20% 交）
      if (x.at40 > other.at40 + 0.5) why.push(t('cp.r40', { way, year: top(x.years, 'hi').y, amount: money(x.at40) }));
      else if (x.over > 0.5) why.push(t('cp.rTaxed', { way, year: top(x.years, 'ov').y, free: money(F.free), amount: money(x.over) }));
      // 同时另一年的 credits 没用完（credits 不能挪到别的年份）
      const idle = x.years.find(v => v.unused > 0.5);
      if (idle) why.push(t('cp.rCredit', { way, year: idle.y, amount: money(idle.unused) }));
    }
    for (const [x, other, way] of ways) {
      if (x.usc > other.usc + 0.5) {
        // 只有这种报法让那一年超过免缴线（另一种没有）时才写
        const yr = x.years.find(v => v.uscCross && !other.years.some(o => o.y === v.y && o.uscCross));
        if (yr) why.push(t('cp.rUsc', { way, year: yr.y, free: money(yr.free) }));
      }
    }
    if (res.nextYear) why.push(t('cp.rYear', { n: res.nextYear.n, year: res.nextYear.year }));
    why.push(t('cp.finalNote'));

    return `<div class="cp-final-box"><h5>${esc(t('cp.finalHead'))}</h5>${table}` +
      `<p class="cp-verdict${diff > 0.004 ? ' is-ok' : diff < -0.004 ? ' is-bad' : ''}">${esc(verdict)}</p>` +
      `<ul class="cp-notes">${why.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }

  // 一期的名字：整个自然月写月份，其他写起止日期（跨年或不是今年时带上年份）
  function periodName(q) {
    const thisYear = String(today().getFullYear());
    const wholeMonth = q.from.slice(8) === '01' && q.to === ymd(new Date(Number(q.from.slice(0, 4)), Number(q.from.slice(5, 7)), 0));
    if (wholeMonth) {
      return new Intl.DateTimeFormat(A.locale, q.from.slice(0, 4) === thisYear ? { month: 'long' } : { year: 'numeric', month: 'long' })
        .format(parseYmd(q.from));
    }
    const withYear = q.from.slice(0, 4) !== thisYear || q.to.slice(0, 4) !== thisYear;
    const f = new Intl.DateTimeFormat(A.locale, withYear ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
    return `${f.format(parseYmd(q.from))} – ${f.format(parseYmd(q.to))}`;
  }
  const longDate = d => new Intl.DateTimeFormat(A.locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(parseYmd(d));
  const monthName = m => new Intl.DateTimeFormat(A.locale, { month: 'long' }).format(new Date(2026, m - 1, 1));

  // 按建议的申报计划：每一期报多少（几条）、扣多少；到截止前全部报完
  function schedHtml(res, i) {
    const w1 = res.job.basis === 'week1';
    const rows = res.sched.map(x => {
      const cut = [
        x.ded.paye > 0.004 ? `${t(w1 ? 'cp.thTaxW1' : 'cp.thTaxCum')} ${money(x.ded.paye)}` : '',
        x.ded.prsi > 0.004 ? `${t('cp.thPrsi')} ${money(x.ded.prsi)}` : '',
      ].filter(Boolean).join(' · ');
      return `<tr><th scope="row">${esc(periodName(x.q))}<small class="${cut ? 'cp-bad' : 'cp-ok'}">${esc(cut || t('cp.cutNone'))}</small></th>` +
        `<td class="r num">${esc(t('cal.records', { n: x.n }))}</td><td class="r num cp-net">${esc(money(x.sum))}</td></tr>`;
    }).join('');
    const head = t('cp.planHead', { n: res.sched.length, date: longDate(res.doneBy) });
    const note = res.future.length ? `<p class="cp-tip">${esc(t('cp.planFuture', { n: res.future.length }))}</p>` : '';
    return details(`plan-${i}`, head, `<div class="table-wrap cp-table"><table class="table"><tbody>${rows}</tbody></table></div>${note}`);
  }

  // 学期截止：每个学期的工作最晚在哪个月报完（三个下拉，改了存进 settings.claimPlan）
  function cutoffHtml(res, i) {
    const cut = res.cut;
    const sel = (sem, label) => `<label class="cp-cut-field"><span>${esc(t(label))}</span>` +
      `<span class="select-wrap plain"><select data-cp-cut="${sem}">` +
      SEMS[sem].opts.map(m => `<option value="${m}"${m === cut[sem] ? ' selected' : ''}>${esc(monthName(m))}</option>`).join('') +
      `</select><svg class="i-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3"/></svg></span></label>`;
    const summary = t('cp.dlSum', { autumn: monthName(cut.autumn), spring: monthName(cut.spring), summer: monthName(cut.summer) });
    return details(`cut-${i}`, summary, `<div class="cp-cuts">${sel('autumn', 'cp.dlAutumn')}${sel('spring', 'cp.dlSpring')}${sel('summer', 'cp.dlSummer')}</div>` +
      `<p class="cp-tip">${esc(t('cp.dlHint'))}</p>`);
  }

  function howHtml(res, i) {
    const { job, lim } = res;
    const name = K.jobName(job, i);
    const f = factor(job);
    const tx = byWeek(job);
    // 按月发的：上限只看所得税（没有上限时说额度用完了），PRSI 按周、按 timesheet
    const why = tx && lim.L >= BIG / 2 ? t('cp.whyNoTax', { name })
      : job.basis === 'week1' ? t(tx ? 'cp.whyW1Tax' : 'cp.whyW1', { name, limit: money(lim.L) })
        : t(tx ? 'cp.whyCumTax' : 'cp.whyCum', { name, limit: money(lim.L) });
    const lines = [
      why,
      tx
        ? t('cp.prsiTs', { name, free: money(K.PRSI_FREE), top: money(K.PRSI_TOP), credit: money(12), pct: pctFmt(K.prsiRate(ymd(today()))) })
        : t('cp.prsiWeek', { free: money(lim.prsi), top: money(floor2(K.PRSI_TOP * f)), credit: money(round2(12 * f)) }),
      t('cp.whenPaid'),
      t('cp.oldTicks'),
      t('cp.honest'),
      t('cp.usc', { settings: t('tax.jobs') }),
    ];
    return details(`how-${i}`, t('cp.how'), `<ul class="cp-notes">${lines.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`);
  }

  /* ================= 过去的一期：那一期报的会不会多扣 ================= */
  // 那一期发的工资 = 打勾的日子落在那一期的（以前的勾没有日期，按工作日期）；
  // 和本期一样算上限、所得税（Week 1 / Cumulative）和 PRSI，看有没有超过、扣了多少、哪些能退
  function pastPlan(ctx) {
    const { job } = ctx;
    const p = ctx.period;
    const yearStart = `${p.year}-01-01`;
    let ytd = priorGross(job, p.year);
    const got = [];
    const used = new Set();               // 之前几期已经算过 PRSI 的周
    for (const e of A.between('1900-01-01', '9999-12-31')) {
      if (!job.types.includes(e.type) || !A.isClaimed(e)) continue;
      const d = claimDay(e);
      if (d >= p.from && d <= p.to) got.push({ e, gross: grossOf(job, e), on: onOf(e) });
      else if (d < p.from) {
        if (d >= yearStart) ytd += grossOf(job, e);
        markUsed(job, used, [{ e }]);
      }
    }
    const sum = grossSum(job, got);
    const lim = limitsOf(job, p, ytd);
    return { job, p, lim, got, sum, x: extra(job, p, [], got, ytd, used) };
  }

  function pastHtml(ctx) {
    const i = ctx.index;
    const res = pastPlan(ctx);
    const { job, lim, got, sum, x } = res;
    const title = t('cp.pastTitle');
    if (!got.length) {
      const none = t('cp.pastNone');
      return card(i, title, none, '', `<p class="cp-status">${esc(none)}</p>${howHtml(res, i)}`);
    }
    let body = `<p class="cp-status">${esc(t('cp.pastClaimed', { n: got.length, amount: money(sum) }))}</p>`;
    let brief, bcls;
    const tx = byWeek(job), noTax = lim.L >= BIG / 2;
    if (x.paye <= 0.004 && x.prsi <= 0.004) {
      brief = noTax ? t('cp.pastOkNoLimit') : t('cp.pastOk', { limit: money(lim.L) });
      bcls = 'is-ok';
      body += `<p class="cp-rec is-ok">${esc(brief)}</p>`;
    } else {
      // 按月发的：没超过所得税的上限也可能扣 PRSI（同一周后交的 timesheet）；额度用完了的不说上限
      const vars = {
        over: money(Math.max(0, sum - lim.L)), limit: money(lim.L), tax: money(Math.max(0, x.paye)), prsi: money(x.prsi), net: money(x.net),
      };
      brief = noTax ? t('cp.pastNoTax', vars)
        : tx && x.paye <= 0.004 ? t('cp.pastPrsiTs', vars)
          : t('cp.pastOver', vars);
      bcls = 'is-warn';
      body += `<p class="cp-rec is-warn">${esc(brief)}</p>`;
      const notes = [];
      if (x.paye > 0.004) {
        notes.push(job.basis === 'week1'
          ? t('cp.pastTaxW1', { tax: money(x.paye), whole: t('tax.yearLabel') })
          : t('cp.pastTaxCum', { tax: money(x.paye) }));
      }
      if (x.prsi > 0.004) notes.push(t('cp.pastPrsi', { prsi: money(x.prsi) }));
      if (!noTax && (!tx || x.paye > 0.004)) notes.push(t(tx ? 'cp.pastBetterTax' : 'cp.pastBetter', { limit: money(lim.L) }));
      body += `<ul class="cp-notes">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
    }
    const items = got.slice(0, LIST_MAX).map(entryLi).join('');
    const more = got.length > LIST_MAX ? `<li class="cp-muted">${esc(t('cp.moreN', { n: got.length - LIST_MAX }))}</li>` : '';
    body += details(`past-${i}`, t('cp.pastList', { n: got.length }), `<ul class="cp-list">${items}${more}</ul>`);
    return card(i, title, brief, bcls, `${body}${howHtml(res, i)}`);
  }

  function render(ctx) {
    if (!ctx || !ctx.job || !ctx.period) return '';
    // 过去的一期：看那一期报的会不会多扣；以后的一期：申报建议只给本期，提示点「本期」回去
    if (!ctx.current) {
      if (ctx.period.to < ymd(today())) return pastHtml(ctx);
      return `<p class="cp-away">${esc(t('cp.notNow', { now: t('tax.nowP') }))}</p>`;
    }
    const i = ctx.index;
    const res = plan(ctx);
    const { job, lim } = res;
    lastPick[i] = res.now ? res.now.map(c => c.id) : [];
    const title = t('cp.title');

    const over = res.already >= lim.L - 0.005;
    const w1 = job.basis === 'week1';
    // 按月发的（tx）：上限只看所得税，PRSI 按周、按 timesheet 另外说；额度用完了（noTax）就没有上限
    const tx = byWeek(job), noTax = lim.L >= BIG / 2;
    const status = noTax ? t('cp.statusNoTax', { already: money(res.already) })
      : over ? t(tx ? 'cp.statusOverTax' : 'cp.statusOver', { already: money(res.already), limit: money(lim.L) })
        : t(tx ? 'cp.statusTax' : 'cp.status', { already: money(res.already), limit: money(lim.L), room: money(res.room), hours: hoursOf(job, res.room) });

    if (!res.cands.length) {
      const none = t('cp.none');
      return card(i, title, none, 'is-ok', `<p class="cp-status">${esc(status)}</p><p class="cp-rec is-ok">${esc(none)}</p>`);
    }

    let rec, cls = 'is-ok';
    // 会被扣多少：按月发的只算所得税（超过上限才有），PRSI 和哪一期报无关，下面另写一句
    const nowPrsi = res.rec.now.prsi;
    const nowCut = Math.max(0, res.rec.now.paye) + (tx ? 0 : nowPrsi);
    const cut = money(nowCut);
    const code = res.big ? res.bigCode : '';
    if (!res.rest.length && nowCut <= 0.004) {
      rec = t('cp.all', { n: res.now.length, amount: money(res.nowSum) });
    } else if (!res.rest.length && res.big) {
      // 只剩一条（或一门课），而且它自己就超过上限
      rec = res.bigLinked ? t('cp.bigOnlyLinked', { amount: money(res.nowSum), cut })
        : code ? t('cp.bigOnlyCourse', { code, amount: money(res.nowSum), cut }) : t('cp.bigOnly', { amount: money(res.nowSum), cut });
      cls = 'is-warn';
    } else if (!res.rest.length) {
      // 全部这期报，但超过了上限（到了截止、或者这期已经报了一部分的课程）
      rec = t('cp.allCut', { n: res.now.length, amount: money(res.nowSum), cut });
      cls = 'is-warn';
    } else if (res.big) {
      const v = { code, amount: money(res.nowSum), n: res.rest.length, rest: money(res.restSum) };
      rec = res.bigLinked ? t('cp.bigLinked', v) : code ? t('cp.bigCourse', v) : t('cp.big', v);
      cls = 'is-warn';
    } else if (!res.now.length) {
      rec = t('cp.wait', { n: res.rest.length, rest: money(res.restSum) });
      cls = 'is-warn';
    } else {
      rec = t('cp.some', { n: res.now.length, amount: money(res.nowSum), m: res.rest.length, rest: money(res.restSum) });
    }

    // 待报的一共多少：写明之前几期没报的也算在里面
    const early = res.earlier;
    const first = early.length ? early.reduce((m, c) => (c.e.date < m ? c.e.date : m), early[0].e.date) : '';
    const firstFmt = first ? new Intl.DateTimeFormat(A.locale, first.slice(0, 4) === res.p.to.slice(0, 4)
      ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }).format(parseYmd(first)) : '';
    const pending = early.length
      ? t('cp.pendingAll', { n: res.cands.length, amount: money(res.total), m: early.length, date: firstFmt })
      : t('cp.pendingNow', { n: res.cands.length, amount: money(res.total) });
    let body = `<p class="cp-status">${esc(pending)}</p><p class="cp-rec ${cls}">${esc(rec)}</p>`;
    // 已经过了学期截止的：这期一定要报
    if (res.overdue.length) {
      const due = res.overdue.reduce((m, c) => (c.cd < m ? c.cd : m), res.overdue[0].cd);
      body += `<p class="cp-rec is-bad">${esc(t('cp.overdue', { n: res.overdue.length, date: longDate(due) }))}</p>`;
    }
    // 按月发的：这期报的里有 PRSI（同一周后交的 timesheet），和哪一期报无关
    if (tx && nowPrsi > 0.004) body += `<p class="cp-tip">${esc(t('cp.prsiTsNow', { prsi: money(nowPrsi), free: money(K.PRSI_FREE) }))}</p>`;
    // 这期报了还是会被扣（不是一条 / 一门课自己就超过上限）：到截止为止每期都放满也放不下，多出来的放在一期里扣得最少
    if (nowCut > 0.004 && !res.big && res.rest.length) body += `<p class="cp-tip">${esc(t(tx ? 'cp.planCutTax' : 'cp.planCut', { cut }))}</p>`;
    // 同一课程号的 demonstration 放在一起（按月发的，有同一周小时的几门课也放在一起）；这期已经报了一部分的课程、周，剩下的也放在这期
    const courseLines = res.forced.map(f => (f.code ? t('cp.courseForced', { code: f.code, n: f.n }) : t('cp.weekForced', { n: f.n })));
    if (res.linked) courseLines.push(t('cp.courseWeekNote'));
    else if (res.groups) courseLines.push(t('cp.courseNote'));
    if (courseLines.length) body += `<ul class="cp-notes">${courseLines.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    if (res.now.length) {
      body += listHtml(res, i);
    }
    // 按建议的申报计划（到学期截止）和学期截止的设置
    body += schedHtml(res, i) + cutoffHtml(res, i);
    // 对比表一直列出来：都放得下时「现在全部报」和「按建议」一样
    body += tableHtml(res);
    if (res.rest.length) {
      const all = addUp(res.all.now, res.all.later), s = addUp(res.rec.now, res.rec.later);
      const prsi = round2(all.prsi - s.prsi), tax = round2(all.paye - s.paye);
      // 少扣了什么就写什么：两样都有（只有 Week 1 才算所得税）/ 只有所得税 / 只有 PRSI
      const both = w1 && prsi > 0.004 && tax > 0.004;
      const key = both ? 'cp.gainW1' : w1 && tax > 0.004 ? 'cp.gainTax' : prsi > 0.004 ? 'cp.gainCum' : '';
      if (key) body += `<p class="cp-gain">${esc(t(key, { prsi: money(prsi), tax: money(tax) }))}</p>`;
      if (w1 && lim.paye <= lim.prsi) {
        body += `<p class="cp-tip">${esc(t('cp.tipCredits', { name: K.jobName(job, i) }))}</p>`;
      }
    }
    body += finalHtml(res);
    const actions = res.now.length
      ? `<div class="cp-actions"><button type="button" class="btn btn-sm" data-cp="mark" data-cp-emp="${i}">${esc(t('cp.mark', { n: res.now.length }))}</button></div>`
      : '';
    return card(i, title, rec, cls, `<p class="cp-status">${esc(status)}</p>${body}${actions}${howHtml(res, i)}`);
  }

  K.cardExtra = render;

  /* ================= 事件 ================= */
  // 用户确认后才把建议的那几条打勾（记今天的日期，算进这一期）
  box.addEventListener('click', async ev => {
    const el = ev.target.closest('[data-cp="mark"]');
    if (!el) return;
    const ids = lastPick[Number(el.dataset.cpEmp)] || [];
    if (!ids.length) return;
    const ok = await A.ask({ title: t('cp.mark', { n: ids.length }), text: t('cp.markAsk'), ok: t('cp.markOk') });
    if (ok) A.setClaimed(ids, true, true);
  });
  // 改学期截止：存进 settings.claimPlan（app.js 存好、同步并重画）
  box.addEventListener('change', ev => {
    const el = ev.target;
    const sem = el.dataset && el.dataset.cpCut;
    if (!sem || !SEMS[sem] || typeof A.saveClaimPlan !== 'function') return;
    const v = Number(el.value);
    if (!SEMS[sem].opts.includes(v)) return;
    A.saveClaimPlan({ ...cutoffs(), [sem]: v });
  });
  box.addEventListener('toggle', ev => {
    const key = ev.target.dataset && ev.target.dataset.cpD;
    if (!key) return;
    ui.open[key] = ev.target.open;
    if (key.startsWith('card-')) saveOpen();
  }, true);

  // tax.js 可能比这里先画完：补画一次
  K.refresh();
})();
