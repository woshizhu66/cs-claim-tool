/* 工时申报助手
 * 记录保存在浏览器 localStorage；界面文字在 i18n.js。
 * 没有任何外部依赖，直接双击 index.html 即可使用。
 */
(() => {
  'use strict';

  const STORE_KEY = 'cs-claim-tool:v1';      // 记录、单价和计划（会进入备份文件和云同步）
  const OLD_PLANS_KEY = 'cs-claim-tool:plans'; // 计划最早单独存在这里（只在本机），启动时并进上面那一份
  const PREFS_KEY = 'cs-claim-tool:prefs';   // 语言、主题、UCD 校历开关（开了云同步时，语言和主题跟着同步码走）
  const REM_KEY = 'cs-claim-tool:reminders'; // 提醒的开关和「知道了」的日期（开了云同步时跟着同步码走，系统通知的开关除外）
  const LANGS = window.I18N.languages;
  const STRINGS = window.I18N.strings;

  // 三种工作：invigilation / demonstration 按小时申报，correction 按 item 申报
  const TYPES = {
    invigilation:  { label: 'Invigilation',  short: 'Invig.', unit: 'h' },
    demonstration: { label: 'Demonstration', short: 'Demo',   unit: 'h' },
    correction:    { label: 'Correction',    short: 'Corr.',  unit: 'item' },
  };
  const TYPE_KEYS = Object.keys(TYPES);

  /* ================= 小工具 ================= */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const num = (v, fallback = 0) => {
    if (v === '' || v === null || v === undefined) return fallback;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const isTime = s => typeof s === 'string' && /^\d{2}:\d{2}$/.test(s);
  const toMin = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const cleanCurrency = s => String(s).replace(/[<>&"'`]/g, '').trim().slice(0, 4);

  /* 日期一律按本地日期处理，用 YYYY-MM-DD 字符串存储和比较 */
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  /* 时区：设置里选了别的时区时，「现在」和「今天」都按那个时区的钟点算（见下面的 setZone）。
   * 做法是把那个时区此刻的年月日时分秒原样放进一个本地的 Date，getHours()、getDate() 读出来的就是那个时区的值，
   * 可以直接和 YYYY-MM-DD、HH:MM 这样不带时区的记录比较。默认跟随这台设备，这时和 new Date() 一样 */
  let zoneFmt = null;
  const zoned = d => {
    if (!zoneFmt) return new Date(d.getTime());
    const p = {};
    for (const x of zoneFmt.formatToParts(d)) p[x.type] = x.value;
    return new Date(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second, d.getMilliseconds());
  };
  const now = () => zoned(new Date());
  const today = () => { const n = now(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const mondayOf = d => addDays(d, -((d.getDay() + 6) % 7));
  const monthStart = d => new Date(d.getFullYear(), d.getMonth(), 1);
  const monthEnd = d => new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const sameMonth = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  const dayDiff = (a, b) => Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
  const isoWeek = d => {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - yearStart) / 86400000 + 1) / 7);
  };

  /* ================= 偏好：语言 / 主题 ================= */
  function detectLang() {
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (const raw of list) {
      const l = String(raw).toLowerCase();
      if (/^zh-(tw|hk|mo|hant)/.test(l)) return 'zh-TW';
      if (l.startsWith('zh')) return 'zh-CN';
      const base = l.split('-')[0];
      const code = { no: 'nb', nn: 'nb', iw: 'he', in: 'id', tl: 'fil' }[base] || base;
      const hit = LANGS.find(x => x.code === code);
      if (hit) return hit.code;
    }
    return 'en';
  }

  // 这台设备的时区（IANA 名称，例如 Europe/Dublin），和设置里选的时区是否可用
  const DEVICE_ZONE = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } })();
  const validZone = z => { try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return true; } catch { return false; } };

  function loadPrefs() {
    let p = {};
    try { p = JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch { p = {}; }
    return {
      // 时区：空的表示跟随这台设备。只属于这台设备，不跟着云同步走
      tz: typeof p.tz === 'string' && p.tz && validZone(p.tz) ? p.tz : '',
      lang: LANGS.some(l => l.code === p.lang) ? p.lang : detectLang(),
      // 默认深色；只有在设置里亲手选过主题（themeSet）才用别的
      theme: p.themeSet === true && ['auto', 'light', 'dark'].includes(p.theme) ? p.theme : 'dark',
      themeSet: p.themeSet === true,
      // 日历里显示 UCD 校历和公共假日（默认开）
      ucd: p.ucd !== false,
      // 批改上次是怎么填的：split 份数 × 权重 | total 直接填 item 总数（新加批改时默认用这一种）
      corrMode: p.corrMode === 'total' ? 'total' : 'split',
    };
  }
  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* 忽略 */ }
  }

  let prefs = loadPrefs();

  function setZone() {
    const z = prefs.tz;
    zoneFmt = z && z !== DEVICE_ZONE ? new Intl.DateTimeFormat('en-US', {
      timeZone: z, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    }) : null;
  }
  setZone();

  /* ================= 多语言 ================= */
  let locale = 'en-GB';
  let plural = null;
  let F = {};            // 各种格式化器
  let WEEKDAYS = [];     // 周一开头的星期简称

  function setupLocale() {
    const info = LANGS.find(l => l.code === prefs.lang) || LANGS[0];
    // 有的浏览器没有某些语言（例如僧伽罗语）的日期数据，会退回系统语言；这时改用英文日期，避免中英混杂
    const has = (C, loc) => { try { return C.supportedLocalesOf([loc]).length > 0; } catch { return false; } };
    locale = has(Intl.DateTimeFormat, info.locale) && has(Intl.NumberFormat, info.locale) ? info.locale : 'en-GB';
    plural = new Intl.PluralRules(has(Intl.PluralRules, info.locale) ? info.locale : 'en');
    F = {
      month: new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }),
      // 中日韩用「12月 / 12월」，其他语言用月份全称
      monthName: new Intl.DateTimeFormat(locale, { month: /^(zh|ja|ko)/.test(locale) ? 'numeric' : 'long' }),
      year: new Intl.DateTimeFormat(locale, { year: 'numeric' }),             // 年月选择上面那一行
      monthShort: new Intl.DateTimeFormat(locale, { month: 'short' }),        // 年月选择里的 12 个月
      md: new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }),
      wd: new Intl.DateTimeFormat(locale, { weekday: 'short' }),
      num: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
      money: new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      rate: new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 4 }),
      day: new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric' }),
      wdLong: new Intl.DateTimeFormat(locale, { weekday: 'long' }),
    };
    WEEKDAYS = Array.from({ length: 7 }, (_, i) => F.wd.format(new Date(2024, 0, 1 + i)));   // 2024-01-01 是周一
  }

  // t('key', { n: 3 })：取当前语言的文字，缺了退回英文；{x} 会被替换，单复数按 count 或 n 选择
  function t(key, vars) {
    let s = (STRINGS[prefs.lang] || {})[key];
    if (s === undefined) s = STRINGS.en[key];
    if (s === undefined) return key;
    if (typeof s === 'object') {
      const c = vars ? Number(vars.count !== undefined ? vars.count : vars.n) : 1;
      s = s[plural.select(Number.isFinite(c) ? c : 1)] || s.other;
    }
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
  }

  const cap = s => (s ? s.charAt(0).toLocaleUpperCase(locale) + s.slice(1) : s);
  const md = d => F.md.format(d);
  const weekday = d => F.wd.format(d);
  const monthTitle = d => cap(F.month.format(d));
  const monthName = d => F.monthName.format(d);
  const spanLabel = (a, b) => `${md(a)} – ${md(b)}`;

  // 写死在 index.html 里的文字（带 data-i18n 系列属性的元素）
  // 语言菜单按地区分组（亚洲 / 欧洲），组名跟着界面语言变
  // 每一项都写成「本地名称 (当前界面语言里的名称)」：中文界面是「Deutsch (德语)」，日语界面是「Deutsch (ドイツ語)」
  const DISPLAY_CODE = { 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant' };   // 显示成「简体中文 / 繁体中文」，而不是「中文（中国）」
  function langNamer() {
    const english = code => (window.I18N.englishNames || {})[code];
    const ui = (LANGS.find(l => l.code === prefs.lang) || {}).locale || prefs.lang;
    if (prefs.lang === 'en') return code => english(code) || code;
    // 词典里自己写了「langname.语言代码」的优先用（例如僧伽罗语：很多浏览器没有它的语言名数据）
    const own = STRINGS[prefs.lang] || {};
    // 其余取自浏览器自带的 Intl.DisplayNames（离线可用）。浏览器没有这种界面语言的数据时，
    // 退回英文名，而不是悄悄换成系统语言
    let dn = null;
    try {
      if (Intl.DisplayNames.supportedLocalesOf([ui]).length) dn = new Intl.DisplayNames([ui], { type: 'language', fallback: 'none' });
    } catch { /* 很旧的浏览器没有 Intl.DisplayNames */ }
    // 放在菜单里当标签用，首字母大写（法语 allemand → Allemand；中日韩等没有大小写的语言不受影响）
    const upFirst = s => { try { return s.charAt(0).toLocaleUpperCase(ui) + s.slice(1); } catch { return s; } };
    // 有的名称自带括号（德语 Chinesisch (vereinfacht)、韩语 중국어(간체)），放进菜单的括号里会变成括号套括号，
    // 改成逗号：Chinesisch, vereinfacht
    const sep = /^(ar|fa|ur)\b/.test(ui) ? '، ' : /^ja\b/.test(ui) ? '、' : ', ';
    const flat = s => s.replace(/\s*[(（]\s*([^()（）]+?)\s*[)）]/g, sep + '$1');
    return code => {
      if (own['langname.' + code]) return own['langname.' + code];
      let name;
      try { name = dn && dn.of(DISPLAY_CODE[code] || code); } catch { name = null; }
      return name ? upFirst(flat(name)) : english(code) || code;
    };
  }
  // 本地名和括号里的名称各自用 Unicode 隔离符（FSI … PDI）包起来：阿拉伯语、希伯来语这类从右往左的名字
  // 不会把括号带乱，整份列表统一按页面方向对齐。
  // 当前界面语言自己那一项（例如中文界面的「简体中文」）、或括号里的名称和本地名一样时，不重复写括号。
  const langLabel = (l, nameOf) => {
    const other = l.code === prefs.lang ? l.name : nameOf(l.code);
    return other.toLowerCase() === l.name.toLowerCase() ? l.name : `⁨${l.name}⁩ ⁨(${other})⁩`;
  };

  function fillLangPickers() {
    const nameOf = langNamer();
    const html = ['asia', 'europe'].map(region => {
      // data-search：搜索时还能用语言代码和英文名（中文界面输入 de、German 都能找到 Deutsch）
      const english = window.I18N.englishNames || {};
      const opts = LANGS.filter(l => (l.region || 'europe') === region)
        .map(l => `<option value="${esc(l.code)}" data-search="${esc([l.code, english[l.code]].filter(Boolean).join(' '))}">` +
          `${esc(langLabel(l, nameOf))}</option>`).join('');
      return opts ? `<optgroup label="${esc(t('lang.' + region))}">${opts}</optgroup>` : '';
    }).join('');
    $$('.lang-picker').forEach(sel => { sel.innerHTML = html; });
  }

  function applyStatic() {
    const info = LANGS.find(l => l.code === prefs.lang) || {};
    document.documentElement.lang = prefs.lang;
    document.documentElement.dir = info.dir === 'rtl' ? 'rtl' : 'ltr';
    document.title = t('app.name');
    fillLangPickers();
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    $$('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    $$('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
    $$('.lang-picker').forEach(sel => { sel.value = prefs.lang; });
    fillRemSelects();
  }

  function setLang(code) {
    if (!LANGS.some(l => l.code === code) || code === prefs.lang) return;
    prefs.lang = code;
    savePrefs();
    setupLocale();
    applyStatic();
    refresh();
    if (dlg.open) refreshDialogText();
  }

  /* ================= 主题 ================= */
  // data-theme 是用户的选择（auto / light / dark），data-scheme 是最终用的配色（light / dark）
  const lightMQ = window.matchMedia('(prefers-color-scheme: light)');
  const scheme = () => (prefs.theme === 'auto' ? (lightMQ.matches ? 'light' : 'dark') : prefs.theme);
  const isDark = () => scheme() === 'dark';
  lightMQ.addEventListener('change', () => { if (prefs.theme === 'auto') applyTheme(); });

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', prefs.theme);
    document.documentElement.setAttribute('data-scheme', scheme());
    $$('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeSet === prefs.theme)));
  }
  function setTheme(theme) {
    prefs.theme = theme;
    prefs.themeSet = true;
    savePrefs();
    applyTheme();
    document.dispatchEvent(new Event('claim:prefs'));   // 云同步（sync.js）把新主题传给其他设备
  }

  // 云同步（sync.js）用：语言和主题跟着同步码走，几台设备看起来一样
  const getLook = () => ({ lang: prefs.lang, theme: prefs.theme });
  function applyLook(look) {
    if (!look || typeof look !== 'object') return;
    if (['auto', 'light', 'dark'].includes(look.theme) && look.theme !== prefs.theme) {
      prefs.theme = look.theme;
      prefs.themeSet = true;
      savePrefs();
      applyTheme();
    }
    setLang(look.lang);     // 不认得的语言、或者本来就是这个语言：什么也不做
  }

  /* ================= 数据 ================= */
  const defaults = () => ({
    version: 1,
    settings: {
      currency: '€',
      rates: { invigilation: 0, demonstration: 0, correction: 0 },
    },
    entries: [],
    plans: [],      // 计划页（plans.js）的每日待办
  });
  const PLAN_MAX = 200;   // 一条计划最多几个字

  // 把读到的内容（本地存储或导入的备份）整理成可信的结构
  function normalize(raw) {
    const base = defaults();
    if (!raw || typeof raw !== 'object') return base;
    const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    if (typeof s.currency === 'string') base.settings.currency = cleanCurrency(s.currency);
    // 发工资的国家 / 地区（fx.js 用它决定货币和汇率换算）
    if (typeof s.country === 'string' && /^[A-Z]{2}$/.test(s.country)) base.settings.country = s.country;
    for (const k of TYPE_KEYS) base.settings.rates[k] = num(s.rates && s.rates[k]);
    // 雇主和税务设置（申报统计页的税后估算，tax.js 读的时候再逐项整理）：只收一个不太大的对象
    if (s.tax && typeof s.tax === 'object' && !Array.isArray(s.tax) && JSON.stringify(s.tax).length < 100000) {
      base.settings.tax = JSON.parse(JSON.stringify(s.tax));
    }
    // 申报建议（claimplan.js）：秋季、春季、夏季学期的工作最晚在哪个月报完（1–12 月）；没设的用 claimplan.js 的默认
    if (s.claimPlan && typeof s.claimPlan === 'object' && !Array.isArray(s.claimPlan)) {
      const cp = {};
      for (const k of ['autumn', 'spring', 'summer']) {
        if (Number.isInteger(s.claimPlan[k]) && s.claimPlan[k] >= 1 && s.claimPlan[k] <= 12) cp[k] = s.claimPlan[k];
      }
      base.settings.claimPlan = cp;
    }
    if (Array.isArray(raw.entries)) {
      const seen = new Set();
      for (const e of raw.entries) {
        if (!e || !TYPES[e.type] || !isDate(e.date)) continue;
        let id = typeof e.id === 'string' && e.id ? e.id : uid();
        if (seen.has(id)) id = uid();
        seen.add(id);
        base.entries.push({
          id,
          date: e.date,
          type: e.type,
          start: isTime(e.start) ? e.start : '',
          end: isTime(e.end) ? e.end : '',
          hours: num(e.hours),
          count: num(e.count),
          weight: num(e.weight, 1),
          note: typeof e.note === 'string' ? e.note.slice(0, 200) : '',
          // 地点（选填）：只有 Invigilation / Demonstration 有；旧数据没有这一项
          location: typeof e.location === 'string' && e.type !== 'correction' ? e.location.trim().slice(0, 120) : '',
          rate: e.rate === null || e.rate === undefined || e.rate === '' ? null : num(e.rate),
          // 这一项自己的「开始前提醒」（分钟，0 = 不提醒，最多 30 天）；没有这一项的跟随设置里的时间（side.js）
          ...(Number.isInteger(e.lead) && e.lead >= 0 && e.lead <= 43200 ? { lead: e.lead } : {}),
          // 已经在申报网页上交过了（申报统计页的表格里打勾）；没打勾的不存这一项。
          // claimedOn：打勾的那天（申报建议 claimplan.js 据此算这一期已经报了多少；以前打的勾没有这一项）
          ...(e.claimed === true ? { claimed: true, ...(isDate(e.claimedOn) ? { claimedOn: e.claimedOn } : {}) } : {}),
          // 一次「重复」加出来的那几条共用一个 series，可以一起删掉（quick.js）；以前加的没有这一项
          ...(typeof e.series === 'string' && /^[a-z0-9]{1,24}$/.test(e.series) ? { series: e.series } : {}),
          // 批改直接填了 item 总数（不分份数和权重）：存成 count = 总数、weight = 1，再标上 direct。
          // 旧版页面不认识 direct 也照样算出同样的 item 数和工资
          ...(e.direct === true && e.type === 'correction' ? { direct: true } : {}),
          // 加了星标的重要工作（日历上突出显示，见 star.css）；没加星的不存这一项
          ...(e.star === true ? { star: true } : {}),
        });
      }
    }
    if (Array.isArray(raw.plans)) {
      const seen = new Set();
      for (const p of raw.plans) {
        if (!p || typeof p.text !== 'string' || !p.text.trim() || !isDate(p.date)) continue;
        let id = typeof p.id === 'string' && p.id ? p.id : uid();
        if (seen.has(id)) id = uid();
        seen.add(id);
        base.plans.push({
          id,
          date: p.date,
          text: p.text.trim().slice(0, PLAN_MAX),
          time: isTime(p.time) ? p.time : '',
          done: p.done === true,
          at: Number.isFinite(p.at) ? p.at : 0,     // 添加的时间，同一天里没填时间的按它排
        });
      }
    }
    return base;
  }

  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(STORE_KEY))); }
    catch { return defaults(); }
  }

  let storageOk = true;
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      storageOk = true;
    } catch {
      if (storageOk) toast(t('toast.storage'));
      storageOk = false;
    }
    document.dispatchEvent(new Event('claim:update'));   // 侧边小窗（side.js）跟着更新
  }

  let state = load();

  // 计划以前单独存在 OLD_PLANS_KEY、不进备份和同步。现在它们是数据的一部分：搬过来一次，存好了再删掉旧的
  (function adoptOldPlans() {
    let raw = null;
    try { raw = localStorage.getItem(OLD_PLANS_KEY); } catch { return; }
    if (raw === null) return;
    let old = null;
    try { old = JSON.parse(raw); } catch { old = null; }
    const have = new Set(state.plans.map(p => p.id));
    const extra = normalize({ plans: old && old.items }).plans.filter(p => !have.has(p.id));
    if (extra.length) {
      state.plans.push(...extra);
      save();
      if (!storageOk) return;           // 没存进去：旧的先留着，下次再搬
    }
    try { localStorage.removeItem(OLD_PLANS_KEY); } catch { /* 忽略 */ }
  })();

  const ui = {
    tab: 'calendar',
    view: 'month',        // month | week
    cursor: today(),      // 日历当前显示的日期
    exact: true,          // cursor 是否是某个具体的日子（而不是翻月时落在的 1 号）
    group: 'detail',      // 统计页表格：detail | week | month
    range: null,          // 统计页日期范围 { from, to }
    lastType: 'invigilation',
    // 日历和申报统计页共用的两个筛选：只看哪一种工作（invigilation / demonstration / correction，空的表示全部），
    // 只看哪一些（all 全部 | open 未申报 | done 已申报）
    filter: '',
    claim: 'all',
    star: false,        // 只看加了星标的（重要），可以和上面两个一起用
  };

  /* ================= 计算与格式 ================= */
  // 可申报数量：h 类 = 时长；correction = 份数 × 每份权重
  const qtyOf = e => (e.type === 'correction' ? e.count * e.weight : e.hours);
  const rateOf = e => (e.rate !== null ? e.rate : state.settings.rates[e.type]);
  const payOf = e => round2(qtyOf(e) * rateOf(e));
  // 申报状态：在申报网页上交过以后打勾标为已申报；byClaim 按申报统计页选的「全部 / 未申报 / 已申报」挑出来
  const isClaimed = e => e.claimed === true;
  const byClaim = (list, view = ui.claim) =>
    (view === 'open' ? list.filter(e => !isClaimed(e)) : view === 'done' ? list.filter(isClaimed) : list);

  const fmtNum = n => F.num.format(round2(n));
  const fmtQty = (type, q) => `${fmtNum(q)} ${TYPES[type].unit}`;
  // 货币符号以字母结尾（例如 CHF、kr、RM）时和数字之间空一格
  const curPrefix = () => { const c = state.settings.currency; return /\p{L}$/u.test(c) ? c + ' ' : c; };
  const fmtMoney = n => curPrefix() + F.money.format(round2(n));
  const fmtRate = n => curPrefix() + F.rate.format(n);
  // 合计下面按汇率换算的「≈ 约合金额」（fx.js 提供；没加载或不需要换算时为空）
  const fxNote = n => (window.ClaimFx ? window.ClaimFx.note(n) : '');

  const sortEntries = list => [...list].sort((a, b) =>
    a.date.localeCompare(b.date) ||
    (a.start || '99').localeCompare(b.start || '99') ||
    TYPE_KEYS.indexOf(a.type) - TYPE_KEYS.indexOf(b.type));

  const between = (from, to) => sortEntries(state.entries.filter(e => e.date >= from && e.date <= to));

  function summarize(entries) {
    const byType = {};
    // rates：这些记录实际用到的单价（锁定的、自己填的、现在的默认单价），统计卡片据此显示单价
    // direct：直接填了 item 总数的批改有几条（它们没有份数，scripts 里不算）
    for (const k of TYPE_KEYS) byType[k] = { qty: 0, pay: 0, n: 0, scripts: 0, direct: 0, rates: new Set() };
    let total = 0;
    for (const e of entries) {
      const b = byType[e.type];
      b.qty += qtyOf(e);
      b.pay += payOf(e);
      b.n += 1;
      if (e.type === 'correction') { if (e.direct) b.direct += 1; else b.scripts += e.count; }
      b.rates.add(rateOf(e));
      total += payOf(e);
    }
    return { byType, total: round2(total), n: entries.length };
  }

  function groupByDate(list) {
    const map = new Map();
    for (const e of list) {
      if (!map.has(e.date)) map.set(e.date, []);
      map.get(e.date).push(e);
    }
    return map;
  }

  /* ================= UCD 校历与公共假日（数据和规则在 ucd.js） ================= */
  const UCD = window.UCD || null;
  const ucdOn = () => !!UCD && prefs.ucd;
  let ucdMsg = null;      // 设置里「立即更新」的结果：{ key: 文字的键名, error: 是不是出错 }

  // 某一天所处阶段的名字，例如「教学第 12 周」「考试」「UCD 闭校」
  function ucdLabel(p) {
    if (p.kind === 'teach') return t('ucd.teachWeek', { n: p.week });
    if (p.kind === 'summer') return t('ucd.summerWeek', { n: p.week });
    return t('ucd.' + p.kind);
  }
  // 假日的类别：法定公共假日，或者只是 UCD 放假（Good Friday）
  const holidayTag = h => t(h.type === 'public' ? 'ucd.bankHoliday' : 'ucd.closed');
  const rangeLabel = (from, to) => (from === to ? md(parseYmd(from)) : spanLabel(parseYmd(from), parseYmd(to)));

  // 不能加工作的日子：爱尔兰公共假日（含 UCD 放假的 Good Friday，规则在 ucd.js）什么工作都不能加；
  // 周六、周日只能加 WEEKEND_TYPES 里的（UCD 考试周六也考，监考要能记）。和设置里「UCD 校历」开不开没关系。
  // 已经存在这些日子上的工作不动（同步、导入照旧），只是不能新加、不能复制或挪过去（quick.js 也用它）
  const WEEKEND_TYPES = new Set(['invigilation']);
  const isWeekend = date => isDate(date) && [0, 6].includes(parseYmd(date).getDay());
  // 这一天是不是公共假日：{ date, name, type } 或 null
  const holidayAt = date => (UCD && isDate(date) ? UCD.holidaysOf(+date.slice(0, 4)).find(x => x.date === date) || null : null);
  // 这一天能不能加 type 这种工作：不能时返回 { holiday } 或 { weekend: true }，能加返回 null。不给 type 时按周末都不能加算
  function offDay(date, type = '') {
    const h = holidayAt(date);
    if (h) return { holiday: h };
    return isWeekend(date) && !WEEKEND_TYPES.has(type) ? { weekend: true } : null;
  }
  // 为什么不能加，例如「12月26日周六 是公众假日（St Stephen's Day），不能添加工作」「12月19日周六 是周末，只能添加 Invigilation」
  const weekendTypes = () => [...WEEKEND_TYPES].map(k => TYPES[k].label).join(' / ');
  function offText(date, type = '') {
    const o = offDay(date, type);
    if (!o) return '';
    const d = F.day.format(parseYmd(date));
    return o.holiday ? t('off.holiday', { date: d, name: o.holiday.name }) : t('off.weekend', { date: d, type: weekendTypes() });
  }

  // 卡片：这段日期里的教学周、考试、假期和公共假日。
  // 有两种样子：日历旁边的那一张，和左边小窗里的那一张（side = true，side.js 通过 ClaimApp.ucdSide 取）。
  // 两张都画，同一时间只显示一张：小窗排在两侧时显示小窗里的，否则显示日历旁边的（规则在 side.css）。
  function ucdCard(start, end, side = false) {
    if (!ucdOn()) return '';
    const from = ymd(start), to = ymd(end), todayKey = ymd(today());
    let body;
    if (to < UCD.first || from > UCD.last) {
      body = `<p class="ucd-empty">${esc(t('ucd.noData'))}</p>`;
    } else {
      body = '<ul class="ucd-list">' + UCD.between(from, to).map(it => {
        const name = it.kind === 'hol' ? it.name
          : it.kind === 'teach' ? t('ucd.teaching', { a: it.a, b: it.b })
          : it.kind === 'summer' ? t('ucd.summer', { a: it.a, b: it.b })
          : t('ucd.' + it.kind);
        const sub = it.kind === 'hol' ? `<small>${esc(holidayTag(it))}</small>` : '';
        const now = todayKey >= it.from && todayKey <= it.to;
        return `<li class="p-${it.kind}${now ? ' is-now' : ''}"><span class="dot"></span>` +
          `<span class="ucd-name">${esc(name)}${sub}</span>` +
          `<span class="ucd-date">${esc(rangeLabel(it.from, it.to))}</span></li>`;
      }).join('') + '</ul>';
    }
    // 跑过 update-ucd 的话，写上最近一次和官网日历同步是哪天
    const synced = UCD.synced
      ? ` <bdi class="ucd-synced" title="${esc(UCD.synced)}">${esc(t('ucd.updated', { date: md(parseYmd(UCD.synced)) }))}</bdi>`
      : '';
    const foot = `<p class="ucd-source"><a href="${esc(UCD.link)}" target="_blank" rel="noopener noreferrer">${esc(t('ucd.source'))}</a>${synced}</p>`;
    if (side) {
      return `<section class="card side-win side-ucd"><span class="eyebrow" aria-hidden="true">ucd · calendar</span>` +
        `<h3 class="side-h">${esc(t('ucd.card'))}</h3>${body}${foot}</section>`;
    }
    return `<div class="card weeks-card ucd-card"><h3>${esc(t('ucd.card'))}</h3>${body}${foot}</div>`;
  }
  // 小窗里的那一张：日历正在看的那个月（周视图时是那一周），和日历旁边那张是同一段日期
  function ucdSide() {
    if (ui.view === 'week') {
      const { start, end } = visibleRange();
      return ucdCard(start, end, true);
    }
    return ucdCard(monthStart(ui.cursor), monthEnd(ui.cursor), true);
  }

  /* ================= 日历 ================= */
  function visibleRange() {
    if (ui.view === 'week') {
      const mon = mondayOf(ui.cursor);
      return { start: mon, end: addDays(mon, 6) };
    }
    const first = monthStart(ui.cursor);
    const start = mondayOf(first);
    const weeks = Math.ceil((dayDiff(start, monthEnd(first)) + 1) / 7);
    return { start, end: addDays(start, weeks * 7 - 1), weeks };
  }

  // 按工作类型、申报状态筛选（日历和申报统计页共用）：三种工作在不同的网页申报，筛出一种来对着填。
  // 格子、周视图、右边的工资合计、统计卡片和表格都只算筛出来的
  const byType = list => (ui.filter ? list.filter(e => e.type === ui.filter) : list);
  // 星标：加了星的重要工作（日历上突出显示，见 star.css）；筛选栏里的「重要」按下时只看这些
  const isStar = x => x.star === true;
  const byStar = list => (ui.star ? list.filter(isStar) : list);
  const onlyShown = list => byStar(byClaim(byType(list)));
  // 筛选时合计卡片的标题后面带上筛的是什么，免得看成全部的工资
  const filterTitle = title => [title, ui.filter ? TYPES[ui.filter].label : '', ui.claim === 'all' ? '' : t(`clm.${ui.claim}`),
    ui.star ? `★ ${t('star.label')}` : ''].filter(Boolean).join(' · ');

  // 筛选按钮（page 是日历或申报统计页）：哪个按下了，以及这段时间（list）里各有几条。
  // 类型按钮的数字按现在选的申报状态数，申报状态按钮的数字按现在选的类型数
  function renderFilters(page, list) {
    const claimed = byStar(byClaim(list));
    const n = { '': claimed.length };
    for (const k of TYPE_KEYS) n[k] = 0;
    for (const e of claimed) n[e.type]++;
    for (const b of $$('[data-filter]', page)) b.setAttribute('aria-pressed', String(b.dataset.filter === ui.filter));
    for (const el of $$('[data-flt-n]', page)) el.textContent = n[el.dataset.fltN] ? String(n[el.dataset.fltN]) : '';
    const typed = byStar(byType(list));
    const done = typed.filter(isClaimed).length;
    const c = { all: typed.length, open: typed.length - done, done };
    for (const b of $$('[data-claim-view]', page)) {
      b.setAttribute('aria-pressed', String(b.dataset.claimView === ui.claim));
      const el = $('.flt-n', b);
      if (el) el.textContent = c[b.dataset.claimView] ? String(c[b.dataset.claimView]) : '';
    }
    // 「重要」按钮：按下了没有，以及按现在选的类型和申报状态，这段时间里有几条加了星
    const starred = byClaim(byType(list)).filter(isStar).length;
    for (const b of $$('[data-star-view]', page)) {
      b.setAttribute('aria-pressed', String(ui.star));
      const el = $('.flt-n', b);
      if (el) el.textContent = starred ? String(starred) : '';
    }
  }

  function setFilter(type) {
    ui.filter = TYPES[type] ? type : '';
    refresh();
  }

  function renderCalendar() {
    $$('#page-calendar [data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === ui.view)));
    if (ui.view === 'month') renderMonth(); else renderWeek();
    document.dispatchEvent(new Event('claim:view'));     // 换了月份 / 周：侧边小窗里的校历（side.js）跟着换
  }

  const timeLabel = e => (e.start && e.end ? `${e.start} – ${e.end}` : (e.start || e.end || ''));
  const scriptsLabel = e => t('entry.scriptsTimes', { n: fmtNum(e.count), count: e.count, w: fmtNum(e.weight) });

  // 星标：重要的工作和通知前面一颗星（样式在 star.css；side.js、plans.js 也用这一颗）
  const starIcon = () => `<svg class="star-ico" viewBox="0 0 16 16" role="img" aria-label="${esc(t('star.label'))}">` +
    '<path d="M8 1.5l2 4.15 4.55.6-3.33 3.15.85 4.5L8 11.7l-4.07 2.2.85-4.5L1.45 6.25 6 5.65z"/></svg>';

  function chip(e) {
    const T = TYPES[e.type];
    const tip = [isStar(e) ? `★ ${t('star.label')}` : '', timeLabel(e), T.label, fmtQty(e.type, qtyOf(e)), noteLabel(e.note), e.location,
      isClaimed(e) ? t('clm.done') : ''].filter(Boolean).join(' · ');
    return `<button type="button" class="chip t-${e.type}${isClaimed(e) ? ' is-claimed' : ''}${isStar(e) ? ' is-star' : ''}" draggable="true" data-action="edit" data-id="${esc(e.id)}" title="${esc(tip)}">` +
      `<span class="chip-name">${isStar(e) ? starIcon() : ''}${T.short}</span><span class="chip-qty">${fmtQty(e.type, qtyOf(e))}</span></button>`;
  }

  function entryRow(e) {
    const T = TYPES[e.type];
    const time = timeLabel(e);
    const detail = e.type === 'correction' && !e.direct ? `<small>${esc(scriptsLabel(e))}</small>` : '';
    const note = [noteLabel(e.note), e.location].filter(Boolean).join(' · ');
    const done = isClaimed(e);
    // 右边一个勾：点一下标为已申报 / 改回未申报，不用打开编辑
    return `<div class="entry-wrap"><button type="button" class="entry t-${e.type}${isStar(e) ? ' is-star' : ''}" draggable="true" data-action="edit" data-id="${esc(e.id)}">` +
      `<span class="entry-time${time ? '' : ' is-empty'}">${time || esc(t('cal.noTime'))}</span>` +
      `<span class="entry-main"><span class="entry-type">${isStar(e) ? starIcon() : ''}${T.label}</span>` +
      (note ? `<span class="entry-note">${esc(note)}</span>` : '') + `</span>` +
      `<span class="entry-qty">${fmtQty(e.type, qtyOf(e))}${detail}</span>` +
      `<span class="entry-pay">${esc(fmtMoney(payOf(e)))}</span></button>` +
      `<button type="button" class="entry-tick${done ? ' is-on' : ''}" data-action="toggle-claim" data-id="${esc(e.id)}"` +
      ` aria-pressed="${done}" aria-label="${esc(t('clm.done'))}" title="${esc(t(done ? 'qk.untick' : 'qk.tick'))}">` +
      `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg></button></div>`;
  }

  function summaryCard(title, entries) {
    const s = summarize(entries);
    const rows = (ui.filter ? [ui.filter] : TYPE_KEYS).map(k => `<li class="t-${k}"><span class="dot"></span><span>${TYPES[k].label}</span>` +
      `<span class="sum-qty">${fmtQty(k, s.byType[k].qty)}</span>` +
      `<span class="sum-pay">${esc(fmtMoney(s.byType[k].pay))}</span></li>`).join('');
    return `<div class="card sum-card"><div class="sum-head"><span class="sum-title">${esc(filterTitle(title))}</span>` +
      `<span class="sum-sub">${esc(t('cal.records', { n: entries.length }))}</span></div>` +
      `<div class="sum-total total-figure">${esc(fmtMoney(s.total))}</div>` + fxNote(s.total) +
      `<ul class="sum-list">${rows}</ul></div>`;
  }

  // 一周的工作量简写，例如 "6 h · 16 item"
  function weekQty(s) {
    const hours = s.byType.invigilation.qty + s.byType.demonstration.qty;
    const items = s.byType.correction.qty;
    const parts = [];
    if (hours) parts.push(`${fmtNum(hours)} h`);
    if (items) parts.push(`${fmtNum(items)} item`);
    return parts.join(' · ') || t('cal.noRecords');
  }

  function renderMonth() {
    const first = monthStart(ui.cursor), last = monthEnd(ui.cursor);
    const { start, end, weeks } = visibleRange();
    renderFilters($('#page-calendar'), between(ymd(first), ymd(last)));
    const all = onlyShown(between(ymd(start), ymd(end)));
    const byDate = groupByDate(all);
    const todayKey = ymd(today());

    $('#cal-title').textContent = monthTitle(first);

    // UCD 校历：每个格子顶上一条色带；同一阶段在一行里连成一条，名字只写在这一段的第一格
    const ucd = ucdOn() ? Array.from({ length: weeks * 7 }, (_, i) => UCD.day(ymd(addDays(start, i)))) : null;
    const runKey = i => (ucd[i].period ? ucd[i].period.key : '');

    let cells = '';
    for (let i = 0; i < weeks * 7; i++) {
      const d = addDays(start, i), key = ymd(d), list = byDate.get(key) || [];
      const cls = ['day'];
      if (!sameMonth(d, first)) cls.push('is-out');
      if (key === todayKey) cls.push('is-today');
      // 一天超过 3 条只露出 2 条：加了星标的先露出来，仍按时间先后排
      const keep = new Set([...list.filter(isStar), ...list].slice(0, 2));
      const shown = list.length > 3 ? list.filter(e => keep.has(e)) : list;
      const more = list.length - shown.length;

      let band = '', hol = '';
      // 公共假日什么都不能加：格子灰一点，点它只提示为什么；周末底色淡一点，点它加的默认是监考
      const h = holidayAt(key);
      if (h) cls.push('is-off');
      else if (isWeekend(key)) cls.push('is-weekend');
      if (ucd) {
        const { period: p } = ucd[i];
        if (p) {
          const col = i % 7, tip = `${ucdLabel(p)} · ${rangeLabel(p.from, p.to)}`;
          const head = col === 0 || runKey(i - 1) !== p.key;   // 这一行里这一段的第一格
          let span = 1;
          while (head && col + span < 7 && runKey(i + span) === p.key) span++;
          band = `<span class="day-band p-${p.kind}${key === p.from ? ' is-start' : ''}${key === p.to ? ' is-end' : ''}" title="${esc(tip)}"` +
            (head ? ` style="--span:${span}"><span class="band-label">${esc(ucdLabel(p))}</span>` : '>') + `</span>`;
        } else {
          band = '<span class="day-band"></span>';
        }
      }
      // 假日的名字：关了「UCD 校历」也照样标出来，不然不知道这一天为什么不能加
      if (h) {
        cls.push('is-holiday');
        hol = `<span class="day-hol" title="${esc(`${h.name} · ${holidayTag(h)}`)}">${esc(h.name)}</span>`;
      }
      const addLabel = h ? offText(key) : t('cal.addOn', { date: md(d) }) + (isWeekend(key) ? ` (${t('off.only', { type: weekendTypes() })})` : '');

      cells += `<div class="${cls.join(' ')}" data-action="add" data-date="${key}">` + band +
        `<button type="button" class="day-num" data-action="add" data-date="${key}" aria-label="${esc(addLabel)}">${d.getDate()}</button>` +
        hol + shown.map(chip).join('') +
        (more ? `<button type="button" class="chip-more" data-action="open-week" data-date="${key}" title="${esc(t('cal.moreTitle'))}">${esc(t('cal.more', { n: more }))}</button>` : '') +
        `</div>`;
    }
    $('#cal-main').innerHTML =
      `<div class="month-head">${WEEKDAYS.map(w => `<span>${esc(w)}</span>`).join('')}</div>` +
      `<div class="month-grid${ucd ? ' has-ucd' : ''}">${cells}</div>`;

    const monthEntries = all.filter(e => e.date >= ymd(first) && e.date <= ymd(last));
    let weekRows = '';
    for (let w = 0; w < weeks; w++) {
      const mon = addDays(start, w * 7), sun = addDays(mon, 6);
      const s = summarize(all.filter(e => e.date >= ymd(mon) && e.date <= ymd(sun)));
      const jump = mon < first ? first : mon;   // 跳到周视图时停在本月内的那一天
      const stage = ucd && ucd[w * 7].period ? ` · ${ucdLabel(ucd[w * 7].period)}` : '';   // 这一周（按周一算）在校历上的阶段
      weekRows += `<button type="button" class="week-row${s.n ? '' : ' is-empty'}" data-action="open-week" data-date="${ymd(jump)}">` +
        `<span class="week-range">${esc(spanLabel(mon, sun))}</span><span class="week-pay">${esc(fmtMoney(s.total))}</span>` +
        `<span class="week-no">${esc(t('cal.weekNo', { n: isoWeek(mon) }) + stage)}</span><span class="week-qty">${esc(weekQty(s))}</span></button>`;
    }
    $('#cal-aside').innerHTML =
      summaryCard(t('cal.monthPay', { month: monthName(first) }), monthEntries) +
      `<div class="card weeks-card"><h3>${esc(filterTitle(t('cal.weeklyPay')))}</h3>${weekRows}</div>` +
      ucdCard(first, last);
  }

  function renderWeek() {
    const { start: mon, end: sun } = visibleRange();
    const week = between(ymd(mon), ymd(sun));
    renderFilters($('#page-calendar'), week);
    const list = onlyShown(week);
    const byDate = groupByDate(list);
    const todayKey = ymd(today());

    $('#cal-title').innerHTML = `${esc(spanLabel(mon, sun))}<small>${sun.getFullYear()} · ${esc(t('cal.weekNo', { n: isoWeek(mon) }))}</small>`;

    let rows = '';
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i), key = ymd(d), items = byDate.get(key) || [];
      const isToday = key === todayKey;
      // UCD 校历：这一天处在哪个阶段；假日关了校历也照样标出来（这一天不能加工作）
      const h = holidayAt(key), weekend = !h && isWeekend(key);
      let tags = '';
      if (ucdOn()) {
        const { period: p } = UCD.day(key);
        if (p) tags += `<span class="ucd-tag p-${p.kind}" title="${esc(rangeLabel(p.from, p.to))}">${esc(ucdLabel(p))}</span>`;
      }
      if (h) tags += `<span class="ucd-tag p-hol" title="${esc(holidayTag(h))}">${esc(h.name)}</span>`;
      if (tags) tags = `<span class="wday-tags">${tags}</span>`;
      // 假日：「+ 添加」换成「不能添加工作」；周末：按钮后面注明只能加监考
      const add = h ? `<span class="add-off" title="${esc(offText(key))}">${esc(t('off.none'))}</span>`
        : `<button type="button" class="add-inline" data-action="add" data-date="${key}">+ ${esc(t('cal.addInline'))}` +
          (weekend ? ` · ${esc(t('off.only', { type: weekendTypes() }))}` : '') + `</button>`;
      rows += `<div class="wday${isToday ? ' is-today' : ''}${h ? ' is-off' : weekend ? ' is-weekend' : ''}" data-date="${key}">` +
        `<div class="wday-date"><span class="wday-name">${esc(WEEKDAYS[i])}${isToday ? `<i>${esc(t('cal.today'))}</i>` : ''}</span>` +
        `<span class="wday-num">${esc(md(d))}</span>${tags}</div>` +
        `<div class="wday-body">${items.map(entryRow).join('')}${add}</div></div>`;
    }
    $('#cal-main').innerHTML = `<div class="week">${rows}</div>`;

    // 一周跨两个月时，两个月的工资都列出来
    const months = sameMonth(mon, sun) ? [mon] : [mon, sun];
    $('#cal-aside').innerHTML =
      summaryCard(t('cal.weekPay', { n: isoWeek(mon) }), list) +
      months.map(m => summaryCard(t('cal.monthPay', { month: monthName(m) }),
        onlyShown(between(ymd(monthStart(m)), ymd(monthEnd(m)))))).join('') +
      ucdCard(mon, sun);
  }

  function shift(dir) {
    if (ui.view === 'month') {
      ui.cursor = new Date(ui.cursor.getFullYear(), ui.cursor.getMonth() + dir, 1);
      ui.exact = false;
    } else {
      ui.cursor = addDays(ui.cursor, dir * 7);
      ui.exact = true;
    }
    renderCalendar();
  }

  function setView(view) {
    if (view === ui.view) return;
    // 从月视图切到周视图：如果正看着本月，就直接到今天所在的那一周
    if (view === 'week' && !ui.exact && sameMonth(today(), ui.cursor)) {
      ui.cursor = today();
      ui.exact = true;
    }
    ui.view = view;
    renderCalendar();
  }

  function openWeek(dateStr) {
    ui.cursor = parseYmd(dateStr);
    ui.exact = true;
    ui.view = 'week';
    renderCalendar();
  }

  /* ---------- 年月选择 ---------- */
  // 点日历标题弹出：上面一行换年份，下面 12 个月，点一个月直接跳过去。周视图跳到那个月 1 号所在的一周
  // （选的是本月时跳到今天所在的一周）。点外面、按 Esc 或选好以后收起来
  const picker = $('#month-picker');
  const pickBtn = $('#cal-pick');
  let pickYear = 0;

  function renderPicker() {
    const td = today();
    const months = Array.from({ length: 12 }, (_, m) => {
      const shown = pickYear === ui.cursor.getFullYear() && m === ui.cursor.getMonth();
      const now = pickYear === td.getFullYear() && m === td.getMonth();
      return `<button type="button" class="mp-month${now ? ' is-today' : ''}" data-mp-month="${m}" aria-pressed="${shown}">` +
        `${esc(cap(F.monthShort.format(new Date(pickYear, m, 1))))}</button>`;
    }).join('');
    picker.innerHTML = `<div class="mp-year">` +
      `<button type="button" class="icon-btn mp-step" data-mp-year="-1" aria-label="${esc(t('cal.prev'))}">` +
      `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg></button>` +
      `<strong aria-live="polite">${esc(F.year.format(new Date(pickYear, 0, 1)))}</strong>` +
      `<button type="button" class="icon-btn mp-step" data-mp-year="1" aria-label="${esc(t('cal.next'))}">` +
      `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></button>` +
      `</div><div class="mp-months">${months}</div>`;
  }

  function openPicker() {
    pickYear = ui.cursor.getFullYear();
    renderPicker();
    picker.hidden = false;
    pickBtn.setAttribute('aria-expanded', 'true');
    (picker.querySelector('[aria-pressed="true"]') || picker.querySelector('.mp-month')).focus();
  }

  function closePicker(refocus) {
    if (picker.hidden) return;
    picker.hidden = true;
    pickBtn.setAttribute('aria-expanded', 'false');
    if (refocus) pickBtn.focus();
  }

  function pickMonth(m) {
    const first = new Date(pickYear, m, 1);
    if (ui.view === 'month') {
      ui.cursor = first;
      ui.exact = false;
    } else {
      ui.cursor = sameMonth(today(), first) ? today() : first;
      ui.exact = true;
    }
    closePicker(true);
    renderCalendar();
  }

  picker.addEventListener('click', ev => {
    const step = ev.target.closest('[data-mp-year]');
    if (step) {
      pickYear += Number(step.dataset.mpYear);
      renderPicker();
      picker.querySelector(`[data-mp-year="${step.dataset.mpYear}"]`).focus();   // 重画后焦点留在同一个箭头上
      return;
    }
    const month = ev.target.closest('[data-mp-month]');
    if (month) pickMonth(Number(month.dataset.mpMonth));
  });
  // composedPath 是点下去那一刻的路径：换年份时弹出框里的按钮已经被换掉，也不会被当成点在外面
  document.addEventListener('click', ev => {
    if (!picker.hidden && !ev.composedPath().some(el => el === picker || el === pickBtn)) closePicker(false);
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && !picker.hidden) { ev.preventDefault(); closePicker(true); }
  });

  // 点「添加工作」按钮时默认填哪一天
  function defaultAddDate() {
    const td = today();
    const { start, end } = visibleRange();
    if (ui.view === 'month') return sameMonth(td, ui.cursor) ? td : monthStart(ui.cursor);
    return td >= start && td <= end ? td : start;
  }

  /* ================= 申报统计 ================= */
  function preset(name) {
    const td = today();
    let a, b;
    if (name === 'this-week') { a = mondayOf(td); b = addDays(a, 6); }
    else if (name === 'last-week') { a = addDays(mondayOf(td), -7); b = addDays(a, 6); }
    else if (name === 'last-month') { a = new Date(td.getFullYear(), td.getMonth() - 1, 1); b = monthEnd(a); }
    else if (name === 'two-months') { a = new Date(td.getFullYear(), td.getMonth() - 1, 1); b = monthEnd(td); }   // 上月 1 号到本月底
    else if (name === 'all' && state.entries.length) {
      const dates = state.entries.map(e => e.date).sort();
      return { from: dates[0], to: dates[dates.length - 1] };
    } else { a = monthStart(td); b = monthEnd(td); }
    return { from: ymd(a), to: ymd(b) };
  }

  function syncRangeInputs() {
    $('#range-start').value = ui.range.from;
    $('#range-end').value = ui.range.to;
  }

  // 把范围切成一周一周 / 一月一月（首尾按范围截断）
  function periods(kind, from, to) {
    const a = parseYmd(from), b = parseYmd(to);
    const out = [];
    let cur = kind === 'week' ? mondayOf(a) : monthStart(a);
    while (cur <= b && out.length < 600) {
      const end = kind === 'week' ? addDays(cur, 6) : monthEnd(cur);
      const s = cur < a ? a : cur, e = end > b ? b : end;
      out.push({
        label: kind === 'week' ? t('cal.weekNo', { n: isoWeek(cur) }) : monthTitle(cur),
        span: `${ymd(s)} → ${ymd(e)}`,
        from: ymd(s), to: ymd(e),
      });
      cur = kind === 'week' ? addDays(cur, 7) : new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
    }
    return out;
  }

  // 申报统计的明细和导出的 CSV 里只写课程：备注里第一个像课程代码的词（几个字母加 3–5 位数字，例如 COMP10010、
  // COMP 20230、STAT20230），统一写成大写、去掉中间的空格；UCD 官网的模块列表（modules.js 的 ClaimModules）里有
  // 这门课时，后面跟上官方名称（COMP10010 Introduction to Programming I）。备注里找不到课程代码时照写整条备注。
  // 明细里鼠标停在上面能看到整条备注
  const COURSE_RE = /(?:^|[^A-Za-z0-9])([A-Za-z]{2,6})[\s-]?(\d{3,5}[A-Za-z]?)(?![A-Za-z0-9])/;
  const courseOf = note => {
    const m = COURSE_RE.exec(note);
    if (!m) return note;
    const code = (m[1] + m[2]).toUpperCase();
    const title = window.ClaimModules ? window.ClaimModules.title(code) : '';
    return title ? `${code} ${title}` : code;
  };
  // 日历里显示的备注：只写了课程代码（comp 10010、COMP10010）时，和申报统计一样写成「代码 官方名称」；
  // 还写了别的字时照原样
  const noteLabel = note => {
    const m = COURSE_RE.exec(note);
    return m && !note.replace(m[0], '').trim() ? courseOf(note) : note;
  };

  function detailTable(list, s) {
    const rows = list.map(e => {
      const extra = e.type === 'correction' && !e.direct ? `<small class="pre">${esc(scriptsLabel(e))} =</small>` : '';
      const done = isClaimed(e);
      return `<tr data-action="edit" data-id="${esc(e.id)}" tabindex="0"${done ? ' class="is-claimed"' : ''}>` +
        `<td class="chk"><input type="checkbox" data-action="claim" data-id="${esc(e.id)}"${done ? ' checked' : ''}` +
        ` aria-label="${esc(`${t('clm.done')} · ${e.date} · ${TYPES[e.type].label}`)}"></td>` +
        `<td class="num">${e.date}<small>${esc(weekday(parseYmd(e.date)))}</small></td>` +
        `<td class="num">${timeLabel(e) || '<span class="muted">—</span>'}</td>` +
        `<td><span class="badge t-${e.type}">${TYPES[e.type].label}</span></td>` +
        `<td class="r num">${extra}<strong>${fmtQty(e.type, qtyOf(e))}</strong></td>` +
        `<td class="note" title="${esc(e.note)}">${esc(courseOf(e.note))}</td>` +
        `<td class="r num">${esc(fmtMoney(payOf(e)))}</td></tr>`;
    }).join('');
    // 表头的勾：列出来的全部打勾 / 取消（只勾了一部分时显示为半勾，在 renderStats 里设置）
    const allDone = list.every(isClaimed);
    return `<table class="table"><thead><tr>` +
      `<th class="chk"><input type="checkbox" data-action="claim-all"${allDone ? ' checked' : ''} aria-label="${esc(t('clm.all'))}" title="${esc(t('clm.all'))}"></th>` +
      `<th>${esc(t('th.date'))}</th><th>${esc(t('th.time'))}</th><th>${esc(t('th.work'))}</th>` +
      `<th class="r">${esc(t('th.qty'))}</th><th>${esc(t('th.note'))}</th><th class="r">${esc(t('th.amount'))}</th></tr></thead>` +
      `<tbody>${rows}</tbody>` +
      `<tfoot><tr><td colspan="6">${esc(t('th.total'))}</td><td class="r num">${esc(fmtMoney(s.total))}</td></tr></tfoot></table>`;
  }

  function groupTable(kind, list, s, from, to) {
    let groups = periods(kind, from, to).map(p => ({
      p, s: summarize(list.filter(e => e.date >= p.from && e.date <= p.to)),
    }));
    if (groups.length > 60) groups = groups.filter(g => g.s.n);   // 范围很长时只列有记录的
    const keys = ui.filter ? [ui.filter] : TYPE_KEYS;    // 筛了一种工作时只列这一种
    const cell = (k, b) => `<td class="r num${b.qty ? '' : ' zero'}">${fmtQty(k, b.qty)}</td>`;
    const rows = groups.map(g => `<tr><td>${esc(g.p.label)}</td><td class="num muted">${g.p.span}</td>` +
      keys.map(k => cell(k, g.s.byType[k])).join('') +
      `<td class="r num${g.s.n ? '' : ' zero'}">${esc(fmtMoney(g.s.total))}</td></tr>`).join('');
    return `<table class="table"><thead><tr><th>${esc(t(kind === 'week' ? 'th.week' : 'th.month'))}</th><th>${esc(t('th.span'))}</th>` +
      keys.map(k => `<th class="r">${TYPES[k].label}</th>`).join('') + `<th class="r">${esc(t('th.pay'))}</th></tr></thead>` +
      `<tbody>${rows}</tbody><tfoot><tr><td colspan="2">${esc(t('th.total'))}</td>` +
      keys.map(k => `<td class="r num">${fmtQty(k, s.byType[k].qty)}</td>`).join('') +
      `<td class="r num">${esc(fmtMoney(s.total))}</td></tr></tfoot></table>`;
  }

  // 统计页每次重画完都发 claim:stats：下面的税后估算（tax.js）跟着这段时间重画
  function renderStats() {
    drawStats();
    document.dispatchEvent(new Event('claim:stats'));
  }

  function drawStats() {
    const body = $('#stats-body');
    const { from, to } = ui.range;

    for (const b of $$('#page-stats [data-preset]')) {
      const p = preset(b.dataset.preset);
      b.setAttribute('aria-pressed', String(p.from === from && p.to === to));
    }

    const page = $('#page-stats');
    renderFilters(page, []);
    if (!isDate(from) || !isDate(to)) { body.innerHTML = `<div class="card empty">${esc(t('stats.pick'))}</div>`; return; }
    if (from > to) { body.innerHTML = `<div class="card empty">${esc(t('stats.bad'))}</div>`; return; }

    const all = between(from, to);
    renderFilters(page, all);
    const list = onlyShown(all);
    const s = summarize(list);
    // 选「全部」时，每张卡片下面分开写已申报 / 未申报各多少、多少钱
    const split = ui.claim === 'all' && list.length
      ? { done: summarize(list.filter(isClaimed)), open: summarize(list.filter(e => !isClaimed(e))) } : null;
    const splitList = k => (!split ? '' : `<ul class="tile-split">` + ['done', 'open'].map(v => {
      const qty = k ? fmtQty(k, split[v].byType[k].qty) : t('cal.records', { n: split[v].n });
      const pay = k ? split[v].byType[k].pay : split[v].total;
      return `<li class="is-${v}"><span class="split-name">${esc(t(`clm.${v}`))}</span>` +
        `<span class="num">${esc(qty)}</span><span class="num">${esc(fmtMoney(pay))}</span></li>`;
    }).join('') + `</ul>`);
    const days = dayDiff(parseYmd(from), parseYmd(to)) + 1;
    const meta = t('stats.meta', { days: t('stats.days', { n: days }), entries: t('cal.records', { n: list.length }) });

    const tiles = (ui.filter ? [ui.filter] : TYPE_KEYS).map(k => {
      const b = s.byType[k], T = TYPES[k];
      const count = k === 'correction' && !b.direct
        ? t('stats.scripts', { n: fmtNum(b.scripts), count: b.scripts })
        : t('stats.times', { n: b.n });
      // 只用到一种单价时写出来（没有记录时写现在的单价），用到好几种时写「含自定义单价」
      const rate = b.rates.size > 1 ? t('stats.customRate')
        : `${fmtRate(b.rates.size ? [...b.rates][0] : state.settings.rates[k])} / ${T.unit}`;
      return `<div class="card tile t-${k}">` +
        `<div class="tile-label"><span class="dot"></span>${T.label}<small>${esc(t(`type.${k}`))}</small></div>` +
        `<div class="tile-value">${fmtNum(b.qty)}<span class="tile-unit">${T.unit}</span></div>` +
        `<div class="tile-foot"><span>${esc(count)} · <bdi>${esc(rate)}</bdi></span><span class="num">${esc(fmtMoney(b.pay))}</span></div>` +
        splitList(k) + `</div>`;
    }).join('');

    // 没有记录时：这段时间本来有记录、只是被「未申报 / 已申报」筛掉了的，说清楚是哪一种
    // 这种工作这段时间一条也没有时也说清楚
    const typed = byType(all);
    const empty = !all.length ? t('stats.empty')
      : !typed.length ? t('qk.noneType', { type: TYPES[ui.filter].label })
        : t(ui.claim === 'open' ? 'clm.emptyOpen' : 'clm.emptyDone');
    const table = !list.length
      ? `<div class="empty">${esc(empty)}</div>`
      : `<div class="table-wrap">${ui.group === 'detail' ? detailTable(list, s) : groupTable(ui.group, list, s, from, to)}</div>`;

    const seg = [['detail', 'group.detail'], ['week', 'group.week'], ['month', 'group.month']].map(([k, key]) =>
      `<button type="button" data-group="${k}" aria-pressed="${ui.group === k}">${esc(t(key))}</button>`).join('');

    body.innerHTML =
      `<div class="stats-head"><div><h2>${esc(t('stats.title'))}</h2>` +
      `<p class="range-line"><bdi class="num">${from} – ${to}</bdi> · ${esc(meta)}</p></div>` +
      `<div class="stats-actions"><button type="button" class="btn" data-action="copy-summary">${esc(t('stats.copy'))}</button>` +
      `<button type="button" class="btn" data-action="export-csv">${esc(t('stats.csv'))}</button></div></div>` +
      `<div class="tiles">${tiles}` +
      // 和前面三张卡片一样：英文名 + 界面语言的名称（英文界面时两者一样，只写一次）
      `<div class="card tile tile-total"><div class="tile-label"><span class="dot" style="--c: var(--accent)"></span>Total pay` +
      (prefs.lang === 'en' ? '' : `<small>${esc(t('stats.total'))}</small>`) + `</div>` +
      `<div class="tile-value total-figure">${esc(fmtMoney(s.total))}</div>` + fxNote(s.total) +
      `<div class="tile-foot"><span>${esc(t('cal.records', { n: list.length }))}</span></div>` + splitList('') + `</div></div>` +
      `<div class="card table-card"><div class="table-head"><h3>${esc(t('stats.records'))}</h3>` +
      `<div class="segmented" role="group" aria-label="${esc(t('stats.groupAria'))}">${seg}</div></div>${table}</div>`;
    const head = $('[data-action="claim-all"]', body);
    if (head) head.indeterminate = !head.checked && list.some(isClaimed);
  }

  // 打勾标为已申报 / 取消。bulk：表头那个勾，一次改列出来的全部，并提示改了几条
  function setClaimed(ids, on, bulk = false) {
    const want = new Set(ids);
    let n = 0;
    state.entries.forEach((e, i) => {
      if (!want.has(e.id) || isClaimed(e) === on) return;
      const { claimed, claimedOn, ...rest } = e;
      state.entries[i] = on ? { ...rest, claimed: true, claimedOn: ymd(today()) } : rest;
      n++;
    });
    if (n) save();
    // 重画会换掉按下的那个勾：键盘焦点放回同一个（那一条被筛掉了就算了）
    const a = document.activeElement;
    const key = a && a.dataset && a.dataset.action ? [a.dataset.action, a.dataset.id] : null;
    refresh();
    const box = key && $$(`[data-action="${key[0]}"]`).find(x => x.dataset.id === key[1]);
    if (box) box.focus();
    if (bulk && n) toast(t(on ? 'clm.toastDone' : 'clm.toastOpen', { n }));
    return n;
  }

  function summaryText() {
    const { from, to } = ui.range;
    const s = summarize(onlyShown(between(from, to)));
    const lines = [filterTitle(t('sum.period', { from, to }))];
    for (const k of ui.filter ? [ui.filter] : TYPE_KEYS) {
      const b = s.byType[k];
      const extra = k === 'correction' && !b.direct ? t('sum.scripts', { n: fmtNum(b.scripts), count: b.scripts }) : '';
      lines.push(t('sum.line', { type: TYPES[k].label, qty: fmtQty(k, b.qty), extra, pay: fmtMoney(b.pay) }));
    }
    lines.push(t('sum.total', { v: fmtMoney(s.total) }));
    return lines.join('\n');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { /* 忽略 */ }
      ta.remove();
      return ok;
    }
  }

  function download(filename, content, mime) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCsv() {
    const { from, to } = ui.range;
    const list = onlyShown(between(from, to));
    if (!list.length) return toast(t('toast.csvNone'));
    const cell = v => {
      let s = String(v);
      if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s;   // 避免被表格软件当成公式
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = ['date', 'weekday', 'start', 'end', 'type', 'qty', 'unit', 'count', 'weight', 'rate', 'amount', 'note'].map(k => t(`csv.${k}`))
      .concat(t('clm.done'));
    const rows = list.map(e => [
      e.date, weekday(parseYmd(e.date)), e.start, e.end, TYPES[e.type].label,
      round2(qtyOf(e)), TYPES[e.type].unit,
      e.type === 'correction' && !e.direct ? e.count : '', e.type === 'correction' && !e.direct ? e.weight : '',
      rateOf(e), payOf(e), courseOf(e.note), isClaimed(e) ? '✓' : '',
    ]);
    const csv = [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
    download(`claim_${from}_${to}.csv`, '﻿' + csv, 'text/csv;charset=utf-8');
    toast(t('toast.csvDone'));
  }

  /* ================= 设置 ================= */
  function syncCurrency() {
    $$('[data-cur]').forEach(el => { el.textContent = state.settings.currency; });
  }

  function renderSettings() {
    for (const k of TYPE_KEYS) $(`[data-rate="${k}"]`).value = state.settings.rates[k] || '';
    const n = state.entries.length;
    $('#data-count').innerHTML = esc(t('set.dataCount', { n: '\u0000', count: n })).replace('\u0000', `<strong class="num">${n}</strong>`);
    applyTheme();
    syncCurrency();
    renderRemSettings();
    renderUcdUpdate();
    renderZone();
  }

  /* ---------- 时区 ---------- */
  // 时区所在的国家（ISO 3166 代码），用来在下拉里写出国家名、按国家名搜索（输入「中国」「France」都能找到）。
  // 由系统的 tzdata 生成：zone.tab 是每个时区的主要国家，旧名 / 别名（Asia/Calcutta 等）用它指向的时区的国家。
  // 写法：大洲:城市=国家,城市=国家;下一个大洲…
  const TZ_CC = {};
  'Africa:Abidjan=CI,Accra=GH,Addis_Ababa=ET,Algiers=DZ,Asmara=ER,Asmera=ER,Bamako=ML,Bangui=CF,Banjul=GM,Bissau=GW,Blantyre=MW,Brazzaville=CG,Bujumbura=BI,Cairo=EG,Casablanca=MA,Ceuta=ES,Conakry=GN,Dakar=SN,Dar_es_Salaam=TZ,Djibouti=DJ,Douala=CM,El_Aaiun=EH,Freetown=SL,Gaborone=BW,Harare=ZW,Johannesburg=ZA,Juba=SS,Kampala=UG,Khartoum=SD,Kigali=RW,Kinshasa=CD,Lagos=NG,Libreville=GA,Lome=TG,Luanda=AO,Lubumbashi=CD,Lusaka=ZM,Malabo=GQ,Maputo=MZ,Maseru=LS,Mbabane=SZ,Mogadishu=SO,Monrovia=LR,Nairobi=KE,Ndjamena=TD,Niamey=NE,Nouakchott=MR,Ouagadougou=BF,Porto-Novo=BJ,Sao_Tome=ST,Timbuktu=ML,Tripoli=LY,Tunis=TN,Windhoek=NA;America:Adak=US,Anchorage=US,Anguilla=AI,Antigua=AG,Araguaina=BR,Argentina/Buenos_Aires=AR,Argentina/Catamarca=AR,Argentina/ComodRivadavia=AR,Argentina/Cordoba=AR,Argentina/Jujuy=AR,Argentina/La_Rioja=AR,Argentina/Mendoza=AR,Argentina/Rio_Gallegos=AR,Argentina/Salta=AR,Argentina/San_Juan=AR,Argentina/San_Luis=AR,Argentina/Tucuman=AR,Argentina/Ushuaia=AR,Aruba=AW,Asuncion=PY,Atikokan=CA,Atka=US,Bahia=BR,Bahia_Banderas=MX,Barbados=BB,Belem=BR,Belize=BZ,Blanc-Sablon=CA,Boa_Vista=BR,Bogota=CO,Boise=US,Buenos_Aires=AR,Cambridge_Bay=CA,Campo_Grande=BR,Cancun=MX,Caracas=VE,Catamarca=AR,Cayenne=GF,Cayman=KY,Chicago=US,Chihuahua=MX,Ciudad_Juarez=MX,Coral_Harbour=CA,Cordoba=AR,Costa_Rica=CR,Coyhaique=CL,Creston=CA,Cuiaba=BR,Curacao=CW,Danmarkshavn=GL,Dawson=CA,Dawson_Creek=CA,Denver=US,Detroit=US,Dominica=DM,Edmonton=CA,Eirunepe=BR,El_Salvador=SV,Ensenada=MX,Fort_Nelson=CA,Fort_Wayne=US,Fortaleza=BR,Glace_Bay=CA,Godthab=GL,Goose_Bay=CA,Grand_Turk=TC,Grenada=GD,Guadeloupe=GP,Guatemala=GT,Guayaquil=EC,Guyana=GY,Halifax=CA,Havana=CU,Hermosillo=MX,Indiana/Indianapolis=US,Indiana/Knox=US,Indiana/Marengo=US,Indiana/Petersburg=US,Indiana/Tell_City=US,Indiana/Vevay=US,Indiana/Vincennes=US,Indiana/Winamac=US,Indianapolis=US,Inuvik=CA,Iqaluit=CA,Jamaica=JM,Jujuy=AR,Juneau=US,Kentucky/Louisville=US,Kentucky/Monticello=US,Knox_IN=US,Kralendijk=BQ,La_Paz=BO,Lima=PE,Los_Angeles=US,Louisville=US,Lower_Princes=SX,Maceio=BR,Managua=NI,Manaus=BR,Marigot=MF,Martinique=MQ,Matamoros=MX,Mazatlan=MX,Mendoza=AR,Menominee=US,Merida=MX,Metlakatla=US,Mexico_City=MX,Miquelon=PM,Moncton=CA,Monterrey=MX,Montevideo=UY,Montreal=CA,Montserrat=MS,Nassau=BS,New_York=US,Nipigon=CA,Nome=US,Noronha=BR,North_Dakota/Beulah=US,North_Dakota/Center=US,North_Dakota/New_Salem=US,Nuuk=GL,Ojinaga=MX,Panama=PA,Pangnirtung=CA,Paramaribo=SR,Phoenix=US,Port-au-Prince=HT,Port_of_Spain=TT,Porto_Acre=BR,Porto_Velho=BR,Puerto_Rico=PR,Punta_Arenas=CL,Rainy_River=CA,Rankin_Inlet=CA,Recife=BR,Regina=CA,Resolute=CA,Rio_Branco=BR,Rosario=AR,Santa_Isabel=MX,Santarem=BR,Santiago=CL,Santo_Domingo=DO,Sao_Paulo=BR,Scoresbysund=GL,Shiprock=US,Sitka=US,St_Barthelemy=BL,St_Johns=CA,St_Kitts=KN,St_Lucia=LC,St_Thomas=VI,St_Vincent=VC,Swift_Current=CA,Tegucigalpa=HN,Thule=GL,Thunder_Bay=CA,Tijuana=MX,Toronto=CA,Tortola=VG,Vancouver=CA,Virgin=VI,Whitehorse=CA,Winnipeg=CA,Yakutat=US,Yellowknife=CA;Antarctica:Casey=AQ,Davis=AQ,DumontDUrville=AQ,Macquarie=AU,Mawson=AQ,McMurdo=AQ,Palmer=AQ,Rothera=AQ,South_Pole=AQ,Syowa=AQ,Troll=AQ,Vostok=AQ;Arctic:Longyearbyen=SJ;Asia:Aden=YE,Almaty=KZ,Amman=JO,Anadyr=RU,Aqtau=KZ,Aqtobe=KZ,Ashgabat=TM,Ashkhabad=TM,Atyrau=KZ,Baghdad=IQ,Bahrain=BH,Baku=AZ,Bangkok=TH,Barnaul=RU,Beirut=LB,Bishkek=KG,Brunei=BN,Calcutta=IN,Chita=RU,Choibalsan=MN,Chongqing=CN,Chungking=CN,Colombo=LK,Dacca=BD,Damascus=SY,Dhaka=BD,Dili=TL,Dubai=AE,Dushanbe=TJ,Famagusta=CY,Gaza=PS,Harbin=CN,Hebron=PS,Ho_Chi_Minh=VN,Hong_Kong=HK,Hovd=MN,Irkutsk=RU,Istanbul=TR,Jakarta=ID,Jayapura=ID,Jerusalem=IL,Kabul=AF,Kamchatka=RU,Karachi=PK,Kashgar=CN,Kathmandu=NP,Katmandu=NP,Khandyga=RU,Kolkata=IN,Krasnoyarsk=RU,Kuala_Lumpur=MY,Kuching=MY,Kuwait=KW,Macao=MO,Macau=MO,Magadan=RU,Makassar=ID,Manila=PH,Muscat=OM,Nicosia=CY,Novokuznetsk=RU,Novosibirsk=RU,Omsk=RU,Oral=KZ,Phnom_Penh=KH,Pontianak=ID,Pyongyang=KP,Qatar=QA,Qostanay=KZ,Qyzylorda=KZ,Rangoon=MM,Riyadh=SA,Saigon=VN,Sakhalin=RU,Samarkand=UZ,Seoul=KR,Shanghai=CN,Singapore=SG,Srednekolymsk=RU,Taipei=TW,Tashkent=UZ,Tbilisi=GE,Tehran=IR,Tel_Aviv=IL,Thimbu=BT,Thimphu=BT,Tokyo=JP,Tomsk=RU,Ujung_Pandang=ID,Ulaanbaatar=MN,Ulan_Bator=MN,Urumqi=CN,Ust-Nera=RU,Vientiane=LA,Vladivostok=RU,Yakutsk=RU,Yangon=MM,Yekaterinburg=RU,Yerevan=AM;Atlantic:Azores=PT,Bermuda=BM,Canary=ES,Cape_Verde=CV,Faeroe=FO,Faroe=FO,Jan_Mayen=NO,Madeira=PT,Reykjavik=IS,South_Georgia=GS,St_Helena=SH,Stanley=FK;Australia:ACT=AU,Adelaide=AU,Brisbane=AU,Broken_Hill=AU,Canberra=AU,Currie=AU,Darwin=AU,Eucla=AU,Hobart=AU,LHI=AU,Lindeman=AU,Lord_Howe=AU,Melbourne=AU,NSW=AU,North=AU,Perth=AU,Queensland=AU,South=AU,Sydney=AU,Tasmania=AU,Victoria=AU,West=AU,Yancowinna=AU;Brazil:Acre=BR,DeNoronha=BR,East=BR,West=BR;Canada:Atlantic=CA,Central=CA,Eastern=CA,Mountain=CA,Newfoundland=CA,Pacific=CA,Saskatchewan=CA,Yukon=CA;Chile:Continental=CL,EasterIsland=CL;Europe:Amsterdam=NL,Andorra=AD,Astrakhan=RU,Athens=GR,Belfast=GB,Belgrade=RS,Berlin=DE,Bratislava=SK,Brussels=BE,Bucharest=RO,Budapest=HU,Busingen=DE,Chisinau=MD,Copenhagen=DK,Dublin=IE,Gibraltar=GI,Guernsey=GG,Helsinki=FI,Isle_of_Man=IM,Istanbul=TR,Jersey=JE,Kaliningrad=RU,Kiev=UA,Kirov=RU,Kyiv=UA,Lisbon=PT,Ljubljana=SI,London=GB,Luxembourg=LU,Madrid=ES,Malta=MT,Mariehamn=AX,Minsk=BY,Monaco=MC,Moscow=RU,Nicosia=CY,Oslo=NO,Paris=FR,Podgorica=ME,Prague=CZ,Riga=LV,Rome=IT,Samara=RU,San_Marino=SM,Sarajevo=BA,Saratov=RU,Simferopol=UA,Skopje=MK,Sofia=BG,Stockholm=SE,Tallinn=EE,Tirane=AL,Tiraspol=MD,Ulyanovsk=RU,Uzhgorod=UA,Vaduz=LI,Vatican=VA,Vienna=AT,Vilnius=LT,Volgograd=RU,Warsaw=PL,Zagreb=HR,Zaporozhye=UA,Zurich=CH;Indian:Antananarivo=MG,Chagos=IO,Christmas=CX,Cocos=CC,Comoro=KM,Kerguelen=TF,Mahe=SC,Maldives=MV,Mauritius=MU,Mayotte=YT,Reunion=RE;Mexico:BajaNorte=MX,BajaSur=MX,General=MX;Pacific:Apia=WS,Auckland=NZ,Bougainville=PG,Chatham=NZ,Chuuk=FM,Easter=CL,Efate=VU,Enderbury=KI,Fakaofo=TK,Fiji=FJ,Funafuti=TV,Galapagos=EC,Gambier=PF,Guadalcanal=SB,Guam=GU,Honolulu=US,Johnston=US,Kanton=KI,Kiritimati=KI,Kosrae=FM,Kwajalein=MH,Majuro=MH,Marquesas=PF,Midway=UM,Nauru=NR,Niue=NU,Norfolk=NF,Noumea=NC,Pago_Pago=AS,Palau=PW,Pitcairn=PN,Pohnpei=FM,Ponape=FM,Port_Moresby=PG,Rarotonga=CK,Saipan=MP,Samoa=AS,Tahiti=PF,Tarawa=KI,Tongatapu=TO,Truk=FM,Wake=UM,Wallis=WF,Yap=FM;US:Alaska=US,Aleutian=US,Arizona=US,Central=US,East-Indiana=US,Eastern=US,Hawaii=US,Indiana-Starke=US,Michigan=US,Mountain=US,Pacific=US,Samoa=AS'
    .split(';').forEach(g => { const [region, list] = g.split(':'); list.split(',').forEach(p => { const [city, cc] = p.split('='); TZ_CC[`${region}/${city}`] = cc; }); });
  // 下拉里是浏览器认识的全部时区，按大洲分组，每一项写「城市 (GMT+1)」；第一项是「跟随这台设备」。
  // 列表只在第一次打开设置时生成（四百多项），语言变了只换第一项的文字
  let zoneListHtml = '';
  let zoneListLocale = '';      // 国家名跟着界面语言，换了语言要重新生成
  function zoneList() {
    if (zoneListHtml && zoneListLocale === locale) return zoneListHtml;
    zoneListLocale = locale;
    const regionName = (loc => { try { const d = new Intl.DisplayNames([loc], { type: 'region' }); return c => d.of(c) || ''; } catch { return () => ''; } });
    const countryHere = regionName(locale), countryEn = regionName('en');
    let zones = [];
    try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = []; }
    if (!zones.length) {
      zones = ['Europe/Dublin', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid', 'Europe/Rome',
        'Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Taipei', 'Asia/Tokyo', 'Asia/Seoul', 'Asia/Singapore', 'Asia/Kolkata',
        'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Australia/Sydney'];
    }
    zones = [...new Set([...zones, 'UTC', DEVICE_ZONE, prefs.tz].filter(z => z && validZone(z)))];
    const at = new Date();
    const zoneName = (loc, z, style) => {
      try {
        const part = new Intl.DateTimeFormat(loc, { timeZone: z, timeZoneName: style }).formatToParts(at).find(p => p.type === 'timeZoneName');
        return part ? part.value : '';
      } catch { return ''; }
    };
    const offset = z => zoneName('en-US', z, 'shortOffset');
    // 浏览器自带的时区名（「中欧时间」「北美太平洋时间」「Central European Time」），只用来搜索
    const generic = z => [zoneName(locale, z, 'longGeneric'), zoneName('en', z, 'longGeneric')].filter(s => s && !/^GMT/.test(s));
    const groups = new Map();
    for (const z of zones) {
      const cut = z.indexOf('/');
      const region = cut > 0 ? z.slice(0, cut) : 'UTC';
      const name = (cut > 0 ? z.slice(cut + 1) : z).replace(/_/g, ' ').replace(/\//g, ' / ');
      const cc = TZ_CC[z] || '';
      const country = cc ? countryHere(cc) : '';
      if (!groups.has(region)) groups.set(region, []);
      // 搜索时还能用：时区全名、国家代码、国家的英文名、时区的通称（见「可以输入搜索的下拉框」）
      groups.get(region).push({ z, name, country, off: offset(z), search: [z, cc, cc && countryEn(cc), ...generic(z)].filter(Boolean).join(' ') });
    }
    zoneListHtml = [...groups.keys()].sort().map(region => `<optgroup label="${esc(region)}">` +
      groups.get(region).sort((a, b) => a.name.localeCompare(b.name, 'en'))
        .map(o => `<option value="${esc(o.z)}" data-search="${esc(o.search)}">${esc(o.name)}` +
          `${o.country ? ` · ${esc(o.country)}` : ''}${o.off ? ` (${esc(o.off)})` : ''}</option>`).join('') +
      `</optgroup>`).join('');
    return zoneListHtml;
  }

  function renderZone() {
    const sel = $('#tz-picker');
    if (!sel) return;
    sel.innerHTML = `<option value="">${esc(t('set.tzAuto', { zone: DEVICE_ZONE || 'UTC' }))}</option>` + zoneList();
    sel.value = prefs.tz;
    const n = now();
    $('#tz-desc').textContent = t('set.tzDesc', { time: `${F.day.format(n)} ${pad(n.getHours())}:${pad(n.getMinutes())}` });
  }

  $('#tz-picker').addEventListener('change', ev => {
    const z = ev.target.value;
    prefs.tz = z && validZone(z) ? z : '';
    savePrefs();
    setZone();
    refresh();      // 日历的「今天」、侧边小窗、计划页、提醒都按新的时区重算（设置页这时也会重画，见 renderZone）
  });

  // 设置里 UCD 校历的更新那一块：哪天更新过、填的 API 密钥、上一次「立即更新」的结果
  function renderUcdUpdate() {
    $('#ucd-update').hidden = !ucdOn();
    if (!UCD) return;
    $('#ucd-sync').textContent = UCD.synced ? t('ucd.updated', { date: md(parseYmd(UCD.synced)) }) : '';
    // 发布到网上时由网站代取，不用密钥，密钥那两行就不显示；本机打开、或者网站没有代取服务时才要
    $('#ucd-key-field').hidden = $('#ucd-key-hint').hidden = !UCD.needsKey;
    if (document.activeElement !== $('#ucd-key')) $('#ucd-key').value = UCD.getKey();
    $('#ucd-status').textContent = ucdMsg ? t(ucdMsg.key) : '';
    $('#ucd-status').classList.toggle('is-error', !!(ucdMsg && ucdMsg.error));
  }

  function exportBackup() {
    download(`claim-backup-${ymd(today())}.json`, JSON.stringify(state, null, 2), 'application/json');
    toast(t('toast.exported'));
  }

  async function importBackup(file) {
    let data;
    try { data = JSON.parse(await file.text()); } catch { data = null; }
    if (!data || !Array.isArray(data.entries)) return toast(t('toast.importBad'));
    const next = normalize(data);
    // 有计划之前导出的备份里没有 plans：这台设备上的计划原样留着；有 plans 的备份连计划一起替换
    const withPlans = Array.isArray(data.plans);
    if (!withPlans) next.plans = state.plans;
    let text = t('imp.text', { a: next.entries.length, b: state.entries.length });
    if (withPlans && (next.plans.length || state.plans.length)) {
      text += ' ' + t('plan.impNote', { a: next.plans.length, b: state.plans.length });
    }
    const ok = await ask({
      title: t('imp.title'),
      text,
      ok: t('imp.ok'),
    });
    if (!ok) return;
    state = next;
    save();
    refresh();
    toast(t('toast.imported', { n: next.entries.length }));
  }

  async function clearData() {
    if (!state.entries.length) return toast(t('clr.none'));
    const ok = await ask({
      title: t('clr.title'),
      text: t('clr.text', { n: state.entries.length }),
      ok: t('clr.ok'),
      danger: true,
    });
    if (!ok) return;
    state.entries = [];
    save();
    refresh();
    toast(t('toast.cleared'));
  }

  /* ================= 提醒 ================= */
  // 每周更新提醒：每周选定的那天提醒补记工作；月末申报提醒：每月最后 N 天提醒提交 / 修改 claim hours。
  // 提醒到期后显示在页面顶部，点「知道了」记下日期（weeklyAck / monthlyAck），到下一次才再出现。
  // 打开了系统通知时，页面开着但不在眼前（切到别的标签页、最小化）也会弹出一条系统通知。
  const REM_DAYS = [1, 2, 3, 5, 7];
  const NOTIFY_FROM_HOUR = 9;   // 系统通知不在半夜弹出，早上 9 点以后才发
  // 自己写的提醒标题和内容（留空就用默认文字）；月末提醒里的 {n} 会换成本月剩余天数
  const REM_CUSTOM = ['weeklyTitle', 'weeklyText', 'monthlyTitle', 'monthlyText'];
  const REM_CUSTOM_MAX = 300;

  function normalizeRem(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const notified = r.notified && typeof r.notified === 'object' ? r.notified : {};
    const custom = r.custom && typeof r.custom === 'object' ? r.custom : {};
    return {
      weekly: typeof r.weekly === 'boolean' ? r.weekly : true,
      weekday: Number.isInteger(r.weekday) && r.weekday >= 0 && r.weekday <= 6 ? r.weekday : 5,   // 0 = 周日，默认周五
      monthly: typeof r.monthly === 'boolean' ? r.monthly : true,
      monthDays: REM_DAYS.includes(r.monthDays) ? r.monthDays : 3,
      notify: r.notify === true,
      // 第一次使用时不补之前错过的每周提醒；月末提醒如果正在提醒期内就直接显示
      weeklyAck: isDate(r.weeklyAck) ? r.weeklyAck : ymd(addDays(today(), -1)),
      monthlyAck: isDate(r.monthlyAck) ? r.monthlyAck : '',
      notified: {
        weekly: isDate(notified.weekly) ? notified.weekly : '',
        monthly: isDate(notified.monthly) ? notified.monthly : '',
      },
      custom: Object.fromEntries(REM_CUSTOM.map(k =>
        [k, typeof custom[k] === 'string' ? custom[k].slice(0, REM_CUSTOM_MAX) : ''])),
    };
  }
  function loadRem() {
    try { return normalizeRem(JSON.parse(localStorage.getItem(REM_KEY))); }
    catch { return normalizeRem(null); }
  }
  function saveRem() {
    try { localStorage.setItem(REM_KEY, JSON.stringify(rem)); } catch { /* 忽略 */ }
    document.dispatchEvent(new Event('claim:prefs'));   // 云同步（sync.js）把改动传给其他设备
  }

  // 云同步（sync.js）用：提醒的设置、自己写的文字、「知道了」的日期跟着同步码走。
  // 系统通知的开关（notify，要这台设备的浏览器同意）和发过的系统通知（notified）只属于这台设备
  const REM_SYNC = ['weekly', 'weekday', 'monthly', 'monthDays', 'weeklyAck', 'monthlyAck', 'custom'];
  const pickRem = r => Object.fromEntries(REM_SYNC.map(k => [k, k === 'custom' ? { ...r.custom } : r[k]]));
  const cleanRem = raw => pickRem(normalizeRem(raw));
  function applyRem(sub) {
    if (!sub || typeof sub !== 'object') return;
    rem = normalizeRem({ ...rem, ...cleanRem(sub) });
    saveRem();
    renderReminders();
    if (ui.tab === 'settings') renderRemSettings();
  }

  let rem = loadRem();
  saveRem();   // 第一次使用时把起点日期存下来

  // 最近一个（含今天）每周提醒日
  const weeklyDue = d => addDays(d, -((d.getDay() - rem.weekday + 7) % 7));
  // 某个月开始月末提醒的那一天（最后 N 天的第一天）
  const monthlyStart = d => addDays(monthEnd(d), -(rem.monthDays - 1));

  // 现在该显示的提醒。due 是这次提醒的起始日期，用来判断「知道了」和系统通知有没有处理过这一次
  function activeReminders() {
    const td = today();
    const out = [];
    if (rem.weekly) {
      const due = ymd(weeklyDue(td));
      if (rem.weeklyAck < due) out.push({ kind: 'weekly', due });
    }
    if (rem.monthly) {
      const start = monthlyStart(td);
      if (td >= start && rem.monthlyAck < ymd(start)) {
        out.push({ kind: 'monthly', due: ymd(start), left: dayDiff(td, monthEnd(td)) + 1 });
      }
    }
    return out;
  }

  // 下一次提醒的日期；正在提醒时返回 null
  function nextReminder(kind) {
    const td = today();
    if (kind === 'weekly') {
      const due = weeklyDue(td);
      return rem.weeklyAck < ymd(due) ? null : addDays(due, 7);
    }
    const start = monthlyStart(td);
    if (td < start) return start;
    if (rem.monthlyAck < ymd(start)) return null;
    return monthlyStart(new Date(td.getFullYear(), td.getMonth() + 1, 1));
  }
  const nextLabel = kind => {
    const d = nextReminder(kind);
    return d ? t('rem.next', { date: F.day.format(d) }) : t('rem.active');
  };

  // 提醒的标题和内容：优先用自己写的，留空就用默认文字
  function reminderContent(r) {
    const own = part => {
      const s = (rem.custom[r.kind + part] || '').trim();
      return r.left === undefined ? s : s.replace(/\{n\}/g, r.left);
    };
    if (r.kind === 'weekly') {
      return { title: own('Title') || t('rem.weeklyTitle'), text: own('Text') || t('rem.weeklyText'), go: t('rem.weeklyGo') };
    }
    return {
      title: own('Title') || t('rem.monthlyTitle'),
      text: own('Text') || (r.left > 1 ? t('rem.monthlyLeft', { n: r.left }) : t('rem.monthlyLastDay')),
      go: t('rem.monthlyGo'),
    };
  }

  const BELL = '<svg class="reminder-icon" viewBox="0 0 16 16" aria-hidden="true">' +
    '<path d="M3.2 11.6h9.6l-1.3-1.7V7.1a3.5 3.5 0 0 0-7 0v2.8z"/><path d="M6.6 13.7a1.5 1.5 0 0 0 2.8 0"/></svg>';

  // 顶部提醒的「指纹」：日期或提醒内容变了才需要重画
  const remSigOf = list => ymd(today()) + '|' + list.map(r => `${r.kind}:${r.due}:${r.left || ''}`).join(',');
  let remSig = '';
  // 一条提醒的样子；设置页的预览用同一个样子，只是不带按钮
  function reminderBanner(r, withActions = true) {
    const c = reminderContent(r);
    return `<div class="banner reminder" data-rem="${r.kind}">${BELL}` +
      `<div class="reminder-body"><strong class="reminder-title">${esc(c.title)}</strong>` +
      `<span class="reminder-text">${esc(c.text)}</span></div>` +
      (withActions ? `<div class="reminder-actions">` +
        `<button type="button" class="btn btn-sm" data-action="rem-go" data-rem="${r.kind}">${esc(c.go)}</button>` +
        `<button type="button" class="btn btn-sm btn-plain" data-action="rem-dismiss" data-rem="${r.kind}">${esc(t('rem.dismiss'))}</button>` +
        `</div>` : '') +
      `</div>`;
  }

  function renderReminders(list = activeReminders()) {
    remSig = remSigOf(list);
    $('#reminders').innerHTML = list.map(r => reminderBanner(r)).join('');
  }

  // 设置页「修改提醒内容」：输入框的默认文字（占位）、改过的小点、预览（月末提醒按提醒期第一天的剩余天数预览）
  function renderRemPreview(kind) {
    const r = kind === 'weekly' ? { kind } : { kind, left: rem.monthDays };
    $(`[data-rem-preview="${kind}"]`).innerHTML = reminderBanner(r, false);
    $(`.rem-custom[data-rem="${kind}"]`).classList.toggle('is-custom',
      !!(rem.custom[kind + 'Title'].trim() || rem.custom[kind + 'Text'].trim()));
  }

  function syncRemCustom() {
    const ph = {
      weeklyTitle: t('rem.weeklyTitle'),
      weeklyText: t('rem.weeklyText'),
      monthlyTitle: t('rem.monthlyTitle'),
      monthlyText: t('rem.monthlyLeft', { n: '{n}', count: 5 }),   // 占位里留着 {n}，顺便说明它的用法
    };
    for (const el of $$('[data-rem-custom]')) {
      const k = el.dataset.remCustom;
      el.placeholder = ph[k];
      if (el !== document.activeElement) el.value = rem.custom[k];
    }
    renderRemPreview('weekly');
    renderRemPreview('monthly');
  }

  function remReset(kind) {
    rem.custom[kind + 'Title'] = '';
    rem.custom[kind + 'Text'] = '';
    remChanged();
  }

  function fillRemSelects() {
    // 周一开头；2024-01-01 是周一，所以 1 号到 7 号正好是周一到周日
    $('#rem-weekday').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(v =>
      `<option value="${v}">${esc(cap(F.wdLong.format(new Date(2024, 0, v || 7))))}</option>`).join('');
    $('#rem-days').innerHTML = REM_DAYS.map(n => `<option value="${n}">${esc(t('rem.lastDays', { n }))}</option>`).join('');
    $('#rem-weekday').value = String(rem.weekday);
    $('#rem-days').value = String(rem.monthDays);
  }

  const canNotify = () => 'Notification' in window && Notification.permission === 'granted';

  function renderRemSettings() {
    $('#rem-weekly').checked = rem.weekly;
    $('#rem-weekday').value = String(rem.weekday);
    $('#rem-weekday').disabled = !rem.weekly;
    $('#rem-weekly-next').textContent = rem.weekly ? nextLabel('weekly') : '';
    $('#rem-monthly').checked = rem.monthly;
    $('#rem-days').value = String(rem.monthDays);
    $('#rem-days').disabled = !rem.monthly;
    $('#rem-monthly-next').textContent = rem.monthly ? nextLabel('monthly') : '';
    $('#rem-notify').checked = rem.notify && canNotify();
    syncRemCustom();
  }

  // 改了每周提醒的设置，从今天起生效：之前已经过去的提醒日不再补提醒（今天正好是提醒日的话照常提醒）
  function restartWeekly() {
    const yesterday = ymd(addDays(today(), -1));
    if (rem.weeklyAck < yesterday) rem.weeklyAck = yesterday;
  }

  function remChanged() {
    saveRem();
    renderReminders();
    renderRemSettings();
  }

  async function setNotify(on) {
    if (on) {
      let perm = 'denied';
      if ('Notification' in window) {
        perm = Notification.permission;
        if (perm === 'default') {
          try { perm = await Notification.requestPermission(); } catch { perm = 'denied'; }
        }
      }
      on = perm === 'granted';
      if (!on) toast(t('rem.notifyOff'));
    }
    rem.notify = on;
    remChanged();
    tickReminders();
  }

  function remGo(kind) {
    if (kind === 'weekly') {
      ui.view = 'week';
      ui.cursor = today();
      ui.exact = true;
      return setTab('calendar');
    }
    ui.range = preset('this-month');
    setTab('stats');
  }

  function remDismiss(kind) {
    rem[kind === 'weekly' ? 'weeklyAck' : 'monthlyAck'] = ymd(today());
    remChanged();
    const next = nextReminder(kind);
    if (next) toast(t('rem.next', { date: F.day.format(next) }));
  }

  // 页面开着但不在眼前时发系统通知；正看着页面就不发（顶部已经有提醒了），只记下这一次已经处理过
  function maybeNotify(list) {
    if (!rem.notify || !canNotify()) return;
    const away = document.hidden || !document.hasFocus();
    let changed = false;
    for (const r of list) {
      if (rem.notified[r.kind] === r.due) continue;
      if (away && now().getHours() < NOTIFY_FROM_HOUR) continue;
      rem.notified[r.kind] = r.due;
      changed = true;
      if (!away) continue;
      const c = reminderContent(r);
      try {
        const n = new Notification(c.title, { body: c.text, tag: `cs-claim-tool:${r.kind}` });
        n.onclick = () => { window.focus(); n.close(); };
      } catch { /* 有的浏览器（例如手机）只能在 Service Worker 里发通知 */ }
    }
    if (changed) saveRem();
  }

  // 页面一直开着时定时检查：跨过午夜、到了提醒日都会更新顶部的提醒
  function tickReminders() {
    const list = activeReminders();
    if (remSigOf(list) !== remSig) {
      renderReminders(list);
      if (ui.tab === 'settings') renderRemSettings();
    }
    maybeNotify(list);
  }

  /* ================= 添加 / 编辑弹窗 ================= */
  const dlg = $('#entry-dialog');
  const form = $('#entry-form');
  let editingId = null;
  let weightAuto = false;     // 权重是不是自动沿用上次的（用户手动改过就不再自动覆盖）
  let corrMode = 'split';     // 批改这一次怎么填：split 份数 × 权重 | total 直接填 item 总数
  let repeatPicked = false;   // 这次弹窗里有没有自己选过「重复」
  // 打开弹窗时单价一栏填的是哪个类型的什么值。这条记录的单价（自己填的，或者改单价时锁定的）只对原来的类型有效：
  // 换成别的类型时清空、改用那个类型的单价，换回来时再填回去
  let loadedRate = { type: '', value: '' };
  const REPEAT_REQUIRED = new Set(['demonstration']);   // 新增这些类型时必须选是否重复、多久一次

  // 重复的日期（不含第一次）：w1–w4 = 每 1–4 周；m1 = 每月同一天，没有这一天的月份用月底
  function repeatDates(date, every, count) {
    const base = parseYmd(date), out = [];
    if (!/^(w[1-4]|m1)$/.test(every)) return out;
    for (let i = 1; i <= count; i++) {
      if (every === 'm1') {
        const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
        d.setDate(Math.min(base.getDate(), monthEnd(d).getDate()));
        out.push(ymd(d));
      } else {
        out.push(ymd(addDays(base, i * 7 * Number(every[1]))));
      }
    }
    return out;
  }

  // 一条工作在当天占用的时段（分钟）；只填了开始时间时按时长推算结束；没有时间的不参与比较
  function spanOf(e) {
    if (!isTime(e.start)) return null;
    const s = toMin(e.start);
    if (isTime(e.end)) return [s, toMin(e.end)];
    return e.type !== 'correction' && e.hours > 0 ? [s, s + Math.round(e.hours * 60)] : null;
  }

  // 在这些日期里，和 entry 的时段有重叠的第一条其他工作（首尾相接不算重叠）
  function findOverlap(entry, dates) {
    const span = spanOf(entry);
    if (!span) return null;
    const days = new Set(dates);
    return sortEntries(state.entries).find(o => {
      if (o.id === entry.id || !days.has(o.date)) return false;
      const s = spanOf(o);
      return !!s && s[0] < span[1] && span[0] < s[1];
    }) || null;
  }

  // 每份作业的权重不同：按「课程 / 作业」找这份作业上一次批改时用的权重
  function lastWeightFor(note) {
    const key = note.trim().toLowerCase();
    if (!key) return null;
    let best = null;
    for (const e of state.entries) {
      if (e.type !== 'correction' || e.direct || e.id === editingId || e.note.trim().toLowerCase() !== key) continue;
      if (!best || e.date > best.date) best = e;
    }
    return best ? best.weight : null;
  }

  function showWeightNote() {
    const el = $('#weight-note');
    el.hidden = !weightAuto;
    if (weightAuto) el.textContent = t('entry.weightReused', { note: form.elements.note.value.trim() });
  }

  function maybeReuseWeight() {
    const f = form.elements;
    if (f.type.value !== 'correction') return;
    if (f.weight.value !== '' && !weightAuto) return;
    const w = lastWeightFor(f.note.value);
    if (w !== null) {
      f.weight.value = w;
      weightAuto = true;
    } else if (weightAuto) {
      f.weight.value = '';
      weightAuto = false;
    }
    showWeightNote();
  }

  // 输入框下拉里的候选：以前填过的课程、地点，最近的在前
  function fillList(field, listId) {
    const seen = new Map();
    for (const e of sortEntries(state.entries).reverse()) {
      const n = e[field].trim();
      if (n && !seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n);
    }
    $(`#${listId}`).innerHTML = [...seen.values()].slice(0, 40).map(n => `<option value="${esc(n)}"></option>`).join('');
  }

  function openEntry({ id = null, date = null } = {}) {
    // 点的是公共假日：不打开，提示为什么（日历上点那一天、右键「添加工作」都走这里）
    if (!id && date && holidayAt(date)) { toast(offText(date)); return; }
    const e = id ? state.entries.find(x => x.id === id) : null;
    if (id && !e) return;
    editingId = e ? e.id : null;
    weightAuto = false;
    repeatPicked = false;
    const f = form.elements;
    form.reset();
    f.type.value = e ? e.type : (ui.filter || ui.lastType);   // 筛选着某一种时，新加的默认就是这一种
    f.date.value = e ? e.date : (date || ymd(defaultAddDate()));
    // 新加在周末：默认换成周末能加的那种（监考）
    if (!e && isWeekend(f.date.value) && !WEEKEND_TYPES.has(f.type.value)) f.type.value = [...WEEKEND_TYPES][0];
    f.start.value = e ? e.start : '';
    f.end.value = e ? e.end : '';
    f.hours.value = e && e.type !== 'correction' ? e.hours : '';
    corrMode = e ? (e.direct ? 'total' : 'split') : prefs.corrMode;
    f.count.value = e && e.type === 'correction' && !e.direct ? e.count : '';
    f.weight.value = e && e.type === 'correction' && !e.direct ? e.weight : '';
    f.total.value = e && e.direct ? e.count : '';
    f.note.value = e ? e.note : '';
    f.location.value = e ? e.location : '';
    f.rate.value = e && e.rate !== null ? e.rate : '';
    f.claimed.checked = !!e && isClaimed(e);
    f.star.checked = !!e && isStar(e);
    if (window.ClaimApp.leadField) window.ClaimApp.leadField(form).set(e ? e.lead : null);   // side.js 建的「开始前提醒」一格
    loadedRate = { type: f.type.value, value: f.rate.value };
    $('#repeat-field').hidden = !!e;
    $('#entry-delete').hidden = !e;
    $('#entry-error').hidden = true;
    showTimeError(false);
    fillList('note', 'note-list');
    fillList('location', 'location-list');
    refreshDialogText();
    dlg.showModal();
    document.dispatchEvent(new CustomEvent('claim:entry', { detail: { id: editingId } }));   // quick.js 据此显示「删除全部重复」
    // 默认焦点会落在右上角的关闭按钮上，按回车就把弹窗关了；改为落在工作类型上
    const checked = $('input[name="type"]:checked', form);
    if (checked) checked.focus();
  }

  function refreshDialogText() {
    $('#entry-title').textContent = t(editingId ? 'entry.edit' : 'entry.add');
    $$('[data-rep-n]', form).forEach(o => { o.textContent = t('rep.everyN', { n: Number(o.dataset.repN) }); });
    showWeightNote();
    syncForm();
  }

  // 根据工作类型切换输入项，并刷新「可申报 / 预计工资」预览
  function syncForm() {
    const f = form.elements;
    const type = f.type.value;
    const isItem = type === 'correction';
    $('[data-for="hours"]', form).hidden = isItem;
    $('[data-for="items"]', form).hidden = !isItem;
    $('[data-for="location"]', form).hidden = isItem;
    $$('.time-optional', form).forEach(el => { el.hidden = !isItem; });

    // 重复：新增 Demonstration 时必须选（「请选择」占位），其他类型默认不重复
    const must = !editingId && REPEAT_REQUIRED.has(type);
    f.repeatEvery.options[0].hidden = !must;
    if (!repeatPicked) f.repeatEvery.value = must ? '' : 'none';
    $('#repeat-required').hidden = !must;
    $('#repeat-optional').hidden = must;
    const every = f.repeatEvery.value;
    const repeating = !editingId && !!every && every !== 'none';
    $('#repeat-more').hidden = !repeating;
    if (repeating) {
      const n = Math.min(52, Math.floor(num(f.repeat.value)));
      const planned = isDate(f.date.value) && n > 0 ? repeatDates(f.date.value, every, n) : [];
      const dates = planned.filter(d => !offDay(d, type));   // 碰上公共假日（监考以外的还有周末）的那几次不加
      const skipped = planned.length - dates.length;
      $('#repeat-last').textContent = [
        dates.length ? t('rep.last', { date: F.day.format(parseYmd(dates[dates.length - 1])) }) : '',
        skipped ? t('off.skipped', { n: skipped }) : '',
      ].filter(Boolean).join(' · ');
    }

    // 日期是公共假日，或者在周末却不是监考：日期下面提示，保存不了（换了类型也马上更新）
    const off = dateBlocked();
    const dateNote = $('#date-off');
    dateNote.hidden = !off;
    dateNote.textContent = off ? offText(f.date.value, type) : '';
    if (off) f.date.setAttribute('aria-invalid', 'true'); else f.date.removeAttribute('aria-invalid');

    const def = state.settings.rates[type];
    f.rate.placeholder = t('entry.rateDefault', { v: F.money.format(def) });
    $('#rate-unit').textContent = `/ ${TYPES[type].unit}`;

    // 批改：份数 × 权重，或者直接填的 item 总数
    for (const b of $$('[data-corr-mode]', form)) b.setAttribute('aria-pressed', String(b.dataset.corrMode === corrMode));
    for (const el of $$('[data-corr]', form)) el.hidden = el.dataset.corr !== corrMode;
    const items = corrMode === 'total' ? num(f.total.value) : num(f.count.value) * num(f.weight.value);
    const qty = isItem ? items : num(f.hours.value);
    const rate = f.rate.value === '' ? def : num(f.rate.value);
    $('#item-total').textContent = fmtQty('correction', num(f.count.value) * num(f.weight.value));
    $('#entry-preview').innerHTML = qty > 0
      ? `<span>${esc(t('prev.claimable'))}<strong>${fmtQty(type, qty)}</strong></span>` +
        `<span>${esc(t('prev.pay'))}<strong>${esc(fmtMoney(qty * rate))}</strong></span>`
      : `<span>${esc(t(isItem ? 'prev.hintItems' : 'prev.hintHours'))}</span>`;
  }

  // 表单里的日期不能用：公共假日不能新加工作，周末只能加监考；也不能把已有的一条改到那一天、改成那一天不能加的类型。
  // 原来就在那一天、就是这个类型的（以前加的、同步来的）照旧能改别的内容
  function dateBlocked() {
    const { date, type } = form.elements;
    if (!offDay(date.value, type.value)) return false;
    const prev = editingId ? state.entries.find(x => x.id === editingId) : null;
    return !prev || prev.date !== date.value || prev.type !== type.value;
  }

  // 结束时间要晚于开始时间。离开起止时间框时就检查（打字打到一半不提示），不对就把结束时间框标红、下面提示一句；
  // 改对了马上收起。保存时再查一次
  function timesBad() {
    const f = form.elements;
    return isTime(f.start.value) && isTime(f.end.value) && toMin(f.end.value) <= toMin(f.start.value);
  }
  function showTimeError(on) {
    const end = form.elements.end;
    if (on) end.setAttribute('aria-invalid', 'true'); else end.removeAttribute('aria-invalid');
    $('#time-error').hidden = !on;
  }
  form.addEventListener('focusout', ev => {
    const f = form.elements;
    if (ev.target === f.start || ev.target === f.end) showTimeError(timesBad());
  });

  form.addEventListener('input', ev => {
    const f = form.elements;
    const target = ev.target;
    // 起止时间都填了就自动算时长；之后仍可手动改
    if ((target === f.start || target === f.end) && isTime(f.start.value) && isTime(f.end.value)) {
      const minutes = toMin(f.end.value) - toMin(f.start.value);
      if (minutes > 0) f.hours.value = round2(minutes / 60);
    }
    if ((target === f.start || target === f.end) && !timesBad()) showTimeError(false);
    if (target === f.weight) { weightAuto = false; showWeightNote(); }
    if (target === f.repeatEvery) repeatPicked = true;
    if (target.name === 'type' && loadedRate.value !== '') {
      if (f.type.value !== loadedRate.type && f.rate.value === loadedRate.value) f.rate.value = '';
      else if (f.type.value === loadedRate.type && f.rate.value === '') f.rate.value = loadedRate.value;
    }
    if (target === f.note || target.name === 'type') maybeReuseWeight();
    $('#entry-error').hidden = true;
    syncForm();
  });

  // 批改的两种填法之间切换；从「份数 × 权重」换成「直接填总数」时，把已经算出来的 item 数带过去
  form.addEventListener('click', ev => {
    const b = ev.target.closest('[data-corr-mode]');
    if (!b) return;
    const f = form.elements;
    const next = b.dataset.corrMode === 'total' ? 'total' : 'split';
    if (next === corrMode) return;
    if (next === 'total' && f.total.value === '') {
      const q = num(f.count.value) * num(f.weight.value);
      if (q > 0) f.total.value = round2(q);
    }
    corrMode = next;
    $('#entry-error').hidden = true;
    syncForm();
    (next === 'total' ? f.total : f.count).focus();
  });

  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const f = form.elements;
    const type = f.type.value;
    const fail = (key, vars) => { const el = $('#entry-error'); el.textContent = t(key, vars); el.hidden = false; };

    if (!TYPES[type]) return fail('err.type');
    if (!isDate(f.date.value)) return fail('err.date');
    if (dateBlocked()) { syncForm(); f.date.focus(); return undefined; }   // 提示在日期下面（syncForm 写的）
    const start = isTime(f.start.value) ? f.start.value : '';
    const end = isTime(f.end.value) ? f.end.value : '';
    // 提示就在时间那一行下面，不在表单底部重复
    if (timesBad()) { showTimeError(true); f.end.focus(); return undefined; }

    const entry = {
      id: editingId || uid(),
      date: f.date.value, type, start, end,
      hours: 0, count: 0, weight: 1,
      note: f.note.value.trim(),
      location: type === 'correction' ? '' : f.location.value.trim(),
      rate: f.rate.value === '' ? null : num(f.rate.value),
      ...(f.claimed.checked ? { claimed: true } : {}),
      ...(f.star.checked ? { star: true } : {}),      // 重复加出来的那几次也都带着星标
    };
    // 这一项自己的提前提醒（side.js 的那一格）；那一格没建出来时，改的是原来那一项就照旧保留
    const leadUI = window.ClaimApp.leadField ? window.ClaimApp.leadField(form) : null;
    const prevEntry = editingId ? state.entries.find(x => x.id === editingId) : null;
    // 打勾的那天：原来就打了勾的照旧（以前打的没有日期就还是没有），这次才打勾的记今天
    if (entry.claimed) {
      if (!prevEntry || !isClaimed(prevEntry)) entry.claimedOn = ymd(today());
      else if (prevEntry.claimedOn) entry.claimedOn = prevEntry.claimedOn;
    }
    const lead = leadUI ? leadUI.get() : (prevEntry ? prevEntry.lead : undefined);
    if (Number.isInteger(lead)) entry.lead = lead;
    if (prevEntry && prevEntry.series) entry.series = prevEntry.series;   // 改的是一次重复里的一条：还算在那一组里
    if (type === 'correction') {
      if (corrMode === 'total') {
        entry.count = round2(num(f.total.value));
        entry.weight = 1;
        entry.direct = true;
        if (!(entry.count > 0)) return fail('cor.errTotal');
      } else {
        entry.count = num(f.count.value);
        entry.weight = num(f.weight.value);
        if (!(entry.count > 0)) return fail('err.count');
        if (!(entry.weight > 0)) return fail('err.weight');
      }
      // 下次新加批改时默认用这一次的填法（只记在这台设备上）
      if (prefs.corrMode !== corrMode) { prefs.corrMode = corrMode; savePrefs(); }
    } else {
      entry.hours = round2(num(f.hours.value));
      if (!(entry.hours > 0)) return fail('err.hours');
      if (entry.hours > 24) return fail('err.hoursMax');
    }

    // 重复（只在新增时）：Demonstration 必须选；选了重复就要填再加几次
    const every = editingId ? 'none' : f.repeatEvery.value;
    if (!every) { f.repeatEvery.focus(); return fail('err.repeat'); }
    const count = every === 'none' ? 0 : Math.min(52, Math.floor(num(f.repeat.value)));
    if (every !== 'none' && count < 1) { f.repeat.focus(); return fail('err.repeatCount'); }
    // 碰上公共假日（监考以外的还有周末）的那几次跳过（不往后补），保存后提示跳过了几次
    const planned = repeatDates(entry.date, every, count);
    const more = planned.filter(d => !offDay(d, type));
    const skipped = planned.length - more.length;

    // 同一天的工作时间不能重叠（每一次重复都要检查）
    const clash = findOverlap(entry, [entry.date, ...more]);
    if (clash) {
      return fail('err.overlap', { date: F.day.format(parseYmd(clash.date)), time: timeLabel(clash), type: TYPES[clash.type].label });
    }

    let added = 0;
    if (editingId) {
      const i = state.entries.findIndex(x => x.id === editingId);
      if (i >= 0) state.entries[i] = entry; else state.entries.push(entry);
    } else {
      state.entries.push(entry);
      added = 1;
      if (more.length) entry.series = uid();          // 这一次重复加出来的几条共用一个 series，以后可以一起删
      const { claimed: _done, claimedOn: _on, ...copy } = entry;   // 重复出来的那几次还没申报，不跟着打勾
      for (const date of more) {
        state.entries.push({ ...copy, id: uid(), date });
        added++;
      }
    }
    ui.lastType = type;
    // 存的这一条被筛选藏起来了：改回显示全部，免得以为没存上
    if (ui.filter && ui.filter !== type) ui.filter = '';
    if (ui.claim !== 'all' && (ui.claim === 'done') !== isClaimed(entry)) ui.claim = 'all';
    if (ui.star && !isStar(entry)) ui.star = false;
    save();

    // 保存的日期不在当前画面里时，把日历翻过去
    if (ui.tab === 'calendar') {
      const { start: vs, end: ve } = visibleRange();
      const d = parseYmd(entry.date);
      if (d < vs || d > ve) { ui.cursor = d; ui.exact = true; }
    }
    dlg.close();
    refresh();
    toast([added > 1 ? t('toast.addedN', { n: added }) : added ? t('toast.added') : t('toast.updated'),
      skipped ? t('off.skipped', { n: skipped }) : ''].filter(Boolean).join(' · '));
  });

  async function deleteEditing() {
    if (!editingId) return;
    const ok = await ask({ title: t('del.title'), text: t('del.text'), ok: t('btn.delete'), danger: true });
    if (!ok) return;
    state.entries = state.entries.filter(e => e.id !== editingId);
    save();
    dlg.close();
    refresh();
    toast(t('toast.deleted'));
  }

  /* ================= 确认框与提示条 ================= */
  function ask({ title, text, ok, danger = false }) {
    return new Promise(resolve => {
      const d = $('#confirm-dialog');
      $('#confirm-title').textContent = title;
      $('#confirm-text').textContent = text;
      const okBtn = $('#confirm-ok');
      okBtn.textContent = ok || t('btn.ok');
      okBtn.classList.toggle('btn-danger', danger);
      okBtn.classList.toggle('btn-primary', !danger);
      d.returnValue = '';
      d.addEventListener('close', () => resolve(d.returnValue === 'ok'), { once: true });
      d.showModal();
    });
  }

  let toastTimer;
  // action：{ label, run } 时提示条里多一个按钮（例如「撤销」），停留久一点
  function toast(msg, action) {
    const el = $('#toast');
    el.textContent = msg;
    if (action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'toast-act';
      b.textContent = action.label;
      b.addEventListener('click', () => { el.classList.remove('is-on'); action.run(); });
      el.appendChild(b);
    }
    el.classList.toggle('has-act', !!action);
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), action ? 7000 : 2400);
  }

  /* ================= 页面切换与事件 ================= */
  function refresh() {
    const noRates = TYPE_KEYS.every(k => !state.settings.rates[k]);
    $('#rate-banner').hidden = !noRates || ui.tab === 'settings' || ui.tab === 'plans';
    renderReminders();
    if (ui.tab === 'calendar') renderCalendar();
    else if (ui.tab === 'stats') renderStats();
    else if (ui.tab === 'settings') renderSettings();
    // 计划页（plans.js）和侧边小窗（side.js）听这个事件自己重画
    document.dispatchEvent(new Event('claim:update'));
  }

  function setTab(tab) {
    ui.tab = tab;
    $$('.tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $$('.page').forEach(p => { p.hidden = p.id !== `page-${tab}`; });
    if (tab === 'stats') syncRangeInputs();
    refresh();
    window.scrollTo(0, 0);
  }

  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-action], [data-tab], [data-view], [data-filter], [data-claim-view], [data-star-view], [data-preset], [data-group], [data-theme-set], [data-close]');
    if (!el) return;
    const d = el.dataset;
    if (d.tab) return setTab(d.tab);
    if (d.view) return setView(d.view);
    if (d.filter !== undefined) return setFilter(d.filter);
    if (d.claimView) { ui.claim = d.claimView; return refresh(); }
    if (d.starView !== undefined) { ui.star = !ui.star; return refresh(); }
    if (d.preset) { ui.range = preset(d.preset); syncRangeInputs(); return renderStats(); }
    if (d.group) { ui.group = d.group; return renderStats(); }
    if (d.themeSet) return setTheme(d.themeSet);
    if (d.close !== undefined) return el.closest('dialog').close(d.close);

    switch (d.action) {
      case 'pick-month': return picker.hidden ? openPicker() : closePicker(true);
      case 'prev': return shift(-1);
      case 'next': return shift(1);
      case 'today': ui.cursor = today(); ui.exact = true; return renderCalendar();
      case 'add': return openEntry({ date: d.date || null });
      case 'edit': return openEntry({ id: d.id });
      case 'claim': return setClaimed([d.id], el.checked);
      case 'claim-all': return setClaimed(onlyShown(between(ui.range.from, ui.range.to)).map(e => e.id), el.checked, true);
      case 'toggle-claim': {
        const e = state.entries.find(x => x.id === d.id);
        return e ? setClaimed([e.id], !isClaimed(e)) : undefined;
      }
      // 申报清单：到申报统计页看近两个月还没申报的（类型筛选照旧）
      case 'claim-list':
        ui.range = preset('two-months');
        ui.claim = 'open';
        ui.group = 'detail';
        syncRangeInputs();
        return setTab('stats');
      case 'open-week': return openWeek(d.date);
      case 'delete-entry': return deleteEditing();
      case 'toggle-theme': return setTheme(isDark() ? 'light' : 'dark');
      case 'copy-summary': return copyText(summaryText()).then(ok => toast(t(ok ? 'toast.copied' : 'toast.copyFail')));
      case 'export-csv': return exportCsv();
      case 'export-backup': return exportBackup();
      case 'import-backup': return $('#import-file').click();
      case 'clear-data': return clearData();
      case 'rem-go': return remGo(d.rem);
      case 'rem-dismiss': return remDismiss(d.rem);
      case 'rem-reset': return remReset(d.rem);
    }
  });

  // 统计表格里的行可以用键盘打开
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const row = ev.target.closest && ev.target.closest('tr[data-action]');
    if (row && row === ev.target) { ev.preventDefault(); row.click(); }
  });

  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.classList.contains('lang-picker')) setLang(el.value);
  });

  // 点弹窗外面的遮罩关闭
  for (const d of $$('dialog')) {
    d.addEventListener('mousedown', ev => { if (ev.target === d) d.close('cancel'); });
  }

  $('#page-stats').addEventListener('input', ev => {
    if (ev.target.id !== 'range-start' && ev.target.id !== 'range-end') return;
    ui.range = { from: $('#range-start').value, to: $('#range-end').value };
    renderStats();
  });

  // 改单价：已经记下的工作锁定在改之前的单价，工资不跟着变（rate 写进记录，见 rateOf）。
  // 每次点进单价输入框后，第一下改动时锁一次，用的是点进来那一刻的单价，所以打字途中经过的中间值
  // （比如从 0 改成 15 时先出现的 1）不会被写进记录。那时单价还是 0（从没设过）的话不锁，那些记录照常用新单价
  const rateFresh = new Set();
  $('#page-settings').addEventListener('focusin', ev => {
    if (ev.target.dataset && ev.target.dataset.rate) rateFresh.add(ev.target.dataset.rate);
  });
  function lockRates(type) {
    const before = state.settings.rates[type];
    if (!(before > 0)) return;
    for (const e of state.entries) if (e.type === type && e.rate === null) e.rate = before;
  }

  $('#page-settings').addEventListener('input', ev => {
    const el = ev.target;
    if (!el.dataset.rate) return;
    if (rateFresh.delete(el.dataset.rate)) lockRates(el.dataset.rate);
    state.settings.rates[el.dataset.rate] = num(el.value);
    save();
  });

  // 提醒的开关和下拉框
  $('#page-settings').addEventListener('change', ev => {
    const el = ev.target;
    switch (el.id) {
      case 'rem-weekly': rem.weekly = el.checked; if (rem.weekly) restartWeekly(); break;
      case 'rem-weekday': rem.weekday = Number(el.value); restartWeekly(); break;
      case 'rem-monthly': rem.monthly = el.checked; break;
      case 'rem-days': rem.monthDays = Number(el.value); break;
      case 'rem-notify': return setNotify(el.checked);
      default: return;
    }
    rem = normalizeRem(rem);
    remChanged();
  });

  // 自己写提醒的标题和内容：边打字边保存，预览和顶部正在显示的提醒一起更新
  $('#page-settings').addEventListener('input', ev => {
    const el = ev.target;
    const key = el.dataset && el.dataset.remCustom;
    if (!REM_CUSTOM.includes(key)) return;
    rem.custom[key] = el.value.slice(0, REM_CUSTOM_MAX);
    saveRem();
    renderReminders();
    renderRemPreview(key.startsWith('weekly') ? 'weekly' : 'monthly');
  });

  // 同时开着几个标签页时，一个页面里改了记录、单价或计划，其他页面换上新的（不写回去，免得来回触发）
  window.addEventListener('storage', ev => {
    if (ev.key !== STORE_KEY || !ev.newValue) return;
    let next = null;
    try { next = normalize(JSON.parse(ev.newValue)); } catch { next = null; }
    if (!next) return;
    state = next;
    refresh();
  });

  // 同时开着几个标签页时，一个页面里换了语言、主题、校历开关（或者是云同步换的），其他页面也跟着换
  window.addEventListener('storage', ev => {
    if (ev.key !== PREFS_KEY) return;
    const next = loadPrefs();
    const langChanged = next.lang !== prefs.lang;
    const ucdChanged = next.ucd !== prefs.ucd;
    const tzChanged = next.tz !== prefs.tz;
    prefs = next;
    applyTheme();
    $('#ucd-toggle').checked = prefs.ucd;
    if (tzChanged) setZone();
    if (langChanged) {
      setupLocale();
      applyStatic();
      if (dlg.open) refreshDialogText();
    }
    if (langChanged || ucdChanged || tzChanged) refresh();
  });

  // 同时开着几个标签页时，一个页面里点了「知道了」或改了设置，其他页面也跟着更新
  window.addEventListener('storage', ev => {
    if (ev.key !== REM_KEY) return;
    rem = loadRem();
    renderReminders();
    if (ui.tab === 'settings') renderRemSettings();
  });
  document.addEventListener('visibilitychange', tickReminders);
  window.addEventListener('focus', tickReminders);
  setInterval(tickReminders, 5 * 60 * 1000);

  $('#import-file').addEventListener('change', ev => {
    const file = ev.target.files[0];
    ev.target.value = '';
    if (file) importBackup(file);
  });

  // 设置里的「UCD 校历」开关（ucd.js 没加载时这一行不显示）
  $('#ucd-pref').hidden = !UCD;
  $('#ucd-toggle').checked = prefs.ucd;
  $('#ucd-toggle').addEventListener('change', ev => {
    prefs.ucd = ev.target.checked;
    savePrefs();
    renderUcdUpdate();
    document.dispatchEvent(new Event('claim:view'));     // 侧边小窗里的校历跟着出现 / 消失
  });
  // 「立即更新」：取回官网日历的最新日期（联网的部分在 ucd.js 的 update()）。
  // 发布到网上时由网站代取，不用密钥；本机打开时用填的 Google 日历 API 密钥
  if (UCD) {
    const keyInput = $('#ucd-key'), updateBtn = $('#ucd-update-btn');
    keyInput.addEventListener('input', () => keyInput.classList.remove('is-missing'));
    keyInput.addEventListener('change', () => UCD.setKey(keyInput.value));
    updateBtn.addEventListener('click', async () => {
      let key = '';
      if (UCD.needsKey) {
        key = keyInput.value.trim();
        UCD.setKey(key);
        if (!key) {                     // 没填密钥：下面那行说明已经写了要什么，这里只把输入框标出来
          keyInput.classList.add('is-missing');
          keyInput.focus();
          return;
        }
      }
      updateBtn.disabled = true;
      ucdMsg = { key: 'ucd.updating' };
      renderUcdUpdate();
      try {
        await UCD.update(key);
        ucdMsg = { key: 'ucd.updateDone' };
      } catch (err) {
        const code = err && err.code;
        // 'none'：这个网站没有代取服务。不算出错，密钥那两行会显示出来，说明里写了要什么
        ucdMsg = code === 'none' ? null : { key: code === 'key' ? 'ucd.errKey' : 'ucd.errNet', error: true };
      }
      updateBtn.disabled = false;
      refresh();                        // 设置页这一块、侧边小窗跟着刷新；日历切回去时会重画
    });
    // 发布到网上的页面太久没更新时，自己悄悄更新一次（本机打开时什么也不做）
    UCD.auto().then(done => { if (done) refresh(); });
  }

  /* ================= 可以输入搜索的下拉框 ================= */
  // 长列表（语言、时区、国家 / 地区、换算货币）：原来的 <select> 藏起来，换成一个样子一样的按钮；点开（或在按钮上
  // 直接打字）弹出一个搜索框，下面是选项，输入开头的字母、中文、英文名或代码就能筛选。每个选项除了显示的文字，
  // 还可以带 data-search（英文名、代码、所在国家……）一起参与匹配。
  // <select> 仍是唯一的数据来源：选中后改它的 value、发 change 事件，其他代码照旧读它、往里填选项
  const SEL_PROTO = HTMLSelectElement.prototype;
  const SEL_VALUE = Object.getOwnPropertyDescriptor(SEL_PROTO, 'value');
  const SEL_INDEX = Object.getOwnPropertyDescriptor(SEL_PROTO, 'selectedIndex');
  // 比较时：不分大小写、忽略重音符号（é → e）和语言名里的方向隔离符
  const foldText = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ⁦-⁩]/g, '').toLowerCase();
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let pickSeq = 0;
  let openPick = null;      // 正开着的那一个（同时只开一个）

  function searchable(sel) {
    if (!sel || sel.dataset.searchable) return;
    sel.dataset.searchable = '1';
    const id = `pick-${++pickSeq}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pick-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    sel.before(btn);          // 放在 <select> 前面：外面包着 <label> 时，点标签文字会点到这个按钮
    sel.hidden = true;
    sel.tabIndex = -1;

    const labelOf = () => sel.getAttribute('aria-label')
      || (sel.getAttribute('aria-labelledby') && ($(`#${sel.getAttribute('aria-labelledby')}`) || {}).textContent)
      || ((sel.closest('label') || btn.closest('.field') || document.createElement('i')).querySelector('.field-label') || {}).textContent || '';
    function sync() {
      const opt = sel.options[SEL_INDEX.get.call(sel)];
      const text = opt ? opt.textContent : '';
      btn.textContent = text;
      btn.disabled = sel.disabled;
      const label = (labelOf() || '').trim();
      btn.setAttribute('aria-label', label ? `${label}: ${text}` : text);
    }
    // 别的代码给 <select> 设 value / selectedIndex、换选项、禁用时，按钮跟着变
    Object.defineProperty(sel, 'value', { configurable: true, get() { return SEL_VALUE.get.call(sel); }, set(v) { SEL_VALUE.set.call(sel, v); sync(); } });
    Object.defineProperty(sel, 'selectedIndex', { configurable: true, get() { return SEL_INDEX.get.call(sel); }, set(v) { SEL_INDEX.set.call(sel, v); sync(); } });
    new MutationObserver(sync).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'aria-label'] });
    sel.addEventListener('change', sync);

    // 弹出的面板：搜索框 + 选项列表。放在 body 下、固定定位，不会被卡片的 overflow 裁掉
    const pop = document.createElement('div');
    pop.className = 'pick-pop card';
    pop.hidden = true;
    pop.innerHTML = `<input class="input pick-search" type="search" autocomplete="off" spellcheck="false" role="combobox"` +
      ` aria-autocomplete="list" aria-expanded="true" aria-controls="${id}-list">` +
      `<ul class="pick-list" id="${id}-list" role="listbox"></ul>`;
    document.body.appendChild(pop);
    const input = pop.querySelector('input');
    const list = pop.querySelector('ul');
    let items = [], shown = [], active = -1;

    function collect() {
      items = [];
      for (const node of sel.children) {
        const group = node.tagName === 'OPTGROUP' ? node.label : '';
        const opts = node.tagName === 'OPTGROUP' ? [...node.children] : node.tagName === 'OPTION' ? [node] : [];
        for (const o of opts) {
          if (o.disabled || o.hidden) continue;
          items.push({ value: o.value, text: o.textContent, group, shown: foldText(o.textContent), extra: foldText(o.dataset.search || '') });
        }
      }
    }
    // 匹配：每个词都要出现。显示出来的文字里找到的排在前面，只在 data-search 里找到的排在后面；
    // 各自又按「整段开头 > 某个词的开头 > 中间任意位置」排；同样好的保持原来的顺序
    function rank(hay, term, base) {
      if (hay.startsWith(term)) return base;
      if (new RegExp(`(^|[^\\p{L}\\p{N}])${reEsc(term)}`, 'u').test(hay)) return base + 1;
      return hay.includes(term) ? base + 2 : -1;
    }
    function filter(q) {
      const terms = foldText(q).split(/\s+/).filter(Boolean);
      if (!terms.length) return items.map((it, i) => ({ it, i, score: 0 }));
      const out = [];
      items.forEach((it, i) => {
        let score = 0;
        for (const term of terms) {
          let r = rank(it.shown, term, 0);
          if (r < 0) r = rank(it.extra, term, 3);
          if (r < 0) return;
          score += r;
        }
        out.push({ it, i, score });
      });
      return out.sort((a, b) => a.score - b.score || a.i - b.i);
    }
    function renderList() {
      const q = input.value;
      shown = filter(q).map(r => r.it);
      const current = SEL_VALUE.get.call(sel);
      let lastGroup = null;
      const html = [];
      shown.forEach((it, i) => {
        if (!q.trim() && it.group && it.group !== lastGroup) {     // 没在搜的时候，照原来的分组显示组名
          html.push(`<li class="pick-group" role="presentation">${esc(it.group)}</li>`);
        }
        lastGroup = it.group;
        html.push(`<li class="pick-opt${i === active ? ' is-active' : ''}" role="option" id="${id}-o${i}" data-i="${i}"` +
          ` aria-selected="${it.value === current}">${esc(it.text)}</li>`);
      });
      list.innerHTML = html.join('') || `<li class="pick-empty" role="presentation">${esc(t('pick.none'))}</li>`;
      if (active >= 0) input.setAttribute('aria-activedescendant', `${id}-o${active}`);
      else input.removeAttribute('aria-activedescendant');
    }
    function setActive(i, scroll = true) {
      if (!shown.length) { active = -1; return; }
      active = Math.max(0, Math.min(shown.length - 1, i));
      list.querySelectorAll('.pick-opt.is-active').forEach(el => el.classList.remove('is-active'));
      const el = $(`#${id}-o${active}`, list);
      if (el) { el.classList.add('is-active'); if (scroll) el.scrollIntoView({ block: 'nearest' }); }
      input.setAttribute('aria-activedescendant', `${id}-o${active}`);
    }
    function place() {
      const r = btn.getBoundingClientRect();
      const width = Math.min(Math.max(r.width, 280), window.innerWidth - 16);
      const rtl = getComputedStyle(btn).direction === 'rtl';
      let left = rtl ? r.right - width : r.left;
      left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
      const below = window.innerHeight - r.bottom - 12, above = r.top - 12;
      const up = below < 260 && above > below;
      const maxH = Math.max(160, Math.min(400, up ? above : below));
      Object.assign(pop.style, { left: `${left}px`, width: `${width}px`, maxHeight: `${maxH}px`,
        top: up ? '' : `${r.bottom + 6}px`, bottom: up ? `${window.innerHeight - r.top + 6}px` : '' });
    }
    function open(initial = '', viaKeyboard = false) {
      if (sel.disabled) return;
      if (openPick && openPick !== api) openPick.close(false);
      openPick = api;
      collect();
      input.value = initial;
      input.placeholder = t('pick.search');
      input.setAttribute('aria-label', (labelOf() || t('pick.search')).trim());
      active = -1;
      renderList();
      const cur = shown.findIndex(it => it.value === SEL_VALUE.get.call(sel));
      pop.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      place();
      setActive(initial ? 0 : cur >= 0 ? cur : 0);
      // 手机上点开时不自动弹出键盘（先看列表，要搜再点搜索框）；用键盘打开、或在电脑上，直接可以打字
      if (viaKeyboard || window.matchMedia('(pointer: fine)').matches) input.focus();
    }
    function close(refocus) {
      if (pop.hidden) return;
      pop.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (openPick === api) openPick = null;
      if (refocus) btn.focus();
    }
    function choose(i) {
      const it = shown[i];
      if (!it) return;
      close(true);
      if (it.value !== SEL_VALUE.get.call(sel)) {
        sel.value = it.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    const api = { close, place };

    btn.addEventListener('click', () => (pop.hidden ? open('', false) : close(true)));
    btn.addEventListener('keydown', ev => {
      if (['ArrowDown', 'ArrowUp'].includes(ev.key) || (ev.altKey && ev.key === 'ArrowDown')) { ev.preventDefault(); open('', true); return; }
      // 在按钮上直接打字：打开并把这个字填进搜索框
      if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey && ev.key.trim()) { ev.preventDefault(); open(ev.key, true); }
    });
    input.addEventListener('input', () => { active = -1; renderList(); setActive(0, true); list.scrollTop = 0; });
    input.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); setActive(active + 1); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); setActive(active - 1); }
      else if (ev.key === 'PageDown') { ev.preventDefault(); setActive(active + 8); }
      else if (ev.key === 'PageUp') { ev.preventDefault(); setActive(active - 8); }
      else if (ev.key === 'Enter') { ev.preventDefault(); choose(active); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(true); }
      else if (ev.key === 'Tab') close(false);
    });
    list.addEventListener('mousedown', ev => ev.preventDefault());      // 点选项时焦点留在搜索框，不会先触发失焦
    list.addEventListener('click', ev => {
      const li = ev.target.closest('.pick-opt');
      if (li) choose(Number(li.dataset.i));
    });
    list.addEventListener('mousemove', ev => {
      const li = ev.target.closest('.pick-opt');
      if (li && Number(li.dataset.i) !== active) setActive(Number(li.dataset.i), false);
    });
    sync();
  }

  // 点在外面：收起来。页面滚动、窗口大小变了（手机弹出键盘时两样都会发生）：面板跟着按钮挪位置
  document.addEventListener('pointerdown', ev => {
    const el = ev.target instanceof Element ? ev.target : null;
    if (openPick && !(el && (el.closest('.pick-pop') || el.closest('.pick-btn[aria-expanded="true"]')))) openPick.close(false);
  }, true);
  window.addEventListener('scroll', ev => {
    if (openPick && !(ev.target instanceof Element && ev.target.closest('.pick-pop'))) openPick.place();
  }, true);
  window.addEventListener('resize', () => { if (openPick) openPick.place(); });

  /* ================= 给侧边小窗（side.js）用的接口 ================= */
  // 记录、单价、语言有变化时会发出 claim:update 事件（见 save 和 refresh）；日历换了月份 / 周时发 claim:view
  window.ClaimApp = {
    t, esc, toast, ask, uid, isDate, isTime, toMin,
    ymd, parseYmd, today, addDays, dayDiff, monthStart, monthEnd, isoWeek,
    // 现在 / 某个时刻在设置里选的时区是几点几分（默认跟随这台设备）。其他文件取「现在」一律用 now()
    now, zoned,
    TYPES, between, summarize, qtyOf, payOf, fmtQty, fmtMoney, timeLabel,
    // 日历上的复制、粘贴、拖动、快速删除（quick.js）用：读记录、整份换掉（存好并重画）、查时间重叠、
    // 打勾标为已申报、现在编辑弹窗里打开的是哪一条
    get entries() { return state.entries; },
    setEntries(list) { state.entries = list; save(); refresh(); },
    findOverlap, isClaimed, setClaimed, md, openEntry,
    // 公共假日什么都不能加，周末只能加监考：offDay(date, type) 不是 null 就不能把这种工作粘贴、挪过去；
    // offText(date, type) 是给用户看的原因；holidayAt(date) 是这一天的公共假日（什么都不能加），不是假日时为 null
    offDay, offText, holidayAt,
    // 备注里的课程代码（COURSE_RE，统一大写、去掉空格），没有时是 ''：申报建议（claimplan.js）把同一门课的 demonstration 放在一起
    courseCode: note => { const m = COURSE_RE.exec(note || ''); return m ? (m[1] + m[2]).toUpperCase() : ''; },
    // 星标（重要）：是不是加了星、那颗星的图标（side.js、plans.js、quick.js 用）
    isStar, starIcon,
    get editingId() { return editingId; },
    // 税后估算（tax.js）用：申报统计页选的这段时间 { from, to } 和工作类型筛选；雇主和税务设置（存在数据里，
    // 跟着备份和云同步）；把统计页换成某一期（filter 不是 undefined 时也换掉类型筛选），回到页面顶上
    get range() { return ui.range; },
    get filter() { return ui.filter; },
    get tax() { return state.settings.tax || null; },
    saveTax(v) { state.settings.tax = v; save(); },
    // 申报建议（claimplan.js）的学期截止月份 { autumn, spring, summer }：读出来、存下来（跟着备份和云同步）并重画
    get claimPlan() { return state.settings.claimPlan || null; },
    saveClaimPlan(v) { state.settings.claimPlan = v; save(); refresh(); },
    showRange(from, to, filter) {
      if (!isDate(from) || !isDate(to)) return;
      ui.range = { from, to };
      if (filter !== undefined) ui.filter = TYPES[filter] ? filter : '';
      syncRangeInputs();
      refresh();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    get locale() { return locale; },
    get F() { return F; },
    // 左边小窗里的 UCD 校历卡片（HTML；设置里关掉了校历时是 ''）
    ucdSide,
    // 云同步（sync.js）用：取出当前数据的副本、把合并后的数据换进来、按同样的规则整理外来的数据
    getState: () => JSON.parse(JSON.stringify(state)),
    setState(next) { state = normalize(next); save(); refresh(); },
    normalize,
    // 外观（语言、主题）和提醒也跟着同步：读出来、整理外来的、换上云端的
    getLook, applyLook,
    getRem: () => pickRem(rem), cleanRem, applyRem,
    // 货币换算（fx.js）用：读当前设置（只读）、取到汇率后重画
    get settings() { return state.settings; },
    // 计划页（plans.js）用：直接读写这份计划列表；改完调用 savePlans 存下来（换了整份列表就传进来）。
    // 计划和记录存在一起，所以也会进备份文件和云同步
    get plans() { return state.plans; },
    savePlans(list) { if (list) state.plans = list; save(); },
    PLAN_MAX,
    refresh,
  };

  /* ================= 启动 ================= */
  setupLocale();
  applyTheme();
  // 长的下拉框换成可以输入搜索的（选项稍后由 applyStatic、设置页、fx.js 填进去，按钮会跟着更新）
  $$('.lang-picker, #tz-picker, #fx-country, #fx-target').forEach(searchable);
  applyStatic();
  ui.range = preset('this-month');
  syncCurrency();
  refresh();
  tickReminders();
})();
