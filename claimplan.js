/* 申报建议：在税后估算（tax.js）每个雇主的卡片里，本期那一期下面，建议这期报哪几条、其余下期再报，
 * 让每一次发的工资尽量不被扣：
 * · 候选：这个雇主发的、还没打勾申报的、日期不晚于本期最后一天的记录：之前几期留下没报的全部算上（界面上写明有几条、最早哪天），
 *   本期还没到日子的也算（一定会有）；从最早的开始，一条不拆。
 * · 这期已经报了多少：打勾的那天（claimedOn，app.js 记下）落在本期的；以前打的勾没有日期，工作日期在本期的才算。
 *   工资算在申报那天所在的那一期发（过了雇主的截止时间会晚一期，这里不管）。结算期用 tax.js 的（包括照工资单调整过的）。
 * · 每期不扣的上限 L：
 *   - PRSI 每一期单独算，不累计，也不退：一周不超过 €352 不扣，€352.01–€424 有递减的 PRSI credit（最多 €12，每多 €6 少 €1）；
 *     按月发的乘 52/12：€1,525.33 以内不扣，credit 最多 €52、到 €1,837.33 为止。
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
 * · 建议：这期还能报 L − 已报；从最早的开始放，放不下的跳过、看后面小一点的能不能放下。
 *   最早的那条一条就超过 L（什么时候报都会被扣一些）：这期还没报过时建议单独报它，否则下期单独报。
 * · 对比三种报法，只算这些待报的工作带来的到手：现在全部报；按建议这期报、其余下期一次报完；每期都报到 L 为止（要几期）。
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
  const MONTH = 52 / 12;                 // 按月发：每周的门槛和 credit 乘这个数
  const LIST_MAX = 40;                   // 建议的记录最多列出几条
  const SPREAD_MAX = 60;                 // 「每期报到上限」最多算几期

  /* ================= 每一期扣多少 ================= */
  const factor = job => (job.freq === 'week' ? 1 : MONTH);
  // 一期的 PRSI：按周发直接按一周算；按月发把门槛和 credit 乘 52/12（等于先换成平均每周再乘回去）
  const prsiOf = (job, gross, day) => {
    const f = factor(job);
    return gross > 0 ? f * K.prsiWeek(gross / f, K.prsiRate(day)) : 0;
  };
  // 一期的所得税。Week 1：这一期单独算。Cumulative：到这一期为止累计的额度，ytd 是今年这一期之前已经发的
  function payeOf(job, p, gross, ytd) {
    const P = K.PER[job.freq];
    if (job.basis === 'week1') return K.incomeTax(gross, job.band / P, job.credit / P);
    return K.incomeTax(ytd + gross, (job.band * p.idx) / P, (job.credit * p.idx) / P);
  }
  // 在这一期已经发的 base 上再加 g：多扣多少（所得税、PRSI），到手多少
  function extra(job, p, base, g, ytd) {
    const paye = round2(payeOf(job, p, base + g, ytd) - payeOf(job, p, base, ytd));
    const prsi = round2(prsiOf(job, base + g, p.to) - prsiOf(job, base, p.to));
    return { gross: round2(g), paye, prsi, net: round2(g - paye - prsi) };
  }
  const addUp = (a, b) => ({ gross: a.gross + b.gross, paye: a.paye + b.paye, prsi: a.prsi + b.prsi, net: a.net + b.net });
  const ZERO = { gross: 0, paye: 0, prsi: 0, net: 0 };

  // 一期不扣的上限：PRSI 的门槛，和这一期开始扣所得税的那一点，取小的。
  // Week 1：这一期单独的额度（没有 credit 时用 20% 换 40% 的那一点）。
  // Cumulative：今年到这一期为止的额度减去之前已经发的 ytd（1 月时很少，12 月时很多）；已经用完了就只看 PRSI，反正都要扣
  function limitsOf(job, p, ytd) {
    const P = K.PER[job.freq];
    const prsi = floor2(K.PRSI_FREE * factor(job));
    let paye = Infinity;
    if (job.basis === 'week1') {
      const free = K.taxFreeUpTo(job.band / P, job.credit / P);
      const band = job.band / P;
      paye = free > 0 ? floor2(free) : band > 0 ? floor2(band) : Infinity;
    } else {
      const room = K.taxFreeUpTo((job.band * p.idx) / P, (job.credit * p.idx) / P) - ytd;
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

  // 同一课程号的 demonstration 要在同一期全部报或者全部不报：按课程合成一组（日期取最早的那条），其他每条自己一组；
  // 按日期排好（list 本来就是按日期排的，一组的位置是它最早那条的位置）
  const courseKey = e => (e.type === 'demonstration' && A.courseCode ? A.courseCode(e.note) : '');
  function unitsOf(list) {
    const byKey = new Map(), out = [];
    for (const c of list) {
      const code = courseKey(c.e);
      const key = code ? `c:${code}` : `e:${c.id}`;
      let u = byKey.get(key);
      if (!u) { u = { id: key, code, items: [], gross: 0 }; byKey.set(key, u); out.push(u); }
      u.items.push(c);
      u.gross = round2(u.gross + c.gross);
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

  function plan(ctx) {
    const { job, periods } = ctx;
    const p = ctx.period;
    const k = periods.findIndex(x => x.from === p.from);
    // 本期里的都算（还没到日子的也一定会有），以后几期的不算
    const inScope = e => e.date <= p.to;
    const mine = A.between('1900-01-01', '9999-12-31').filter(e => job.types.includes(e.type));

    let already = 0, alreadyN = 0, ytd = priorGross(job, p.year);
    const yearStart = `${p.year}-01-01`;
    const startedNow = new Set();         // 这一期已经报了一部分的课程（剩下的也要这一期报）
    for (const e of mine) {
      if (!A.isClaimed(e)) continue;
      const d = claimDay(e);
      if (d >= p.from && d <= p.to) {
        already += grossOf(job, e);
        alreadyN++;
        if (courseKey(e)) startedNow.add(courseKey(e));
      } else if (d >= yearStart && d < p.from) ytd += grossOf(job, e);
    }
    already = round2(already);
    const cands = mine.filter(e => !A.isClaimed(e) && inScope(e))
      .map(e => ({ e, id: e.id, gross: grossOf(job, e) }));

    const lim = limitsOf(job, p, ytd);
    const room = Math.max(0, round2(lim.L - already));
    const total = round2(cands.reduce((s, c) => s + c.gross, 0));
    const res = { job, p, lim, already, alreadyN, room, cands, total };
    if (!cands.length) return res;
    // 之前几期留下没报的（工作日期在本期以前）：也都算在里面，界面上写明
    res.earlier = cands.filter(c => c.e.date < p.from);

    // 一组一组地放：同一课程号的 demonstration 是一组（要报就这一期全部报），其他每条自己一组。
    // 这一期已经报了一部分的课程，剩下的不管上限，这一期都要报（不然一门课就拆到两期了）
    const units = unitsOf(cands);
    const forced = units.filter(u => u.code && startedNow.has(u.code));
    const free = units.filter(u => !forced.includes(u));
    const forcedSum = round2(forced.reduce((s, u) => s + u.gross, 0));
    const got = pick(free, Math.max(0, room - forcedSum), lim.L, already === 0 && !forced.length);
    const nowUnits = [...forced, ...got.out];
    const restUnits = free.filter(u => !got.out.includes(u));
    const flat = list => list.flatMap(u => u.items).sort((a, b) => a.e.date.localeCompare(b.e.date));
    const now = { sum: round2(forcedSum + got.sum) };
    const rest = restUnits;
    res.now = flat(nowUnits);
    res.nowSum = now.sum;
    res.rest = flat(restUnits);
    res.restSum = round2(total - now.sum);
    res.big = already === 0 && !forced.length && free.length > 0 && free[0].gross > lim.L && got.out[0] === free[0];
    res.bigCode = res.big ? free[0].code : '';
    res.groups = units.filter(u => u.code && u.items.length > 1).length;
    res.forced = forced.filter(u => u.items.length).map(u => ({ code: u.code, n: u.items.length }));

    // 三种报法，只算这些待报的工作
    res.all = extra(job, p, already, total, ytd);
    const recNow = extra(job, p, already, now.sum, ytd);
    const next = periods[k + 1];
    res.nextYear = next ? next.year : p.year;
    if (rest.length && next) {
      const ytdN = next.year === p.year ? ytd + already + now.sum : priorGross(job, next.year);
      res.rec = { now: recNow, later: extra(job, next, 0, res.restSum, ytdN) };
    } else {
      res.rec = { now: recNow, later: ZERO };
    }
    // 每期都报到上限为止：之后每一期都是空的，照同样的办法放（还是一组一组地放）
    let left = rest, later = ZERO, n = 0, year = p.year, y = ytd + already + now.sum;
    for (let j = k + 1; j < periods.length && left.length && n < SPREAD_MAX; j++) {
      const q = periods[j];
      if (q.year !== year) { year = q.year; y = priorGross(job, year); }
      const L = limitsOf(job, q, y).L;
      const got = pick(left, L, L, true);
      if (!got.out.length) break;
      later = addUp(later, extra(job, q, 0, got.sum, y));
      y += got.sum;
      const ids = new Set(got.out.map(c => c.id));
      left = left.filter(c => !ids.has(c.id));
      n++;
    }
    res.spread = { now: recNow, later, n, done: !left.length };
    res.final = finalOf(ctx, res);       // 有待报的就比一比（都放得下时两种报法一样，也照样列出来）
    return res;
  }

  /* ================= 全部退税以后 ================= */
  // 过了年 Revenue 复核完，Week 1 多扣的所得税都退回来：最后真正交的是全年应缴的所得税和 USC，加上不退的 PRSI。
  // 全年收入按日历里那一年的全部工作（所有雇主，和 tax.js 的全年估算一样）加上没记在日历里的；
  // 这些待报的工作先拿掉，再按每种报法算进发工资的那一年。credits 和 rate band 是设置里各雇主的合计
  function finalOf(ctx, res) {
    const S = K.settings;
    const credit = S.jobs.reduce((s, j) => s + j.credit, 0);
    const band = S.jobs.reduce((s, j) => s + j.band, 0);
    const base = new Map();
    const put = (y, v) => base.set(y, (base.get(y) || 0) + v);
    for (const m of K.compute()) for (const q of m.periods) if (q.gross) put(q.year, q.gross);
    for (const j of S.jobs) for (const [y, pr] of Object.entries(j.prior || {})) put(Number(y), (pr && pr.gross) || 0);
    // tax.js 把这些待报的算在工作日期那一期结束的那一年
    for (const c of res.cands) {
      const q = ctx.periods.find(x => x.from <= c.e.date && c.e.date <= x.to);
      put(q ? q.year : Number(c.e.date.slice(0, 4)), -c.gross);
    }
    const usc = (x, y) => (typeof K.uscOf === 'function' ? K.uscOf(x, K.ratesFor(y)) : 0);
    const owed = (x, y) => ({ it: K.incomeTax(x, band, credit), usc: usc(Math.max(0, x), y) });
    const free = K.taxFreeUpTo(band, credit);      // 全年收入到这里为止不交所得税
    // 一种报法：adds 是 年 → 这一年多发的工资；prsi 是这种报法扣的 PRSI
    function way(adds, prsi) {
      let it = 0, u = 0, at40 = 0, over = 0;
      const years = [];
      for (const [y, add] of adds) {
        if (!(add > 0)) continue;
        const b = Math.max(0, base.get(y) || 0), tot = b + add;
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
    const y0 = res.p.year, y1 = res.nextYear;
    const recAdds = new Map([[y0, res.nowSum]]);
    recAdds.set(y1, (recAdds.get(y1) || 0) + res.restSum);
    return {
      all: way(new Map([[y0, res.total]]), res.all.prsi),
      rec: way(recAdds, res.rec.now.prsi + res.rec.later.prsi),
      y0, y1, free, hasUsc: typeof K.uscOf === 'function',
    };
  }

  /* ================= 画出来 ================= */
  const ui = { open: {} };               // 收起来的那几块展开着没有（卡片每次重画都会换掉）
  const lastPick = {};                   // 每张卡片现在建议的那几条（点「标为已申报」时用）

  const dFmt = () => new Intl.DateTimeFormat(A.locale, { day: 'numeric', month: 'short' });
  const hoursOf = (job, amount) => {
    const h = K.hourly(job);
    return h > 0 && amount > 0 ? t('cp.hours', { n: A.F.num.format(Math.floor((amount / h) * 10) / 10) }) : '';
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
    const rows = [row(t('cp.rowAll'), { now: res.all, later: ZERO }), row(t('cp.rowRec'), res.rec)];
    // 剩下的下期一次报不完时，再加一行「每期都报到上限」
    if (res.spread.n > 1 || !res.spread.done) {
      // 共几期：之后的几期，加上这期（这期也报了的话）
      const n = res.spread.n + (res.now.length ? 1 : 0);
      rows.push(row(res.spread.done ? t('cp.rowSpread', { n }) : t('cp.rowSpreadLong'), res.spread));
    }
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
    const verdict = !res.rest.length ? t('cp.finalSameAll') : Math.abs(diff) < 0.005 ? t('cp.finalSame')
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
    if (res.rest.length && F.y1 !== F.y0) why.push(t('cp.rYear', { n: res.rest.length, year: F.y1 }));
    why.push(t('cp.finalNote'));

    return `<div class="cp-final-box"><h5>${esc(t('cp.finalHead'))}</h5>${table}` +
      `<p class="cp-verdict${diff > 0.004 ? ' is-ok' : diff < -0.004 ? ' is-bad' : ''}">${esc(verdict)}</p>` +
      `<ul class="cp-notes">${why.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }

  function howHtml(res, i) {
    const { job, lim } = res;
    const name = K.jobName(job, i);
    const f = factor(job);
    const lines = [
      job.basis === 'week1'
        ? t('cp.whyW1', { name, limit: money(lim.L) })
        : t('cp.whyCum', { name, limit: money(lim.L) }),
      t(job.freq === 'week' ? 'cp.prsiWeek' : 'cp.prsiMonth', {
        free: money(lim.prsi), top: money(floor2(K.PRSI_TOP * f)), credit: money(round2(12 * f)),
      }),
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
    for (const e of A.between('1900-01-01', '9999-12-31')) {
      if (!job.types.includes(e.type) || !A.isClaimed(e)) continue;
      const d = claimDay(e);
      if (d >= p.from && d <= p.to) got.push({ e, gross: grossOf(job, e) });
      else if (d >= yearStart && d < p.from) ytd += grossOf(job, e);
    }
    const sum = round2(got.reduce((s, c) => s + c.gross, 0));
    const lim = limitsOf(job, p, ytd);
    return { job, p, lim, got, sum, x: extra(job, p, 0, sum, ytd) };
  }

  function pastHtml(ctx) {
    const i = ctx.index;
    const res = pastPlan(ctx);
    const { job, lim, got, sum, x } = res;
    const head = `<div class="cp-head"><h4>${esc(t('cp.pastTitle'))}</h4><span class="cp-tag">${esc(t('cp.tag'))}</span></div>`;
    if (!got.length) {
      return `<div class="cp" data-cp-emp="${i}">${head}<p class="cp-status">${esc(t('cp.pastNone'))}</p>${howHtml(res, i)}</div>`;
    }
    let body = `<p class="cp-status">${esc(t('cp.pastClaimed', { n: got.length, amount: money(sum) }))}</p>`;
    if (x.paye <= 0.004 && x.prsi <= 0.004) {
      body += `<p class="cp-rec is-ok">${esc(t('cp.pastOk', { limit: money(lim.L) }))}</p>`;
    } else {
      body += `<p class="cp-rec is-warn">${esc(t('cp.pastOver', {
        over: money(Math.max(0, sum - lim.L)), limit: money(lim.L), tax: money(Math.max(0, x.paye)), prsi: money(x.prsi), net: money(x.net),
      }))}</p>`;
      const notes = [];
      if (x.paye > 0.004) {
        notes.push(job.basis === 'week1'
          ? t('cp.pastTaxW1', { tax: money(x.paye), whole: t('tax.yearLabel') })
          : t('cp.pastTaxCum', { tax: money(x.paye) }));
      }
      if (x.prsi > 0.004) notes.push(t('cp.pastPrsi', { prsi: money(x.prsi) }));
      notes.push(t('cp.pastBetter', { limit: money(lim.L) }));
      body += `<ul class="cp-notes">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
    }
    const items = got.slice(0, LIST_MAX).map(entryLi).join('');
    const more = got.length > LIST_MAX ? `<li class="cp-muted">${esc(t('cp.moreN', { n: got.length - LIST_MAX }))}</li>` : '';
    body += details(`past-${i}`, t('cp.pastList', { n: got.length }), `<ul class="cp-list">${items}${more}</ul>`);
    return `<div class="cp" data-cp-emp="${i}">${head}${body}${howHtml(res, i)}</div>`;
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
    const head = `<div class="cp-head"><h4>${esc(t('cp.title'))}</h4><span class="cp-tag">${esc(t('cp.tag'))}</span></div>`;

    const over = res.already >= lim.L - 0.005;
    const w1 = job.basis === 'week1';
    const status = over
      ? t('cp.statusOver', { already: money(res.already), limit: money(lim.L) })
      : t('cp.status', { already: money(res.already), limit: money(lim.L), room: money(res.room), hours: hoursOf(job, res.room) });

    if (!res.cands.length) {
      return `<div class="cp" data-cp-emp="${i}">${head}<p class="cp-status">${esc(status)}</p>` +
        `<p class="cp-rec is-ok">${esc(t('cp.none'))}</p></div>`;
    }

    let rec, cls = 'is-ok';
    const cut = money(Math.max(0, res.all.paye) + res.all.prsi);
    const code = res.big ? res.bigCode : '';
    if (!res.rest.length && res.all.paye <= 0.004 && res.all.prsi <= 0.004) {
      rec = t('cp.all', { n: res.now.length, amount: money(res.nowSum) });
    } else if (!res.rest.length && res.big) {
      // 只剩一条（或一门课），而且它自己就超过上限
      rec = code ? t('cp.bigOnlyCourse', { code, amount: money(res.nowSum), cut }) : t('cp.bigOnly', { amount: money(res.nowSum), cut });
      cls = 'is-warn';
    } else if (!res.rest.length) {
      // 全部这期报，但超过了上限（这期已经报了一部分的课程，剩下的也得这期报）
      rec = t('cp.allCut', { n: res.now.length, amount: money(res.nowSum), cut });
      cls = 'is-warn';
    } else if (res.big) {
      rec = code
        ? t('cp.bigCourse', { code, amount: money(res.nowSum), n: res.rest.length, rest: money(res.restSum) })
        : t('cp.big', { amount: money(res.nowSum), n: res.rest.length, rest: money(res.restSum) });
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
    // 同一课程号的 demonstration 放在一起；这期已经报了一部分的课程，剩下的也放在这期
    const courseLines = res.forced.map(f => t('cp.courseForced', { code: f.code, n: f.n }));
    if (res.groups) courseLines.push(t('cp.courseNote'));
    if (courseLines.length) body += `<ul class="cp-notes">${courseLines.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    if (res.now.length) {
      body += listHtml(res, i);
    }
    // 对比表一直列出来：都放得下时「现在全部报」和「按建议」一样
    body += tableHtml(res);
    if (res.rest.length) {
      const all = res.all, s = addUp(res.rec.now, res.rec.later);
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
    return `<div class="cp" data-cp-emp="${i}">${head}<p class="cp-status">${esc(status)}</p>${body}${actions}${howHtml(res, i)}</div>`;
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
  box.addEventListener('toggle', ev => {
    const key = ev.target.dataset && ev.target.dataset.cpD;
    if (key) ui.open[key] = ev.target.open;
  }, true);

  // tax.js 可能比这里先画完：补画一次
  K.refresh();
})();
