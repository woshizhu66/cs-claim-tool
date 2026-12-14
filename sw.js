/* 后台脚本（Service Worker）：只管推送提醒，不缓存网页、不拦截请求。
 * 页面关着、手机锁屏时，到了提醒时刻服务器发来一条推送（内容是 { ref, at, n }，n 是加密的说明，见 push-core.js）。
 * 浏览器把这个脚本叫醒几秒钟：它用这台设备上的同步密钥解开 n，显示「组会 · 14:00 · 1 小时后」这样的通知，不用联网。
 * 没有 n（旧版页面交的时刻表）或者解不开时，取回、解开云端数据，按 ref 找是哪件事；
 * 还找不到（比如这件事刚被删掉）时显示一句通用的提醒，并把原因记下来，页面下次打开时报给服务器（查问题用）。
 * 点通知就打开（或切回）这个网站。
 * 页面开着、就在眼前时不显示（那时页面自己弹提示窗口），只有 Safari 例外：它要求每条推送都显示通知。
 * 共用的部分在 push-core.js；开关、登记在 push.js。
 */
importScripts('push-core.js');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => event.waitUntil(showAlert(event)));

// Safari（iPhone、iPad、Mac）：每条推送都必须显示通知，不然会被取消推送
const UA = (self.navigator && self.navigator.userAgent) || '';
const APPLE = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && /AppleWebKit/.test(UA) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(UA));

// 出错的原因写短一点：DOMException 看名字（OperationError、DataCloneError…），普通的 Error 看内容
const errText = err => String((err && (err.name && err.name !== 'Error' ? err.name : err.message)) || err).slice(0, 40);

// 这条推送是哪件事 → { note: { title, body, tag } }，找不到时 → { why: '原因' }
async function findNote(data, meta) {
  if (!data.ref) return { why: 'no ref' };
  const now = Date.now();
  let keys;
  try { keys = await PushCore.getKeys(); } catch (err) { return { why: `keys ${errText(err)}` }; }
  if (!keys) return { why: 'no keys' };
  let why = '';
  if (data.n) {
    try {
      const a = await PushCore.openNote(keys, data.ref, data.n);
      return { note: PushCore.describe(a, { tz: meta.tz || '', lang: meta.lang || 'en', now }) };
    } catch (err) { why = `note ${errText(err)}`; }
  }
  try {
    const doc = await PushCore.loadVault(meta.syncBase || '/api/sync', keys);
    const lang = (doc.look && doc.look.lang) || meta.lang || 'en';
    const list = await PushCore.alertsFrom(doc, keys, { tz: meta.tz || '', from: now - 6 * 3600000, to: now + 6 * 3600000, withText: true, lang, now });
    const hit = list.find(a => a.ref === data.ref);
    if (hit) return { note: { title: hit.title, body: hit.body, tag: hit.tag } };
    return { why: why || (data.n ? 'no match' : 'no note, no match') };
  } catch (err) { return { why: why || `vault ${errText(err)}` }; }
}

async function showAlert(event) {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  // 这个网站正开着、就在眼前（标签页在前台、窗口有焦点）：页面自己弹提示窗口（带提示音），不再叠一条系统通知
  if (!APPLE) {
    try {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (wins.some(c => c.focused && c.visibilityState === 'visible')) return undefined;
    } catch { /* 查不到就照常显示 */ }
  }
  let meta = {};
  try { meta = await PushCore.getMeta(); } catch { meta = {}; }
  const { note, why } = await findNote(data, meta);
  const common = { icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', requireInteraction: true, data: { url: './' } };
  if (note) return self.registration.showNotification(note.title, { ...common, body: note.body, tag: note.tag });
  return Promise.all([
    self.registration.showNotification(meta.generic || 'Starting soon', { ...common, tag: 'cs-claim-tool:push' }),
    PushCore.setMeta({ miss: { t: Date.now(), why } }).catch(() => {}),
  ]);
}

// 点通知：切回已经开着的页面，没有就打开一个
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  })());
});

// 测试用：页面发来 { test: 'alerts', data: { ref, at, n } }（或只有 ref）时，照收到推送一样算一遍，
// 把要显示的内容回给页面（不弹通知）
self.addEventListener('message', event => {
  if (!event.data || event.data.test !== 'alerts') return;
  event.waitUntil((async () => {
    let reply;
    try {
      const meta = await PushCore.getMeta();
      reply = { ok: true, ...(await findNote(event.data.data || { ref: event.data.ref }, meta)) };
    } catch (err) { reply = { ok: false, error: String(err) }; }
    event.source.postMessage({ test: 'alerts', reply });
  })());
});
