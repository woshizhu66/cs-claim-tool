/* 添加 / 编辑工作时的「课程」框：对照 UCD 官网的模块列表，看课程代码有没有输错。
 * · 输入框的下拉候选里加上 COMP 的全部模块（代码 + 名称），排在以前填过的课程后面；
 * · 框下面一行小字：填的代码在列表里时写出模块名称；不在列表里时提醒可能输错了，列出最像的几个，点一下就换上。
 *   只是提醒，不拦着保存：列表里没有的课程照样能存。别的科目（STAT 之类）不检查。
 * 列表由网站的 /api/modules（_worker.js）从官网代取。取回来存在这个浏览器里（localStorage，不进备份文件和云同步），
 * 一周更新一次；第一次打开添加工作的弹窗时才去取。本机直接打开 index.html（没有 /api/modules）时没有这些。
 * 文字在 modules-lang.js（mod. 开头的词条）。
 */
(() => {
  'use strict';

  const App = window.ClaimApp;
  const dlg = document.getElementById('entry-dialog');
  const form = document.getElementById('entry-form');
  const input = form && form.elements.note;
  const options = document.getElementById('note-list');
  if (!App || !dlg || !input || !options) return;

  const SUBJECT = 'COMP';
  const STORE = 'cs-claim-tool:ucd-modules';
  const MAX_AGE = 7 * 86400000;            // 一周更新一次
  const RETRY = 3600000;                   // 取不到时，过一小时再试
  const CODE_OK = /^[A-Z]{2,5}\d[0-9A-Z]{2,6}$/;
  // 备注里第一个像课程代码的词，和 app.js 的 COURSE_RE 一样（COMP10010、comp 10010、COMP-1001J 都认）
  const CODE_RE = /(?:^|[^A-Za-z0-9])([A-Za-z]{2,6})[\s-]?(\d{3,5}[A-Za-z]?)(?![A-Za-z0-9])/;

  const { t, esc } = App;

  /* ---------------- 列表：存在本机，过期了再问 /api/modules ---------------- */
  // data: { at: 官网数据的时间, got: 这台设备取回的时间（毫秒）, subject, modules: [[代码, 名称], …] }
  let data = null;
  let titles = new Map();                  // 代码 → 名称
  let busy = false, gone = false, failedAt = 0;

  function use(next) {
    data = next;
    titles = new Map(next.modules);
  }

  // 只收看起来对的数据：代码的格式对、是这个科目的、名称是一段不太长的文字
  function clean(body, subject) {
    if (!body || !Array.isArray(body.modules)) return null;
    const modules = body.modules
      .filter(m => Array.isArray(m) && typeof m[0] === 'string' && typeof m[1] === 'string' && CODE_OK.test(m[0]) && m[0].startsWith(subject))
      .slice(0, 3000)
      .map(([code, title]) => [code, title.slice(0, 120)]);
    return modules.length ? modules : null;
  }

  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    const modules = saved && saved.subject === SUBJECT && clean(saved, SUBJECT);
    if (modules && Number.isFinite(saved.got)) use({ at: String(saved.at || ''), got: saved.got, subject: SUBJECT, modules });
  } catch { /* 存的东西坏了：当作没有，下次重新取 */ }

  // 代取服务的地址：和云同步在一起（sync-config.js 里 endpoint 是 …/api/sync，这里是旁边的 …/api/modules）
  function serverUrl() {
    try {
      const sync = window.CLAIM_SYNC && typeof window.CLAIM_SYNC.endpoint === 'string' ? window.CLAIM_SYNC.endpoint : '';
      const url = new URL('modules', new URL(sync || '/api/sync', location.href));
      if (!/^https?:$/.test(url.protocol)) return '';            // 本机直接打开的 index.html
      url.searchParams.set('subject', SUBJECT);
      return url.href;
    } catch { return ''; }
  }

  async function update() {
    const now = Date.now();
    const fresh = data && now >= data.got && now - data.got < MAX_AGE;   // 设备时间往回调过的，也当作过期
    if (busy || gone || fresh || now - failedAt < RETRY) return;
    const url = serverUrl();
    if (!url) return;
    busy = true;
    try {
      const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
      // 404 / 405：这个网站没有代取服务（比如只放了静态文件），这次打开页面就不再问了
      if (res.status === 404 || res.status === 405) { gone = true; return; }
      let body = null;
      try { body = await res.json(); } catch { /* 静态网站常把不认识的地址回成首页 */ }
      const modules = res.ok && clean(body, SUBJECT);
      if (!modules) {
        if (res.ok) gone = true; else failedAt = now;
        return;
      }
      use({ at: typeof body.at === 'string' ? body.at.slice(0, 40) : '', got: now, subject: SUBJECT, modules });
      try { localStorage.setItem(STORE, JSON.stringify(data)); } catch { /* 存不了，这次打开页面照样能用 */ }
      if (dlg.open) { addOptions(); check(true); }
    } catch {
      failedAt = now;                                              // 断网之类
    } finally {
      busy = false;
    }
  }

  /* ---------------- 下拉候选 ---------------- */
  // app.js 每次打开弹窗都会重写 #note-list（以前填过的课程）；模块排在后面，重复的不加
  function addOptions() {
    if (!data || options.querySelector('option[data-ucd]')) return;
    const have = new Set([...options.options].map(o => o.value.trim().toUpperCase()));
    options.insertAdjacentHTML('beforeend', data.modules
      .filter(([code]) => !have.has(code))
      .map(([code, title]) => `<option data-ucd value="${esc(code)}">${esc(title)}</option>`)
      .join(''));
  }

  /* ---------------- 输入框下面的提示 ---------------- */
  const hint = document.createElement('div');
  hint.className = 'mod-hint';
  hint.id = 'mod-hint';
  hint.hidden = true;
  hint.setAttribute('aria-live', 'polite');
  input.closest('.field').after(hint);
  input.setAttribute('aria-describedby', 'mod-hint');

  // 两个代码差几处（增、删、改一个字符，或者相邻两个字符对调，各算一处）
  function distance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[a.length][b.length];
  }

  // 列表里和它最像的几个（最多差两处）
  function nearest(code) {
    return data.modules
      .map(([c, title]) => ({ code: c, title, d: distance(code, c) }))
      .filter(m => m.d <= 2)
      .sort((x, y) => x.d - y.d || (x.code < y.code ? -1 : 1))
      .slice(0, 3);
  }

  // 输入框里的课程代码：{ code, start, end }（start / end 是它在框里的位置，换成建议的代码时用）
  function found() {
    const m = CODE_RE.exec(input.value);
    if (!m || m[1].toUpperCase() !== SUBJECT) return null;
    const lead = /^[A-Za-z]/.test(m[0]) ? 0 : 1;                  // 前面可能多匹配了一个分隔的字符
    return { code: (m[1] + m[2]).toUpperCase(), start: m.index + lead, end: m.index + m[0].length };
  }

  let shown = null;                        // 现在显示的是什么：'ok' / 'warn' / null

  function source() {
    const day = /^\d{4}-\d{2}-\d{2}/.exec(data.at || '');
    return t('mod.src', { date: day ? day[0] : '' });
  }

  // full：离开输入框、打开弹窗时为 true，这时才说「可能输错了」；一边打字一边只在对上时写出名称，不催
  function check(full) {
    const hit = data && found();
    if (!hit) return show(null);
    const title = titles.get(hit.code);
    if (title !== undefined) {
      return show('ok', `<span class="mod-mark" aria-hidden="true">✓</span><bdi>${esc(title || hit.code)}</bdi>`);
    }
    if (!full && shown !== 'warn') return show(null);
    const near = nearest(hit.code);
    const picks = near.map(m => `<button type="button" class="mod-pick" data-code="${esc(m.code)}" title="${esc(t('mod.use', { code: m.code }))}">` +
      `<bdi class="mod-code">${esc(m.code)}</bdi> <bdi>${esc(m.title)}</bdi></button>`).join('');
    return show('warn', `<span>${esc(t('mod.unknown', { code: hit.code, subject: SUBJECT }))}</span>` +
      (picks ? ` <span>${esc(t('mod.maybe'))}</span> <span class="mod-picks">${picks}</span>` : ''));
  }

  function show(kind, html) {
    shown = kind;
    hint.hidden = !kind;
    hint.classList.toggle('warn', kind === 'warn');
    hint.innerHTML = kind ? html : '';
    if (kind) hint.title = source(); else hint.removeAttribute('title');
  }

  // 点了建议的代码：换掉框里的那个代码（备注里其他的字不动），让 app.js 也知道改了
  hint.addEventListener('click', ev => {
    const btn = ev.target instanceof Element ? ev.target.closest('.mod-pick') : null;
    const hit = btn && found();
    if (!hit) return;
    const v = input.value;
    input.value = v.slice(0, hit.start) + btn.dataset.code + v.slice(hit.end);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  });

  input.addEventListener('focus', () => { addOptions(); update(); });
  input.addEventListener('input', () => check(false));
  input.addEventListener('change', () => check(true));

  // 弹窗打开：app.js 直接填进了课程（编辑已有的记录），不会触发输入事件，这里看一遍；顺便看看列表要不要更新
  new MutationObserver(() => {
    if (!dlg.open) return;
    addOptions();
    check(true);
    update();
  }).observe(dlg, { attributes: true, attributeFilter: ['open'] });

  // 换了语言：提示跟着换
  document.addEventListener('claim:update', () => { if (dlg.open && shown) check(shown === 'warn'); });
})();
