/* 侧边小窗
 * 屏幕够宽时，页面两侧的留白里显示几个小窗口：一边是时钟（带今天的时间轴）和 UCD 校历，
 * 另一边是「接下来」：日历里接下来的工作和自己写的通知（会议 / 待办 / 便签，内容随便改，可以每周重复）
 * 按时间排在一起。屏幕不够宽时，时钟和「接下来」铺成几列卡片：日历页上放在日历下面（#cal-dock），
 * 其他页面排在页面底部（校历不跟过去：校历这时还在日历旁边）。
 * 通知保存在浏览器 localStorage（不进备份文件）；开了云同步时跟着同步码走，见最下面的 A.sideNotices。
 * 小窗的开关、「这台设备已经弹过提示」只属于这台设备。
 * 开始前弹出提示：填了时间的通知、日历里有开始时间的工作，开始前一段时间（设置里选，默认 1 小时）弹出提示窗口，
 * 见「开始前弹出提示」一节。提前多久跟着同步码走。
 * 依赖 app.js 提供的 window.ClaimApp；界面文字在 side-lang.js，样式在 side.css。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  const rails = document.getElementById('rails');
  const dlg = document.getElementById('notice-dialog');
  if (!A || !rails || !dlg) return;

  const { t, esc, uid, isDate, isTime, toMin, ymd, parseYmd, today, addDays, dayDiff, isoWeek } = A;
  const $ = (sel, root = document) => root.querySelector(sel);
  const pad = n => String(n).padStart(2, '0');

  const SIDE_KEY = 'cs-claim-tool:side';       // 小窗的开关和通知
  const KINDS = ['meeting', 'task', 'note'];
  const SOON_MIN = 60;    // 一小时内开始的通知亮起来
  // 开始前多久弹出提示窗口：分钟数，0 = 不弹，最多 30 天（设置里填数字、选单位，见「开始前提醒」）。
  // push-core.js、remind-out.js 用同样的规则
  const LEAD_DEFAULT = 60;
  const LEAD_MAX = 30 * 1440;
  const cleanLead = v => (Number.isInteger(v) && v >= 0 && v <= LEAD_MAX ? v : LEAD_DEFAULT);
  // 一项工作 / 一条通知自己设的提前时间：合法的分钟数，或者 null（跟随设置）
  const ownLead = v => (Number.isInteger(v) && v >= 0 && v <= LEAD_MAX ? v : null);
  const GRACE_MIN = 60;   // 开始后一小时内还算「正在进行」，之后才算过去
  const NEXT_MAX = 4;     // 「接下来」里最多列几条工作（通知全都列出来）

  const elStatus = $('#rail-status');
  const elNotices = $('#rail-notices');
  const dock = $('#cal-dock');                   // 日历下面的空位
  const calPage = $('#page-calendar');
  const wideMQ = window.matchMedia('(min-width: 1740px)');   // 和 side.css 里固定在两侧的断点一致
  const home = { parent: rails.parentNode, next: rails.nextSibling };
  const form = $('#notice-form');
  const toggle = $('#side-on');

  /* ================= 数据 ================= */
  function normalize(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const out = { on: r.on !== false, lead: cleanLead(r.lead), notices: [], workAlerted: {} };
    const seen = new Set();
    for (const n of Array.isArray(r.notices) ? r.notices : []) {
      if (!n || typeof n.title !== 'string' || !n.title.trim()) continue;
      let id = typeof n.id === 'string' && n.id ? n.id : uid();
      if (seen.has(id)) id = uid();
      seen.add(id);
      const date = isDate(n.date) ? n.date : '';
      out.notices.push({
        id,
        kind: KINDS.includes(n.kind) ? n.kind : 'note',
        title: n.title.trim().slice(0, 80),
        text: typeof n.text === 'string' ? n.text.slice(0, 300) : '',
        date,                                        // 没有日期的是一直挂着的便签
        time: date && isTime(n.time) ? n.time : '',
        weekly: !!date && n.weekly === true,
        alerted: typeof n.alerted === 'string' ? n.alerted : '',   // 已经弹过提示的那一次（日期 + 时间）
        // 这一条自己的「开始前提醒」（分钟，0 = 不提醒）；没有这一项的跟随设置里的时间
        ...(ownLead(n.lead) === null ? {} : { lead: n.lead }),
        // 加了星标的重要通知（卡片描一圈强调色，见 star.css）；没加星的不存这一项
        ...(n.star === true ? { star: true } : {}),
      });
    }
    // 日历里的工作弹过提示的那一次（工作的 id → 日期 + 开始时间），只属于这台设备
    if (r.workAlerted && typeof r.workAlerted === 'object') {
      for (const [id, key] of Object.entries(r.workAlerted)) if (typeof key === 'string') out.workAlerted[id] = key;
    }
    return out;
  }
  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(SIDE_KEY))); }
    catch { return normalize(null); }
  }
  function save() {
    try { localStorage.setItem(SIDE_KEY, JSON.stringify(side)); } catch { /* 忽略 */ }
    document.dispatchEvent(new Event('claim:prefs'));   // 云同步（sync.js）把改动传给其他设备
  }

  let side = load();

  /* ================= 时间 ================= */
  let relFmt = null;      // 「明天」「2 小时后」这类说法，跟着界面语言
  let relLocale = '';
  function rel(value, unit) {
    if (relLocale !== A.locale) {
      relLocale = A.locale;
      try {
        const loc = Intl.RelativeTimeFormat.supportedLocalesOf([relLocale]).length ? relLocale : 'en';
        relFmt = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
      } catch { relFmt = null; }
    }
    return relFmt ? relFmt.format(value, unit) : '';
  }
  const cap = s => (s ? s.charAt(0).toLocaleUpperCase(A.locale) + s.slice(1) : s);
  const at = (day, time) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(time.slice(0, 2)), Number(time.slice(3, 5)));

  // 「今天」「明天」，再远就写日期
  function dayLabel(day) {
    const n = dayDiff(today(), day);
    if (n === 0) return t('cal.today');
    return (n === 1 && cap(rel(1, 'day'))) || A.F.day.format(day);
  }

  // 一条通知这一次在哪天、几点；没有日期的返回 null。每周重复的取还没过去的最近一次
  function occurrence(n, now) {
    if (!n.date) return null;
    const td = today();
    const over = d => (n.time ? now - at(d, n.time) > GRACE_MIN * 60000 : d < td);
    let day = parseYmd(n.date);
    if (n.weekly) {
      if (day < td) day = addDays(td, (day.getDay() - td.getDay() + 7) % 7);
      if (over(day)) day = addDays(day, 7);
    }
    const when = n.time ? at(day, n.time) : null;
    return {
      day, when,
      key: `${ymd(day)} ${n.time}`,
      days: dayDiff(td, day),
      min: when ? Math.round((when - now) / 60000) : null,   // 还有几分钟开始（负数是已经开始）
      past: over(day),
    };
  }

  // pin 一直挂着的 / soon 一小时内 / today 今天 / later 以后 / past 过去了
  function statusOf(o) {
    if (!o) return 'pin';
    if (o.past) return 'past';
    if (o.min !== null && o.min <= SOON_MIN) return 'soon';
    return o.days === 0 ? 'today' : 'later';
  }

  function relLabel(o) {
    if (!o) return '';
    if (o.min !== null && Math.abs(o.min) < 60) return rel(o.min, 'minute');
    if (o.min !== null && o.days === 0) return rel(Math.round(o.min / 60), 'hour');
    return rel(o.days, 'day');
  }
  const whenLabel = (n, o) => [dayLabel(o.day), n.time].filter(Boolean).join(' ');
  const kindLabel = n => t(`side.${n.kind}`);

  // 一条工作在哪天、几点开始，和通知的 occurrence() 一个样子（列出来的工作都还没结束，所以不算过去）
  function workTime(e, now) {
    const day = parseYmd(e.date);
    const when = e.start ? at(day, e.start) : null;
    return { day, when, days: dayDiff(today(), day), min: when ? Math.round((when - now) / 60000) : null, past: false };
  }

  // 「接下来」的排法：工作和有日期、还没过去的通知一起按时间从近到远，然后是一直挂着的便签，
  // 最后是已经过去的通知（最近的在前）。同一时刻的，工作排在通知前面
  function agenda(now) {
    const rank = { soon: 0, today: 0, later: 0, pin: 1, past: 2 };
    const stamp = o => (o.when ? o.when.getTime() : o.day.getTime() + 86399000);   // 没填时间的排在当天最后
    const work = upcoming(now).map((e, i) => { const o = workTime(e, now); return { e, o, s: statusOf(o), i: i - NEXT_MAX }; });
    const notices = side.notices.map((n, i) => { const o = occurrence(n, now); return { n, o, s: statusOf(o), i }; });
    return [...work, ...notices].sort((a, b) => rank[a.s] - rank[b.s] ||
      (a.o && b.o ? (a.s === 'past' ? stamp(b.o) - stamp(a.o) : stamp(a.o) - stamp(b.o)) : 0) ||
      a.i - b.i);
  }

  /* ================= 一侧：时钟、UCD 校历 ================= */
  // 今天的时间轴：色块是填了起止时间的工作，小菱形是今天的通知，竖线是现在
  function dayline(now) {
    const td = ymd(today());
    const pct = min => `${(min / 14.4).toFixed(2)}%`;   // 一天 1440 分钟
    const blocks = A.between(td, td)
      .filter(e => e.start && e.end && toMin(e.end) > toMin(e.start))
      .map(e => `<i class="dayline-block t-${e.type}" style="left:${pct(toMin(e.start))};width:${pct(toMin(e.end) - toMin(e.start))}"></i>`);
    const pins = side.notices
      .filter(n => n.time && (n.weekly ? parseYmd(n.date).getDay() === now.getDay() && n.date <= td : n.date === td))
      .map(n => `<i class="dayline-pin k-${n.kind}" style="left:${pct(toMin(n.time))}"></i>`);
    return `<div class="dayline" aria-hidden="true"><div class="dayline-track">${blocks.join('')}${pins.join('')}` +
      `<i class="dayline-now" style="left:${pct(now.getHours() * 60 + now.getMinutes())}"></i></div>` +
      `<div class="dayline-scale"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div>`;
  }

  function clockWin(now) {
    return `<section class="card side-win side-clock"><span class="eyebrow" aria-hidden="true">sys · clock</span>` +
      `<div class="clock-time total-figure"><span>${pad(now.getHours())}:${pad(now.getMinutes())}</span>` +
      `<small id="clock-sec" aria-hidden="true">${pad(now.getSeconds())}</small></div>` +
      `<div class="clock-date">${esc(A.F.day.format(now))} · ${esc(t('cal.weekNo', { n: isoWeek(now) }))}</div>` +
      dayline(now) + `</section>`;
  }

  // 今天还没结束的和以后的工作，按时间排
  function upcoming(now) {
    const td = ymd(today());
    const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    return A.between(td, '9999-12-31')
      .filter(e => e.date > td || (e.end || e.start || '99') > hm)
      .slice(0, NEXT_MAX);
  }

  // UCD 校历：日历正在看的那个月（那一周）的教学周、考试、假期。内容由 app.js 画（ClaimApp.ucdSide），
  // 设置里关掉了 UCD 校历时是空的。只在小窗排在两侧时显示；排到页面底部时，日历旁边还有同样的一张（见 side.css）。
  const ucdWin = () => (typeof A.ucdSide === 'function' ? A.ucdSide() : '');

  /* ================= 另一侧：接下来（工作 + 我的通知） ================= */
  const ICON_X = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  // 加了星标的：卡片多一个 is-star（描边），名字前一颗星
  const starCls = x => (x.star === true ? ' is-star' : '');
  const starIco = x => (x.star === true ? A.starIcon() : '');

  function noticeCard({ n, o, s }) {
    const when = o
      ? `<span class="notice-when">${esc(whenLabel(n, o))}${n.weekly ? ` · ${esc(t('entry.repeat'))}` : ''}</span>`
      : '';
    return `<article class="card notice k-${n.kind} is-${s}${starCls(n)}">` +
      `<header class="notice-head"><span class="notice-kind">${esc(kindLabel(n))}</span>` +
      `<span class="notice-rel">${esc(relLabel(o))}</span>` +
      `<button type="button" class="notice-x" data-side="remove" data-id="${esc(n.id)}" ` +
      `aria-label="${esc(t('btn.delete'))}" title="${esc(t('btn.delete'))}">${ICON_X}</button></header>` +
      `<button type="button" class="notice-body" data-side="edit" data-id="${esc(n.id)}">` +
      `<strong class="notice-title">${starIco(n)}${esc(n.title)}</strong>${when}` +
      (n.text ? `<span class="notice-text">${esc(n.text)}</span>` : '') + `</button></article>`;
  }

  // 日历里的一条工作，和通知卡片长得一样（颜色跟着工作类型）。点开是日历的编辑弹窗，删除也在那里
  function workCard({ e, o, s }) {
    // <bdi>：从右往左的语言里，「14:00 – 16:00」和备注各自保持自己的方向
    const time = A.timeLabel(e);
    const label = A.TYPES[e.type].label;
    return `<article class="card notice is-work t-${e.type} is-${s}${starCls(e)}">` +
      `<header class="notice-head"><span class="notice-kind">${label}</span>` +
      `<span class="notice-rel">${esc(relLabel(o))}</span>` +
      `<span class="notice-qty">${A.fmtQty(e.type, A.qtyOf(e))}</span></header>` +
      `<button type="button" class="notice-body" data-action="edit" data-id="${esc(e.id)}">` +
      `<strong class="notice-title">${starIco(e)}${e.note ? `<bdi>${esc(e.note)}</bdi>` : label}</strong>` +
      `<span class="notice-when">${esc(dayLabel(o.day))}${time ? ` <bdi>${time}</bdi>` : ''}</span>` +
      (e.location ? `<span class="notice-text">${esc(e.location)}</span>` : '') + `</button></article>`;
  }

  function agendaHtml(now) {
    const items = agenda(now);
    const quick = `<button type="button" class="pill t-demonstration" data-action="add">+ ${esc(t('th.work'))}</button>` +
      KINDS.map(k => `<button type="button" class="pill k-${k}" data-side="add" data-kind="${k}">+ ${esc(t(`side.${k}`))}</button>`).join('');
    return `<section class="card side-win"><span class="eyebrow" aria-hidden="true">next · up</span>` +
      `<h3 class="side-h">${esc(t('side.next'))}</h3>` +
      (items.length ? '' : `<p class="side-empty">${esc(t('side.empty'))}</p>`) +
      `<div class="side-quick" role="group" aria-label="${esc(t('cal.addInline'))}">${quick}</div></section>` +
      items.map(it => (it.e ? workCard(it) : noticeCard(it))).join('');
  }

  /* ================= 画出来 ================= */
  let lastMinute = -1;

  // 放在哪：屏幕够宽时固定在两侧（位置由 side.css 管，这里放回页面底部那个原位）；不够宽时，
  // 日历页上挪到日历下面，填上日历和右边几张卡片之间的空；其他页面放回页面底部
  function place() {
    const docked = !!dock && !!calPage && !calPage.hidden && !wideMQ.matches;
    if (docked && rails.parentNode !== dock) dock.appendChild(rails);
    else if (!docked && rails.parentNode !== home.parent) home.parent.insertBefore(rails, home.next);
    rails.classList.toggle('in-dock', docked);
  }

  function render(now = A.now()) {
    lastMinute = now.getHours() * 60 + now.getMinutes();
    // 重画会换掉里面的按钮；键盘焦点正在小窗里的话，画完放回原来那个按钮上
    const el = document.activeElement;
    const focus = el && rails.contains(el) && el.dataset ? { ...el.dataset } : null;
    place();
    rails.hidden = !side.on;
    if (toggle) toggle.checked = side.on;
    syncLeadRow();
    if (alertDlg.open) fillAlert(now);
    if (!side.on) { checkAlerts(now); return; }     // 小窗关着也照样提示
    elStatus.setAttribute('aria-label', t('side.toggle'));
    elNotices.setAttribute('aria-label', t('side.next'));
    elStatus.innerHTML = clockWin(now) + ucdWin();
    elNotices.innerHTML = agendaHtml(now);
    if (focus) {
      const sel = Object.entries(focus).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}="${CSS.escape(v)}"]`).join('');
      const back = sel && rails.querySelector(sel);
      if (back) back.focus();
    }
    checkAlerts(now);
  }

  // 小窗固定在两侧时，顶边和内容区对齐（顶栏的高度会随语言、字体略有不同）
  function alignTop() {
    const bar = $('.topbar');
    if (bar) document.documentElement.style.setProperty('--rail-top', `${Math.round(bar.offsetHeight) + 26}px`);
  }

  // 每秒只更新秒数，分钟变了才整个重画（倒计时、时间轴、接下来）
  function tick() {
    const now = A.now();
    if (now.getHours() * 60 + now.getMinutes() !== lastMinute) return render(now);
    const sec = document.hidden || !side.on ? null : $('#clock-sec');
    if (sec) sec.textContent = pad(now.getSeconds());
  }

  /* ================= 开始前弹出提示 ================= */
  // 填了时间的通知、日历里有开始时间的工作，开始前一段时间弹出一个提示窗口：这一项自己设了提前多久就按它的，
  // 没设的按设置里的 side.lead（默认 1 小时）；0 是不提醒。
  // 点「知道了」才关；同一段时间里有几件事就列在一起。页面不在眼前（后台标签页、最小化、手机锁屏）时看不到这个窗口，
  // 那时由「推送提醒」（push.js、sw.js）发系统通知；没开推送就不另外通知，回到页面时窗口在这里等着。
  // 每件事的每一次只提示一次：通知记在 alerted，工作记在 workAlerted（都只属于这台设备，人在哪台设备前哪台就提示）。
  // 页面关着时弹不出来：开了「推送提醒」的设备收推送通知，也可以用 remind-out.js 交给 Windows 或日历 App 的提醒（用同一个提前时间）。
  const leadOf = item => { const own = ownLead(item.lead); return own === null ? side.lead : own; };
  let knownWork = null;    // 上一次检查时接下来这些天的工作（id → 日期 + 开始时间 + 自己设的提前时间）；null 表示页面刚打开

  // 提示时段里的工作。刚加上、刚把时间改到这个时段里、或者刚把这一项的提前时间改得够到现在的工作不弹窗（人就在跟前），
  // 只记下来；页面刚打开时照常提示。设置里的提前时间改长了，够到的照常提示
  function workAlerts(now) {
    const td = today();
    const seen = new Map();
    const list = [];
    // 提前时间最长 30 天：看到那么远（多一天，可能跨过午夜）
    for (const e of A.between(ymd(td), ymd(addDays(td, LEAD_MAX / 1440 + 1)))) {
      if (!e.start) continue;
      const key = `${e.date} ${e.start}`;
      const sig = `${key} ${ownLead(e.lead)}`;
      const fresh = !!knownWork && knownWork.get(e.id) !== sig;
      seen.set(e.id, sig);
      const lead = leadOf(e);
      if (!lead) continue;
      const day = parseYmd(e.date);
      const when = at(day, e.start);
      const min = Math.round((when - now) / 60000);
      if (min < 0 || min > lead || side.workAlerted[e.id] === key) continue;
      list.push({ e, key, when, quiet: fresh });
    }
    knownWork = seen;
    return list;
  }

  function noticeAlerts(now) {
    const list = [];
    for (const n of side.notices) {
      if (!n.time) continue;
      const lead = leadOf(n);
      if (!lead) continue;
      const o = occurrence(n, now);
      if (o.past || o.min < 0 || o.min > lead || n.alerted === o.key) continue;
      list.push({ n, key: o.key, when: o.when });
    }
    return list;
  }

  function checkAlerts(now) {
    let work = workAlerts(now);
    let notes = noticeAlerts(now);
    if (!work.length && !notes.length) return;
    // 同时开着几个标签页时，别的标签页可能刚提示过（它马上就存下来了）：把存下来的记号并进来，提示过的不再弹
    const stored = load();
    side.workAlerted = { ...side.workAlerted, ...stored.workAlerted };
    for (const n of side.notices) {
      const s2 = stored.notices.find(x => x.id === n.id);
      if (s2 && s2.alerted) n.alerted = s2.alerted;
    }
    work = work.filter(a => side.workAlerted[a.e.id] !== a.key);
    notes = notes.filter(a => a.n.alerted !== a.key);
    if (!work.length && !notes.length) return;
    for (const a of work) side.workAlerted[a.e.id] = a.key;
    for (const a of notes) a.n.alerted = a.key;
    // 只留最近的记号，免得越存越多
    const keep = ymd(addDays(today(), -1));
    for (const [id, key] of Object.entries(side.workAlerted)) if (key.slice(0, 10) < keep) delete side.workAlerted[id];
    save();
    const items = [
      ...work.filter(a => !a.quiet).map(a => ({ work: a.e, when: a.when })),
      ...notes.map(a => ({ notice: a.n, when: a.when })),
    ];
    if (!items.length) return;
    showAlert(items, now);
  }

  // 提示窗口：页面打开以后才建，样式和其他弹窗一样；「知道了」由 app.js 的 data-close 关掉
  const alertDlg = document.createElement('dialog');
  alertDlg.className = 'dialog dialog-sm alert-dialog';
  alertDlg.setAttribute('aria-labelledby', 'alert-title');
  alertDlg.innerHTML = '<div class="dialog-body"><h2 id="alert-title"></h2><ul class="alert-list"></ul></div>' +
    '<footer class="dialog-foot"><span class="spacer"></span><button type="button" class="btn btn-primary" data-close="ok"></button></footer>';
  document.body.appendChild(alertDlg);
  let alertItems = [];
  let titleMarked = false;  // 页面不在眼前时，标签页标题前加了 🔔
  // 点了「知道了」：推送发来、还停在屏幕上的提醒通知一起收起（sw.js 用 cs-claim-tool:alert: 开头的 tag），标签页标题换回来
  alertDlg.addEventListener('close', () => {
    alertItems = [];
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration()
        .then(reg => (reg ? reg.getNotifications() : []))
        .then(list => { for (const note of list) if (String(note.tag).startsWith('cs-claim-tool:alert:')) note.close(); })
        .catch(() => { /* 没有推送就没有要收的 */ });
    }
    if (titleMarked) { titleMarked = false; document.title = t('app.name'); }
  });

  // 一件事在提示里怎么写：类别、名称、哪天几点（还有多久）、补充的话
  function alertParts(it, now) {
    const min = Math.round((it.when - now) / 60000);
    const o = { min, days: dayDiff(today(), it.when), day: it.when };
    // 两小时以内按分钟说（「90 分钟后」），整点的按小时（「1 小时后」）
    const soon = Math.abs(min) < 120 && min % 60 ? rel(min, 'minute') : relLabel(o);
    if (it.work) {
      const e = it.work;
      const label = A.TYPES[e.type].label;
      return { cls: `t-${e.type}${starCls(e)}`, star: starIco(e), kind: label, title: e.note || label,
        when: [dayLabel(it.when), A.timeLabel(e) || e.start, soon].filter(Boolean).join(' · '), text: e.location || '' };
    }
    const n = it.notice;
    return { cls: `k-${n.kind}${starCls(n)}`, star: starIco(n), kind: kindLabel(n), title: n.title,
      when: [dayLabel(it.when), n.time, soon].filter(Boolean).join(' · '), text: n.text };
  }

  function fillAlert(now = A.now()) {
    $('#alert-title', alertDlg).textContent = t('side.alertTitle');
    $('[data-close]', alertDlg).textContent = t('rem.dismiss');
    $('.alert-list', alertDlg).innerHTML = alertItems.map(it => {
      const p = alertParts(it, now);
      // <bdi>：从右往左的语言里，自己写的名称、时间各自保持自己的方向
      return `<li class="alert-item ${p.cls}"><span class="alert-kind">${esc(p.kind)}</span>` +
        `<strong class="alert-name">${p.star}<bdi>${esc(p.title)}</bdi></strong>` +
        `<span class="alert-when"><bdi>${esc(p.when)}</bdi></span>` +
        (p.text ? `<span class="alert-text">${esc(p.text)}</span>` : '') + '</li>';
    }).join('');
  }

  function showAlert(items, now) {
    alertItems = [...alertItems, ...items].sort((a, b) => a.when - b.when);
    fillAlert(now);
    if (!alertDlg.open) {
      try { alertDlg.showModal(); } catch { alertDlg.show(); }
    }
    // 页面在后台标签页、或者窗口最小化了：标签页标题前加个 🔔，切回来一眼能看到
    if (document.hidden || !document.hasFocus()) {
      titleMarked = true;
      document.title = `🔔 ${t('side.alertTitle')} · ${t('app.name')}`;
    }
  }


  /* ---------- 设置里的「开始前提醒」 ---------- */
  // 放在「侧边小窗」开关下面一行，由这里建（不改 index.html）；文字跟着界面语言。
  // 填一个数字，再选单位（分钟 / 小时 / 天），或者选「不提醒」。存的还是分钟数（cleanLead），最多 30 天。
  // 数字框带着 id="alert-lead"：push.js 靠它找到这一行，把「推送提醒」那一行插在后面
  const UNITS = [['minute', 1], ['hour', 60], ['day', 1440]];
  const unitFactor = u => (UNITS.find(x => x[0] === u) || UNITS[0])[1];
  const leadRow = toggle && toggle.closest('.pref-row') ? document.createElement('div') : null;
  let leadNum = null;
  let leadUnit = null;
  let leadLang = '';
  if (leadRow) {
    leadRow.className = 'pref-row rem-row';
    leadRow.innerHTML = '<div class="rem-info"><span class="pref-label" id="alert-lead-label"></span>' +
      '<span class="rem-desc" id="alert-lead-desc"></span></div>' +
      '<div class="rem-controls lead-controls">' +
      '<input class="input lead-num" type="number" id="alert-lead" min="1" step="1" inputmode="numeric" aria-labelledby="alert-lead-label">' +
      '<label class="select-wrap plain"><select class="lead-unit" aria-labelledby="alert-lead-label"></select>' +
      '<svg class="i-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3"/></svg></label></div>';
    toggle.closest('.pref-row').insertAdjacentElement('afterend', leadRow);
    leadNum = $('#alert-lead', leadRow);
    leadUnit = $('.lead-unit', leadRow);
    // 改完（离开数字框、按回车、换了单位）才存：打字途中的数字不算
    const commit = () => {
      let v = 0;
      if (leadUnit.value !== 'off') {
        const n = Math.round(Number(leadNum.value));
        if (!(n >= 1)) { syncLeadRow(true); return; }        // 空的、0、负数：退回原来的
        v = Math.min(LEAD_MAX, n * unitFactor(leadUnit.value));
      }
      if (v !== side.lead) {
        side.lead = v;
        save();                                               // 会发 claim:prefs：云同步、推送提醒跟着更新
        render();
      }
      syncLeadRow(true);                                      // 超过 30 天的改成 30 天，显示出来
    };
    leadNum.addEventListener('change', commit);
    leadUnit.addEventListener('change', () => {
      if (leadUnit.value !== 'off' && !(Number(leadNum.value) >= 1)) leadNum.value = '1';
      commit();
    });
  }
  // 单位的名称用浏览器自带的（「分钟」「小时」「天」，跟着界面语言），不用另外翻译
  function unitName(unit) {
    try {
      const part = new Intl.NumberFormat(A.locale, { style: 'unit', unit, unitDisplay: 'long' }).formatToParts(5).find(p => p.type === 'unit');
      if (part && part.value.trim()) return part.value.trim();
    } catch { /* 很旧的浏览器 */ }
    return { minute: 'min', hour: 'h', day: 'd' }[unit];
  }
  // 分钟数 → 数字和单位：能整除天的写天，能整除小时的写小时，其余写分钟
  function leadParts(min) {
    if (!min) return [null, 'off'];
    for (const [u, f] of [...UNITS].reverse()) if (min % f === 0) return [min / f, u];
    return [min, 'minute'];
  }
  function syncLeadRow(force = false) {
    if (!leadNum) return;
    if (leadLang !== A.locale) {
      leadLang = A.locale;
      force = true;
      $('#alert-lead-label', leadRow).textContent = t('side.alertLead');
      $('#alert-lead-desc', leadRow).textContent = t('side.alertLeadDesc');
      leadUnit.innerHTML = UNITS.map(([u]) => `<option value="${u}">${esc(unitName(u))}</option>`).join('') +
        `<option value="off">${esc(t('side.alertOff'))}</option>`;
    }
    // 正在改的时候（焦点在这一行里）不要把输入框里的字换掉
    if (!force && leadRow.contains(document.activeElement)) return;
    const [n, unit] = leadParts(side.lead);
    leadUnit.value = unit;
    leadNum.disabled = unit === 'off';
    if (n !== null) leadNum.value = String(n);
    leadNum.max = String(LEAD_MAX / unitFactor(unit === 'off' ? 'minute' : unit));
  }

  /* ---------- 表单里的「开始前提醒」：这一项自己的提前时间 ---------- */
  // 添加工作（app.js 的 #entry-form）和添加通知（#notice-form）里各一格，由这里建，放在时间那一行下面。
  // 下拉框选「跟随设置（1 小时）」、分钟 / 小时 / 天，或「不提醒」；选了单位才出现数字框。没填开始时间时变灰（没时间就不提醒）。
  // 读写用 A.leadField(form).set(分钟数或 null) / .get()：存的和设置里一样是分钟数（0 = 不提醒），null 表示跟随设置
  const leadFields = new Map();
  // 分钟数写成「1 小时」「90 分钟」「2 天」这样，给「跟随设置（…）」用
  function leadText(min) {
    if (!min) return t('side.alertOff');
    const [n, unit] = leadParts(min);
    try { return new Intl.NumberFormat(A.locale, { style: 'unit', unit, unitDisplay: 'long' }).format(n); }
    catch { return `${n} ${unitName(unit)}`; }
  }
  function leadField(formEl) {
    if (leadFields.has(formEl)) return leadFields.get(formEl);
    const timeInput = formEl.elements.start || formEl.elements.time;
    const after = $('#time-error', formEl) || timeInput.closest('.field-row') || timeInput.closest('.field');
    const id = `${formEl.id}-lead`;
    const box = document.createElement('div');
    box.className = 'field lead-field';
    box.innerHTML = `<span class="field-label" id="${id}-label"></span>` +
      `<div class="lead-controls"><input class="input lead-num" type="number" min="1" step="1" inputmode="numeric" aria-labelledby="${id}-label" hidden>` +
      `<label class="select-wrap wide"><select class="lead-unit" aria-labelledby="${id}-label"></select>` +
      '<svg class="i-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3"/></svg></label></div>';
    after.insertAdjacentElement('afterend', box);
    const num = $('.lead-num', box);
    const unit = $('.lead-unit', box);
    const custom = () => UNITS.some(([u]) => u === unit.value);
    let lang = '';
    let shownDefault = null;

    // 文字跟着界面语言；「跟随设置（…）」里的时间跟着设置
    function refresh() {
      if (lang !== A.locale) {
        lang = A.locale;
        shownDefault = null;
        $(`#${id}-label`, box).textContent = t('side.alertLead');
        const was = unit.value;
        unit.innerHTML = '<option value="default"></option>' +
          UNITS.map(([u]) => `<option value="${u}">${esc(unitName(u))}</option>`).join('') +
          `<option value="off">${esc(t('side.alertOff'))}</option>`;
        unit.value = was || 'default';
      }
      if (shownDefault !== side.lead) {
        shownDefault = side.lead;
        unit.options[0].textContent = t('side.leadDefault', { v: leadText(side.lead) });
      }
    }
    function sync() {
      num.hidden = !custom();
      if (custom()) num.max = String(LEAD_MAX / unitFactor(unit.value));
      const noTime = !isTime(timeInput.value);
      unit.disabled = noTime;
      num.disabled = noTime;
    }

    unit.addEventListener('change', () => {
      // 从「跟随设置」换成某个单位：数字先填设置里的时间换算过来的（除不尽就填 1）
      if (custom() && !(Number(num.value) >= 1)) {
        const f = unitFactor(unit.value);
        num.value = String(side.lead && side.lead % f === 0 ? side.lead / f : 1);
      }
      sync();
    });
    // 不是正整数就改回 1；超过 30 天按 30 天
    num.addEventListener('change', () => {
      const n = Math.round(Number(num.value));
      num.value = String(n >= 1 ? Math.min(n, LEAD_MAX / unitFactor(unit.value)) : 1);
    });
    formEl.addEventListener('input', ev => { if (ev.target === timeInput) sync(); });

    const api = {
      get() {
        if (unit.value === 'off') return 0;
        if (!custom()) return null;
        const n = Math.round(Number(num.value));
        return n >= 1 ? Math.min(LEAD_MAX, n * unitFactor(unit.value)) : null;
      },
      // 打开表单、填好时间之后调用
      set(v) {
        refresh();
        const own = ownLead(v);
        const [n, u] = own === null ? [null, 'default'] : leadParts(own);
        unit.value = u;
        num.value = n === null ? '' : String(n);
        sync();
      },
      refresh,
    };
    leadFields.set(formEl, api);
    return api;
  }
  A.leadField = leadField;

  /* ================= 添加 / 编辑通知 ================= */
  let editingId = null;

  function openNotice({ id = null, kind = 'meeting' } = {}) {
    const n = id ? side.notices.find(x => x.id === id) : null;
    if (id && !n) return;
    editingId = n ? n.id : null;
    const f = form.elements;
    form.reset();
    f.kind.value = n ? n.kind : (KINDS.includes(kind) ? kind : 'meeting');
    f.title.value = n ? n.title : '';
    f.date.value = n ? n.date : '';
    f.time.value = n ? n.time : '';
    f.weekly.checked = n ? n.weekly : false;
    f.text.value = n ? n.text : '';
    f.star.checked = !!n && n.star === true;
    leadField(form).set(n ? n.lead : null);
    $('#notice-delete').hidden = !n;
    $('#notice-error').hidden = true;
    dialogText();
    dlg.showModal();
    f.title.focus();
  }

  function dialogText() {
    $('#notice-heading').textContent = t(editingId ? 'side.edit' : 'side.add');
  }

  form.addEventListener('input', () => { $('#notice-error').hidden = true; });

  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const f = form.elements;
    const title = f.title.value.trim();
    if (!title) {
      const err = $('#notice-error');
      err.textContent = t('side.errTitle');
      err.hidden = false;
      return f.title.focus();
    }
    const time = isTime(f.time.value) ? f.time.value : '';
    const weekly = f.weekly.checked;
    // 只填了时间或只开了每周重复、没填日期：从今天算起
    const date = isDate(f.date.value) ? f.date.value : (time || weekly ? ymd(today()) : '');
    const prev = side.notices.find(n => n.id === editingId);
    const next = normalize({ notices: [{
      id: editingId || uid(),
      kind: f.kind.value, title, text: f.text.value.trim(), date, time, weekly,
      alerted: prev && prev.date === date && prev.time === time ? prev.alerted : '',
      lead: leadField(form).get(),
      star: f.star.checked,
    }] }).notices[0];
    // 马上就要开始的不用再弹提示：刚写下来，人就在跟前
    const o = occurrence(next, A.now());
    const lead = leadOf(next);
    if (o && o.when && !o.past && lead && o.min <= lead) next.alerted = o.key;

    if (prev) side.notices[side.notices.indexOf(prev)] = next;
    else side.notices.push(next);
    save();
    dlg.close();
    render();
    A.toast(t(prev ? 'toast.updated' : 'toast.added'));
  });

  async function removeNotice(id) {
    if (!side.notices.some(n => n.id === id)) return;
    const ok = await A.ask({ title: t('del.title'), text: t('del.text'), ok: t('btn.delete'), danger: true });
    if (!ok) return;
    side.notices = side.notices.filter(n => n.id !== id);
    save();
    if (dlg.open) dlg.close();
    render();
    A.toast(t('toast.deleted'));
  }

  /* ================= 事件 ================= */
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-side]');
    if (!el) return;
    switch (el.dataset.side) {
      case 'add': return openNotice({ kind: el.dataset.kind });
      case 'edit': return openNotice({ id: el.dataset.id });
      case 'remove': return removeNotice(el.dataset.id);
      case 'remove-editing': return removeNotice(editingId);
    }
  });

  if (toggle) {
    toggle.addEventListener('change', () => {
      side.on = toggle.checked;
      save();
      render();
    });
  }

  // 记录、单价、语言变了（claim:update），或者日历换了月份 / 周（claim:view，校历那一张要跟着换），
  // app.js 都会发事件，这里重画；连续几次并成一次
  let queued = false;
  const redraw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      alignTop();
      render();
      if (dlg.open) dialogText();
      for (const f of leadFields.values()) f.refresh();   // 换了语言、改了设置里的提前时间
    });
  };
  document.addEventListener('claim:update', redraw);
  document.addEventListener('claim:view', redraw);

  // 同时开着几个标签页时，一个页面里改了通知或提醒设置，其他页面也跟着更新
  window.addEventListener('storage', ev => {
    if (ev.key !== SIDE_KEY) return;
    side = load();
    render();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  window.addEventListener('resize', alignTop);
  wideMQ.addEventListener('change', () => render());     // 跨过断点：在两侧和日历下面之间换位置
  setInterval(tick, 1000);

  // 云同步（sync.js）用：取出通知、整理外来的通知、换上合并好的；「开始前多久提示」也一样（getAlert / cleanAlert / applyAlert）。
  // alerted、workAlerted（这台设备已经弹过提示的那一次）不同步：人在哪台设备前，哪台设备照样提示
  const shared = list => list.map(({ alerted, ...n }) => n);
  A.sideNotices = {
    get: () => shared(side.notices),
    clean: list => shared(normalize({ notices: list }).notices),
    apply(list) {
      const was = new Map(side.notices.map(n => [n.id, n.alerted]));
      side = normalize({ ...side, notices: (Array.isArray(list) ? list : []).map(n => ({ ...n, alerted: was.get(n.id) || '' })) });
      save();
      render();
      if (dlg.open) dialogText();
    },
    getAlert: () => ({ lead: side.lead }),
    cleanAlert: raw => ({ lead: cleanLead(raw && raw.lead) }),
    applyAlert(a) {
      const lead = cleanLead(a && a.lead);
      if (lead === side.lead) return;
      side.lead = lead;
      save();
      render();
    },
  };

  alignTop();
  render();
})();
