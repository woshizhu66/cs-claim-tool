/* 云同步的服务端，跑在 Cloudflare 上（Pages 的「高级模式」会自动使用根目录下的 _worker.js）。
 *
 * 它只做一件事：按编号保存、取回一段密文。密文是用户的设备用同步码加密好的，这里解不开，
 * 也没有账号、邮箱之类的信息。数据放在 D1 数据库里，需要在 Cloudflare 后台把一个 D1 数据库
 * 绑定到这个项目，变量名填 DB；表会在第一次请求时自动建好。
 *
 * 接口（都在 /api/sync 下面，sync.js 是唯一的调用方）：
 *   GET    /api/sync            服务是否就绪
 *   GET    /api/sync/v/<编号>   取回密文和版本号
 *   PUT    /api/sync/v/<编号>   保存密文。body: { c, rev, auth? }，rev 是调用方手里那一版的版本号，
 *                               对不上就返回 409（别的设备抢先写了）；rev 为 0 表示新建，这时要带上 auth
 *   DELETE /api/sync/v/<编号>   删除
 * 除了第一个，每个请求都要带签名（Authorization: Sync <签名>）：用新建时登记的 auth 密钥，
 * 对「方法 + 编号 + 请求体」做 HMAC-SHA256。只知道编号的人读不了也改不了。
 *
 * 另外有一个和同步无关的小接口 GET /api/ucd：替网页把 UCD 官网的公开校历取回来（见下面「UCD 校历」一节）。
 *
 * 其余的请求交给静态文件（env.ASSETS），也就是网站本身。
 * （不要在旁边放 _routes.json：Cloudflare 后台的拖拽上传不接受它。）
 */

const TABLE = `CREATE TABLE IF NOT EXISTS vaults (
  id TEXT PRIMARY KEY,
  auth TEXT NOT NULL,
  c TEXT NOT NULL,
  rev INTEGER NOT NULL,
  updated INTEGER NOT NULL
)`;
const ID_RE = /^[0-9a-f]{32}$/;          // 编号：由同步码派生的 128 bit，十六进制
const AUTH_RE = /^[A-Za-z0-9_-]{43}$/;   // auth 密钥：256 bit，base64url
const MAX_C = 1000000;                   // 单份密文的上限（D1 一行最多 2 MB）
const API = '/api/sync';
const CORS = {
  'Access-Control-Allow-Origin': '*',    // 网站也可以放在别处；身份靠签名，不靠 cookie
  'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

let tableReady = false;

const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
});

const fromB64u = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));

async function verify(auth, sig, message) {
  try {
    const key = await crypto.subtle.importKey('raw', fromB64u(auth), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('HMAC', key, fromB64u(sig), new TextEncoder().encode(message));
  } catch {
    return false;
  }
}

async function api(request, env, url) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (!env.DB) return json(500, { error: 'no_db' });      // 还没绑定 D1 数据库（变量名要叫 DB）
  if (!tableReady) {
    await env.DB.prepare(TABLE).run();
    tableReady = true;
  }

  const rest = url.pathname.slice(API.length);
  if (rest === '' || rest === '/') return json(200, { ok: true, service: 'claim-sync', v: 1 });
  const m = /^\/v\/([^/]+)$/.exec(rest);
  if (!m || !ID_RE.test(m[1])) return json(400, { error: 'bad_path' });
  const id = m[1];
  const method = request.method;
  if (method !== 'GET' && method !== 'PUT' && method !== 'DELETE') return json(405, { error: 'method' });

  const body = method === 'PUT' ? await request.text() : '';
  if (body.length > MAX_C + 1000) return json(413, { error: 'too_large' });
  const sig = (request.headers.get('Authorization') || '').replace(/^Sync\s+/i, '');
  const signed = `${method}\n${id}\n${body}`;
  const row = await env.DB.prepare('SELECT auth, c, rev FROM vaults WHERE id = ?').bind(id).first();

  if (method === 'GET') {
    if (!row) return json(404, { error: 'not_found' });
    if (!(await verify(row.auth, sig, signed))) return json(401, { error: 'bad_signature' });
    return json(200, { rev: row.rev, c: row.c });
  }

  if (method === 'DELETE') {
    if (!row) return json(404, { error: 'not_found' });
    if (!(await verify(row.auth, sig, signed))) return json(401, { error: 'bad_signature' });
    await env.DB.prepare('DELETE FROM vaults WHERE id = ?').bind(id).run();
    return json(200, { ok: true });
  }

  let data = null;
  try { data = JSON.parse(body); } catch { data = null; }
  const { c, rev, auth } = data && typeof data === 'object' ? data : {};
  if (typeof c !== 'string' || !c || c.length > MAX_C || !Number.isInteger(rev) || rev < 0) return json(400, { error: 'bad_body' });
  const now = Date.now();

  if (rev === 0) {
    // 新建：登记 auth 密钥。编号已经被占用时什么也不改，返回 409
    if (typeof auth !== 'string' || !AUTH_RE.test(auth)) return json(400, { error: 'bad_auth' });
    if (!(await verify(auth, sig, signed))) return json(401, { error: 'bad_signature' });
    const made = await env.DB.prepare('INSERT INTO vaults (id, auth, c, rev, updated) VALUES (?, ?, ?, 1, ?) ON CONFLICT (id) DO NOTHING')
      .bind(id, auth, c, now).run();
    return made.meta.changes === 1 ? json(201, { rev: 1 }) : json(409, { error: 'conflict' });
  }

  if (!row) return json(404, { error: 'not_found' });
  if (!(await verify(row.auth, sig, signed))) return json(401, { error: 'bad_signature' });
  // 只在云端还是调用方手里那一版时才覆盖，两台设备同时写不会互相冲掉
  const saved = await env.DB.prepare('UPDATE vaults SET c = ?, rev = rev + 1, updated = ? WHERE id = ? AND rev = ?')
    .bind(c, now, id, rev).run();
  return saved.meta.changes === 1 ? json(200, { rev: rev + 1 }) : json(409, { error: 'conflict' });
}

/* ================= UCD 校历（ucd.js 的「立即更新」和自动更新） =================
 * GET /api/ucd  →  { at, events: [[开始, 结束, 标题], …], holidays?: [[日期, 名字], …] }
 * 网页自己读不了 UCD 官网日历的订阅源（浏览器的跨域限制），所以由这里代取：都是公开数据，不用密钥，
 * 访客什么都不用填，他们的浏览器也不用直接连 Google。请求里不带、这里也不保存任何和访客有关的东西。
 * 结果缓存 6 小时，访客再多也不会频繁去取。读法和 update-ucd.ps1 一样；日期对不对由 ucd.js 的 live() 核对。
 * 用不到数据库，没绑定 D1 也能用。
 */
const UCD_API = '/api/ucd';
const UCD_FEED = 'https://calendar.google.com/calendar/ical/ucd.ie_u67l34eds02jahsfir3ngknju0%40group.calendar.google.com/public/basic.ics';
const UCD_HOLIDAYS = 'https://date.nager.at/api/v3/PublicHolidays/';
const UCD_WANTED = /teach|revision|exam|study|fieldwork|orientation/i;   // 只留和学期有关的事件
const UCD_TTL = 6 * 3600;                                                 // 缓存多久（秒）

// 从 .ics 里挑出当前学年（8 月 1 日起）和学期有关的事件，日期写成 YYYY-MM-DD，结束日是最后一天
function ucdEvents(ics, now) {
  const year = now.getUTCMonth() >= 7 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const since = `${year}0801`;
  const iso = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  const found = new Set();
  for (const raw of ics.split('BEGIN:VEVENT').slice(1)) {
    const start = /^DTSTART(;[^:\r\n]*)?:(\d{8})/m.exec(raw);
    if (!start || start[2] < since) continue;                             // 往年的事件占大多数，先筛掉
    const block = raw.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '');    // .ics 里的长行是折起来的
    if (/^STATUS:CANCELLED/m.test(block)) continue;
    const title = /^SUMMARY[^:\n]*:(.*)$/m.exec(block);
    if (!title) continue;
    const name = title[1].replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim().slice(0, 120);
    if (!UCD_WANTED.test(name)) continue;
    const from = start[2];
    let to = from;
    const end = /^DTEND(;[^:\n]*)?:(\d{8})/m.exec(block);
    if (end) {
      to = end[2];
      if (/VALUE=DATE/.test(start[1] || '')) {                            // 全天事件写的结束日是「次日」
        to = new Date(Date.UTC(+to.slice(0, 4), +to.slice(4, 6) - 1, +to.slice(6, 8) - 1)).toISOString().slice(0, 10).replace(/-/g, '');
      }
      if (to < from) to = from;
    }
    found.add(JSON.stringify([iso(from), iso(to), name]));
  }
  return [...found].sort().map(line => JSON.parse(line));
}

// 爱尔兰的法定公共假日，今年和之后两年。网页本来就会按规则算，这里只是顺带对一遍
async function ucdHolidays(now) {
  const years = [0, 1, 2].map(i => now.getUTCFullYear() + i);
  const lists = await Promise.all(years.map(async y => {
    const res = await fetch(`${UCD_HOLIDAYS}${y}/IE`, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`holidays ${res.status}`);
    return res.json();
  }));
  const out = [];
  for (const list of lists) {
    for (const h of Array.isArray(list) ? list : []) {
      if (h && h.global && Array.isArray(h.types) && h.types.includes('Public') && typeof h.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.date)) {
        out.push([h.date, h.name.trim().slice(0, 60)]);
      }
    }
  }
  return out;
}

async function ucd(request, ctx) {
  if (request.method !== 'GET') return json(405, { error: 'method' });
  // Cloudflare 的边缘缓存；别的环境里没有 caches.default，那就每次都去取
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const cacheKey = new Request(new URL(UCD_API, request.url).href);
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  const now = new Date();
  const feed = await fetch(UCD_FEED, { headers: { Accept: 'text/calendar' } });
  const ics = feed.ok ? await feed.text() : '';
  const events = ics.includes('BEGIN:VCALENDAR') ? ucdEvents(ics, now) : [];
  if (!events.length) return json(502, { error: 'upstream' });            // 官网日历取不到或者是空的：不缓存，下次再试
  const body = { at: now.toISOString(), events };
  try { body.holidays = await ucdHolidays(now); } catch { /* 假日对不上就不带，网页照样按规则算 */ }

  const res = new Response(JSON.stringify(body), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${UCD_TTL}`,
      'Access-Control-Allow-Origin': '*',                                 // 公开数据；网站也可以放在别处
    },
  });
  if (cache) {
    const saving = cache.put(cacheKey, res.clone()).catch(() => { /* 存不进缓存不影响这一次的结果 */ });
    if (ctx && ctx.waitUntil) ctx.waitUntil(saving); else await saving;
  }
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === UCD_API) {
      try {
        return await ucd(request, ctx);
      } catch {
        return json(502, { error: 'upstream' });
      }
    }
    if (url.pathname === API || url.pathname.startsWith(API + '/')) {
      try {
        return await api(request, env, url);
      } catch (err) {
        return json(500, { error: 'server', detail: String((err && err.message) || err) });
      }
    }
    // 开发用的文件和隐藏目录不对外
    if (/^\/(dev\/|\.|_worker\.js)/.test(url.pathname)) return new Response('Not found', { status: 404 });
    if (!env.ASSETS) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
