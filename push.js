/* 推送提醒：页面关着、手机锁屏时也按「开始前提醒」的时间收到通知（Web Push）。
 * - 设置里「开始前提醒」下面一行开关：「推送提醒（这台设备）」，每台设备自己开关，默认关。
 *   打开时：检查浏览器支不支持（iPhone / iPad 要先「添加到主屏幕」）、云同步开没开、通知许不许，
 *   然后装上后台脚本（sw.js）、向浏览器要推送地址、登记到服务器（_worker.js 的 /api/push）。
 *   关上时：向服务器取消登记、退订浏览器的推送。
 * - 时刻表：任何开着云同步的设备，只要这份数据下有设备开了推送，日程变了就把「接下来 14 天要提醒的时刻 + 编号
 *   + 加密的说明」交给服务器（服务器只看得到时刻，说明它解不开），所以在电脑上加的事，手机照样按时收到。
 * - 手机的后台脚本显示不出是哪件事时会记下原因，这里下次打开页面时报给服务器，记进推送记录（查问题用）。
 * - 平时什么都不运行：手机上只在推送到达时由系统叫醒 sw.js 几秒钟。
 * 依赖 app.js 的 window.ClaimApp、side.js 的 A.sideNotices、push-core.js 的 window.PushCore；文字在 side-lang.js（side.push*）。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  const P = window.PushCore;
  const leadSel = document.getElementById('alert-lead');
  if (!A || !P || !A.sideNotices || !leadSel || !window.indexedDB || !window.crypto || !crypto.subtle) return;

  const { t, esc } = A;
  const SYNC_KEY = 'cs-claim-tool:sync';      // 只读：云同步开没开、哪份数据
  const PREFS_KEY = 'cs-claim-tool:prefs';    // 只读：时区（tz）
  const STATE_KEY = 'cs-claim-tool:push';     // 这台设备上记的：这份数据下有几台设备开了推送、上次交的时刻表
  const HORIZON = 14 * 86400000;              // 时刻表交多远
  const CHECK_MS = 6 * 3600000;               // 多久问一次服务器「有几台设备开了推送」
  const NOTE_BUDGET = 34000;                  // 一次交的说明最多这么长（字符）：整个请求要在 64 KB 以内，太多时远处的时刻不带说明

  let syncBase;
  try { syncBase = new URL((window.CLAIM_SYNC && window.CLAIM_SYNC.endpoint) || '/api/sync', location.href).href.replace(/\/+$/, ''); } catch { return; }
  if (!/^https?:/.test(syncBase)) return;     // 直接双击打开的本地文件：没有服务
  const pushBase = syncBase.replace(/\/sync$/, '/push');

  const supported = window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const isApple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  const readJson = key => { try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
  const syncOn = () => { const s = readJson(SYNC_KEY); return s.on === true ? s.id : ''; };
  const zone = () => { const p = readJson(PREFS_KEY); return typeof p.tz === 'string' ? p.tz : ''; };
  const loadState = () => readJson(STATE_KEY);
  const saveState = st => { try { localStorage.setItem(STATE_KEY, JSON.stringify(st)); } catch { /* 忽略 */ } };

  /* ================= 设置里的开关 ================= */
  const row = document.createElement('div');
  row.className = 'pref-row rem-row';
  row.innerHTML = '<div class="rem-info"><span class="pref-label" id="push-on-label"></span>' +
    '<span class="rem-desc" id="push-desc"></span><span class="rem-desc push-msg" id="push-msg" role="status" hidden></span></div>' +
    '<label class="switch"><input type="checkbox" role="switch" id="push-on" aria-labelledby="push-on-label">' +
    '<span class="switch-track" aria-hidden="true"></span></label>';
  leadSel.closest('.pref-row').insertAdjacentElement('afterend', row);
  const sw = row.querySelector('#push-on');
  const msg = row.querySelector('#push-msg');

  let enabled = false;   // 这台设备开着推送
  let announced = null;  // 上次告诉别的模块的「开没开」
  A.pushOn = () => enabled;
  let busy = false;
  let msgKey = '';
  let lang = '';

  function render() {
    if (lang !== document.documentElement.lang) {
      lang = document.documentElement.lang;
      row.querySelector('#push-on-label').textContent = t('side.pushLabel');
      row.querySelector('#push-desc').textContent = t('side.pushDesc');
    }
    sw.checked = enabled;
    sw.disabled = busy;
    // 推送开没开，「提醒声音」（sound.js）要知道：没开推送时页面不出声
    if (announced !== enabled) { announced = enabled; document.dispatchEvent(new Event('claim:push')); }
    msg.hidden = !msgKey;
    msg.textContent = msgKey ? t(msgKey) : '';
  }
  const say = key => { msgKey = key; render(); };

  /* ================= 打开 / 关上 ================= */
  async function subscribe(keys, { quiet = false } = {}) {
    const reg = await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    const { key } = await (await fetch(pushBase, { cache: 'no-store' })).json();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: P.fromB64u(key) });
    const j = sub.toJSON();
    const res = await P.pushCall(pushBase, keys, 'sub', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (res.status !== 200) throw new Error(`sub ${res.status}`);
    await P.setMeta({ enabled: true, vault: keys.id, endpoint: j.endpoint, tz: zone(), lang: document.documentElement.lang, generic: t('side.pushGeneric'), syncBase });
    saveState({ ...loadState(), vault: keys.id, subs: res.data.subs, checked: Date.now(), hash: '' });
    await upload(true);
    if (!quiet) A.toast(t('side.pushOn'));
  }

  async function turnOn() {
    msgKey = '';
    if (!supported) return say(isApple && !installed() ? 'side.pushInstall' : 'side.pushUnsupported');
    if (isApple && !installed()) return say('side.pushInstall');
    const vault = syncOn();
    if (!vault) return say('side.pushNeedSync');
    // 浏览器只在点按的那一刻才肯问「允许通知吗」：iPhone 上点按和这一步之间只要先等了别的（例如读一下本机数据库），
    // 就不弹窗、直接当没允许。所以这一步必须是开关的 change 里第一个要等的东西，前面只能有不用等的检查
    const perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (perm !== 'granted') return say('side.pushDenied');
    const keys = await P.getKeys();
    if (!keys || keys.id !== vault) return say('side.pushNeedSync');
    await subscribe(keys);
    enabled = true;
    return undefined;
  }

  async function turnOff() {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg && await reg.pushManager.getSubscription();
      const keys = await P.getKeys();
      if (sub && keys) await P.pushCall(pushBase, keys, 'unsub', { endpoint: sub.endpoint }).catch(() => null);
      if (sub) await sub.unsubscribe();
    } catch { /* 下面照样记成关了 */ }
    await P.setMeta({ enabled: false });
    enabled = false;
    A.toast(t('side.pushOff'));
  }

  sw.addEventListener('change', async () => {
    if (busy) return;
    const want = sw.checked;    // 先记下来：下面 render() 会把开关摆回现在的状态
    busy = true;
    msgKey = '';
    render();
    try {
      if (want) await turnOn();
      else await turnOff();
    } catch (err) {
      console.warn('[push]', err);
      enabled = false;
      msgKey = 'side.pushFail';
    }
    busy = false;
    render();
  });

  /* ================= 时刻表 ================= */
  // 用这台设备上的数据算（和后台脚本用的同一套算法），所以和云端那份一致（同步完以后）
  const currentDoc = () => ({ entries: A.getState().entries, notes: A.sideNotices.get(), alert: A.sideNotices.getAlert() });

  async function upload(force = false, keepalive = false) {
    const vault = syncOn();
    if (!vault) return;
    const keys = await P.getKeys();
    if (!keys || keys.id !== vault) return;
    let st = loadState();
    if (st.vault !== vault) st = { vault };
    const now = Date.now();
    if (force || typeof st.subs !== 'number' || now - (st.checked || 0) > CHECK_MS) {
      const res = await P.pushCall(pushBase, keys, 'info', {}, { keepalive });
      if (res.status !== 200) return;
      st.subs = res.data.subs || 0;
      st.checked = now;
    }
    if (!st.subs) { saveState(st); return; }
    const list = await P.alertsFrom(currentDoc(), keys, { tz: zone(), from: now, to: now + HORIZON });
    // 说明每次加密都不一样，所以「变没变」按加密前的内容算（存的是摘要，不存内容）
    const plain = JSON.stringify(list.map(a => [a.at, a.ref, a.id, a.title, a.text, a.start, a.endAt]));
    const hash = P.b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(plain)));
    // 内容没变、时刻表也还够远：不用再交
    if (!force && hash === st.hash && (st.until || 0) - now > HORIZON / 2) { saveState(st); return; }
    const items = [];
    let size = 0;
    for (const a of list) {
      const it = { at: a.at, ref: a.ref };
      if (size < NOTE_BUDGET) { it.n = await P.sealNote(keys, a); size += it.n.length; }
      items.push(it);
    }
    const res = await P.pushCall(pushBase, keys, 'due', { items }, { keepalive });
    if (res.status !== 200) return;
    st.subs = res.data.subs || 0;
    st.hash = hash;
    st.until = now + HORIZON;
    saveState(st);
  }

  // 改了日程、提醒设置、时区，或者换了同步码：过一会儿再交（连着改几下只交一次）
  let timer = 0;
  const run = keepalive => { clearTimeout(timer); timer = 0; refresh(keepalive).catch(err => console.warn('[push]', err)); };
  const soon = (ms = 1000) => { clearTimeout(timer); timer = setTimeout(() => run(false), ms); };
  // 页面被切走（手机回到主屏幕、锁屏、关掉）：还没交的马上交。手机很快会把后台的页面停住，
  // 等不到上面那一秒，刚加的事就收不到推送
  const flush = () => { if (timer) run(true); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);

  async function refresh(keepalive = false) {
    const meta = await P.getMeta();
    const vault = syncOn();
    // 这台设备开着推送，但同步码换了（或者刚停了同步）：跟着换，或者关掉。
    // 停了同步时把浏览器的推送订阅也退掉：服务器再往这里推就会收到「已失效」，自己删掉登记
    if (meta.enabled && supported) {
      if (!vault) {
        enabled = false;
        await P.setMeta({ enabled: false });
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          const sub = reg && await reg.pushManager.getSubscription();
          if (sub) await sub.unsubscribe();
        } catch { /* 忽略 */ }
      } else if (meta.vault !== vault && Notification.permission === 'granted') {
        const keys = await P.getKeys();
        if (keys && keys.id === vault) await subscribe(keys, { quiet: true });
      } else if (meta.tz !== zone() || meta.lang !== document.documentElement.lang) {
        await P.setMeta({ tz: zone(), lang: document.documentElement.lang, generic: t('side.pushGeneric') });
      }
    }
    await report(vault).catch(() => {});   // 报不上下次再报，不耽误交时刻表
    await upload(false, keepalive);
    render();
  }

  // 后台脚本上次没显示出是哪件事（sw.js 记在 'push' 设置的 miss 里）：报给服务器，报上了就清掉
  async function report(vault) {
    const { miss } = await P.getMeta();
    if (!miss || !vault) return;
    const keys = await P.getKeys();
    if (!keys || keys.id !== vault) return;
    const res = await P.pushCall(pushBase, keys, 'info', { miss }).catch(() => null);
    if (res && res.status === 200) await P.setMeta({ miss: null });
  }

  document.addEventListener('claim:update', () => { render(); soon(); });
  document.addEventListener('claim:prefs', () => soon());
  document.addEventListener('claim:sync', () => soon(1500));   // 开了 / 停了同步、换了同步码（sync.js）
  window.addEventListener('storage', ev => { if ([SYNC_KEY, PREFS_KEY].includes(ev.key)) soon(1000); });
  setInterval(() => soon(0), 3600000);       // 每小时看一眼：时刻表往后续上

  /* ================= 启动 ================= */
  (async () => {
    try {
      const meta = await P.getMeta();
      enabled = !!(meta.enabled && supported && Notification.permission === 'granted');
      if (meta.enabled && !enabled) await P.setMeta({ enabled: false });   // 通知权限被收回了
    } catch { enabled = false; }
    render();
    soon(3000);
  })();
})();
