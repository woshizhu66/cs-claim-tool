/* 推送提醒的定时任务（不是网站的一部分，不会随网站部署）。
 *
 * Cloudflare Pages 不能按时间自动运行代码，所以另建一个很小的 Worker，每分钟敲一下网站的 /api/push/tick，
 * 由网站（_worker.js）把到点的推送发出去。这个 Worker 自己不存任何东西，也不需要数据库或密钥：
 * /api/push/tick 谁来调都一样，20 秒内只真正跑一次。
 *
 * 建法（只要做一次）：Cloudflare 后台 → Workers 和 Pages → 创建 → 从 Hello World 开始，名字随意（例如 claim-push-tick），
 * 把下面的代码整段贴进去、部署；再到这个 Worker 的「设置 → 触发事件 → Cron 触发器」加一条：* * * * *（每分钟）。
 */
export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(fetch('https://cs-claim-tool.pages.dev/api/push/tick', { method: 'POST' }));
  },
  // 直接打开这个 Worker 的网址时也敲一次，方便检查（返回网站的回应，例如 {"ok":true,"sent":0}）
  async fetch() {
    return fetch('https://cs-claim-tool.pages.dev/api/push/tick', { method: 'POST' });
  },
};
