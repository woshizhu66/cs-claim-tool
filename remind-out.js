/* 页面关掉后也提醒
 * 网页关掉后就不能自己弹出通知了，所以把提醒交给页面以外的东西：
 *   - 日历文件（.ics）：导入 Outlook / Google 日历 / 手机日历，由日历 App 按时提醒；
 *   - Windows 通知：复制一段设置，再双击工具文件夹里的 windows-reminders.cmd，
 *     由 Windows 的计划任务按时弹出系统通知（详见 windows-reminders.ps1）。
 *     只在 Windows 上、并且是自己电脑上的这份工具（不是发布到网上的网站）时才出现。
 * 交出去的是：每周提醒、月末提醒（开关、星期几、最后几天、自己写的标题和内容都按 app.js 的设置，只读），
 * 以及侧边小窗里带时间的通知（side.js 的数据，只读；提前多久和页面里的「开始前提醒」一样，默认 1 小时）。
 * 这里自己只存一项：每周 / 月末提醒在几点弹出。
 * 依赖 app.js 提供的 window.ClaimApp；界面文字在 remind-out-lang.js，样式在 remind-out.css。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  const notifySwitch = document.getElementById('rem-notify');
  const prefsBox = notifySwitch && notifySwitch.closest('.prefs');
  if (!A || !prefsBox) return;

  const { t, esc, toast, isDate, isTime, today, addDays, ymd, parseYmd, monthEnd } = A;

  const OUT_KEY = 'cs-claim-tool:remind-out';    // 提醒在几点弹出（只属于这台电脑）
  const REM_KEY = 'cs-claim-tool:reminders';     // 只读：app.js 的提醒设置
  const SIDE_KEY = 'cs-claim-tool:side';         // 只读：侧边小窗的通知
  const MONTHS_AHEAD = 24;      // 日历文件里写进去多少个月的月末提醒
  const DEFAULT_TIME = '09:00'; // 和页面里的系统通知一样，早上 9 点
  const IS_WINDOWS = /Windows/i.test(navigator.userAgent);
  // 「Windows 通知」要双击工具文件夹里的 windows-reminders.cmd，所以只在自己电脑上的这份工具里出现
  // （双击 index.html 打开，或本机的预览服务）。发布到网上后访客没有这个文件夹，只留日历这一条路。
  const IS_LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const WIN_WAY = IS_WINDOWS && IS_LOCAL;
  const pad = n => String(n).padStart(2, '0');

  /* ================= 读设置 ================= */
  const readJson = key => {
    try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
  };
  const out = { time: (v => (isTime(v) ? v : DEFAULT_TIME))(readJson(OUT_KEY).time) };
  // 带时间的通知提前几分钟提醒：这条通知自己设了就按它的，没设的和侧边小窗设置里的「开始前提醒」一样（side.js 存的 lead，默认 60）；
  // 选了「不提醒」时，这里就在开始的时候提醒
  // 「开始前提醒」的分钟数（0 = 不提醒，最多 30 天），和 side.js 的规则一样
  const okLead = v => Number.isInteger(v) && v >= 0 && v <= 43200;
  const leadMin = () => { const v = readJson(SIDE_KEY).lead; return okLead(v) ? v : 60; };
  // 一条通知自己设了提前多久（添加通知时选的）就按它的，没设的按设置里的
  const leadOf = n => (okLead(n.lead) ? n.lead : leadMin());
  const saveOut = () => { try { localStorage.setItem(OUT_KEY, JSON.stringify(out)); } catch { /* 忽略 */ } };

  // app.js 打开页面时就把整理好的设置存下来了；这里的默认值和它保持一致
  function remNow() {
    const r = readJson(REM_KEY);
    const c = r.custom && typeof r.custom === 'object' ? r.custom : {};
    const s = k => (typeof c[k] === 'string' ? c[k].trim() : '');
    return {
      weekly: r.weekly !== false,
      weekday: Number.isInteger(r.weekday) && r.weekday >= 0 && r.weekday <= 6 ? r.weekday : 5,
      monthly: r.monthly !== false,
      monthDays: Number.isInteger(r.monthDays) && r.monthDays >= 1 && r.monthDays <= 7 ? r.monthDays : 3,
      custom: { weeklyTitle: s('weeklyTitle'), weeklyText: s('weeklyText'), monthlyTitle: s('monthlyTitle'), monthlyText: s('monthlyText') },
    };
  }

  // 和页面顶部的提醒同样的标题和内容：自己写了就用自己的，没写就用默认文字
  const weeklyContent = r => ({
    title: r.custom.weeklyTitle || t('rem.weeklyTitle'),
    text: r.custom.weeklyText || t('rem.weeklyText'),
  });
  function monthlyContent(r, left) {
    const own = s => s.replace(/\{n\}/g, left);
    return {
      title: own(r.custom.monthlyTitle) || t('rem.monthlyTitle'),
      text: own(r.custom.monthlyText) || (left > 1 ? t('rem.monthlyLeft', { n: left }) : t('rem.monthlyLastDay')),
    };
  }

  const at = (day, hhmm) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(hhmm.slice(0, 2)), Number(hhmm.slice(3, 5)));

  // 带时间的通知：每周重复的都要；一次性的只要还没开始的
  function timedNotices(now = A.now()) {
    const raw = readJson(SIDE_KEY);
    const list = Array.isArray(raw.notices) ? raw.notices : [];
    return list
      .filter(n => n && typeof n.title === 'string' && n.title.trim() && isDate(n.date) && isTime(n.time))
      .filter(n => n.weekly === true || at(parseYmd(n.date), n.time) > now)
      .map(n => {
        const kind = ['meeting', 'task', 'note'].includes(n.kind) ? n.kind : 'note';
        const text = typeof n.text === 'string' ? n.text.trim() : '';
        return {
          id: String(n.id || '').replace(/[^0-9A-Za-z_-]/g, '').slice(0, 40) || Math.random().toString(36).slice(2, 10),
          // 加了星标的重要通知：标题前一颗星，日历文件里标成高优先级
          title: `${n.star === true ? '★ ' : ''}${t(`side.${kind}`)} · ${n.title.trim()}`,
          star: n.star === true,
          text: [fmtTime(n.time), text].filter(Boolean).join(' · '),
          date: n.date, time: n.time, weekly: n.weekly === true,
          lead: leadOf(n),          // 提前几分钟（日历文件和 windows-reminders.ps1 用；0 = 开始时提醒）
        };
      });
  }

  /* ================= 文字 ================= */
  function fmtTime(hhmm) {
    try {
      return new Intl.DateTimeFormat(A.locale, { hour: '2-digit', minute: '2-digit' }).format(at(new Date(2024, 0, 1), hhmm));
    } catch { return hhmm; }
  }
  const weekdayName = wd => A.F.wdLong.format(new Date(2024, 0, wd || 7));   // 2024-01-01 是周一，1 月 7 日是周日
  // 「A、B 和 C」按界面语言连起来；浏览器没有这种语言的数据（例如僧伽罗语）时只用逗号，免得夹一个英文的 and
  function joinList(items) {
    const ui = document.documentElement.lang || A.locale;
    try {
      if (Intl.ListFormat.supportedLocalesOf([ui]).length) return new Intl.ListFormat(ui, { type: 'conjunction' }).format(items);
    } catch { /* 很旧的浏览器没有 Intl.ListFormat */ }
    return items.join(', ');
  }

  function summaryItems(r, notices) {
    const items = [];
    if (r.weekly) items.push(t('rout.weekly', { day: weekdayName(r.weekday), time: fmtTime(out.time) }));
    if (r.monthly) {
      // 「最后 3 天」原本是下拉框里的选项（Last 3 days），放进句子中间时首字母小写
      const days = t('rem.lastDays', { n: r.monthDays });
      let low = days;
      try { low = days.charAt(0).toLocaleLowerCase(A.locale) + days.slice(1); } catch { /* 保持原样 */ }
      items.push(t('rout.monthly', { days: low, time: fmtTime(out.time) }));
    }
    if (notices.length) items.push(t('rout.notices', { n: notices.length, m: leadMin() }));
    return items;
  }

  /* ================= 日历文件（.ics） ================= */
  // RFC 5545：文字里的 \ ; , 和换行要转义；每行最多 75 个字节，超过的折到下一行（以空格开头）
  const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  function fold(line) {
    const parts = [];
    let cur = '', bytes = 0;
    for (const ch of line) {
      const cp = ch.codePointAt(0);
      const b = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
      if (bytes + b > (parts.length ? 74 : 75)) { parts.push(cur); cur = ''; bytes = 0; }
      cur += ch;
      bytes += b;
    }
    parts.push(cur);
    return parts.join('\r\n ');
  }
  // 不带时区的「当地时间」：日历 App 按这台设备 / 这个日历所在的时区理解
  const localStamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const utcStamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

  function buildIcs() {
    const real = new Date();   // 真实的此刻：DTSTAMP 和版本号用它
    const now = A.now();       // 设置里所选时区的钟点：和通知、提醒的时间比较用它
    const r = remNow();
    const stamp = utcStamp(real);
    const seq = Math.floor(real.getTime() / 60000) - 29000000;   // 每次导出都更大：再次导入时日历 App 会用新的替换旧的
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//cs-claim-tool//Claim reminders//EN',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsText(t('app.name'))}`,
    ];
    const event = ({ uid, start, minutes, rrule, title, text, before = 0, free = true, star = false }) => {
      lines.push('BEGIN:VEVENT', `UID:${uid}@cs-claim-tool`, `DTSTAMP:${stamp}`, `SEQUENCE:${seq}`,
        `DTSTART:${localStamp(start)}`, `DURATION:PT${minutes}M`);
      if (rrule) lines.push(`RRULE:${rrule}`);
      lines.push(`SUMMARY:${icsText(title)}`);
      if (text) lines.push(`DESCRIPTION:${icsText(text)}`);
      if (free) lines.push('TRANSP:TRANSPARENT');
      if (star) lines.push('PRIORITY:1');
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(title)}`,
        `TRIGGER:${before ? `-PT${before}M` : 'PT0M'}`, 'END:VALARM', 'END:VEVENT');
    };

    if (r.weekly) {
      const td = today();
      let day = addDays(td, (r.weekday - td.getDay() + 7) % 7);
      if (at(day, out.time) <= now) day = addDays(day, 7);
      event({ uid: 'weekly', start: at(day, out.time), minutes: 15, rrule: `FREQ=WEEKLY;BYDAY=${BYDAY[r.weekday]}`, ...weeklyContent(r) });
    }
    // 月末提醒每天的文字不一样（还剩几天），而且「每月倒数第几天」不是每个日历 App 都认，所以逐天写进去
    if (r.monthly) {
      const td = today();
      for (let i = 0; i < MONTHS_AHEAD; i++) {
        const end = monthEnd(new Date(td.getFullYear(), td.getMonth() + i, 1));
        for (let left = r.monthDays; left >= 1; left--) {
          const day = addDays(end, -(left - 1));
          const start = at(day, out.time);
          if (start <= now) continue;
          event({ uid: `month-end-${ymd(day)}`, start, minutes: 15, ...monthlyContent(r, left) });
        }
      }
    }
    for (const n of timedNotices(now)) {
      let day = parseYmd(n.date);
      if (n.weekly) while (at(day, n.time) <= now) day = addDays(day, 7);   // 从下一次开始重复
      event({ uid: `notice-${n.id}`, start: at(day, n.time), minutes: 30, rrule: n.weekly ? 'FREQ=WEEKLY' : '',
        title: n.title, text: n.text, before: n.lead, free: false, star: n.star });
    }
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ================= Windows 通知 ================= */
  // 复制给 windows-reminders.cmd 的设置：提醒的时间和已经按界面语言写好的文字，Windows 那边照着弹出就行。
  // 什么提醒都没有时，运行它就是把之前设置的 Windows 提醒全部取消。
  function windowsSettings() {
    const r = remNow();
    const monthlyItems = {};
    for (let left = 1; left <= r.monthDays; left++) monthlyItems[left] = monthlyContent(r, left);
    return JSON.stringify({
      app: 'cs-claim-tool-reminders', v: 1,
      name: t('app.name'),
      page: location.href.split('#')[0].split('?')[0],   // 点通知打开的页面
      time: out.time,
      lead: leadMin(),
      weekly: r.weekly ? { day: r.weekday, ...weeklyContent(r) } : null,
      monthly: r.monthly ? { days: r.monthDays, items: monthlyItems } : null,
      notices: timedNotices(),
      msg: {
        open: t('rout.open'), dismiss: t('rem.dismiss'),
        testTitle: t('rout.testTitle'), testText: t('rout.testText'),
        done: t('rout.done'), removed: t('rout.removed'),
      },
    }, null, 1);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;inset-inline-start:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  /* ================= 设置里的这一项 ================= */
  const row = document.createElement('div');
  row.className = 'pref-row rem-row rout';
  prefsBox.appendChild(row);
  let lastHtml = '';

  function render() {
    const r = remNow();
    const items = summaryItems(r, timedNotices());
    const sum = items.length ? t('rout.has', { list: joinList(items) }) : t('rout.none');
    // 正在改时间时只更新「包含」这一行，不打断输入
    if (document.activeElement && document.activeElement.id === 'rout-time') {
      const el = row.querySelector('.rout-sum');
      if (el) el.textContent = sum;
      return;
    }
    const way = (key, btn, disabled) =>
      `<div class="rout-way"><div class="rout-way-head"><strong>${esc(t(`rout.${key}Title`))}</strong>` +
      `<button type="button" class="btn btn-sm" data-rout="${key}"${disabled ? ' disabled' : ''}>${esc(t(`rout.${btn}`))}</button></div>` +
      `<p class="hint">${esc(t(`rout.${key}Desc`))}</p></div>`;
    const html =
      `<div class="rem-info"><span class="pref-label">${esc(t('rout.title'))}</span>` +
      `<span class="rem-desc">${esc(t(WIN_WAY ? 'rout.desc' : 'rout.descCal'))}</span>` +
      `<span class="rem-next rout-sum${items.length ? '' : ' is-none'}">${esc(sum)}</span></div>` +
      `<div class="rem-controls"><label class="rout-time"><span>${esc(t('rout.time'))}</span>` +
      `<input class="input" type="time" id="rout-time" step="300" required value="${esc(out.time)}"></label></div>` +
      `<div class="rout-ways">${way('cal', 'calBtn', !items.length)}${WIN_WAY ? way('win', 'winBtn', false) : ''}</div>`;
    if (html === lastHtml) return;
    lastHtml = html;
    row.innerHTML = html;
  }

  row.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-rout]');
    if (!b) return;
    if (b.dataset.rout === 'cal') {
      download('claim-reminders.ics', buildIcs(), 'text/calendar;charset=utf-8');
      toast(t('rout.calDone'));
    } else if (b.dataset.rout === 'win') {
      toast(t(await copyText(windowsSettings()) ? 'rout.winCopied' : 'toast.copyFail'));
    }
  });

  row.addEventListener('change', ev => {
    if (ev.target.id !== 'rout-time') return;
    if (isTime(ev.target.value)) { out.time = ev.target.value; saveOut(); }
    else ev.target.value = out.time;
    ev.target.blur();
    render();
  });

  // 上面的提醒设置、侧边小窗的通知、界面语言变了，「包含」这一行跟着更新（只在内容真的变了时才重画）
  let pending = 0;
  const soon = () => { clearTimeout(pending); pending = setTimeout(render, 30); };
  document.addEventListener('change', soon);
  document.addEventListener('click', soon);
  document.addEventListener('input', ev => { if (ev.target.dataset && ev.target.dataset.remCustom) soon(); });
  window.addEventListener('storage', ev => {
    if (ev.key === OUT_KEY) { const v = readJson(OUT_KEY).time; if (isTime(v)) out.time = v; }
    if ([REM_KEY, SIDE_KEY, OUT_KEY].includes(ev.key)) soon();
  });
  document.addEventListener('claim:prefs', soon);    // 云同步换上了别的设备的提醒设置、通知
  new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  render();
})();
