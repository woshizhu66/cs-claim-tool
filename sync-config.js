/* 云同步（sync.js）的配置。
 * endpoint：同步服务的地址。
 *   - 网站和 _worker.js 一起放在 Cloudflare Pages 上时，保持 '/api/sync'，不用改；
 *   - 同步服务单独放在别处（比如一个独立的 Worker）时，填完整地址，
 *     例如 'https://xxx.workers.dev/api/sync'；
 *   - 留空则页面上不出现云同步。地址连不上、或那边没有同步服务时，页面上同样不出现。
 * 这里不需要也不应该填任何密钥：数据在各人的设备上加密，云端只存密文。
 */
window.CLAIM_SYNC = {
  endpoint: '/api/sync',
};
