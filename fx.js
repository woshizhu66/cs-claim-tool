/* 货币与汇率换算（设置 → 单价里的「国家 / 地区」和「换算成」）。
 * - 选国家 / 地区：单价和工资都用这个国家的货币。存进 state.settings.country（会进备份和云同步），
 *   货币符号（state.settings.currency）跟着换。
 * - 换算成：默认跟随界面语言对应国家的货币（例如简体中文 → 人民币）。按每天更新的汇率，
 *   在日历和统计的合计金额下面显示「≈ 约合金额」，只是参考，不改动任何记录。
 * 汇率从 open.er-api.com 取，取不到时改用 currency-api；结果存在本机，6 小时内不重复取。
 * 依赖 app.js 提供的 window.ClaimApp；界面文字在 fx-lang.js，样式在 fx.css。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  if (!A) return;
  const { t, esc } = A;

  const KEY = 'cs-claim-tool:fx';         // 换算成哪种货币、汇率缓存（只属于这台电脑）
  const MAX_AGE = 6 * 3600 * 1000;        // 汇率多久重新取一次
  const TIMEOUT = 10000;

  /* 国家 / 地区 → 货币（ISO 3166-1 → ISO 4217）。保加利亚 2026 年起用欧元。 */
  const CUR = {};
  ('AD:EUR AE:AED AF:AFN AG:XCD AI:XCD AL:ALL AM:AMD AO:AOA AR:ARS AS:USD AT:EUR AU:AUD AW:AWG AX:EUR AZ:AZN ' +
   'BA:BAM BB:BBD BD:BDT BE:EUR BF:XOF BG:EUR BH:BHD BI:BIF BJ:XOF BL:EUR BM:BMD BN:BND BO:BOB BQ:USD BR:BRL ' +
   'BS:BSD BT:BTN BW:BWP BY:BYN BZ:BZD CA:CAD CC:AUD CD:CDF CF:XAF CG:XAF CH:CHF CI:XOF CK:NZD CL:CLP CM:XAF ' +
   'CN:CNY CO:COP CR:CRC CU:CUP CV:CVE CW:XCG CX:AUD CY:EUR CZ:CZK DE:EUR DJ:DJF DK:DKK DM:XCD DO:DOP DZ:DZD ' +
   'EC:USD EE:EUR EG:EGP ER:ERN ES:EUR ET:ETB FI:EUR FJ:FJD FK:FKP FM:USD FO:DKK FR:EUR GA:XAF GB:GBP GD:XCD ' +
   'GE:GEL GF:EUR GG:GBP GH:GHS GI:GIP GL:DKK GM:GMD GN:GNF GP:EUR GQ:XAF GR:EUR GT:GTQ GU:USD GW:XOF GY:GYD ' +
   'HK:HKD HN:HNL HR:EUR HT:HTG HU:HUF ID:IDR IE:EUR IL:ILS IM:GBP IN:INR IQ:IQD IR:IRR IS:ISK IT:EUR JE:GBP ' +
   'JM:JMD JO:JOD JP:JPY KE:KES KG:KGS KH:KHR KI:AUD KM:KMF KN:XCD KR:KRW KW:KWD KY:KYD KZ:KZT LA:LAK LB:LBP ' +
   'LC:XCD LI:CHF LK:LKR LR:LRD LS:LSL LT:EUR LU:EUR LV:EUR LY:LYD MA:MAD MC:EUR MD:MDL ME:EUR MF:EUR MG:MGA ' +
   'MH:USD MK:MKD ML:XOF MM:MMK MN:MNT MO:MOP MP:USD MQ:EUR MR:MRU MS:XCD MT:EUR MU:MUR MV:MVR MW:MWK MX:MXN ' +
   'MY:MYR MZ:MZN NA:NAD NC:XPF NE:XOF NF:AUD NG:NGN NI:NIO NL:EUR NO:NOK NP:NPR NR:AUD NU:NZD NZ:NZD OM:OMR ' +
   'PA:USD PE:PEN PF:XPF PG:PGK PH:PHP PK:PKR PL:PLN PM:EUR PR:USD PS:ILS PT:EUR PW:USD PY:PYG QA:QAR RE:EUR ' +
   'RO:RON RS:RSD RU:RUB RW:RWF SA:SAR SB:SBD SC:SCR SD:SDG SE:SEK SG:SGD SH:SHP SI:EUR SK:EUR SL:SLE SM:EUR ' +
   'SN:XOF SO:SOS SR:SRD SS:SSP ST:STN SV:USD SX:XCG SY:SYP SZ:SZL TC:USD TD:XAF TG:XOF TH:THB TJ:TJS TL:USD ' +
   'TM:TMT TN:TND TO:TOP TR:TRY TT:TTD TV:AUD TW:TWD TZ:TZS UA:UAH UG:UGX US:USD UY:UYU UZ:UZS VA:EUR VC:XCD ' +
   'VE:VES VG:USD VI:USD VN:VND VU:VUV WF:XPF WS:WST XK:EUR YE:YER YT:EUR ZA:ZAR ZM:ZMW ZW:ZWG')
    .split(' ').forEach(p => { const [c, k] = p.split(':'); CUR[c] = k; });
  const CODES = [...new Set(Object.values(CUR))];
  const LANG_REGION = { ar: 'SA' };      // 语言设置里没写国家的，「跟随语言」时用哪国的货币

  /* 汇率来源：依次尝试，第一个取到就用 */
  const SOURCES = {
    erapi: {
      credit: 'Rates By Exchange Rate API', home: 'https://www.exchangerate-api.com',
      url: b => `https://open.er-api.com/v6/latest/${b}`,
      read(j, b) {
        if (!j || j.result !== 'success' || j.base_code !== b) return null;
        const d = new Date(Number(j.time_last_update_unix) * 1000);
        return { rates: j.rates, date: Number.isNaN(d.getTime()) ? '' : A.ymd(d) };
      },
    },
    fawaz: {
      credit: 'currency-api', home: 'https://github.com/fawazahmed0/exchange-api',
      url: b => `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${b.toLowerCase()}.json`,
      read(j, b) {
        const r = j && j[b.toLowerCase()];
        return r && typeof r === 'object' ? { rates: r, date: j.date } : null;
      },
    },
  };

  /* ================= 本机设置与汇率缓存 ================= */
  // 只留下「三个字母的代码 → 正数」，外面来的数据不直接用
  function cleanRates(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const [k, v] of Object.entries(raw)) {
      const code = String(k).toUpperCase();
      if (/^[A-Z]{3}$/.test(code) && typeof v === 'number' && Number.isFinite(v) && v > 0) out[code] = v;
    }
    return out;
  }

  function load() {
    let raw = {};
    try { raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { raw = {}; }
    const target = raw.target === 'auto' || raw.target === 'off' || CODES.includes(raw.target) ? raw.target : 'auto';
    const ok = typeof raw.base === 'string' && /^[A-Z]{3}$/.test(raw.base) && raw.rates && typeof raw.rates === 'object';
    return {
      target,
      base: ok ? raw.base : '',
      rates: ok ? cleanRates(raw.rates) : null,
      date: ok && A.isDate(raw.date) ? raw.date : '',
      at: ok && Number.isFinite(raw.at) ? raw.at : 0,
      src: ok && SOURCES[raw.src] ? raw.src : '',
    };
  }
  const fx = load();
  const saveFx = () => { try { localStorage.setItem(KEY, JSON.stringify(fx)); } catch { /* 存不了就下次再取 */ } };

  let busy = false;      // 正在取汇率
  let failed = false;    // 上次没取到

  /* ================= 货币 ================= */
  // 发工资的国家：没选过、符号还是默认的 € 时当作爱尔兰；填过别的符号就先空着，等用户选
  function payCountry() {
    const s = A.settings;
    if (s.country && CUR[s.country]) return s.country;
    return !s.currency || s.currency === '€' ? 'IE' : '';
  }
  const payCode = () => CUR[payCountry()] || '';

  const regionOf = tag => {
    try { return new Intl.Locale(tag).region || ''; }
    catch { const m = /^[a-z]{2,3}-([A-Z]{2})\b/.exec(tag); return m ? m[1] : ''; }
  };

  // 界面语言对应的国家：语言本身没带国家（例如 English）时，先看浏览器语言里同语种的国家（en-IE → 爱尔兰）
  function langRegion() {
    const code = document.documentElement.lang || 'en';           // app.js 把当前界面语言写在这里
    const info = ((window.I18N && window.I18N.languages) || []).find(l => l.code === code) || {};
    if (!code.includes('-')) {
      for (const tag of navigator.languages || [navigator.language || '']) {
        if (tag && tag.split('-')[0].toLowerCase() === code) {
          const r = regionOf(tag);
          if (CUR[r]) return r;
        }
      }
    }
    const r = regionOf(info.locale || code);
    return CUR[r] ? r : LANG_REGION[code] || '';
  }
  const autoCode = () => CUR[langRegion()] || '';
  const targetCode = () => (fx.target === 'off' ? '' : fx.target === 'auto' ? autoCode() : fx.target);

  // 存进设置的符号：€、$、¥、kr…… 太长的（例如 F CFA）就用代码
  function symbolOf(code) {
    try {
      const f = new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' });
      const sym = (f.formatToParts(1).find(p => p.type === 'currency') || {}).value || code;
      return sym.length <= 4 ? sym : code;
    } catch { return code; }
  }

  const fmts = new Map();
  function money(n, code) {
    const key = `${A.locale}|${code}|${A.settings.currency}`;
    let f = fmts.get(key);
    if (!f) {
      const make = display => new Intl.NumberFormat(A.locale, { style: 'currency', currency: code, currencyDisplay: display });
      try { f = make('narrowSymbol'); } catch { f = make('symbol'); }
      // 和工资货币的符号一样时（例如人民币和日元都是 ¥）改写代码，免得看混
      const sym = (f.formatToParts(1).find(p => p.type === 'currency') || {}).value;
      if (sym === A.settings.currency) f = make('code');
      fmts.set(key, f);
    }
    return f.format(n);
  }

  const rateBetween = (from, to) =>
    (!from || !to || from === to || fx.base !== from || !fx.rates ? 0 : fx.rates[to] || 0);

  const rateLine = (from, to, r) =>
    `1 ${from} = ${new Intl.NumberFormat(A.locale, { maximumSignificantDigits: 5 }).format(r)} ${to}`;

  // app.js 在合计金额下面调用：返回「≈ 约合金额」的 HTML，用不上换算时返回空字符串
  function note(amount) {
    const from = payCode(), to = targetCode();
    const r = rateBetween(from, to);
    if (!r) return '';
    return `<div class="fx-note" title="${esc(rateLine(from, to, r))}">≈ <bdi>${esc(money(amount * r, to))}</bdi></div>`;
  }

  /* ================= 取汇率 ================= */
  const wanted = () => { const from = payCode(), to = targetCode(); return !!(from && to && from !== to); };
  const stale = () => !fx.rates || fx.base !== payCode() || Date.now() - fx.at > MAX_AGE;

  async function update(force = false) {
    if (busy || !wanted() || (!force && !stale())) return;
    const base = payCode();
    busy = true;
    failed = false;
    renderSettings();
    let got = null;
    for (const [id, src] of Object.entries(SOURCES)) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), TIMEOUT);
      try {
        const res = await fetch(src.url(base), { signal: ctl.signal, cache: force ? 'reload' : 'default' });
        if (!res.ok) continue;
        const r = src.read(await res.json(), base);
        const rates = r ? cleanRates(r.rates) : {};
        if (Object.keys(rates).length > 10) {
          got = { base, rates, date: A.isDate(r.date) ? r.date : A.ymd(A.today()), at: Date.now(), src: id };
          break;
        }
      } catch { /* 换下一个来源 */ }
      finally { clearTimeout(timer); }
    }
    busy = false;
    if (got) { Object.assign(fx, got); saveFx(); }
    else failed = true;
    A.refresh();                                      // 合计下面的「≈」和设置里的汇率一起更新
    if (got && base !== payCode()) update();          // 取的时候国家又换了
  }

  /* ================= 设置里的两个下拉框和汇率说明 ================= */
  const namer = type => {
    try { const d = new Intl.DisplayNames([A.locale, 'en'], { type }); return c => d.of(c) || c; }
    catch { return c => c; }
  };
  // 英文名：只用来搜索（不管界面是什么语言，输入英文也能找到）
  const englishNamer = type => {
    try { const d = new Intl.DisplayNames(['en'], { type }); return c => d.of(c) || c; }
    catch { return c => c; }
  };

  let sig = '';
  function fillSelects(cs, ts) {
    const coll = new Intl.Collator(A.locale);
    const region = namer('region'), curName = namer('currency');
    const regionEn = englishNamer('region'), curNameEn = englishNamer('currency');
    const country = payCountry();
    // data-search：搜索时还能用国家代码、英文名、货币的名称（见 app.js「可以输入搜索的下拉框」）
    const opts = Object.keys(CUR).map(c => ({ c, name: region(c) })).sort((a, b) => coll.compare(a.name, b.name))
      .map(({ c, name }) => `<option value="${c}" data-search="${esc([c, regionEn(c), curName(CUR[c]), curNameEn(CUR[c])].join(' '))}">` +
        `${esc(name)} · ${CUR[c]}</option>`).join('');
    // 以前手动填过符号、还没选国家：先显示那个符号
    cs.innerHTML = (country ? '' : `<option value="">${esc(A.settings.currency || '—')}</option>`) + opts;
    cs.value = country;

    const auto = autoCode();
    // 换算货币也能按用它的国家搜（输入「美国」「Japan」找到美元、日元）
    const usedIn = {};
    for (const c of Object.keys(CUR)) (usedIn[CUR[c]] = usedIn[CUR[c]] || []).push(region(c), regionEn(c));
    const curs = CODES.map(k => ({ k, name: curName(k) })).sort((a, b) => coll.compare(a.name, b.name))
      .map(({ k, name }) => `<option value="${k}" data-search="${esc([curNameEn(k), ...(usedIn[k] || [])].join(' '))}">` +
        `${esc(name === k ? k : `${name} · ${k}`)}</option>`).join('');
    ts.innerHTML =
      `<option value="auto">${esc(t('fx.auto', { cur: auto ? `${curName(auto)} · ${auto}` : '—' }))}</option>` +
      `<option value="off">${esc(t('fx.off'))}</option>` +
      `<optgroup label="${esc(t('fx.list'))}">${curs}</optgroup>`;
    ts.value = fx.target;
    ts.disabled = !payCode();
  }

  function statusHtml() {
    const from = payCode(), to = targetCode();
    if (!from) return esc(t('fx.needCountry'));
    if (!to) return '';
    if (from === to) return esc(t('fx.same'));
    const btn = busy ? esc(t('fx.loading'))
      : `<button type="button" class="link fx-refresh" data-fx="refresh">${esc(t('fx.refresh'))}</button>`;
    const r = rateBetween(from, to);
    if (!r) return busy ? btn : `${esc(t(failed ? 'fx.failed' : 'fx.loading'))} ${btn}`;
    const src = SOURCES[fx.src];
    return `<span class="fx-rate"><bdi>${esc(rateLine(from, to, r))}</bdi></span>` +
      (fx.date ? ` · ${esc(t('fx.asOf', { date: A.F.md.format(A.parseYmd(fx.date)) }))}` : '') + ` · ${btn}` +
      (failed ? `<span class="fx-line">${esc(t('fx.failed'))}</span>` : '') +
      `<span class="fx-line">${esc(t('fx.note', { cur: from }))}` +
      (src ? ` <a class="fx-src" href="${src.home}" target="_blank" rel="noopener noreferrer">${esc(src.credit)}</a>` : '') +
      `</span>`;
  }

  function renderSettings() {
    const cs = document.getElementById('fx-country');
    const ts = document.getElementById('fx-target');
    const st = document.getElementById('fx-status');
    if (!cs || !ts || !st) return;
    // 语言、国家、换算目标没变时不重填下拉框（打字改单价时也会触发）
    const key = [document.documentElement.lang, A.locale, A.settings.country, A.settings.currency, fx.target].join('|');
    if (key !== sig) { sig = key; fillSelects(cs, ts); }
    const html = statusHtml();
    if (st.innerHTML !== html) st.innerHTML = html;
    st.hidden = !html;
  }

  function setCountry(c) {
    if (!CUR[c]) return;
    const next = A.getState();
    next.settings.country = c;
    next.settings.currency = symbolOf(CUR[c]);
    failed = false;
    A.setState(next);                                 // 保存并重画（也会进备份和云同步）
    update();
  }

  document.addEventListener('change', ev => {
    if (ev.target.id === 'fx-country') setCountry(ev.target.value);
    else if (ev.target.id === 'fx-target') {
      fx.target = ev.target.value;
      failed = false;
      saveFx();
      A.refresh();
      update();
    }
  });
  document.addEventListener('click', ev => {
    if (ev.target.closest('[data-fx="refresh"]')) update(true);
  });
  // 记录、单价、语言有变化时 app.js 会发 claim:update
  document.addEventListener('claim:update', renderSettings);
  // 别的标签页改了换算目标或取到了新汇率
  window.addEventListener('storage', ev => {
    if (ev.key !== KEY) return;
    Object.assign(fx, load());
    A.refresh();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });

  window.ClaimFx = { note };
  A.refresh();      // app.js 第一次画的时候还没有 ClaimFx，补画一次合计下面的换算
  update();
})();
