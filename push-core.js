/* 推送提醒的共用部分：网页（push.js）和后台脚本（sw.js）都用。
 * - 读 IndexedDB 里同步用的密钥（sync.js 存的 'current'：编号、加密密钥、签名密钥，都不可导出），
 *   以及推送自己的设置 'push'（这台设备开没开、时区、语言等，后台脚本读不到 localStorage，所以存这里）；
 * - 给推送接口的请求签名（和同步一样用签名密钥，签的内容是「POST + push/动作 + 编号 + 请求体」）；
 * - 取回、解开云端那份同步数据（和 sync.js 同样的做法）；
 * - 从数据里算出接下来要提醒的时刻（开始时间减去「开始前提醒」），每个时刻配一个编号 ref：
 *   ref 用签名密钥算，服务器只看得到一串编号，看不出是哪件事；
 * - 每个时刻再带一段加密的说明（名称、时间、备注），服务器原样放进推送里发来，后台脚本不用联网就能写出通知。
 * 没有依赖，网页里是 window.PushCore，后台脚本里是 self.PushCore。
 */
(root => {
  'use strict';

  const DB_NAME = 'cs-claim-tool-sync';
  // 「开始前提醒」：分钟数，0 = 不提醒，最多 30 天；和 side.js 的规则一样（旧数据里不认得的值按 60 算）
  const LEAD_DEFAULT = 60;
  const LEAD_MAX = 30 * 1440;
  const cleanLead = v => (Number.isInteger(v) && v >= 0 && v <= LEAD_MAX ? v : LEAD_DEFAULT);
  const TYPE_LABEL = { invigilation: 'Invigilation', demonstration: 'Demonstration', correction: 'Correction' };   // 和 app.js 一样
  const utf8 = new TextEncoder();

  const b64u = bytes => {
    let s = '';
    for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const fromB64u = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const fromB64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

  /* ---------- IndexedDB（和 sync.js 同一个库、同一个表） ---------- */
  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('keys');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function getRec(name) {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const req = db.transaction('keys').objectStore('keys').get(name);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } finally { db.close(); }
  }
  async function setRec(name, value) {
    const db = await openDb();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction('keys', 'readwrite');
        tx.objectStore('keys').put(value, name);
        tx.oncomplete = () => resolve();
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  }
  const getKeys = async () => {
    const k = await getRec('current');
    return k && k.id && k.dataKey && k.authKey ? k : null;
  };
  const getMeta = async () => (await getRec('push')) || {};
  const setMeta = async patch => setRec('push', { ...(await getMeta()), ...patch });

  /* ---------- 服务器 ---------- */
  const sign = async (k, message) => b64u(await crypto.subtle.sign('HMAC', k.authKey, utf8.encode(message)));

  // keepalive：页面正被切走（手机回到主屏幕）时也让这个请求发完
  async function pushCall(base, k, action, data, { keepalive = false } = {}) {
    const body = JSON.stringify(data || {});
    const res = await fetch(`${base}/v/${k.id}/${action}`, {
      method: 'POST', cache: 'no-store', keepalive: keepalive && body.length < 60000,
      headers: { Authorization: `Sync ${await sign(k, `POST\npush/${action}\n${k.id}\n${body}`)}`, 'Content-Type': 'application/json' },
      body,
    });
    let out = null;
    try { out = await res.json(); } catch { out = null; }
    return { status: res.status, data: out && typeof out === 'object' ? out : {} };
  }

  // 取回、解开云端那份同步数据（密文 = 12 字节随机数 + AES-GCM，编号参与校验，见 sync.js）
  async function loadVault(syncBase, k) {
    const res = await fetch(`${syncBase}/v/${k.id}`, { cache: 'no-store', headers: { Authorization: `Sync ${await sign(k, `GET\n${k.id}\n`)}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { c } = await res.json();
    const raw = fromB64(c);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12), additionalData: utf8.encode(k.id) }, k.dataKey, raw.subarray(12));
    return JSON.parse(new TextDecoder().decode(pt));
  }

  /* ---------- 推送里带的加密说明 ---------- */
  // 手机锁屏前刚加的事，云端那份同步数据可能还没传上去（手机很快就把后台的页面停住），后台脚本去取也找不到。
  // 所以交时刻表时每个时刻附一段说明，到点时服务器原样放进推送里。说明用同步的加密密钥加密（服务器没有这把钥匙，
  // 它存的签名密钥解不开）；附加数据写明用途和 ref：拿不去冒充同步数据，也没法和别的时刻对调。
  // 推送最多约 4 KB，名称、备注截短（按字符截，不会把一个字截成两半）
  const cut = (s, n) => Array.from(String(s || '')).slice(0, n).join('');
  const noteAd = (k, ref) => utf8.encode(`${k.id}\npush-note\n${ref}`);
  async function sealNote(k, a) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = JSON.stringify({ i: cut(a.id, 40), t: cut(a.title, 100), x: cut(a.text, 200), s: a.start, e: a.endAt || 0 });
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: noteAd(k, a.ref) }, k.dataKey, utf8.encode(plain)));
    const out = new Uint8Array(12 + ct.length);
    out.set(iv);
    out.set(ct, 12);
    return b64u(out);
  }
  // 解开 → { id, title, text, start, endAt }，可以直接交给 describe()
  async function openNote(k, ref, n) {
    const raw = fromB64u(n);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12), additionalData: noteAd(k, ref) }, k.dataKey, raw.subarray(12));
    const o = JSON.parse(new TextDecoder().decode(pt));
    if (!o || !Number.isFinite(o.s)) throw new Error('bad note');
    return { id: String(o.i || ''), title: String(o.t || ''), text: String(o.x || ''), start: o.s, endAt: Number.isFinite(o.e) ? o.e : 0 };
  }

  /* ---------- 时间 ---------- */
  // 「某个时区里的某天几点」是哪个时刻（毫秒）。tz 为空表示这台设备的时区
  function zonedToUtc(date, time, tz) {
    const [y, mo, d] = date.split('-').map(Number);
    const [h, mi] = time.split(':').map(Number);
    if (!tz) return new Date(y, mo - 1, d, h, mi).getTime();
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    const offset = at => {
      const p = Object.fromEntries(fmt.formatToParts(at).map(x => [x.type, x.value]));
      return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(at / 60000) * 60000;
    };
    const guess = Date.UTC(y, mo - 1, d, h, mi);
    const first = guess - offset(guess);
    return guess - offset(first);           // 再算一次，跨过夏令时切换也对
  }
  const addDays = (date, n) => {
    const [y, mo, d] = date.split('-').map(Number);
    const x = new Date(Date.UTC(y, mo - 1, d + n));
    return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-${String(x.getUTCDate()).padStart(2, '0')}`;
  };
  const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const isTime = v => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v);

  /* ---------- 接下来要提醒的时刻 ---------- */
  // doc：{ entries, notes, alert }（同步数据的样子）。返回 [{ at, ref, start, id, … }]，at 在 [from, to] 之间。
  // withText 为 true 时（后台脚本显示通知用）再带上标题、正文
  async function alertsFrom(doc, k, { tz = '', from, to, withText = false, lang = 'en', now = Date.now() } = {}) {
    if (!doc) return [];
    // 每一项自己设了提前多久（lead，分钟，0 = 不提醒）就按它的，没设的按设置里的（doc.alert.lead）
    const base = cleanLead(doc.alert && doc.alert.lead);
    const own = v => (Number.isInteger(v) && v >= 0 && v <= LEAD_MAX ? v : null);
    const leadOf = item => { const v = own(item.lead); return v === null ? base : v; };
    const out = [];
    const star = item => (item.star === true ? '★ ' : '');   // 加了星标的重要事情：通知标题前一颗星
    const push = async (kind, id, date, time, lead, extra) => {
      if (!lead) return;
      const start = zonedToUtc(date, time, tz);
      const at = start - lead * 60000;
      if (at < from || at > to) return;
      const ref = (await sign(k, `alert|${kind}|${id}|${date} ${time}`)).slice(0, 22);
      out.push({ at, ref, start, kind, id, ...extra });
    };
    for (const e of Array.isArray(doc.entries) ? doc.entries : []) {
      if (!e || !isDate(e.date) || !isTime(e.start)) continue;
      await push('w', e.id, e.date, e.start, leadOf(e), { title: star(e) + (e.note || TYPE_LABEL[e.type] || ''), endAt: isTime(e.end) ? zonedToUtc(e.date, e.end, tz) : 0, text: e.location || '' });
    }
    // 通知：没有时间的不提醒；每周重复的从第一次起每 7 天一次。
    // 提醒的时刻在 [from, to] 里的，事情本身最晚在 to 之后再过「用到的最长提前时间」：日期要看到那么远
    const notes = (Array.isArray(doc.notes) ? doc.notes : []).filter(n => n && isDate(n.date) && isTime(n.time));
    const longest = Math.max(base, ...notes.map(leadOf));
    const lastDay = new Date(to + longest * 60000 + 86400000).toISOString().slice(0, 10);
    const firstDay = new Date(from - 2 * 86400000).toISOString().slice(0, 10);
    for (const n of notes) {
      const lead = leadOf(n);
      if (!lead) continue;
      let date = n.date;
      if (n.weekly && date < firstDay) {
        const days = Math.floor((Date.parse(firstDay) - Date.parse(date)) / 86400000);
        date = addDays(date, Math.floor(days / 7) * 7);
      }
      for (let i = 0; i < 60 && date <= lastDay; i++) {
        await push('n', n.id, date, n.time, lead, { title: star(n) + (n.title || ''), endAt: 0, text: n.text || '' });
        if (!n.weekly) break;
        date = addDays(date, 7);
      }
    }
    if (withText) for (const a of out) Object.assign(a, describe(a, { tz, lang, now }));
    return out.sort((a, b) => a.at - b.at);
  }

  // 通知里怎么写：标题是事情的名称，正文是「14:00–16:00 · 1 小时后」，再加一行备注 / 地点。
  // a：alertsFrom() 的一项，或者 openNote() 解出来的说明
  function describe(a, { tz = '', lang = 'en', now = Date.now() } = {}) {
    const opts = { hour: '2-digit', minute: '2-digit', ...(tz ? { timeZone: tz } : {}) };
    let time = '';
    let soon = '';
    try {
      const f = new Intl.DateTimeFormat(lang, opts);
      time = f.format(a.start);
      if (a.endAt) time += `–${f.format(a.endAt)}`;
      const min = Math.round((a.start - now) / 60000);
      const rel = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
      soon = Math.abs(min) < 120 && min % 60 ? rel.format(min, 'minute') : rel.format(Math.round(min / 60), 'hour');
    } catch { /* 很旧的浏览器：只写名称 */ }
    return {
      title: a.title || time,
      body: [[time, soon].filter(Boolean).join(' · '), a.text].filter(Boolean).join('\n'),
      tag: `cs-claim-tool:alert:${a.id}`,
    };
  }

  root.PushCore = { b64u, fromB64u, getKeys, getMeta, setMeta, pushCall, loadVault, sealNote, openNote, alertsFrom, describe, zonedToUtc, cleanLead };
})(typeof self !== 'undefined' ? self : window);
