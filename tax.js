/* 申报统计页的「税后估算」：按爱尔兰 Revenue 的算法，估算日历里的工作要扣多少税、实际到手多少。
 * 跟着统计页选的这段时间走（每次统计页重画完，app.js 发 claim:stats）：
 * · 这段时间里每一期工资（按周发的是周一到周日，按月发的是整个月）每个雇主的税前、所得税、PRSI、到手；扣了所得税的那几期标出来。
 * · 离开始扣税还差多少：今天所在的那一期（今天不在这段时间里时，用这段时间的最后一天），约合几小时；PRSI 看那一周。
 * · 那一年的全年估算：税前、工资里预扣的所得税、全年实际应缴（所得税 + USC）、过了年能退多少、PRSI、实际到手，以及什么时候去退。
 * · 最下面收起来的「雇主和税务设置」：每个雇主管哪几种工作、按周还是按月发、计税方式（Cumulative / Week 1）、
 *   分到的年度 tax credits 和 rate band（standard rate cut-off point）、holiday pay 的比例，以及那一年没记在日历里的工资。
 *   照工资单或 Revenue myAccount 填；只存在这台设备（localStorage），不进备份文件和云同步。
 * 按日历里的全部工作算，不管统计页选的是全部、未申报还是已申报。
 * 规则：rate band 以内 20%、以上 40%，再减去 tax credits；Week 1 每一期单独算（年度额度 ÷ 52 或 12），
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
  if (!A || !A.payOf || !page || !box) return;

  const { t, esc, ymd, parseYmd, addDays, today, isDate, TYPES } = A;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const STORE = 'cs-claim-tool:tax';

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
  const PER = { week: 52, month: 12 };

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
        prior,
      };
    });
    return { jobs };
  }

  let settings = (() => {
    try { return clean(JSON.parse(localStorage.getItem(STORE))); } catch { return clean(null); }
  })();
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* 存不下：这次打开页面里照样能算 */ }
  }

  let settingsOpen = false;     // 「雇主和税务设置」展开着没有（重建时保持）

  /* ================= 计算 ================= */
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

  const prsiRate = (R, day) => R.prsi.reduce((r, [from, v]) => (day >= from ? v : r), R.prsi[0][1]);
  // 一周的 PRSI：不超过 €352 不交；€352.01–€424 减去 PRSI credit（€12，每多 €6 少 €1）
  function prsiWeek(gross, rate) {
    if (gross <= PRSI_FREE) return 0;
    const credit = gross <= PRSI_TOP ? Math.max(0, PRSI_CREDIT - (gross - 352.01) / 6) : 0;
    return Math.max(0, rate * gross - credit);
  }

  const mondayOf = d => addDays(d, -((d.getDay() + 6) % 7));
  const dayOfYear = s => {
    const d = parseYmd(s);
    return Math.round((d - new Date(d.getFullYear(), 0, 1)) / 86400000) + 1;
  };
  const hol = job => 1 + job.holiday / 100;

  // 某一天落在哪一期工资：按周发的是那一周（周一到周日，跨年的只算到 12 月 31 日 / 从 1 月 1 日起），按月发的是那个月。
  // n 是这一期在这一年里的序号（Cumulative 用：第 n 期累计到 n/52 或 n/12 的额度）
  function periodOf(job, day) {
    const d = parseYmd(day), y = d.getFullYear();
    if (job.freq === 'month') {
      const m = d.getMonth();
      return { key: day.slice(0, 7), n: m + 1, from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)) };
    }
    const mon = mondayOf(d), sun = addDays(mon, 6);
    const from = mon.getFullYear() < y ? `${y}-01-01` : ymd(mon);
    const to = sun.getFullYear() > y ? `${y}-12-31` : ymd(sun);
    return { key: from, n: Math.min(PER.week, Math.ceil(dayOfYear(to) / 7)), from, to };
  }

  // 一年里每个雇主的每一期：税前（含 holiday pay）、所得税、PRSI、到手；再加上没记在日历里的那部分
  function calcYear(year) {
    const R = ratesFor(year);
    const all = A.between(`${year}-01-01`, `${year}-12-31`);
    const jobs = settings.jobs.map(job => {
      const P = PER[job.freq], k = hol(job);
      const map = new Map();
      for (const e of all) {
        if (!job.types.includes(e.type)) continue;
        const per = periodOf(job, e.date);
        let p = map.get(per.key);
        if (!p) map.set(per.key, (p = { ...per, base: 0, gross: 0, weeks: new Map() }));
        const pay = A.payOf(e);
        p.base += pay;
        p.gross += pay * k;
        // PRSI 在这一期里按周（周一到周日）分开算；按月发的，月初月末不满一周的那几天各算各的
        const wk = ymd(mondayOf(parseYmd(e.date)));
        const w = p.weeks.get(wk) || { gross: 0, last: e.date };
        w.gross += pay * k;
        if (e.date > w.last) w.last = e.date;
        p.weeks.set(wk, w);
      }
      const prior = job.prior[year] || { gross: 0, tax: 0, prsi: 0 };
      const periods = [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
      let cum = prior.gross, paid = prior.tax;
      for (const p of periods) {
        p.gross = round2(p.gross);
        p.cumBefore = cum;
        cum += p.gross;
        if (job.basis === 'week1') {
          p.paye = round2(incomeTax(p.gross, job.band / P, job.credit / P));
        } else {
          const due = round2(incomeTax(cum, (job.band * p.n) / P, (job.credit * p.n) / P));
          p.paye = round2(due - paid);      // 可能是负的：Cumulative 下多扣的在下一次发工资时退回
          paid = due;
        }
        p.prsi = round2([...p.weeks.values()].reduce((s, w) => s + prsiWeek(w.gross, prsiRate(R, w.last)), 0));
        p.net = round2(p.gross - p.paye - p.prsi);
      }
      const sum = f => periods.reduce((s, p) => s + p[f], 0);
      return {
        job, periods, prior,
        base: sum('base') + prior.gross, gross: sum('gross') + prior.gross,
        paye: sum('paye') + prior.tax, prsi: sum('prsi') + prior.prsi,
      };
    });
    const gross = jobs.reduce((s, j) => s + j.gross, 0);
    const credit = settings.jobs.reduce((s, j) => s + j.credit, 0);
    const band = settings.jobs.reduce((s, j) => s + j.band, 0);
    const it = round2(incomeTax(gross, band, credit));
    const usc = round2(uscOf(gross, R));
    const paye = jobs.reduce((s, j) => s + j.paye, 0);
    const prsi = jobs.reduce((s, j) => s + j.prsi, 0);
    const base = jobs.reduce((s, j) => s + j.base, 0);
    return {
      R, jobs, gross, credit, band, it, usc, paye, prsi,
      holidayPay: gross - base,
      refund: round2(paye - it),
      net: round2(gross - it - usc - prsi),
    };
  }

  /* ================= 格式 ================= */
  const money = n => A.fmtMoney(n);
  const pct = n => new Intl.NumberFormat(A.locale, { style: 'percent', maximumFractionDigits: 2 }).format(n);
  const dayFmt = () => new Intl.DateTimeFormat(A.locale, { day: 'numeric', month: 'short' });
  const monthFmt = () => new Intl.DateTimeFormat(A.locale, { year: 'numeric', month: 'long' });
  const spanText = (from, to) => `${dayFmt().format(parseYmd(from))} – ${dayFmt().format(parseYmd(to))}`;
  const periodLabel = (job, p) => (job.freq === 'month' ? monthFmt().format(parseYmd(p.from)) : spanText(p.from, p.to));
  const jobName = (job, i) => job.name || t('tax.job', { n: i + 1 });
  const jobMeta = job => `${t(job.freq === 'week' ? 'tax.weekly' : 'tax.monthly')} · ${t(job.basis === 'week1' ? 'tax.week1' : 'tax.cum')}`;
  // 按小时算的那种工作每小时税前多少（含 holiday pay），用来把「还差多少钱」换算成大约几小时
  function hourly(job) {
    const k = job.types.find(x => TYPES[x].unit === 'h' && A.settings.rates[x] > 0);
    return k ? A.settings.rates[k] * hol(job) : 0;
  }
  const hoursText = (amount, job) => {
    const h = hourly(job);
    return h > 0 ? t('tax.hours', { n: A.F.num.format(Math.floor((amount / h) * 10) / 10) }) : '';
  };
  const cells = list => list.map(v => `<td class="r num">${esc(money(v))}</td>`).join('');

  /* ================= 这段时间的每一期 ================= */
  function periodsTable(from, to, years) {
    const rows = [];
    for (const [, Y] of years) {
      Y.jobs.forEach(({ job, periods }, i) => {
        for (const p of periods) if (p.from <= to && p.to >= from) rows.push({ job, i, p });
      });
    }
    if (!rows.length) return `<p class="hint">${esc(t('tax.noRangeWork'))}</p>`;
    rows.sort((a, b) => a.p.from.localeCompare(b.p.from) || a.i - b.i);
    const sum = f => rows.reduce((s, r) => s + r.p[f], 0);
    return `<div class="table-wrap"><table class="table"><thead><tr><th>${esc(t('tax.thPeriod'))}</th><th>${esc(t('tax.thJob'))}</th>` +
      ['tax.gross', 'tax.paye', 'tax.prsi', 'tax.net'].map(k => `<th class="r">${esc(t(k))}</th>`).join('') + `</tr></thead><tbody>` +
      rows.map(({ job, i, p }) => `<tr${p.paye > 0 ? ' class="tax-hit"' : ''}><td class="num">${esc(periodLabel(job, p))}</td><td>${esc(jobName(job, i))}</td>` +
        cells([p.gross, p.paye, p.prsi, p.net]) + `</tr>`).join('') +
      `</tbody><tfoot><tr><td colspan="2">${esc(t('th.total'))}</td>${cells([sum('gross'), sum('paye'), sum('prsi'), sum('net')])}</tr></tfoot></table></div>`;
  }

  /* ================= 离开始扣税还差多少 ================= */
  function headroom(day, Y) {
    const mon = mondayOf(parseYmd(day));
    const weekFrom = ymd(mon), weekTo = ymd(addDays(mon, 6));
    const week = A.between(weekFrom, weekTo);
    const weekText = spanText(weekFrom, weekTo);
    return Y.jobs.map(({ job, periods, prior }, i) => {
      if (!job.types.length) return '';
      const P = PER[job.freq];
      const per = periodOf(job, day);
      const p = periods.find(q => q.key === per.key) || { ...per, gross: 0, paye: 0,
        cumBefore: prior.gross + periods.filter(q => q.key < per.key).reduce((s, q) => s + q.gross, 0) };

      // Week 1 看这一期本身，Cumulative 看从 1 月 1 日累计到这一期
      const limit = job.basis === 'week1'
        ? taxFreeUpTo(job.band / P, job.credit / P)
        : taxFreeUpTo((job.band * p.n) / P, (job.credit * p.n) / P);
      const left = round2(limit - (job.basis === 'week1' ? p.gross : p.cumBefore + p.gross));
      const taxMsg = left >= 0
        ? `<p class="tax-msg is-ok">${esc(t('tax.left', { amount: money(left), hours: hoursText(left, job) }))}</p>`
        : `<p class="tax-msg is-bad">${esc(t('tax.over', { amount: money(-left), tax: money(Math.max(0, p.paye)) }))}</p>`;

      // PRSI 看这一天所在的那一周（周一到周日）
      const wk = round2(week.filter(e => job.types.includes(e.type)).reduce((s, e) => s + A.payOf(e) * hol(job), 0));
      const prsiMsg = wk <= PRSI_FREE
        ? `<p class="tax-msg is-ok">${esc(t('tax.prsiLeft', { week: weekText, amount: money(round2(PRSI_FREE - wk)), hours: hoursText(PRSI_FREE - wk, job) }))}</p>`
        : `<p class="tax-msg is-bad">${esc(t('tax.prsiOver', { week: weekText, amount: money(wk) }))}</p>`;

      return `<div class="tax-job"><div class="tax-job-head"><strong>${esc(jobName(job, i))}</strong>` +
        `<span class="muted">${esc(jobMeta(job))}</span><span class="tax-span num">${esc(periodLabel(job, p))} · ${esc(money(p.gross))}</span></div>` +
        taxMsg + prsiMsg + `</div>`;
    }).join('');
  }

  /* ================= 全年 ================= */
  function yearBlock(Y, year) {
    const stat = (label, value, sub, cls = '') =>
      `<div class="tax-stat${cls}"><span class="tax-stat-label">${esc(label)}</span>` +
      `<span class="tax-stat-value num">${esc(value)}</span>${sub ? `<span class="tax-stat-sub">${esc(sub)}</span>` : ''}</div>`;
    const back = Y.refund >= 0;
    const stats =
      stat(t('tax.sGross'), money(Y.gross), Y.holidayPay > 0.004 ? t('tax.sHol', { amount: money(Y.holidayPay) }) : '') +
      stat(t('tax.sDue'), money(Y.it + Y.usc), t('tax.sDueSub', { it: money(Y.it), usc: Y.usc > 0 ? money(Y.usc) : t('tax.uscExempt') })) +
      stat(t('tax.sPaid'), money(Y.paye), t('tax.sPaidSub')) +
      stat(t(back ? 'tax.sRefund' : 'tax.sOwe'), money(Math.abs(Y.refund)), '', back ? (Y.refund > 0 ? ' is-good' : '') : ' is-bad') +
      stat(t('tax.prsi'), money(Y.prsi), t('tax.sPrsiSub')) +
      stat(t('tax.sNet'), money(Y.net), t('tax.sNetSub'), ' is-hl');

    const R = Y.R;
    const prsiText = R.prsi.length > 1
      ? t('tax.prsiRates', { a: pct(R.prsi[0][1]), b: pct(R.prsi[1][1]), date: dayFmt().format(parseYmd(R.prsi[1][0])) })
      : pct(R.prsi[0][1]);
    const notes = [
      R.year !== year ? t('tax.ratesFallback', { year, used: R.year }) : '',
      t('tax.rates', {
        year: R.year, free: money(R.uscFree), prsi: prsiText,
        bands: R.usc.map(([, r]) => pct(r)).join(' / '), tops: R.usc.slice(0, -1).map(([top]) => money(top)).join(' / '),
      }),
      t('tax.prsiNote'),
      ...settings.jobs.filter(j => j.holiday > 0 && j.types.length).map(j =>
        t('tax.holNote', { name: jobName(j, settings.jobs.indexOf(j)), pct: pct(j.holiday / 100), share: pct(j.holiday / (100 + j.holiday)) })),
      t('tax.allWork'),
      t('tax.guide'),
    ].filter(Boolean);

    return `<h3 class="tax-sub">${esc(t('tax.yearHead', { year }))}</h3>` +
      `<div class="tax-stats">${stats}</div>` +
      `<p class="tax-claim">${esc(t('tax.claim', { next: year + 1, year, last: year + 4 }))}</p>` +
      `<ul class="tax-notes">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
  }

  /* ================= 雇主和税务设置（收起来放在最下面） ================= */
  function renderSums(year) {
    const el = $('#tax-sum', box);
    if (!el) return;
    const R = ratesFor(year);
    const credit = settings.jobs.reduce((s, j) => s + j.credit, 0);
    const band = settings.jobs.reduce((s, j) => s + j.band, 0);
    const off = Math.abs(credit - R.credit) > 0.5 || Math.abs(band - R.band) > 0.5;
    el.className = `hint${off ? ' tax-off' : ''}`;
    el.textContent = t('tax.sum', { credit: money(credit), band: money(band) }) + ' ' +
      t('tax.sumStd', { year: R.year, credit: money(R.credit), band: money(R.band) });
  }

  // 「没记在日历里的工资」按年存：填的是统计页这段时间所在的那一年
  function fillPrior(year) {
    for (const el of $$('[data-job]', box)) {
      const job = settings.jobs[Number(el.dataset.job)];
      const p = job.prior[year] || { gross: 0, tax: 0, prsi: 0 };
      for (const f of ['gross', 'tax', 'prsi']) {
        const input = $(`[data-k="prior-${f}"]`, el);
        if (document.activeElement !== input) input.value = p[f] || '';
      }
      $('.tax-prior-title', el).textContent = t('tax.prior', { year });
    }
  }

  function settingsHtml() {
    const cur = esc(A.settings.currency || '€');
    const sel = (k, value, options) =>
      `<span class="select-wrap plain wide"><select data-k="${k}">` +
      options.map(([v, key]) => `<option value="${v}"${v === value ? ' selected' : ''}>${esc(t(key))}</option>`).join('') +
      `</select><svg class="i-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3"/></svg></span>`;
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
      `<label class="field"><span class="field-label">${esc(t('tax.holiday'))}</span>` +
      `<span class="input-unit"><input type="number" data-k="holiday" min="0" max="100" step="0.01" inputmode="decimal" value="${job.holiday || ''}" placeholder="0"><span class="unit">%</span></span>` +
      `<span class="hint">${esc(t('tax.holidayHint'))}</span></label>` +
      `<details class="tax-prior"><summary class="tax-prior-title"></summary>` +
      `<p class="hint">${esc(t('tax.priorDesc'))}</p><div class="field-row cols-3">` +
      `<label class="field"><span class="field-label">${esc(t('tax.priorGross'))}</span>${moneyInput('prior-gross', 0, '0.01')}</label>` +
      `<label class="field"><span class="field-label">${esc(t('tax.priorTax'))}</span>${moneyInput('prior-tax', 0, '0.01')}</label>` +
      `<label class="field"><span class="field-label">${esc(t('tax.priorPrsi'))}</span>${moneyInput('prior-prsi', 0, '0.01')}</label>` +
      `</div></details></div>`).join('');

    return `<details class="tax-settings"${settingsOpen ? ' open' : ''}><summary>${esc(t('tax.jobs'))}</summary>` +
      `<p class="muted">${esc(t('tax.jobsDesc'))}</p><div class="tax-jobs">${jobs}</div><p id="tax-sum" class="hint"></p></details>`;
  }

  /* ================= 重画 ================= */
  // 今天在这段时间里就看今天，否则看这段时间的最后一天
  const refDay = r => { const td = ymd(today()); return td >= r.from && td <= r.to ? td : r.to; };
  let builtFor = '';

  function build() {
    box.innerHTML =
      `<div class="card tax-card">` +
      `<div class="tax-head"><h2>${esc(t('tax.title'))}</h2><p class="range-line" id="tax-range"></p></div>` +
      `<h3 class="tax-sub">${esc(t('tax.rangeHead'))}</h3><div id="tax-periods"></div>` +
      `<h3 class="tax-sub">${esc(t('tax.nowHead'))}</h3><div id="tax-now"></div>` +
      `<div id="tax-year" class="tax-year"></div>` +
      settingsHtml() + `</div>`;
  }

  function renderResults() {
    const r = A.range;
    const day = refDay(r);
    const year = parseYmd(day).getFullYear();
    const years = new Map();
    for (let y = parseYmd(r.from).getFullYear(); y <= parseYmd(r.to).getFullYear(); y++) years.set(y, calcYear(y));
    if (!years.has(year)) years.set(year, calcYear(year));
    const Y = years.get(year);

    $('#tax-range', box).innerHTML = `<bdi class="num">${esc(r.from)} – ${esc(r.to)}</bdi>`;
    $('#tax-periods', box).innerHTML = periodsTable(r.from, r.to, years);
    $('#tax-now', box).innerHTML = headroom(day, Y) || `<p class="hint">${esc(t('tax.noTypes'))}</p>`;
    $('#tax-year', box).innerHTML = yearBlock(Y, year);
    fillPrior(year);
    renderSums(year);
  }

  function render() {
    const r = A.range;
    if (page.hidden || !r || !isDate(r.from) || !isDate(r.to) || r.from > r.to) { box.hidden = true; return; }
    box.hidden = false;
    // 换了语言、货币（或第一次画）：整块重建；正在设置里打字时先不动，免得打断
    const sig = `${A.locale}|${t('tax.title')}|${A.settings.currency}`;
    if (sig !== builtFor && !box.contains(document.activeElement)) {
      builtFor = sig;
      build();
    }
    renderResults();
  }

  /* ================= 事件 ================= */
  const yearNow = () => parseYmd(refDay(A.range)).getFullYear();

  function readJob(el) {
    const job = settings.jobs[Number(el.dataset.job)];
    const v = k => $(`[data-k="${k}"]`, el).value;
    job.name = v('name').trim().slice(0, 40);
    job.freq = v('freq') === 'week' ? 'week' : 'month';
    job.basis = v('basis') === 'cum' ? 'cum' : 'week1';
    job.credit = num(v('credit'));
    job.band = num(v('band'));
    job.holiday = num(v('holiday'), 100);
    const year = yearNow();
    const prior = { gross: num(v('prior-gross')), tax: num(v('prior-tax')), prsi: num(v('prior-prsi')) };
    if (prior.gross || prior.tax || prior.prsi) job.prior[year] = prior;
    else delete job.prior[year];
  }

  box.addEventListener('input', ev => {
    const el = ev.target.closest('[data-job]');
    if (!el || ev.target.dataset.k === 'type') return;
    readJob(el);
    save();
    renderResults();
  });
  box.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.k !== 'type') return;
    const i = Number(el.closest('[data-job]').dataset.job);
    // 一种工作只归一个雇主：在这里勾上，就从另一个那里拿掉
    settings.jobs.forEach((job, j) => {
      job.types = job.types.filter(k => k !== el.value);
      if (j === i && el.checked) job.types.push(el.value);
      if (j !== i && el.checked) {
        const other = $(`[data-job="${j}"] [data-k="type"][value="${el.value}"]`, box);
        if (other) other.checked = false;
      }
    });
    save();
    renderResults();
  });
  box.addEventListener('toggle', ev => {
    if (ev.target.classList && ev.target.classList.contains('tax-settings')) settingsOpen = ev.target.open;
  }, true);

  // 统计页重画完（换了时间段、记录或单价变了、换了语言）：跟着重画
  document.addEventListener('claim:stats', render);
  // 别的标签页改了这里的设置
  window.addEventListener('storage', ev => {
    if (ev.key !== STORE) return;
    try { settings = clean(JSON.parse(ev.newValue)); } catch { return; }
    builtFor = '';
    render();
  });
})();
