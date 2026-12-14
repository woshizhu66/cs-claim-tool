/* 云同步
 * 用一串同步码，把记录和单价同步到自己的几台设备。没有账号：
 *   - 同步码是本机随机生成的 20 位字母数字（100 bit）；
 *   - 数据先在本机用同步码派生的密钥加密（AES-GCM），再存到云端（Cloudflare，见 _worker.js）。
 *     云端只有密文，网站的维护者也解不开；
 *   - 同步码本身不留在设备上。设备只保存由它派生的两把密钥，而且是「不可导出」的：页面能用它们
 *     加密、签名，但读不出密钥本身，所以翻浏览器存储也拿不到能带到别处用的东西；
 *   - 想以后在这台设备上再看同步码，得把它加密保存：用本机的指纹 / 面容 / PIN（通行密钥的 PRF 扩展），
 *     或者自己设一个「查看口令」。验证不过就解不开，不只是页面上拦一下。
 * 同步的内容：记录、单价、货币符号、计划（和备份文件一样），再加上外观（语言、主题）、提醒的设置和
 * 「知道了」、侧边小窗里自己写的通知、开始前多久弹出提示，这样连着同一个同步码的设备用起来都一样。
 * 只属于这台设备的：系统通知的开关、侧边小窗的开关、UCD 校历开关、提醒弹出的时间（remind-out.js）。
 *
 * 配置在 sync-config.js；界面文字在 sync-lang.js，样式在 sync.css。
 * 依赖 app.js 提供的 window.ClaimApp（getState / setState / normalize / getLook / applyLook /
 * getRem / cleanRem / applyRem），以及 side.js 挂上去的 A.sideNotices。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  const CFG = window.CLAIM_SYNC || {};
  const anchor = document.querySelector('[data-action="export-backup"]');
  const hostCard = anchor && anchor.closest('.card');
  if (!A || !A.getState || !A.setState || !A.normalize || !A.getLook || !A.applyLook || !A.getRem || !A.applyRem || !hostCard) return;
  if (!CFG.endpoint || !window.fetch || !window.indexedDB || !window.crypto || !crypto.subtle) return;
  let API;
  try { API = new URL(CFG.endpoint, location.href); } catch { return; }
  if (!/^https?:$/.test(API.protocol)) return;       // 直接双击打开的本地文件配了相对地址：没有服务可连
  API = API.href.replace(/\/+$/, '');

  const { t, esc } = A;

  const SYNC_KEY = 'cs-claim-tool:sync';          // 同步的状态：云端编号、上次同步完的数据、加密保存的同步码
  const PROBE_KEY = 'cs-claim-tool:sync-probe';   // 记一下这个网站确实带着同步服务，下次不用再问
  const STORE_KEY = 'cs-claim-tool:v1';           // 只读：别的标签页改了记录时，这一页跟着更新
  const WIPED_KEY = 'cs-claim-tool:wiped';        // sessionStorage：刚因为同步码换了而清掉数据，重新打开后说一声
  const DB_NAME = 'cs-claim-tool-sync';           // IndexedDB：放不可导出的密钥
  const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // 不含 I L O U，免得抄错
  const CODE_LEN = 20;                            // 20 位 × 5 bit = 100 bit
  const PUSH_DELAY = 1500;                        // 本机改动后隔多久上传
  const POLL_MS = 3 * 60 * 1000;                  // 页面开着时，隔多久看一次云端有没有新内容
  const WAKE_MS = 15 * 1000;                      // 切回页面时，距上次同步超过这么久就再同步一次
  const REVEAL_MS = 60 * 1000;                    // 同步码显示多久后自动收起
  const MAX_BLOB = 990000;                        // 服务端单份密文的上限是 1 MB
  const PW_MIN = 8;                               // 查看口令最少几位
  const PW_ITER = 600000;                         // 由查看口令算密钥时反复计算的次数（拖慢暴力猜测）

  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const str = v => typeof v === 'string' && v !== '';

  /* ================= 本机保存的同步状态 ================= */
  const cleanCode = raw => {
    const s = String(raw || '').toUpperCase().replace(/[^0-9A-Z]/g, '')
      .replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
    return s.length === CODE_LEN && [...s].every(c => ALPHABET.includes(c)) ? s : '';
  };
  const pretty = code => code.replace(/(.{5})(?=.)/g, '$1-');

  const noGens = () => ({ plans: '', notes: '' });
  // req：更换同步码的申请（忘了查看口令时用，见「更换同步码」一节），at 是申请的时刻（0 = 没有），by 是哪台设备；
  // 它跟着数据同步，其他设备都看得到、都能取消。dev：这台设备的随机编号，只用来认出「是不是我申请的」
  const NO_REQ = () => ({ at: 0, by: '' });
  const cleanReq = v => (isObj(v) && Number.isFinite(v.at) && v.at >= 0 && typeof v.by === 'string' ? { at: v.at, by: v.by.slice(0, 40) } : null);
  const offStore = () => ({ on: false, id: '', base: null, gens: noGens(), rev: 0, last: 0, seal: null, req: NO_REQ(), dev: '' });
  // seal：加密保存的同步码。m 是保护方式：prf = 本机的指纹 / 面容 / PIN，pw = 查看口令
  const validSeal = s => {
    if (!isObj(s) || !str(s.salt) || !str(s.iv) || !str(s.ct)) return null;
    if (s.m === 'prf' && str(s.cred)) return { m: 'prf', cred: s.cred, salt: s.salt, iv: s.iv, ct: s.ct };
    if (s.m === 'pw' && Number.isInteger(s.iter) && s.iter >= 100000) return { m: 'pw', iter: s.iter, salt: s.salt, iv: s.iv, ct: s.ct };
    return null;
  };
  function loadStore() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SYNC_KEY)); } catch { s = null; }
    if (!isObj(s) || s.on !== true || !/^[0-9a-f]{32}$/.test(String(s.id))) return offStore();
    return {
      on: true,
      id: s.id,                                         // 云端那一份的编号
      base: isObj(s.base) ? s.base : null,              // 上次同步完时的数据（下次合并时当「共同起点」）
      gens: {                                           // 那时云端计划、通知的代号（见 readRemote）
        plans: isObj(s.gens) && typeof s.gens.plans === 'string' ? s.gens.plans : typeof s.gen === 'string' ? s.gen : '',   // gen：上一版只记了计划的
        notes: isObj(s.gens) && typeof s.gens.notes === 'string' ? s.gens.notes : '',
      },
      rev: Number.isInteger(s.rev) ? s.rev : 0,         // 云端那一版的版本号
      last: Number.isFinite(s.last) ? s.last : 0,       // 上次同步成功的时刻
      seal: validSeal(s.seal),
      req: cleanReq(s.req) || NO_REQ(),
      dev: typeof s.dev === 'string' ? s.dev : '',
    };
  }
  function saveStore() {
    try { localStorage.setItem(SYNC_KEY, JSON.stringify(store)); } catch { /* 忽略 */ }
    document.dispatchEvent(new Event('claim:sync'));     // 推送提醒（push.js）跟着换同步码、停同步
  }

  let store = loadStore();
  let liveCode = '';      // 同步码只在刚生成、刚输入、刚验证通过时待在内存里，不落盘

  /* ================= 比较与合并 ================= */
  // 键排好序再转成文字，这样字段顺序不同的两份数据也能比较
  const canon = v => {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  };
  const eq = (a, b) => canon(a) === canon(b);
  // 整份数据的「指纹」：记录、计划、通知的先后顺序不算差别（各台设备的顺序可以不同）
  const byId = list => [...(list || [])].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const stateKey = s => canon({ ...s, entries: byId(s.entries), plans: byId(s.plans), notes: byId(s.notes) });

  // 三方合并：b 是上次同步完的值，l 是本机现在的值，r 是云端的值。只有一边改了就用改过的那边，
  // 两边都改了才算冲突，按 prefer 取一边。
  function mergeVal(b, l, r, prefer) {
    if (isObj(l) && isObj(r)) {
      const out = {};
      for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const v = mergeVal(isObj(b) ? b[k] : undefined, l[k], r[k], prefer);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (eq(l, r)) return l;
    if (b !== undefined && eq(l, b)) return r;
    if (b !== undefined && eq(r, b)) return l;
    if (l === undefined) return r;
    if (r === undefined) return l;
    return prefer === 'remote' ? r : l;
  }
  const pickEntry = (b, l, r, prefer) => (eq(l, r) ? l : b && eq(l, b) ? r : b && eq(r, b) ? l : prefer === 'remote' ? r : l);

  // 一张按 id 对齐的列表（记录、计划）：两边各自的增、删、改都留下。pick 决定同一条两边都改了时怎么办
  function mergeList(be, le, re, pick) {
    const B = new Map(be.map(e => [e.id, e]));
    const R = new Map(re.map(e => [e.id, e]));
    const seen = new Set();
    const out = [];
    for (const l of le) {
      seen.add(l.id);
      const was = B.get(l.id);
      const r = R.get(l.id);
      if (r) out.push(pick(was, l, r));
      else if (!was || !eq(l, was)) out.push(l);     // 本机新加的；或者对面删了、但本机之后又改过，留着
    }
    for (const r of re) {
      if (seen.has(r.id)) continue;
      const was = B.get(r.id);
      if (!was || !eq(r, was)) out.push(r);          // 对面新加的；或者本机删了、但对面之后又改过，留着
    }
    return out;
  }

  /* ================= 同步的一整份 ================= */
  // 除了 app.js 的数据（记录、单价、计划），还有：
  //   look   外观（语言、主题）                    rem    提醒的设置、自己写的文字、「知道了」的日期
  //   notes  侧边小窗里自己写的通知（按 id 对齐）         alert  开始前多久弹出提示（side.js）
  // 按 id 对齐、按字段合的列表，和它们在云端的代号字段（见 readRemote）
  const LISTS = { plans: 'plansGen', notes: 'notesGen' };
  // 整块合的设置：本机没有上次同步完的可比时（第一次连上，或者刚加上这一项），跟云端一样
  const PARTS = ['look', 'rem', 'alert', 'req'];
  const ACKS = ['weeklyAck', 'monthlyAck'];

  const THEMES = ['auto', 'light', 'dark'];
  const cleanLook = v => (isObj(v) && str(v.lang) && THEMES.includes(v.theme) ? { lang: v.lang, theme: v.theme } : null);
  function localDoc() {
    const d = { ...A.getState(), rem: A.getRem() };
    const look = cleanLook(A.getLook());
    if (look) d.look = look;
    if (A.sideNotices) d.notes = A.sideNotices.get();
    if (A.sideNotices && A.sideNotices.getAlert) d.alert = A.sideNotices.getAlert();
    if (store.on) d.req = store.req || NO_REQ();
    return d;
  }

  // base 为空表示这台设备第一次连上这个同步码：两边的记录、计划、通知并在一起，设置以云端为准（本机没改过默认值的话）。
  // known[计划 / 通知] 为 false 时，base 里的这张列表不能当共同起点（云端的换过一代），两边的也是并在一起
  function mergeState(base, local, remote, prefer, known) {
    const b = base || A.normalize(null);
    const skip = new Set(['entries', ...Object.keys(LISTS), ...PARTS]);
    const rest = d => Object.fromEntries(Object.entries(d).filter(([k]) => !skip.has(k)));
    const out = mergeVal(rest(b), rest(local), rest(remote), prefer);
    for (const k of PARTS) {
      if (local[k] || remote[k]) out[k] = mergeVal(b[k], local[k], remote[k], b[k] ? prefer : 'remote');
    }
    // 提醒的「知道了」只往后走：在哪台设备上点过都算点过（第一次连上时整块以云端为准）
    if (b.rem && local.rem && remote.rem && out.rem) {
      out.rem = { ...out.rem };
      for (const k of ACKS) out.rem[k] = local.rem[k] > remote.rem[k] ? local.rem[k] : remote.rem[k];
    }
    // 一条记录的几个字段互相关联（开始、结束、时长），整条取一边
    out.entries = mergeList(base ? b.entries || [] : [], local.entries || [], remote.entries || [], (was, l, r) => pickEntry(was, l, r, prefer));
    // 计划、通知按字段合：一台设备打了勾、另一台改了文字，两样都留下
    for (const k of Object.keys(LISTS)) {
      out[k] = mergeList(base && known[k] ? b[k] || [] : [], local[k] || [], remote[k] || [],
        (was, l, r) => (was ? mergeVal(was, l, r, prefer) : pickEntry(was, l, r, prefer)));
    }
    return out;
  }

  // 解开云端那一份。
  // 计划、通知各有一个「代」。旧版页面（比如另一台设备上很久没刷新的标签页）上传时不认得这张列表，
  // 会把它整个丢掉。新版页面看到云端没有这张列表，就把本机的放回去，换一个新代号。
  // 其他设备发现代号和自己上次同步时的不一样，就知道云端的是重新放上去的，和自己的「共同起点」
  // 对不上：这时两边的并在一起，不当作删除，免得丢掉别的设备刚加、刚改的。
  // gens[k] 为 null 表示云端这一份没有这张列表；missing[k] 表示云端还没有外观 / 提醒（旧版页面传的，或者还没有人传过）
  function readRemote(text) {
    const raw = JSON.parse(text);
    const r = isObj(raw) ? raw : {};
    const remote = A.normalize(r);
    const gens = {};
    for (const [k, g] of Object.entries(LISTS)) gens[k] = Array.isArray(r[k]) ? (typeof r[g] === 'string' ? r[g] : '') : null;
    if (gens.notes !== null) remote.notes = A.sideNotices ? A.sideNotices.clean(r.notes) : r.notes;
    const look = cleanLook(r.look);
    if (look) remote.look = look;
    const rem = isObj(r.rem) ? A.cleanRem(r.rem) : null;
    if (rem) remote.rem = rem;
    const alert = isObj(r.alert) && A.sideNotices && A.sideNotices.cleanAlert ? A.sideNotices.cleanAlert(r.alert) : null;
    if (alert) remote.alert = alert;
    const req = cleanReq(r.req);
    if (req) remote.req = req;
    return { remote, gens, missing: { look: !look, rem: !rem, alert: !alert, req: !req } };
  }
  const newGen = () => toB64u(randomBytes(9));
  const freshGens = () => ({ plans: newGen(), notes: newGen() });
  const pack = (data, gens) => JSON.stringify({ ...data, plansGen: gens.plans, notesGen: gens.notes });

  /* ================= 加密 ================= */
  const utf8 = new TextEncoder();
  const toB64 = bytes => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const fromB64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const toB64u = bytes => toB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromB64u = text => fromB64(text.replace(/-/g, '+').replace(/_/g, '/'));
  const randomBytes = n => crypto.getRandomValues(new Uint8Array(n));
  const AES = { name: 'AES-GCM', length: 256 };

  const newCode = () => [...randomBytes(CODE_LEN)].map(b => ALPHABET[b & 31]).join('');

  // 由同步码派生出三样东西：云端那一份的编号、加密数据的密钥、给请求签名的密钥。
  // 两把密钥都是不可导出的；authRaw 只在新建时交给服务端登记一次，不保存。
  async function derive(code) {
    const ikm = await crypto.subtle.importKey('raw', utf8.encode(code), 'HKDF', false, ['deriveBits', 'deriveKey']);
    const salt = utf8.encode('cs-claim-tool/sync/v1');
    const hkdf = info => ({ name: 'HKDF', hash: 'SHA-256', salt, info: utf8.encode(info) });
    const idBytes = new Uint8Array(await crypto.subtle.deriveBits(hkdf('doc-id'), ikm, 128));
    const dataKey = await crypto.subtle.deriveKey(hkdf('data-key'), ikm, AES, false, ['encrypt', 'decrypt']);
    const authBytes = new Uint8Array(await crypto.subtle.deriveBits(hkdf('auth-key'), ikm, 256));
    const authKey = await crypto.subtle.importKey('raw', authBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return { id: [...idBytes].map(b => b.toString(16).padStart(2, '0')).join(''), dataKey, authKey, authRaw: toB64u(authBytes) };
  }

  // 密文 = 12 字节随机数 + AES-GCM 的输出，整体转成 base64。编号一起参与校验，密文挪到别的编号下解不开
  async function encrypt(k, text) {
    const iv = randomBytes(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8.encode(k.id) }, k.dataKey, utf8.encode(text)));
    const out = new Uint8Array(iv.length + ct.length);
    out.set(iv);
    out.set(ct, iv.length);
    return toB64(out);
  }
  async function decrypt(k, blob) {
    const raw = fromB64(blob);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12), additionalData: utf8.encode(k.id) }, k.dataKey, raw.subarray(12));
    return new TextDecoder().decode(pt);
  }

  /* ---------- 密钥放在 IndexedDB：只有那里能存「不可导出」的密钥 ---------- */
  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('keys');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  // name：'current' 是现在用的密钥；'retired' 是更换同步码后、旧的云端数据还没删成功时留下的旧密钥
  async function dbGet(name = 'current') {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const req = db.transaction('keys').objectStore('keys').get(name);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } finally { db.close(); }
  }
  async function dbSet(value, name = 'current') {
    const db = await openDb();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction('keys', 'readwrite');
        if (value) tx.objectStore('keys').put(value, name); else tx.objectStore('keys').delete(name);
        tx.oncomplete = () => resolve();
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  }

  let keys = null;      // { id, dataKey, authKey }
  async function ensureKeys() {
    if (keys && keys.id === store.id) return keys;
    let k = null;
    try { k = await dbGet(); } catch { k = null; }
    keys = k && k.id === store.id && k.dataKey && k.authKey ? k : null;
    return keys;
  }
  async function adoptKeys(k) {
    keys = { id: k.id, dataKey: k.dataKey, authKey: k.authKey };
    await dbSet(keys);
  }

  /* ---------- 加密保存同步码（seal） ---------- */
  const sealAad = id => utf8.encode('seal:' + id);
  async function sealEncrypt(key, code) {
    const iv = randomBytes(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: sealAad(store.id) }, key, utf8.encode(code)));
    return { iv: toB64(iv), ct: toB64(ct) };
  }
  async function sealDecrypt(key, seal) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(seal.iv), additionalData: sealAad(store.id) }, key, fromB64(seal.ct));
    return cleanCode(new TextDecoder().decode(pt));
  }
  async function passwordKey(password, salt, iterations) {
    const base = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, AES, false, ['encrypt', 'decrypt']);
  }
  async function prfKey(output) {
    const ikm = await crypto.subtle.importKey('raw', output, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: utf8.encode('cs-claim-tool/seal/v1'), info: utf8.encode('seal-key') }, ikm, AES, false, ['encrypt', 'decrypt']);
  }

  /* ---------- 本机验证：通行密钥的 PRF 扩展 ---------- */
  // 通行密钥在验证通过（指纹 / 面容 / PIN）之后，会交出一段只有它算得出来的密文，用来解开保存的同步码。
  // 没通过验证就没有这段密文，页面自己绕不过去。不是所有设备都支持，不支持时改用查看口令。
  const prfMaybe = (async () => {
    try {
      if (!window.isSecureContext || !window.PublicKeyCredential || !navigator.credentials) return false;
      if (location.protocol === 'file:' || location.origin === 'null') return false;   // 通行密钥要绑定到网址，本地文件没有
      if (PublicKeyCredential.getClientCapabilities) {
        const caps = await PublicKeyCredential.getClientCapabilities();
        if (caps && (caps['extension:prf'] === false || caps.userVerifyingPlatformAuthenticator === false)) return false;
      }
      return !!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    } catch { return false; }
  })();
  let prfReady = false;
  prfMaybe.then(ok => { prfReady = ok; if (ok && card.isConnected) render(); });

  const prfOutput = cred => {
    const ext = cred && cred.getClientExtensionResults ? cred.getClientExtensionResults() : null;
    const prf = (ext && ext.prf) || {};
    return { enabled: prf.enabled === true, first: (prf.results && prf.results.first) || null };
  };
  async function prfGet(credId, salt) {
    const got = await navigator.credentials.get({ publicKey: {
      challenge: randomBytes(32),
      allowCredentials: [{ type: 'public-key', id: fromB64u(credId) }],
      userVerification: 'required',
      timeout: 60000,
      extensions: { prf: { eval: { first: salt } } },
    } });
    return prfOutput(got).first;
  }
  // 建一把通行密钥，返回它的编号和那段密文；设备不支持 PRF 时 output 为 null
  async function prfCreate(salt) {
    const label = `${t('app.name')} · ${t('sync.codeLabel')}`;
    const made = await navigator.credentials.create({ publicKey: {
      challenge: randomBytes(32),
      rp: { name: t('app.name') },
      user: { id: randomBytes(16), name: label, displayName: label },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      attestation: 'none',
      timeout: 60000,
      extensions: { prf: { eval: { first: salt } } },
    } });
    const cred = toB64u(new Uint8Array(made.rawId));
    const out = prfOutput(made);
    if (out.first) return { cred, output: out.first };
    if (out.enabled) return { cred, output: await prfGet(cred, salt) };   // 有的设备要再验证一次才给
    return { cred, output: null };
  }

  /* ================= 云端（_worker.js 提供的接口） ================= */
  class SyncError extends Error {
    constructor(kind, detail) { super(detail || kind); this.kind = kind; }   // kind: network | http
  }
  // 每个请求都用签名密钥对「方法 + 编号 + 请求体」签名，服务端核对后才放行
  async function call(method, k, body) {
    const sig = toB64u(new Uint8Array(await crypto.subtle.sign('HMAC', k.authKey, utf8.encode(`${method}\n${k.id}\n${body}`))));
    const headers = { Authorization: `Sync ${sig}` };
    if (body) headers['Content-Type'] = 'application/json';
    let res;
    try { res = await fetch(`${API}/v/${k.id}`, { method, cache: 'no-store', headers, body: body || undefined }); }
    catch (err) { throw new SyncError('network', String(err)); }
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    return { status: res.status, data: isObj(data) ? data : {} };
  }
  const httpError = (what, r) => new SyncError('http', `${what} ${r.status} ${r.data.error || ''}`);
  const missing = r => r.status === 404 && r.data.error === 'not_found';   // 服务明确说「没有这一份」，不是别的 404

  // 取回云端那一份；没有（没建过，或者已经删除）时返回 null
  async function getDoc(k) {
    const r = await call('GET', k, '');
    if (r.status === 200 && typeof r.data.c === 'string' && Number.isInteger(r.data.rev)) return { c: r.data.c, rev: r.data.rev };
    if (missing(r)) return null;
    throw httpError('GET', r);
  }
  // 写入云端。rev 是手里那一版的版本号，云端已经不是这一版时返回 conflict（别的设备抢先写了，
  // 由调用方重新取回、合并后再试）。新建时 rev 为 0，并带上 authRaw 登记签名密钥。
  async function putDoc(k, c, rev, authRaw) {
    if (c.length > MAX_BLOB) throw new SyncError('http', 'too large');
    const r = await call('PUT', k, JSON.stringify(authRaw ? { c, rev: 0, auth: authRaw } : { c, rev }));
    if ((r.status === 200 || r.status === 201) && Number.isInteger(r.data.rev)) return { rev: r.data.rev };
    if (r.status === 409) return { conflict: true };
    if (missing(r)) return { gone: true };
    throw httpError('PUT', r);
  }
  async function deleteDoc(k) {
    const r = await call('DELETE', k, '');
    if (r.status !== 200 && !missing(r)) throw httpError('DELETE', r);
  }
  // 换了同步码以后，旧同步码那一份不删，换成一个记号（明文，不是密文）。其他设备下次同步时看到它：
  //   rotated:keep  停止同步，数据留在本机，提示输入新的同步码（默认）；
  //   rotated:wipe  把这个网站在本机的数据全部清掉（见 wipeSite），换码时勾了「同时清空其他设备」才用；
  //   rotated:1     上一版写的，当作 wipe。
  // 没刷新的旧版页面解不开它，只会报错重试，不会把旧数据写回去。
  // _worker.js 看到这个开头时也会顺带清掉这一份的推送提醒。开头的 "rotated:" 不要改
  const TOMB_KEEP = 'rotated:keep';
  const TOMB_WIPE = 'rotated:wipe';
  const isTomb = c => typeof c === 'string' && c.startsWith('rotated:');
  async function tombstone(k, mark = TOMB_KEEP) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const doc = await getDoc(k);
      if (!doc || isTomb(doc.c)) return;
      const res = await putDoc(k, mark, doc.rev);
      if (!res.conflict) return;
    }
    throw new SyncError('http', 'tombstone conflict');
  }

  // 这个网站有没有带着同步服务（_worker.js 部署好、数据库绑好）。有才显示卡片
  async function probe() {
    try {
      const p = JSON.parse(localStorage.getItem(PROBE_KEY));
      if (isObj(p) && p.ep === API && Date.now() - p.at < 7 * 86400000) return true;
    } catch { /* 重新问 */ }
    try {
      const res = await fetch(API, { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok || !isObj(d) || d.ok !== true || d.service !== 'claim-sync') return false;
    } catch { return false; }
    try { localStorage.setItem(PROBE_KEY, JSON.stringify({ ep: API, at: Date.now() })); } catch { /* 忽略 */ }
    return true;
  }

  /* ================= 同步 ================= */
  let status = 'idle';        // idle | syncing | ok | offline | error
  let running = false;
  let again = false;          // 同步过程中又有改动，结束后再来一次
  let applying = false;       // 正在把合并结果写回 app，此时的 claim:update 不算用户改动
  let failures = 0;
  let timer = 0;
  let due = Infinity;
  let lastInput = 0;
  let rotating = false;       // 正在更换同步码：这期间不另外同步

  // 正在设置页、统计页、计划页或通知的输入框里打字时，先不把云端的改动写进来（会重画页面、打断输入）
  document.addEventListener('input', () => { lastInput = Date.now(); }, true);
  const typing = () => {
    const el = document.activeElement;
    return Date.now() - lastInput < 4000 && !!el && !card.contains(el)
      && el.matches('#page-settings input, #page-settings textarea, #page-stats input, #page-plans input, #notice-form input, #notice-form textarea');
  };

  // 把合并好的换进来：数据交给 app.js 存好、重画；外观、提醒、通知（有的话）有变化就换上
  function applyDoc(next) {
    applying = true;
    try {
      A.setState(next);
      if (next.look) A.applyLook(next.look);
      if (next.rem && !eq(next.rem, A.getRem())) A.applyRem(next.rem);
      if (next.notes && A.sideNotices && !eq(byId(next.notes), byId(A.sideNotices.get()))) A.sideNotices.apply(next.notes);
      if (next.alert && A.sideNotices && A.sideNotices.applyAlert) A.sideNotices.applyAlert(next.alert);
    } finally { applying = false; }
  }

  // 一轮同步：取回 → 解密 → 和本机合并 → 有需要就写回本机、上传
  async function cycle() {
    const fresh = loadStore();                   // 别的标签页可能刚同步过，以存下来的为准
    if (!fresh.on || fresh.id !== store.id) return 'stale';
    store.base = fresh.base; store.gens = fresh.gens; store.rev = fresh.rev; store.last = fresh.last; store.seal = fresh.seal;
    store.req = fresh.req; store.dev = fresh.dev;
    const k = await ensureKeys();
    if (!k) return 'nokeys';
    for (let attempt = 0; attempt < 4; attempt++) {
      const doc = await getDoc(k);
      if (!store.on || store.id !== k.id) return 'stale';
      if (!doc) return 'gone';
      if (isTomb(doc.c)) return doc.c === TOMB_KEEP ? 'rotated-keep' : 'rotated';   // 同步码在另一台设备上换掉了
      const { remote, gens, missing } = readRemote(await decrypt(k, doc.c));
      const local = localDoc();
      // 云端缺了哪一块：先用本机的，下面传上去
      for (const key of Object.keys(LISTS)) if (gens[key] === null) remote[key] = local[key];
      for (const key of PARTS) if (missing[key]) remote[key] = local[key];
      const known = {};
      for (const key of Object.keys(LISTS)) known[key] = gens[key] !== null && gens[key] === store.gens[key];
      let merged = mergeState(store.base, local, remote, store.base ? 'local' : 'remote', known);
      if (stateKey(merged) !== stateKey(local)) {
        if (typing()) return 'defer';
        applyDoc(merged);
        store.req = cleanReq(merged.req) || NO_REQ();   // 下面的 localDoc() 从 store.req 取申请，先换成合并后的
        merged = localDoc();
      }
      let rev = doc.rev;
      const nextGens = {};
      for (const key of Object.keys(LISTS)) nextGens[key] = gens[key] === null ? newGen() : gens[key];
      const incomplete = Object.values(gens).includes(null) || PARTS.some(key => missing[key]);
      if (incomplete || stateKey(merged) !== stateKey(remote)) {
        const res = await putDoc(k, await encrypt(k, pack(merged, nextGens)), doc.rev);
        if (res.conflict) continue;
        if (res.gone) return 'gone';
        rev = res.rev;
      }
      if (!store.on || store.id !== k.id) return 'stale';
      store.base = merged; store.gens = nextGens; store.rev = rev; store.last = Date.now();
      store.req = cleanReq(merged.req) || NO_REQ();
      saveStore();
      return 'ok';
    }
    throw new SyncError('http', 'too many conflicts');
  }

  // 几个标签页同时开着时，一次只让一个去同步
  const withLock = fn => (navigator.locks && navigator.locks.request ? navigator.locks.request(SYNC_KEY, fn) : fn());

  function schedule(ms) {
    const at = Date.now() + ms;
    if (timer && at >= due) return;      // 已经排了更早的一次
    clearTimeout(timer);
    due = at;
    timer = setTimeout(() => { timer = 0; due = Infinity; syncNow(); }, ms);
  }

  async function syncNow() {
    if (!store.on || rotating) return;
    if (running) { again = true; return; }
    running = true;
    again = false;
    const before = status;
    const reqBefore = JSON.stringify(store.req);
    setStatus('syncing');
    let result;
    try {
      result = await withLock(cycle);
    } catch (err) {
      console.warn('[sync]', err);
      result = err && err.kind === 'network' && navigator.onLine === false ? 'offline' : 'error';
    }
    running = false;
    if (result === 'ok') {
      failures = 0; setStatus('ok'); cleanupRetired();
      // 申请更换的状态变了（别的设备申请或取消了）才重画卡片，免得打断正在输入的口令
      if (JSON.stringify(store.req) !== reqBefore && !view.rot) render();
      noticeRequest();
    }
    else if (result === 'gone') { forget(); A.toast(t('sync.gone')); return; }
    else if (result === 'rotated') { forget(); wipeSite(); return; }
    else if (result === 'rotated-keep') {
      // 同步码在别的设备上换了，没勾「清空其他设备」：停下来，数据留着，输入新的同步码就能接着用
      forget();
      A.ask({ title: t('sync.rotatedKeepTitle'), text: t('sync.rotatedKeep'), ok: t('btn.ok') });
      return;
    }
    else if (result === 'nokeys') { forget(); A.toast(t('sync.stopped')); return; }   // 浏览器把密钥清掉了
    else if (result === 'defer') { setStatus(before === 'syncing' ? 'idle' : before); schedule(2500); }
    else if (result === 'offline') setStatus('offline');
    else if (result === 'error') { failures++; setStatus('error'); schedule(Math.min(300000, 20000 * 2 ** Math.min(failures - 1, 4))); }
    else setStatus('idle');
    if (again && store.on) { again = false; schedule(PUSH_DELAY); }
  }

  // 停止在这台设备上同步：密钥和保存的同步码都丢掉，记录原样留在本机
  function forget() {
    store = offStore();
    keys = null;
    liveCode = '';
    saveStore();
    dbSet(null).catch(() => { /* 忽略 */ });
    clearTimeout(timer); timer = 0; due = Infinity;
    clearTimeout(revealTimer);
    failures = 0;
    status = 'idle';
    view = blankView();
    render();
  }

  // 同步码在另一台设备上换掉了：把这个网站在这台设备上的数据全部清掉（记录、计划、通知、设置、提醒、密钥、
  // 推送、缓存），然后重新打开页面，和第一次打开一样；重新打开后弹窗说明（见最下面的 WIPED_KEY）。
  // 不提供先导出：这台设备可能已经不在自己手里了。还没同步上去的改动也一起清掉
  async function wipeSite() {
    try { localStorage.clear(); sessionStorage.clear(); } catch { /* 忽略 */ }
    try {
      const dbs = indexedDB.databases ? await indexedDB.databases() : [{ name: DB_NAME }];
      // 这一页还连着的数据库会等页面关掉（重新打开）时再真正删掉
      await Promise.all(dbs.filter(d => d && d.name).map(d => new Promise(done => {
        const req = indexedDB.deleteDatabase(d.name);
        req.onsuccess = req.onerror = req.onblocked = () => done();
      })));
    } catch { /* 忽略 */ }
    try { if (window.caches) await Promise.all((await caches.keys()).map(key => caches.delete(key))); } catch { /* 忽略 */ }
    try {
      if (navigator.serviceWorker) await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister()));
    } catch { /* 忽略 */ }
    try { localStorage.clear(); sessionStorage.setItem(WIPED_KEY, '1'); } catch { /* 忽略 */ }   // 上面等待时又写进来的也清掉
    location.reload();
  }

  /* ================= 界面：设置页里的「云同步」卡片 ================= */
  const card = document.createElement('div');
  card.className = 'card panel sync-card';
  card.id = 'sync-card';

  const blankView = () => ({
    mode: 'off',            // 没开同步时：off = 两个按钮，join = 输入同步码
    busy: false, err: '', typed: '',
    revealed: false,        // 同步码正显示着
    fresh: false,           // 刚生成的那次显示（不自动收起）
    verifyFailed: false,
    pwAsk: false,           // 正在问查看口令（为了显示同步码）
    pwSet: false,           // 正在设查看口令（为了保存同步码）
    rot: null,              // 正在更换同步码：{ step: 'verify-pw' | 'verify-prf' | 'forgot' | 'confirm', code }
  });
  let view = blankView();
  let renderedLang = '';
  let revealTimer = 0;
  let prfBroken = false;    // 试过了，这台设备的验证不能用来保护同步码

  function lastTime() {
    const d = A.zoned(new Date(store.last));   // 按设置里选的时区显示
    const time = new Intl.DateTimeFormat(A.locale, { hour: '2-digit', minute: '2-digit' }).format(d);
    return A.ymd(d) === A.ymd(A.now()) ? time : `${A.F.md.format(d)} ${time}`;
  }
  function statusText() {
    if (status === 'syncing') return t('sync.stSyncing');
    if (status === 'offline') return t('sync.stOffline');
    if (status === 'error') return t('sync.stError');
    return store.last ? t('sync.stOk', { time: lastTime() }) : t('sync.on');
  }

  const errLine = () => (view.err ? `<p class="sync-msg" role="alert">${esc(view.err)}</p>` : '');
  // 两句话接在一起：中文、日文的句号后面不空格
  const joinText = (a, b) => a + (/[。！？]$/.test(a) ? '' : ' ') + b;
  // 口令输入框：purpose 是 seal（设口令）或 reveal（输口令）
  const pwForm = (purpose, okLabel, off) =>
    `<form class="sync-form" data-form="${purpose}" novalidate>` +
    `<label class="field"><span class="field-label">${esc(t('sync.pwLabel'))}</span>` +
    `<input class="input" name="pw" type="password" autocomplete="${purpose === 'seal' ? 'new-password' : 'current-password'}" maxlength="200"${off}></label>` +
    (purpose === 'seal' ? `<p class="hint">${esc(t('sync.pwHint'))}</p>` : '') +
    errLine() +
    `<div class="data-actions"><button type="submit" class="btn btn-primary"${off}>${esc(okLabel)}</button>` +
    `<button type="button" class="btn" data-sync="pw-cancel"${off}>${esc(t('btn.cancel'))}</button></div></form>`;

  function render() {
    const active = document.activeElement;
    const focusKey = !card.contains(active) ? ''
      : active.dataset.sync ? `[data-sync="${active.dataset.sync}"]`
        : active.name && active.form ? `form[data-form="${active.form.dataset.form}"] [name="${active.name}"]` : '';
    const off = view.busy ? ' disabled' : '';
    const h = [`<span class="eyebrow" aria-hidden="true">05 / sync</span><h2>${esc(t('sync.title'))}</h2>`];

    if (!store.on) {
      h.push(`<p class="muted">${esc(joinText(t('sync.intro'), t('sync.lookNote')))}</p>`);
      if (view.mode === 'join') {
        h.push(
          '<form class="sync-form" data-form="join" novalidate>' +
          `<label class="field"><span class="field-label">${esc(t('sync.codeLabel'))}</span>` +
          `<input class="input sync-input" name="code" type="text" dir="ltr" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="40" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" value="${esc(view.typed)}"${off}></label>` +
          errLine() +
          `<div class="data-actions"><button type="submit" class="btn btn-primary"${off}>${esc(t('sync.connect'))}</button>` +
          `<button type="button" class="btn" data-sync="cancel"${off}>${esc(t('btn.cancel'))}</button></div></form>`);
      } else {
        h.push(
          errLine() +
          `<div class="data-actions"><button type="button" class="btn btn-primary" data-sync="start"${off}>${esc(t('sync.start'))}</button>` +
          `<button type="button" class="btn" data-sync="have"${off}>${esc(t('sync.have'))}</button></div>`);
      }
    } else {
      const canShow = !!store.seal || !!liveCode;
      h.push(
        `<p class="sync-status" data-state="${status}" role="status"><span class="sync-dot" aria-hidden="true"></span><span class="sync-status-text">${esc(statusText())}</span></p>` +
        `<div class="data-actions"><button type="button" class="btn" data-sync="now"${status === 'syncing' ? ' disabled' : ''}>${esc(t('sync.now'))}</button>` +
        (canShow ? `<button type="button" class="btn" data-sync="show" aria-expanded="${view.revealed}"${off}>${esc(t(view.revealed ? 'sync.hide' : 'sync.show'))}</button>` : '') +
        (view.rot ? '' : `<button type="button" class="btn" data-sync="rotate"${off}>${esc(t('sync.rotate'))}</button>`) +
        '</div>');

      h.push(requestLine(off));
      if (view.rot) {
        h.push(rotPanel(off));
      } else if (view.revealed && liveCode) {
        h.push(
          `<div class="sync-reveal"><code class="sync-code" dir="ltr">${esc(pretty(liveCode))}</code>` +
          `<button type="button" class="btn btn-sm" data-sync="copy">${esc(t('sync.copy'))}</button></div>` +
          `<p class="hint">${esc(t('sync.keep'))}</p>`);
      } else if (view.pwAsk) {
        h.push(pwForm('reveal', t('sync.noVerifyOk'), off));
      } else if (view.verifyFailed) {
        h.push(`<p class="sync-msg" role="alert">${esc(t('sync.verifyFail'))}</p>`);
      } else if (store.seal && store.seal.m === 'prf') {
        h.push(`<p class="hint">${esc(t('sync.showHint'))}</p>`);
      } else if (!canShow) {
        h.push(`<p class="hint">${esc(joinText(t('sync.noSeal'), t('sync.rotateHint')))}</p>`);
      }

      // 同步码还在内存里、但没加密保存：请用户选一种保护方式
      if (liveCode && !store.seal && !view.rot) {
        h.push(`<div class="sync-protect"><p class="hint">${esc(t('sync.sealIntro'))}</p>`);
        if (view.pwSet) {
          h.push(pwForm('seal', t('btn.save'), off));
        } else {
          h.push(
            errLine() +
            '<div class="data-actions">' +
            (prfReady && !prfBroken ? `<button type="button" class="btn" data-sync="seal-device"${off}>${esc(t('sync.sealDevice'))}</button>` : '') +
            `<button type="button" class="btn" data-sync="seal-pw"${off}>${esc(t('sync.sealPw'))}</button></div>`);
        }
        h.push('</div>');
      }

      h.push(
        '<hr><div class="sync-foot">' +
        `<button type="button" class="btn btn-quiet-danger" data-sync="stop">${esc(t('sync.stop'))}</button>` +
        `<button type="button" class="btn btn-quiet-danger" data-sync="wipe">${esc(t('sync.wipe'))}</button></div>`);
    }

    card.innerHTML = h.join('');
    renderedLang = document.documentElement.lang;
    if (focusKey) {
      const el = card.querySelector(focusKey);
      if (el && !el.disabled) el.focus();
    }
  }
  const focusField = selector => { const el = card.querySelector(selector); if (el) el.focus(); };

  // 卡片只在需要时放进页面：已经开了同步，或者确认过这个网站带着同步服务
  function mount() {
    if (!card.isConnected) hostCard.insertAdjacentElement('afterend', card);
    render();
  }

  // 只换状态那一行，不重画整张卡片（免得打断正在进行的操作）
  function setStatus(next) {
    status = next;
    const line = card.querySelector('.sync-status');
    if (!line) return;
    line.dataset.state = status;
    line.querySelector('.sync-status-text').textContent = statusText();
    const btn = card.querySelector('[data-sync="now"]');
    if (btn) btn.disabled = status === 'syncing';
  }

  function hideCode() {
    clearTimeout(revealTimer);
    if (!view.revealed) return;
    view.revealed = false;
    view.fresh = false;
    if (store.seal) liveCode = '';       // 已经加密保存了，内存里这份不留
    render();
  }
  function showCode(fresh) {
    view.revealed = true;
    view.fresh = fresh;
    view.verifyFailed = false;
    view.pwAsk = false;
    view.err = '';
    clearTimeout(revealTimer);
    if (!fresh) revealTimer = setTimeout(hideCode, REVEAL_MS);   // 刚生成的那次不自动收起，让人有时间存好
    render();
  }

  /* ---------- 开启、连接 ---------- */
  // 用一个新生成的同步码，在云端建一份新的数据（startSync 和更换同步码都用）
  async function createVault(local) {
    for (let i = 0; i < 3; i++) {
      const code = newCode();
      const k = await derive(code);
      const gens = freshGens();
      const res = await putDoc(k, await encrypt(k, pack(local, gens)), 0, k.authRaw);
      if (res.conflict) continue;      // 撞上了已有的编号（几乎不可能），换一个码
      if (!res.rev) break;
      return { code, k, local, gens, rev: res.rev };
    }
    throw new SyncError('http', 'could not create');
  }
  // 开启同步：生成同步码，把本机现有的数据加密后传上去
  async function startSync() {
    view.busy = true; view.err = '';
    render();
    try {
      await dbGet();                     // 先确认这个浏览器存得了密钥，免得云端建好了本机却记不住
      const made = await createVault(localDoc());
      await adoptKeys(made.k);
      store = { on: true, id: made.k.id, base: made.local, gens: made.gens, rev: made.rev, last: Date.now(), seal: null, req: NO_REQ(), dev: newDev() };
      saveStore();
      liveCode = made.code;
      view = blankView();
      status = 'ok';
      showCode(true);
      A.toast(t('sync.on'));
      return;
    } catch (err) {
      console.warn('[sync]', err);
      view.err = t('sync.errNetwork');
    }
    view.busy = false;
    render();
  }

  // 输入已有的同步码：先确认云端有这份数据、能解开，再把这台设备连上去
  async function joinSync(raw) {
    const code = cleanCode(raw);
    view.err = '';
    if (!code) { view.err = t('sync.errCode'); render(); return focusField('[name="code"]'); }
    view.busy = true;
    render();
    try {
      await dbGet();
      const k = await derive(code);
      const doc = await getDoc(k);
      let remote = null;
      if (doc) {
        try { remote = readRemote(await decrypt(k, doc.c)).remote; } catch { remote = null; }
      }
      if (!remote) {
        view.err = t('sync.errNotFound');
      } else {
        const local = A.getState();
        const n = local.entries.length;
        const { look, rem, notes, alert, ...remoteData } = remote;   // 只是外观、提醒、通知不一样不用问：连上后会合在一起
        const go = !n || stateKey(local) === stateKey(remoteData)
          || await A.ask({ title: t('sync.mergeTitle'), text: t('sync.mergeText', { n }), ok: t('sync.mergeOk') });
        if (go) {
          await adoptKeys(k);
          store = { on: true, id: k.id, base: null, gens: noGens(), rev: 0, last: 0, seal: null, req: NO_REQ(), dev: newDev() };
          saveStore();
          liveCode = code;
          view = blankView();
          render();
          await syncNow();
          if (status === 'ok') A.toast(t('sync.on'));
          return;
        }
      }
    } catch (err) {
      console.warn('[sync]', err);
      view.err = t('sync.errNetwork');
    }
    view.busy = false;
    render();
    focusField('[name="code"]');         // 没连上：光标回到输入框，方便改了再试
  }

  /* ---------- 加密保存同步码 ---------- */
  function saveSeal(seal) {
    store.seal = seal;
    saveStore();
    view.pwSet = false;
    view.err = '';
    if (!view.revealed) {
      liveCode = '';                     // 没显示着就不必再留在内存里
    } else {
      view.fresh = false;                // 已经存好了，显示着的这份照常到时收起
      clearTimeout(revealTimer);
      revealTimer = setTimeout(hideCode, REVEAL_MS);
    }
    A.toast(t('sync.sealed'));
  }

  async function sealWithDevice() {
    if (!liveCode || view.busy) return;
    view.busy = true; view.err = '';
    render();
    try {
      const salt = randomBytes(32);
      const made = await prfCreate(salt);
      if (made.output && liveCode) {
        saveSeal({ m: 'prf', cred: made.cred, salt: toB64(salt), ...(await sealEncrypt(await prfKey(made.output), liveCode)) });
      } else {
        prfBroken = true;                // 验证能做，但拿不到密文：这台设备不支持
      }
    } catch (err) {
      // NotAllowedError 是用户取消或超时，原样留着让他再选；别的错误说明这里用不了
      if (!err || err.name !== 'NotAllowedError') { console.warn('[sync] seal', err); prfBroken = true; }
    }
    if (prfBroken && !store.seal) { view.err = t('sync.sealUnsupported'); view.pwSet = true; }
    view.busy = false;
    render();
    if (view.pwSet) focusField('form[data-form="seal"] [name="pw"]');
  }

  async function sealWithPassword(password) {
    if (!liveCode || view.busy) return;
    if (password.length < PW_MIN) { view.err = t('sync.pwShort'); render(); return focusField('form[data-form="seal"] [name="pw"]'); }
    view.busy = true; view.err = '';
    render();
    try {
      const salt = randomBytes(16);
      saveSeal({ m: 'pw', iter: PW_ITER, salt: toB64(salt), ...(await sealEncrypt(await passwordKey(password, salt, PW_ITER), liveCode)) });
    } catch (err) {
      console.warn('[sync] seal', err);
    }
    view.busy = false;
    render();
  }

  /* ---------- 查看同步码 ---------- */
  async function toggleCode() {
    if (view.revealed) return hideCode();
    if (liveCode) return showCode(!store.seal);      // 还在内存里（刚生成或刚输入）
    if (!store.seal || view.busy) return undefined;
    view.verifyFailed = false; view.err = '';
    if (store.seal.m === 'pw') {
      view.pwAsk = true;
      render();
      return focusField('form[data-form="reveal"] [name="pw"]');
    }
    view.busy = true;
    render();
    let code = '';
    try {
      const out = await prfGet(store.seal.cred, fromB64(store.seal.salt));
      if (out) code = await sealDecrypt(await prfKey(out), store.seal);
    } catch (err) {
      // 取消、超时、通行密钥已经不在这台设备上，或者解不开：都算没通过
      if (!err || (err.name !== 'NotAllowedError' && err.name !== 'OperationError')) console.warn('[sync] verify', err);
    }
    view.busy = false;
    if (!store.on) return undefined;
    if (code) { liveCode = code; return showCode(false); }
    view.verifyFailed = true;
    return render();
  }

  async function revealWithPassword(password) {
    if (!store.seal || store.seal.m !== 'pw' || view.busy) return;
    view.busy = true; view.err = '';
    render();
    let code = '';
    try { code = await sealDecrypt(await passwordKey(password, fromB64(store.seal.salt), store.seal.iter), store.seal); }
    catch { code = ''; }
    view.busy = false;
    if (!store.on) return;
    if (code) { liveCode = code; showCode(false); return; }
    view.err = t('sync.pwWrong');
    render();
    focusField('form[data-form="reveal"] [name="pw"]');
  }

  async function copyCode() {
    if (!liveCode) return;
    try {
      await navigator.clipboard.writeText(pretty(liveCode));
      A.toast(t('sync.copied'));
    } catch {
      // 浏览器不让写剪贴板时，把同步码选中，方便手动复制
      const el = card.querySelector('.sync-code');
      if (el) { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    }
  }

  /* ---------- 更换同步码 ---------- */
  // 找不到同步码、或者担心它泄露时用。为了不被误点、也不被拿到这台设备的人悄悄换掉，分几步：
  //   1. 这台设备保存过同步码（设过查看口令，或用指纹 / 面容 / PIN 保护）：先通过同样的验证。
  //      忘了口令可以「申请更换」：申请跟着数据同步到其他设备，24 小时后才能在这台设备上换，
  //      这期间任何一台设备都能取消。没保存过同步码的设备（忘了同步码的那种情况）不用验证。
  //   2. 显示新的同步码，要用户手动输入一遍（不能粘贴），证明已经存下来了；
  //      还可以勾「同时清空其他设备上的数据」（设备丢了时用，默认不勾）。
  //   3. 点「确认更换」才真正换：先同步一次（把别的设备已经传上去的改动合进来），用这台设备上的数据建一份
  //      新同步码的云端数据，换过去，再把旧同步码那份换成记号（rotated:keep 或 rotated:wipe，见 tombstone）。
  //   在第 3 步之前，误点、关掉页面、无痕窗口被关掉都没关系：旧同步码照常能用，什么都没变。
  // 旧的那份换不掉（比如刚好断网）就把旧密钥记在 IndexedDB 的 'retired' 里，之后每次同步成功时再换
  const REQ_WAIT = 24 * 3600000;
  const REQ_SEEN_KEY = 'cs-claim-tool:req-seen';   // 别的设备的申请，这台设备已经提示过哪一条
  const newDev = () => toB64u(randomBytes(9));
  const mineReq = () => !!(store.req && store.req.at && store.dev && store.req.by === store.dev);
  const reqReady = () => mineReq() && Date.now() - store.req.at >= REQ_WAIT;
  const when = ms => {
    const d = A.zoned(new Date(ms));
    return `${A.F.md.format(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  // 卡片上关于「申请更换」的那一行
  function requestLine(off) {
    if (!store.req || !store.req.at) return '';
    const cancel = `<button type="button" class="btn btn-sm" data-sync="req-cancel"${off}>${esc(t('sync.reqCancel'))}</button>`;
    if (mineReq()) {
      return reqReady()
        ? `<p class="hint">${esc(t('sync.reqReady'))}</p>`
        : `<div class="sync-req"><p class="hint">${esc(t('sync.reqMine', { time: when(store.req.at + REQ_WAIT) }))}</p>${cancel}</div>`;
    }
    return `<div class="sync-req is-other" role="alert"><p>${esc(t('sync.reqOther', { time: when(store.req.at), until: when(store.req.at + REQ_WAIT) }))}</p>${cancel}</div>`;
  }

  function rotPanel(off) {
    const r = view.rot;
    const cancel = `<button type="button" class="btn" data-sync="rot-cancel"${off}>${esc(t('btn.cancel'))}</button>`;
    const forgot = `<button type="button" class="btn btn-plain" data-sync="rot-forgot"${off}>${esc(t('sync.rotForgot'))}</button>`;
    const head = `<div class="sync-rot"><h3 class="sync-rot-h">${esc(t('sync.rotate'))}</h3>`;
    if (r.step === 'verify-pw') {
      return head + `<p class="hint">${esc(t('sync.rotVerify'))}</p>` +
        '<form class="sync-form" data-form="rot-pw" novalidate>' +
        `<label class="field"><span class="field-label">${esc(t('sync.pwLabel'))}</span>` +
        `<input class="input" name="pw" type="password" autocomplete="current-password" maxlength="200"${off}></label>` +
        errLine() +
        `<div class="data-actions"><button type="submit" class="btn btn-primary"${off}>${esc(t('sync.rotVerifyBtn'))}</button>${cancel}${forgot}</div></form></div>`;
    }
    if (r.step === 'verify-prf') {
      return head + `<p class="hint">${esc(t('sync.rotVerify'))}</p>` + errLine() +
        `<div class="data-actions"><button type="button" class="btn btn-primary" data-sync="rot-prf"${off}>${esc(t('sync.rotVerifyBtn'))}</button>${cancel}${forgot}</div></div>`;
    }
    if (r.step === 'forgot') {
      return head + `<p class="hint">${esc(t('sync.rotForgotText'))}</p>` + errLine() +
        `<div class="data-actions"><button type="button" class="btn btn-primary" data-sync="rot-request"${off}>${esc(t('sync.rotRequest'))}</button>${cancel}</div></div>`;
    }
    // confirm：新的同步码 + 手动输入一遍 + 「同时清空其他设备」
    return head + `<p class="hint">${esc(t('sync.rotConfirmIntro'))}</p>` +
      `<div class="sync-reveal"><code class="sync-code" dir="ltr">${esc(pretty(r.code))}</code></div>` +
      `<p class="hint sync-warn">${esc(t('sync.rotPrivate'))}</p>` +
      '<form class="sync-form" data-form="rot-confirm" novalidate>' +
      `<label class="field"><span class="field-label">${esc(t('sync.rotTypeBack'))}</span>` +
      `<input class="input sync-input" name="code" type="text" dir="ltr" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="40" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" value="${esc(r.typed || '')}"${off}></label>` +
      `<label class="sync-check"><input type="checkbox" name="wipe"${r.wipe ? ' checked' : ''}${off}><span>${esc(t('sync.rotWipeOthers'))}</span></label>` +
      `<p class="hint">${esc(t('sync.rotWipeHint'))}</p>` +
      errLine() +
      `<div class="data-actions"><button type="submit" class="btn btn-primary"${off}>${esc(t('sync.rotConfirmBtn'))}</button>${cancel}</div></form></div>`;
  }

  function rotateCode() {
    if (!store.on || view.busy) return undefined;
    hideCode();
    view.err = '';
    view.pwAsk = false; view.verifyFailed = false;
    // 没保存过同步码，或者自己的申请已经满 24 小时：直接到输入新码那一步
    if (!store.seal || reqReady()) return beginConfirm();
    view.rot = { step: store.seal.m === 'pw' ? 'verify-pw' : 'verify-prf' };
    render();
    return focusField('form[data-form="rot-pw"] [name="pw"]');
  }
  function beginConfirm() {
    view.rot = { step: 'confirm', code: newCode(), typed: '', wipe: false };
    view.err = '';
    render();
    focusField('form[data-form="rot-confirm"] [name="code"]');
  }
  function rotCancel() {
    view.rot = null;
    view.err = '';
    render();
  }

  async function rotVerifyPw(password) {
    if (!store.seal || store.seal.m !== 'pw' || view.busy) return;
    view.busy = true; view.err = '';
    render();
    let code = '';
    try { code = await sealDecrypt(await passwordKey(password, fromB64(store.seal.salt), store.seal.iter), store.seal); } catch { code = ''; }
    view.busy = false;
    if (code) return beginConfirm();
    view.err = t('sync.pwWrong');
    render();
    focusField('form[data-form="rot-pw"] [name="pw"]');
  }
  async function rotVerifyPrf() {
    if (!store.seal || store.seal.m !== 'prf' || view.busy) return;
    view.busy = true; view.err = '';
    render();
    let code = '';
    try {
      const out = await prfGet(store.seal.cred, fromB64(store.seal.salt));
      if (out) code = await sealDecrypt(await prfKey(out), store.seal);
    } catch { code = ''; }
    view.busy = false;
    if (code) return beginConfirm();
    view.err = t('sync.verifyFail');
    render();
  }

  // 忘了口令：申请更换。跟着数据同步出去，其他设备会看到、能取消
  function rotRequest() {
    if (!store.on) return;
    if (!store.dev) store.dev = newDev();
    store.req = { at: Date.now(), by: store.dev };
    saveStore();
    view.rot = null;
    render();
    A.toast(t('sync.reqSent'));
    schedule(0);
  }
  function reqCancel() {
    if (!store.on) return;
    store.req = NO_REQ();
    saveStore();
    render();
    A.toast(t('sync.reqCancelled'));
    schedule(0);
  }

  // 别的设备申请了更换：弹窗问一次（每条申请只问一次），可以直接取消
  const reqDlg = document.createElement('dialog');
  reqDlg.className = 'dialog dialog-sm';
  reqDlg.setAttribute('aria-labelledby', 'req-title');
  reqDlg.innerHTML = '<div class="dialog-body"><h2 id="req-title"></h2><p class="muted" id="req-text"></p></div>' +
    '<footer class="dialog-foot"><span class="spacer"></span><button type="button" class="btn" data-req="later"></button>' +
    '<button type="button" class="btn btn-danger" data-req="cancel"></button></footer>';
  document.body.appendChild(reqDlg);
  reqDlg.addEventListener('click', ev => {
    const b = ev.target.closest('[data-req]');
    if (!b) return;
    reqDlg.close();
    if (b.dataset.req === 'cancel') reqCancel();
  });
  function noticeRequest() {
    if (!store.req || !store.req.at || mineReq() || Date.now() - store.req.at > REQ_WAIT * 7) return;
    let seen = 0;
    try { seen = Number(localStorage.getItem(REQ_SEEN_KEY)) || 0; } catch { seen = 0; }
    if (seen === store.req.at || reqDlg.open) return;
    try { localStorage.setItem(REQ_SEEN_KEY, String(store.req.at)); } catch { /* 忽略 */ }
    reqDlg.querySelector('#req-title').textContent = t('sync.reqOtherTitle');
    reqDlg.querySelector('#req-text').textContent = t('sync.reqOther', { time: when(store.req.at), until: when(store.req.at + REQ_WAIT) });
    reqDlg.querySelector('[data-req="later"]').textContent = t('rem.dismiss');
    reqDlg.querySelector('[data-req="cancel"]').textContent = t('sync.reqCancel');
    try { reqDlg.showModal(); } catch { reqDlg.show(); }
  }

  async function rotConfirm(typed, wipe) {
    const r = view.rot;
    if (!r || r.step !== 'confirm' || view.busy || !store.on) return undefined;
    r.typed = typed; r.wipe = wipe;
    if (cleanCode(typed) !== r.code) {
      view.err = t('sync.rotMismatch');
      render();
      return focusField('form[data-form="rot-confirm"] [name="code"]');
    }
    view.busy = true; view.err = '';
    render();
    // 刚好在同步：等它做完（最多 15 秒），不要悄悄跳过
    for (let i = 0; i < 150 && running; i++) await new Promise(res => setTimeout(res, 100));
    await syncNow();
    if (status !== 'ok' || !store.on) {
      view.busy = false;
      render();
      return A.toast(t('sync.errNetwork'));
    }
    rotating = true;
    try {
      await withLock(async () => {
        const old = await ensureKeys();
        if (!old) throw new SyncError('http', 'no keys');
        const k = await derive(r.code);
        const local = localDoc();
        local.req = NO_REQ();                    // 新的同步码从没有申请开始
        const gens = freshGens();
        const res = await putDoc(k, await encrypt(k, pack(local, gens)), 0, k.authRaw);
        if (res.conflict || !res.rev) throw new SyncError('http', 'could not create');
        await adoptKeys(k);
        store = { on: true, id: k.id, base: local, gens, rev: res.rev, last: Date.now(), seal: null, req: NO_REQ(), dev: store.dev || newDev() };
        saveStore();
        liveCode = r.code;
        const mark = wipe ? TOMB_WIPE : TOMB_KEEP;
        try { await tombstone(old, mark); } catch (err) {
          console.warn('[sync] old copy not replaced yet', err);
          await retire(old, mark);
        }
      });
      rotating = false;
      view = blankView();
      status = 'ok';
      showCode(true);                    // 新的同步码显示出来，下面就是「选一种方式保存」
      A.toast(t('sync.rotated'));
      if (stateKey(localDoc()) !== stateKey(store.base)) schedule(PUSH_DELAY);   // 更换期间又改了东西
      return undefined;
    } catch (err) {
      console.warn('[sync] rotate', err);
      rotating = false;
      view.busy = false;
      render();
      return A.toast(t('sync.errNetwork'));
    }
  }

  async function retire(k, mark) {
    try {
      const list = (await dbGet('retired')) || [];
      list.push({ id: k.id, authKey: k.authKey, mark });
      await dbSet(list, 'retired');
    } catch { /* 存不下就算了：旧的那份只有密文，没有同步码谁也解不开 */ }
  }
  async function cleanupRetired() {
    let list = null;
    try { list = await dbGet('retired'); } catch { return; }
    if (!Array.isArray(list) || !list.length) return;
    const left = [];
    for (const k of list) {
      try { await tombstone(k, k.mark === TOMB_KEEP ? TOMB_KEEP : TOMB_WIPE); } catch { left.push(k); }   // 上一版记下的没有 mark：当时是清空
    }
    try { await dbSet(left.length ? left : null, 'retired'); } catch { /* 下次再试 */ }
  }

  /* ---------- 停止、删除 ---------- */
  async function stopSync() {
    const ok = await A.ask({ title: t('sync.stopTitle'), text: t('sync.stopText'), ok: t('sync.stop') });
    if (!ok || !store.on) return;
    forget();
    A.toast(t('sync.stopped'));
  }

  // 删除云端数据：云端那一份真的删掉，其他设备下次同步时发现没有了就会停下来
  async function wipeCloud() {
    const ok = await A.ask({ title: t('sync.wipeTitle'), text: t('sync.wipeText'), ok: t('btn.delete'), danger: true });
    if (!ok || !store.on) return;
    try {
      const k = await ensureKeys();
      if (k) await deleteDoc(k);
      forget();
      A.toast(t('sync.wiped'));
    } catch (err) {
      console.warn('[sync]', err);
      A.toast(t('sync.errNetwork'));
    }
  }

  card.addEventListener('click', ev => {
    const btn = ev.target.closest('[data-sync]');
    if (!btn || btn.disabled) return undefined;
    switch (btn.dataset.sync) {
      case 'start': return startSync();
      case 'have': view.mode = 'join'; view.err = ''; render(); return focusField('[name="code"]');
      case 'cancel': view = blankView(); return render();
      case 'now': return syncNow();
      case 'show': return toggleCode();
      case 'copy': return copyCode();
      case 'seal-device': return sealWithDevice();
      case 'seal-pw': view.pwSet = true; view.err = ''; render(); return focusField('form[data-form="seal"] [name="pw"]');
      case 'pw-cancel': view.pwSet = false; view.pwAsk = false; view.err = ''; return render();
      case 'rotate': return rotateCode();
      case 'rot-cancel': return rotCancel();
      case 'rot-forgot': view.rot = { step: 'forgot' }; view.err = ''; return render();
      case 'rot-prf': return rotVerifyPrf();
      case 'rot-request': return rotRequest();
      case 'req-cancel': return reqCancel();
      case 'stop': return stopSync();
      case 'wipe': return wipeCloud();
      default: return undefined;
    }
  });
  card.addEventListener('submit', ev => {
    ev.preventDefault();
    if (view.busy) return;
    const form = ev.target;
    const value = name => { const el = form.querySelector(`[name="${name}"]`); return el ? el.value : ''; };
    if (form.dataset.form === 'join') { view.typed = value('code'); joinSync(view.typed); }
    else if (form.dataset.form === 'seal') sealWithPassword(value('pw'));
    else if (form.dataset.form === 'reveal') revealWithPassword(value('pw'));
    else if (form.dataset.form === 'rot-pw') rotVerifyPw(value('pw'));
    else if (form.dataset.form === 'rot-confirm') rotConfirm(value('code'), !!(form.querySelector('[name="wipe"]') || {}).checked);
  });
  card.addEventListener('input', ev => {
    if (ev.target.name !== 'code') return;
    if (ev.target.form && ev.target.form.dataset.form === 'rot-confirm') { if (view.rot) view.rot.typed = ev.target.value; }
    else view.typed = ev.target.value;
  });
  card.addEventListener('change', ev => {
    if (ev.target.name === 'wipe' && view.rot) view.rot.wipe = ev.target.checked;
  });
  // 新的同步码要手动输入一遍：不能粘贴，确认真的存下来了（存进密码管理器的话，从那里照着输入）
  card.addEventListener('paste', ev => {
    if (ev.target.closest && ev.target.closest('form[data-form="rot-confirm"]')) ev.preventDefault();
  });

  /* ================= 什么时候同步 ================= */
  // 记录、单价、计划、语言变了（app.js 每次保存、重画都会发 claim:update），主题、提醒、通知变了（claim:prefs）：
  // 和上次同步完的不一样就排一次上传
  const changed = () => {
    if (applying || !store.on) return;
    if (!store.base || stateKey(localDoc()) !== stateKey(store.base)) schedule(PUSH_DELAY);
  };
  document.addEventListener('claim:update', () => {
    if (!card.isConnected) return;
    if (renderedLang !== document.documentElement.lang) render();        // 换了语言
    if (view.revealed && card.offsetParent === null) hideCode();         // 离开了设置页
    changed();
  });
  document.addEventListener('claim:prefs', changed);

  // 切回这个页面、重新联网时，看看云端有没有别的设备传上来的新内容
  const wake = () => {
    if (store.on && document.visibilityState === 'visible' && Date.now() - store.last > WAKE_MS) schedule(0);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (view.revealed && !view.fresh) hideCode();
      // 切走了（手机上回到主屏幕、锁屏）：排着的上传马上做，手机很快就会把后台的页面停住。
      // 推送提醒到点时后台脚本按云端这份显示内容，所以刚加的事要赶在这之前传上去
      if (timer && store.on) schedule(0);
    } else wake();
  });
  window.addEventListener('focus', wake);
  window.addEventListener('online', () => { if (store.on) schedule(0); });
  window.addEventListener('offline', () => { if (store.on && status !== 'syncing') setStatus('offline'); });
  setInterval(() => {
    if (store.on && !running && document.visibilityState === 'visible' && Date.now() - store.last > POLL_MS) schedule(0);
  }, 30000);

  // 同一台设备上开着几个标签页：一个页面里开启 / 停止了同步、或改了记录，其他页面跟着变
  window.addEventListener('storage', ev => {
    // 另一个标签页把这个网站的数据整个清掉了（同步码换了，见 wipeSite）：这一页也重新打开，别把旧数据写回去
    if (ev.key === null) { location.reload(); return; }
    if (ev.key === SYNC_KEY) {
      const prev = store;
      store = loadStore();
      if (prev.on !== store.on || prev.id !== store.id) {
        keys = null;
        liveCode = '';
        view = blankView();
        status = 'idle';
        if (store.on) { mount(); schedule(0); } else if (card.isConnected) render();
      } else if (!eq(prev.seal, store.seal)) {
        if (store.seal && !view.revealed) liveCode = '';
        render();
      } else if (store.on && status !== 'syncing') {
        setStatus(status);
      }
    } else if (ev.key === STORE_KEY && store.on && ev.newValue) {
      let next = null;
      try { next = A.normalize(JSON.parse(ev.newValue)); } catch { next = null; }
      if (next && stateKey(next) !== stateKey(A.getState())) applyDoc(next);
    }
  });

  /* ================= 启动 ================= */
  cleanupRetired();                      // 以前更换同步码时没删成的旧数据
  if (store.on) {
    mount();
    syncNow();
  } else {
    probe().then(ok => { if (ok || store.on) mount(); });
    // 刚因为同步码在别的设备上换了而清掉了数据：说一声
    try {
      if (sessionStorage.getItem(WIPED_KEY)) {
        sessionStorage.removeItem(WIPED_KEY);
        A.ask({ title: t('sync.wipedTitle'), text: t('sync.wipedText'), ok: t('btn.ok') });
      }
    } catch { /* 忽略 */ }
  }
})();
