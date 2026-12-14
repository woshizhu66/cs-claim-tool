/* 后台脚本（Service Worker）：只管推送提醒，不缓存网页、不拦截请求。
 * 页面关着、手机锁屏时，到了提醒时刻服务器发来一条推送（内容只有 { ref, at }）。浏览器把这个脚本叫醒几秒钟：
 * 它用这台设备上的同步密钥取回、解开云端数据，按 ref 找到是哪件事，显示「组会 · 14:00 · 1 小时后」这样的通知；
 * 找不到（比如这件事刚被删掉）时显示一句通用的提醒。点通知就打开（或切回）这个网站。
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
  let note = null;
  try {
    const keys = await PushCore.getKeys();
    if (keys && data.ref) {
      const doc = await PushCore.loadVault(meta.syncBase || '/api/sync', keys);
      const now = Date.now();
      const lang = (doc.look && doc.look.lang) || meta.lang || 'en';
      const list = await PushCore.alertsFrom(doc, keys, { tz: meta.tz || '', from: now - 6 * 3600000, to: now + 6 * 3600000, withText: true, lang, now });
      note = list.find(a => a.ref === data.ref) || null;
    }
  } catch { note = null; }
  const common = { icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', requireInteraction: true, data: { url: './' } };
  if (note) return self.registration.showNotification(note.title, { ...common, body: note.body, tag: note.tag });
  return self.registration.showNotification(meta.generic || 'Starting soon', { ...common, tag: 'cs-claim-tool:push' });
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

// 测试用：页面发来 { test: 'alerts', ref } 时，照收到推送一样算一遍，把要显示的内容回给页面（不弹通知）
self.addEventListener('message', event => {
  if (!event.data || event.data.test !== 'alerts') return;
  event.waitUntil((async () => {
    let reply;
    try {
      const meta = await PushCore.getMeta();
      const keys = await PushCore.getKeys();
      const doc = await PushCore.loadVault(meta.syncBase || '/api/sync', keys);
      const now = Date.now();
      const list = await PushCore.alertsFrom(doc, keys, { tz: meta.tz || '', from: now - 6 * 3600000, to: now + 6 * 3600000, withText: true, lang: (doc.look && doc.look.lang) || meta.lang || 'en', now });
      reply = { ok: true, note: list.find(a => a.ref === event.data.ref) || null, meta };
    } catch (err) { reply = { ok: false, error: String(err) }; }
    event.source.postMessage({ test: 'alerts', reply });
  })());
});
