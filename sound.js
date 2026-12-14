/* 提醒声音：「开始前提醒」的提示窗口弹出时响一下。
 * - 设置里「推送提醒」下面一行（没有推送那一行就排在「开始前提醒」下面）：选一种声音或「不响」，旁边「试听」。
 *   每台设备自己选（存在这台设备上，不同步），默认不响。
 * - 声音由 Web Audio 当场合成，不用声音文件。
 * - 要这台设备开着「推送提醒」才响（push.js 的 A.pushOn）：关了推送，页面一点声音都不出；没开推送时这一行变灰。
 * - 只在提示窗口真的出现在眼前时响：页面在后台标签页、窗口最小化时不响（那时没有窗口可看，到点的提醒由推送
 *   发系统通知，声音由系统决定）。有声音就一定有窗口。浏览器要页面被点过一下才肯出声，所以第一次点页面任意处时顺便把声音准备好。
 * - 页面关着时收到的推送通知（sw.js），声音和振动由手机 / 电脑系统的通知设置决定，网页管不了。
 * 怎么知道提示窗口弹出了：不改 side.js，看它的提示窗口（.alert-dialog）——
 *   窗口打开、或者开着时又多了几件事，就响；窗口开着时每分钟刷新一次文字，件数不变，不响。
 * 依赖 app.js 的 window.ClaimApp、side.js 建的提示窗口；文字在 sound-lang.js（snd.*）。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  const AC = window.AudioContext || window.webkitAudioContext;
  const anchor = document.getElementById('push-on') || document.getElementById('alert-lead');
  const anchorRow = anchor && anchor.closest('.pref-row');
  if (!A || !AC || !anchorRow) return;

  const { t } = A;
  const KEY = 'cs-claim-tool:sound';     // 这台设备选的声音
  const SOUNDS = ['chime', 'beeps', 'soft'];
  const pushOn = () => !!(A.pushOn && A.pushOn());
  const choice = () => { try { const v = localStorage.getItem(KEY); return SOUNDS.includes(v) ? v : 'off'; } catch { return 'off'; } };
  const setChoice = v => { try { localStorage.setItem(KEY, v); } catch { /* 存不了就只管这一次 */ } };

  /* ================= 合成声音 ================= */
  let ctx = null;
  const audio = () => { if (!ctx) { try { ctx = new AC(); } catch { ctx = null; } } return ctx; };

  // 一个音：频率、开始（秒，相对现在）、长度、音色、最大音量；起音很短，然后按指数衰减，听起来像敲出来的
  function tone(c, at, freq, len, type = 'sine', peak = 0.22) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
    osc.connect(gain).connect(c.destination);
    osc.start(at);
    osc.stop(at + len + 0.05);
  }

  const PLAY = {
    // 叮咚：高音再低音
    chime: (c, s) => { tone(c, s, 1318.5, 0.9); tone(c, s + 0.28, 1046.5, 1.2); },
    // 嘀嘀：两组三声短促的提示音，最醒目
    beeps: (c, s) => {
      for (const g of [0, 0.75]) for (const i of [0, 1, 2]) tone(c, s + g + i * 0.16, 1760, 0.11, 'triangle', 0.18);
    },
    // 轻柔：低一点的三个音往上走
    soft: (c, s) => { tone(c, s, 523.25, 0.9, 'sine', 0.16); tone(c, s + 0.18, 659.25, 0.9, 'sine', 0.16); tone(c, s + 0.36, 783.99, 1.4, 'sine', 0.16); },
  };

  async function play(name = choice()) {
    if (!PLAY[name]) return;
    const c = audio();
    if (!c) return;
    try { if (c.state !== 'running') await c.resume(); } catch { /* 浏览器不让出声：提示窗口照样弹 */ }
    if (c.state !== 'running') return;
    PLAY[name](c, c.currentTime + 0.03);
  }

  // 浏览器要页面被点过才让出声：第一次点页面（或按键）时把声音准备好，之后提示窗口弹出时就能直接响
  const unlockEvents = ['pointerup', 'touchend', 'keydown'];
  function unlock() {
    if (choice() === 'off') return;
    const c = audio();
    if (!c) return;
    const done = () => { if (c.state === 'running') for (const ev of unlockEvents) document.removeEventListener(ev, unlock, true); };
    if (c.state === 'running') return done();
    c.resume().then(done, () => {});
    return undefined;
  }
  for (const ev of unlockEvents) document.addEventListener(ev, unlock, true);

  /* ================= 提示窗口弹出时响 ================= */
  const dlg = document.querySelector('.alert-dialog');
  const list = dlg && dlg.querySelector('.alert-list');
  if (dlg && list) {
    let shown = 0;
    new MutationObserver(records => {
      const n = dlg.open ? list.children.length : 0;
      // 刚打开（open 从没有变成有）：就算关上和再打开挤在同一刻、件数看着没变，也算新的一次
      const opened = records.some(r => r.attributeName === 'open' && r.oldValue === null);
      // 页面不在眼前（document.hidden）时不响：听得到却看不到窗口，只会让人摸不着头脑。件数照样记下，回来时不补响
      if (n > 0 && (opened || n > shown) && !document.hidden && pushOn()) play();
      shown = n;
    }).observe(dlg, { attributes: true, attributeFilter: ['open'], attributeOldValue: true, childList: true, subtree: true });
  }

  /* ================= 设置里的一行 ================= */
  const row = document.createElement('div');
  row.className = 'pref-row rem-row';
  row.innerHTML = '<div class="rem-info"><span class="pref-label" id="snd-label"></span><span class="rem-desc" id="snd-desc"></span></div>' +
    '<div class="rem-controls snd-controls">' +
    '<label class="select-wrap plain"><select id="snd-pick" aria-labelledby="snd-label"></select>' +
    '<svg class="i-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3"/></svg></label>' +
    '<button type="button" class="btn btn-sm" id="snd-test"></button></div>';
  anchorRow.insertAdjacentElement('afterend', row);
  const pick = row.querySelector('#snd-pick');
  const test = row.querySelector('#snd-test');

  let lang = '';
  function render() {
    if (lang !== document.documentElement.lang) {
      lang = document.documentElement.lang;
      row.querySelector('#snd-label').textContent = t('snd.label');
      row.querySelector('#snd-desc').textContent = t('snd.desc');
      test.textContent = t('snd.test');
      pick.innerHTML = ['off', ...SOUNDS].map(v => `<option value="${v}">${A.esc(t(`snd.${v}`))}</option>`).join('');
    }
    const v = choice();
    if (pick.value !== v) pick.value = v;
    const live = pushOn();
    pick.disabled = !live;
    test.disabled = !live || v === 'off';
  }

  pick.addEventListener('change', () => {
    setChoice(SOUNDS.includes(pick.value) ? pick.value : 'off');
    render();
    play();          // 选了就响一下，也顺便让浏览器允许出声
  });
  test.addEventListener('click', () => play());
  // 别的标签页改了
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) render(); });
  document.addEventListener('claim:update', render);
  document.addEventListener('claim:push', render);      // 推送开了 / 关了（push.js）
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  render();
})();
