"""本地测试云同步用的小服务（只在开发时用，不属于网站本身）。

这台电脑上没有 Node / wrangler，没法在本地跑 Cloudflare 的运行环境。这里换个办法，
让真正的 _worker.js 原样跑起来：
  1. 像普通的静态服务器一样发出上一级目录里的网页文件；
  2. /__d1 用 Python 自带的 SQLite 冒充 D1 数据库（D1 本身就是 SQLite），数据只放在内存里，关掉就没了；
  3. 把 /sync-config.js 换成「配置 + 一小段垫片」：垫片接住页面发往 /api/sync 的请求，在页面里
     加载 _worker.js 并把请求交给它，它要用的数据库（env.DB）转到 /__d1。
这样测到的是 _worker.js 的真实代码和真实的 SQL，不改动项目里的任何文件，也不会连到 Cloudflare。

用法：  python dev/mock_sync_server.py [端口，默认 8793]
然后打开 http://localhost:8793/ 。同一台电脑上想模拟「两台设备」：一个标签页开
http://localhost:8793/ ，另一个开 http://127.0.0.1:8793/ ，两个地址的浏览器存储是分开的。

调试用：
  GET /__dev/rows        看数据库里存了什么（只有密文）
  GET /__upstream?url=   替页面里跑的 _worker.js 去取 UCD 官网（hub.ucd.ie）的公开页面：浏览器自己取不了别的网站
                         （跨域限制）。只认 hub.ucd.ie；取过的留在内存里，重复测试不会一直去官网取
                         （GET /__upstream?clear 清掉，下次重新取）
  GET /__dev/fail/on     让数据库之后的操作都出错（/__dev/fail/off 恢复）
  POST /__push/<名字>    冒充推送服务：收下推送（_worker.js 发的），GET /__push/<名字> 取回最近收到的那条
                         （body 用 base64，加上请求头），测试推送的加密和 VAPID 签名用
  页面里 window.__syncDev.down = true      这个页面发出的同步请求都返回 500
         window.__syncDev.down = 'offline' 这个页面发出的同步请求都连不上
         window.__syncDev.log              这个页面发过的同步请求
"""
import json
import sqlite3
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent

db = sqlite3.connect(":memory:", check_same_thread=False)
db.row_factory = sqlite3.Row
lock = threading.Lock()
state = {"fail": False}
pushes = {}   # /__push/<名字> 收到的最近一条推送
upstream = {}  # /__upstream 取过的官网页面：网址 → (状态, 类型, 内容)


def fetch_upstream(url):
    """取 hub.ucd.ie 上的公开页面，解开 gzip（官网不管请求头怎么写都压缩）"""
    import gzip
    import urllib.error
    import urllib.request
    if url in upstream:
        return upstream[url]
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (local test)", "Accept-Encoding": "gzip"})
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            status, ctype, data = res.status, res.headers.get("Content-Type", "text/plain"), res.read()
            if res.headers.get("Content-Encoding") == "gzip" or data[:2] == b"\x1f\x8b":
                data = gzip.decompress(data)
    except urllib.error.HTTPError as err:
        return err.code, "text/plain", err.read()
    upstream[url] = (status, ctype, data)
    return upstream[url]

CONFIG_JS = r"""window.CLAIM_SYNC = { endpoint: '/api/sync' };

// —— 以下是本地测试用的垫片（dev/mock_sync_server.py 发出的），正式网站上没有 ——
(() => {
  const realFetch = window.fetch.bind(window);
  // 冒充 D1：prepare(sql).bind(...).first() / run() / all()
  const d1 = async (sql, params) => {
    const res = await realFetch('/__d1', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sql, params }) });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || 'D1_ERROR');
    return out;
  };
  const statement = (sql, params = []) => ({
    bind: (...values) => statement(sql, values),
    first: async column => { const row = (await d1(sql, params)).results[0] || null; return row && column ? row[column] : row; },
    run: () => d1(sql, params),
    all: () => d1(sql, params),
  });
  const env = { DB: { prepare: sql => statement(sql) }, ASSETS: { fetch: request => realFetch(request) } };
  let worker = null;
  const dev = window.__syncDev = { down: false, log: [] };
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    // _worker.js 去 UCD 官网取模块列表（/api/modules）：转给本地服务代取
    if (url.hostname === 'hub.ucd.ie') return realFetch('/__upstream?url=' + encodeURIComponent(url.href), init);
    const mine = url.origin === location.origin && /^\/api\/(sync|push|modules)(\/|$)/.test(url.pathname);
    if (!mine) return realFetch(input, init);
    const method = (init && init.method) || 'GET';
    if (dev.down === 'offline') { dev.log.push(`${method} ${url.pathname} -> (offline)`); throw new TypeError('Failed to fetch (simulated)'); }
    if (dev.down) { dev.log.push(`${method} ${url.pathname} -> 500 (simulated)`); return new Response('simulated failure', { status: 500 }); }
    worker = worker || (await import('/_worker.js')).default;
    const res = await worker.fetch(new Request(url, init), env);
    dev.log.push(`${method} ${url.pathname} -> ${res.status}`);
    return res;
  };
})();
"""


def run_sql(sql, params):
    """按 D1 的样子返回：{ success, results, meta: { changes } }"""
    with lock:
        cur = db.execute(sql, params)
        rows = [dict(r) for r in cur.fetchall()] if cur.description else []
        db.commit()
        return {"success": True, "results": rows, "meta": {"changes": max(cur.rowcount, 0), "last_row_id": cur.lastrowid or 0}}


class Handler(SimpleHTTPRequestHandler):
    # Windows 上 .js 的类型可能被注册表改成 text/plain，那样浏览器不肯把 _worker.js 当模块加载
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".css": "text/css", ".html": "text/html"}

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.command, self.path))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_body(self, code, data, ctype):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def send_json(self, code, body):
        self.send_body(code, json.dumps(body).encode("utf-8"), "application/json; charset=utf-8")

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/sync-config.js":
            return self.send_body(200, CONFIG_JS.encode("utf-8"), "text/javascript; charset=utf-8")
        if path == "/__dev/rows":
            try:
                rows = run_sql("SELECT id, rev, length(c) AS length, substr(c, 1, 32) AS head, substr(auth, 1, 6) AS auth_head FROM vaults", [])["results"]
            except sqlite3.Error:
                rows = []       # 表还没建（还没有过同步请求）
            return self.send_json(200, rows)
        if path.startswith("/__push/"):
            return self.send_json(200, pushes.get(path[len("/__push/"):]) or {})
        if path == "/__upstream":
            from urllib.parse import parse_qs
            query = urlsplit(self.path).query
            if query == "clear":
                upstream.clear()
                return self.send_json(200, {"cleared": True})
            url = (parse_qs(query).get("url") or [""])[0]
            if urlsplit(url).scheme != "https" or urlsplit(url).hostname != "hub.ucd.ie":
                return self.send_json(400, {"error": "only https://hub.ucd.ie/"})
            try:
                status, ctype, data = fetch_upstream(url)
            except OSError as err:
                return self.send_json(502, {"error": "upstream: %s" % err})
            return self.send_body(status, data, ctype)
        if path in ("/__dev/fail/on", "/__dev/fail/off"):
            state["fail"] = path.endswith("on")
            return self.send_json(200, {"fail": state["fail"]})
        return super().do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path.startswith("/__push/"):
            import base64
            data = self.rfile.read(int(self.headers.get("Content-Length") or 0))
            pushes[path[len("/__push/"):]] = {"body": base64.b64encode(data).decode(), "headers": {k: v for k, v in self.headers.items()}}
            return self.send_json(201, {"ok": True})
        if path != "/__d1":
            return self.send_json(404, {"error": "not found"})
        if state["fail"]:
            return self.send_json(500, {"error": "simulated database failure"})
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
            return self.send_json(200, run_sql(str(body.get("sql") or ""), list(body.get("params") or [])))
        except (ValueError, sqlite3.Error) as err:
            return self.send_json(500, {"error": "D1_ERROR: %s" % err})


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8793
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    print("serving %s on http://localhost:%d/ (_worker.js runs in the page, D1 is in-memory SQLite)" % (ROOT, port), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
