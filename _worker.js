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
 * GET /api/modules 同样是代取：UCD 官网的模块代码和名称（见下面「UCD 模块列表」一节）。
 * 还有 /api/push：手机、电脑在后台或锁屏时的推送提醒（见下面「推送提醒」一节）。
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
    await forgetPush(env, id);                            // 这份数据的推送登记和提醒时刻一起删掉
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
  // 换了同步码时，旧的那份会被写成「已换码」的标记（明文 rotated:…，sync.js 写的）：它的推送登记和提醒时刻不再有用
  if (saved.meta.changes === 1 && c.startsWith('rotated:')) await forgetPush(env, id);
  return saved.meta.changes === 1 ? json(200, { rev: rev + 1 }) : json(409, { error: 'conflict' });
}

/* ================= 推送提醒（push-core.js、push.js、sw.js 是调用方） =================
 * 页面关着、手机锁屏时，到了「开始前提醒」的时刻，给开了推送的设备发一条 Web Push。
 * 这里只存三样东西：
 *   push_subs  每台开了推送的设备的推送地址（浏览器给的），挂在哪份同步数据（vault）下面；
 *   push_due   这份数据接下来要提醒的时刻，每个时刻配一个编号 ref，和一段说明 note。ref 是设备用同步密钥算出来的，
 *              这里看不出是哪件事；note 是设备用同步的加密密钥加密的（名称、时间、备注），这里没有那把钥匙，解不开；
 *   push_keys  发推送用的 VAPID 密钥，第一次用到时自动生成。
 * 推送的内容是 { ref, at, n }（n 就是 note；整条再按 RFC 8291 加密，只有那台设备解得开）。设备的后台脚本（sw.js）
 * 收到后用本机的同步密钥解开 n，显示通知；没有 n 时取回、解开云端数据，按 ref 找到是哪件事。
 *
 *   GET  /api/push                    VAPID 公钥
 *   POST /api/push/v/<编号>/sub       登记这台设备  body: { endpoint, p256dh, auth }
 *   POST /api/push/v/<编号>/unsub     取消登记      body: { endpoint }
 *   POST /api/push/v/<编号>/due       换上新的提醒时刻表  body: { items: [{ at, ref, n? }, …] }（没有设备登记时不存）
 *   POST /api/push/v/<编号>/info      这份数据下登记了几台设备。body 里可以带 { miss: { t, why } }：
 *                                     某台设备的通知没显示出是哪件事，原因记进推送记录（push_state 的 log）
 *   POST /api/push/tick               发出到点的推送。Cloudflare 上另有一个每分钟运行的小 Worker 来调它
 *                                     （代码见 cron/push-tick.js）；谁调都一样，20 秒内只真正跑一次
 * 带编号的请求和同步一样要签名，只是签的内容不同：「方法 + push/动作 + 编号 + 请求体」，同步的签名拿来用不了。
 */
const PUSH_API = '/api/push';
const PUSH_TABLES = [
  `CREATE TABLE IF NOT EXISTS push_subs (
    id TEXT PRIMARY KEY, vault TEXT NOT NULL, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, updated INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS push_subs_vault ON push_subs (vault)',
  `CREATE TABLE IF NOT EXISTS push_due (
    vault TEXT NOT NULL, ref TEXT NOT NULL, at INTEGER NOT NULL, note TEXT, PRIMARY KEY (vault, ref)
  )`,
  'CREATE INDEX IF NOT EXISTS push_due_at ON push_due (at)',
  'CREATE TABLE IF NOT EXISTS push_keys (id TEXT PRIMARY KEY, jwk TEXT NOT NULL, pub TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS push_state (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
];
const PUSH_MAX_SUBS = 20;                 // 一份数据下最多登记几台设备
const PUSH_MAX_DUE = 400;                 // 一份数据最多存多少个提醒时刻
const PUSH_HORIZON = 32 * 86400000;       // 最远存到多久以后
const PUSH_LATE = 15 * 60000;             // 错过这么久的就不发了（比如定时任务停过一阵）
const REF_RE = /^[A-Za-z0-9_-]{16,43}$/;
const NOTE_RE = /^[A-Za-z0-9_-]{40,2400}$/;   // 加密的说明（push-core.js 截短过），推送整条要在 4 KB 以内
const KEY_RE = /^[A-Za-z0-9_-]{80,100}$/;  // 浏览器给的 p256dh 公钥（65 字节）
const SECRET_RE = /^[A-Za-z0-9_-]{16,32}$/;
let pushReady = false;

const toB64u = bytes => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const utf8 = new TextEncoder();
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};

async function preparePush(env) {
  if (pushReady) return;
  for (const sql of PUSH_TABLES) await env.DB.prepare(sql).run();
  // 早先建的 push_due 没有 note 这一列：补上（已经有了会报错，不用管）
  try { await env.DB.prepare('ALTER TABLE push_due ADD COLUMN note TEXT').run(); } catch { /* 已经有了 */ }
  pushReady = true;
}

async function forgetPush(env, vault) {
  try {
    await preparePush(env);
    await env.DB.prepare('DELETE FROM push_subs WHERE vault = ?').bind(vault).run();
    await env.DB.prepare('DELETE FROM push_due WHERE vault = ?').bind(vault).run();
  } catch { /* 推送没用过时表可能还没建，没关系 */ }
}

// 推送服务认的地址：https；本机测试时也接受 localhost
function goodEndpoint(raw) {
  if (typeof raw !== 'string' || raw.length > 1000) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(u.hostname));
  } catch { return false; }
}
const subId = async endpoint => toB64u(new Uint8Array(await crypto.subtle.digest('SHA-256', utf8.encode(endpoint)))).slice(0, 32);

// VAPID 密钥：第一次用到时生成，存进数据库（两个请求同时生成时只留先存进去的那一把）
async function vapidKeys(env) {
  let row = await env.DB.prepare("SELECT jwk, pub FROM push_keys WHERE id = 'vapid'").first();
  if (!row) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey));
    const pub = toB64u(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
    await env.DB.prepare("INSERT INTO push_keys (id, jwk, pub) VALUES ('vapid', ?, ?) ON CONFLICT (id) DO NOTHING").bind(jwk, pub).run();
    row = await env.DB.prepare("SELECT jwk, pub FROM push_keys WHERE id = 'vapid'").first();
  }
  const key = await crypto.subtle.importKey('jwk', JSON.parse(row.jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return { key, pub: row.pub };
}

// VAPID 的 JWT（ES256）：告诉推送服务这条推送来自这个网站
async function vapidJwt(vapid, audience, subject) {
  const enc = obj => toB64u(utf8.encode(JSON.stringify(obj)));
  const head = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, vapid.key, utf8.encode(head)));
  return `${head}.${toB64u(sig)}`;
}

// 按 RFC 8291（aes128gcm）把内容加密给那台设备：只有它手里的私钥解得开
async function encryptFor(sub, plaintext) {
  const uaPublic = fromB64u(sub.p256dh);
  const authSecret = fromB64u(sub.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const hkdf = async (salt, ikm, info, bytes) => {
    const base = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, base, bytes * 8));
  };
  const ikm = await hkdf(authSecret, shared, concat(utf8.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, utf8.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, utf8.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(plaintext, new Uint8Array([2]))));
  const head = new Uint8Array(21 + asPublic.length);
  head.set(salt);
  new DataView(head.buffer).setUint32(16, 4096);
  head[20] = asPublic.length;
  head.set(asPublic, 21);
  return concat(head, sealed);
}

async function sendPush(sub, data, vapid, subject) {
  const target = new URL(sub.endpoint);
  const jwt = await vapidJwt(vapid, `${target.protocol}//${target.host}`, subject);
  const body = await encryptFor(sub, utf8.encode(JSON.stringify(data)));
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapid.pub}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(Math.round(PUSH_LATE / 1000)),
      Urgency: 'high',
    },
    body,
  });
  // 推送服务拒收时会说原因（例如苹果的 {"reason":"BadJwtToken"}），记下来查问题用
  const reason = res.ok ? '' : (await res.text().catch(() => '')).slice(0, 120);
  return { status: res.status, reason };
}

async function pushTick(env, origin) {
  const now = Date.now();
  const last = await env.DB.prepare("SELECT v FROM push_state WHERE k = 'tick'").first('v');
  if (last && now - Number(last) < 20000) return json(200, { ok: true, skipped: true });
  await env.DB.prepare("INSERT INTO push_state (k, v) VALUES ('tick', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(String(now)).run();
  const due = (await env.DB.prepare('SELECT vault, ref, at, note FROM push_due WHERE at <= ? ORDER BY at LIMIT 200').bind(now + 30000).all()).results || [];
  if (!due.length) return json(200, { ok: true, sent: 0 });
  // 先删掉再发：发得慢时下一次 tick 也不会重复发
  for (const d of due) await env.DB.prepare('DELETE FROM push_due WHERE vault = ? AND ref = ?').bind(d.vault, d.ref).run();
  const fresh = due.filter(d => d.at >= now - PUSH_LATE);
  let vapid = null;
  let sent = 0;
  const log = [];        // 这次每一条的结果：哪家推送服务、回的状态，存进 push_state 的 log（只看最近 20 条）
  for (const vault of new Set(fresh.map(d => d.vault))) {
    const subs = (await env.DB.prepare('SELECT id, endpoint, p256dh, auth FROM push_subs WHERE vault = ?').bind(vault).all()).results || [];
    if (!subs.length) continue;
    vapid = vapid || await vapidKeys(env);
    for (const d of fresh.filter(x => x.vault === vault)) {
      for (const sub of subs) {
        let status = 0;
        let reason = '';
        const payload = d.note ? { ref: d.ref, at: d.at, n: d.note } : { ref: d.ref, at: d.at };
        try { ({ status, reason } = await sendPush(sub, payload, vapid, origin)); } catch (err) { reason = String(err).slice(0, 120); }
        if (status >= 200 && status < 300) sent++;
        log.push({ t: now, host: new URL(sub.endpoint).host, sub: sub.id.slice(0, 6), status, reason });
        // 404 / 410：这台设备取消了推送（或者卸载了浏览器），登记删掉
        if (status === 404 || status === 410) await env.DB.prepare('DELETE FROM push_subs WHERE id = ?').bind(sub.id).run();
      }
    }
  }
  await addLog(env, log);
  return json(200, { ok: true, sent });
}

// 推送记录：push_state 的 log，新的在前，只留最近 20 条
async function addLog(env, entries) {
  if (!entries.length) return;
  let old = [];
  try { old = JSON.parse(await env.DB.prepare("SELECT v FROM push_state WHERE k = 'log'").first('v') || '[]'); } catch { old = []; }
  const v = JSON.stringify([...entries, ...(Array.isArray(old) ? old : [])].slice(0, 20));
  await env.DB.prepare("INSERT INTO push_state (k, v) VALUES ('log', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(v).run();
}

async function pushApi(request, env, url) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' } });
  if (!env.DB) return json(500, { error: 'no_db' });
  await preparePush(env);
  const rest = url.pathname.slice(PUSH_API.length);
  if ((rest === '' || rest === '/') && request.method === 'GET') return json(200, { ok: true, key: (await vapidKeys(env)).pub });
  if (rest === '/tick') return pushTick(env, url.origin);

  const m = /^\/v\/([0-9a-f]{32})\/(sub|unsub|due|info)$/.exec(rest);
  if (!m) return json(400, { error: 'bad_path' });
  if (request.method !== 'POST') return json(405, { error: 'method' });
  const [, vault, action] = m;
  const body = await request.text();
  if (body.length > 64000) return json(413, { error: 'too_large' });
  const row = await env.DB.prepare('SELECT auth FROM vaults WHERE id = ?').bind(vault).first();
  if (!row) return json(404, { error: 'not_found' });
  const sig = (request.headers.get('Authorization') || '').replace(/^Sync\s+/i, '');
  if (!(await verify(row.auth, sig, `POST\npush/${action}\n${vault}\n${body}`))) return json(401, { error: 'bad_signature' });
  let data = {};
  try { data = body ? JSON.parse(body) : {}; } catch { return json(400, { error: 'bad_body' }); }
  if (!data || typeof data !== 'object') return json(400, { error: 'bad_body' });
  const count = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM push_subs WHERE vault = ?').bind(vault).first('n')) || 0;
  const now = Date.now();

  if (action === 'sub') {
    if (!goodEndpoint(data.endpoint) || !KEY_RE.test(String(data.p256dh)) || !SECRET_RE.test(String(data.auth))) return json(400, { error: 'bad_sub' });
    const id = await subId(data.endpoint);
    const known = await env.DB.prepare('SELECT vault FROM push_subs WHERE id = ?').bind(id).first('vault');
    if (!known && (await count()) >= PUSH_MAX_SUBS) return json(409, { error: 'too_many' });
    await env.DB.prepare(`INSERT INTO push_subs (id, vault, endpoint, p256dh, auth, updated) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET vault = excluded.vault, p256dh = excluded.p256dh, auth = excluded.auth, updated = excluded.updated`)
      .bind(id, vault, data.endpoint, data.p256dh, data.auth, now).run();
    return json(200, { subs: await count() });
  }
  if (action === 'unsub') {
    if (typeof data.endpoint === 'string') await env.DB.prepare('DELETE FROM push_subs WHERE id = ? AND vault = ?').bind(await subId(data.endpoint), vault).run();
    const n = await count();
    if (!n) await env.DB.prepare('DELETE FROM push_due WHERE vault = ?').bind(vault).run();   // 没人收了，时刻表也不留
    return json(200, { subs: n });
  }
  if (action === 'due') {
    const items = Array.isArray(data.items) ? data.items : null;
    if (!items || items.length > PUSH_MAX_DUE) return json(400, { error: 'bad_items' });
    const good = items.filter(it => it && Number.isInteger(it.at) && it.at > now - 60000 && it.at < now + PUSH_HORIZON && REF_RE.test(String(it.ref)));
    const n = await count();
    await env.DB.prepare('DELETE FROM push_due WHERE vault = ?').bind(vault).run();
    if (n) {
      for (const it of good) {
        const note = NOTE_RE.test(String(it.n)) ? it.n : null;
        await env.DB.prepare('INSERT INTO push_due (vault, ref, at, note) VALUES (?, ?, ?, ?) ON CONFLICT (vault, ref) DO UPDATE SET at = excluded.at, note = excluded.note')
          .bind(vault, it.ref, it.at, note).run();
      }
    }
    return json(200, { subs: n, stored: n ? good.length : 0 });
  }
  // info；顺带收下「通知没显示出是哪件事」的原因
  const miss = data.miss && typeof data.miss === 'object' ? data.miss : null;
  if (miss) {
    const why = String(miss.why || '').replace(/[^\w .:-]/g, '').slice(0, 60);
    const t = Number.isInteger(miss.t) && miss.t > now - 30 * 86400000 && miss.t <= now + 60000 ? miss.t : now;
    if (why) await addLog(env, [{ t, vault: vault.slice(0, 6), miss: why }]);
  }
  return json(200, { subs: await count() });     // info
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

/* ================= UCD 模块列表（modules.js：添加工作时「课程」框的候选和输错提示） =================
 * GET /api/modules?subject=COMP  →  { at, subject, modules: [[代码, 名称], …] }   subject 不填就是 COMP
 * 官网的模块搜索页（Course Catalogue → Search All Modules）是公开的，不用登录。页面上的表格由一个 JSON 接口填，
 * 接口地址里带一串官网生成的参数（换学年时会变），所以先取搜索页、从里面找出这个地址，再取数据。
 * 数据是全校约 6000 个模块（压缩后 0.7 MB，解开 5.5 MB，大部分是简介），每一格都是一段 HTML。不先 JSON.parse
 * 再逐格拆 HTML，直接在文本里找「MODULE=代码」的链接：每个模块有两个，第一个的文字是代码，第二个是名称。
 * 没有缓存时这一趟要 15–25 ms 的 CPU（大多花在解压和把 5.5 MB 读成文字上），一天一次；有缓存时约 1 ms。
 * 全校的「代码 + 名称」（约 300 KB）缓存 24 小时，各科目都从这一份里挑；问什么科目都不会多去官网取一次。
 * 和 /api/ucd 一样：公开数据，不用密钥，请求里不带、这里也不保存任何和访客有关的东西。用不到数据库。
 */
const MOD_API = '/api/modules';
const MOD_PAGE = 'https://hub.ucd.ie/usis/!W_HU_MENU.P_PUBLISH?p_tag=MODULESCURRENT';
const MOD_SUBJECT = /^[A-Z]{2,5}$/;                                        // 科目：模块代码前面的字母，比如 COMP、STAT
const MOD_LINK = /MODULE=([A-Z]{2,5}\d[0-9A-Z]{2,6})&[^>]*>([^<]*)<\/a>/g;  // 数据里指向模块页的链接和它的文字
const MOD_TTL = 24 * 3600;                                                 // 缓存多久（秒）
const MOD_ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };

// 链接的文字还在 JSON 字符串里（带着 \" 之类的转义），也可能带 HTML 的 &amp; 之类；大多数两样都没有，就不用处理
function modText(raw) {
  let s = raw;
  if (s.includes('\\')) { try { s = JSON.parse(`"${s}"`); } catch { /* 转义不完整就照原样 */ } }
  if (s.includes('&')) {
    s = s.replace(/&(#\d{1,6}|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(Math.min(+e.slice(1), 0x10ffff)) : MOD_ENTITIES[e.toLowerCase()] || m));
  }
  return s.replace(/\s+/g, ' ').trim();
}

// 全校模块 → [[代码, 名称], …]，按代码排好。名称找不到的模块，名称是 ''
function modAllFrom(text) {
  const found = new Map();
  for (const m of text.matchAll(MOD_LINK)) {
    const code = m[1];
    const label = modText(m[2]);
    if (!found.has(code)) found.set(code, '');
    if (label && label.toUpperCase() !== code && !found.get(code)) found.set(code, label.slice(0, 120));
  }
  return [...found].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

// 从官网取全校的模块；先在边缘缓存里找
async function modAll(request, ctx, cache) {
  const key = new Request(new URL(`${MOD_API}?all`, request.url).href);
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit.json();
  }
  const page = await fetch(MOD_PAGE, { headers: { Accept: 'text/html' } });
  if (!page.ok) throw new Error(`page ${page.status}`);
  const link = /W_HU_REPORTING\.P_JSON_QUERY\?[^"'<>\s]+/.exec(await page.text());
  if (!link) throw new Error('no data link');
  const dataUrl = new URL(link[0].replace(/&amp;/g, '&'), MOD_PAGE);
  if (dataUrl.origin !== new URL(MOD_PAGE).origin) throw new Error('data link elsewhere');
  const data = await fetch(dataUrl.href, { headers: { Accept: 'application/json' } });
  if (!data.ok) throw new Error(`data ${data.status}`);
  const modules = modAllFrom(await data.text());
  if (modules.length < 100) throw new Error('too few modules');            // 官网改了格式：不缓存，下次再试
  const all = { at: new Date().toISOString(), modules };
  if (cache) {
    const saving = cache.put(key, new Response(JSON.stringify(all), {
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${MOD_TTL}` },
    })).catch(() => { /* 存不进缓存不影响这一次的结果 */ });
    if (ctx && ctx.waitUntil) ctx.waitUntil(saving); else await saving;
  }
  return all;
}

async function modulesApi(request, url, ctx) {
  if (request.method !== 'GET') return json(405, { error: 'method' });
  const subject = (url.searchParams.get('subject') || 'COMP').trim().toUpperCase();
  if (!MOD_SUBJECT.test(subject)) return json(400, { error: 'subject' });
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const all = await modAll(request, ctx, cache);
  const n = subject.length;
  const modules = all.modules.filter(([code]) => code.startsWith(subject) && code.charCodeAt(n) >= 48 && code.charCodeAt(n) <= 57);
  return new Response(JSON.stringify({ at: all.at, subject, modules }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${MOD_TTL}`,
      'Access-Control-Allow-Origin': '*',                                 // 公开数据；网站也可以放在别处
    },
  });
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
    if (url.pathname === MOD_API) {
      try {
        return await modulesApi(request, url, ctx);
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
    if (url.pathname === PUSH_API || url.pathname.startsWith(PUSH_API + '/')) {
      try {
        return await pushApi(request, env, url);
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
