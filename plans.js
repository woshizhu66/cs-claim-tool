/* 计划（每天的待办清单）
 * 「计划」页按天记要做的事：可以填一个时间，做完了打勾。打开时显示今天，可以往前往后翻、跳到某一天。
 * 这一天的清单下面接着列出今天以后各天的计划（「接下来」，没有就不显示）。
 * 旁边几张小卡片：以前没做完的（可以挪到今天）、这一天排的工作（来自日历）。
 * 计划和记录存在一起（app.js 的 state.plans），所以会进备份文件，开了云同步时也会同步到其他设备。
 * 依赖 app.js 提供的 window.ClaimApp（plans / savePlans）；界面文字在 plan-lang.js，样式在 plans.css。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  const page = document.getElementById('page-plans');
  const addForm = document.getElementById('plan-add');
  if (!A || !page || !addForm) return;

  const { t, esc, uid, isDate, isTime, ymd, parseYmd, today, addDays, dayDiff } = A;
  const $ = (sel, root = document) => root.querySelector(sel);

  const MAX_TEXT = A.PLAN_MAX;
  const LEFT_MAX = 8;      // 「以前没做完的」最多列几条（全部挪到今天的按钮不受这个限制）

  const elTitle = $('#plan-title');
  const elDate = $('#plan-date');
  const elBody = $('#plan-body');
  const elAside = $('#plan-aside');

  /* ================= 数据 ================= */
  // 每次都从 app.js 取：云同步、别的标签页、导入备份都可能把整份列表换掉，不能留着旧的引用
  const items = () => A.plans;
  // 存下来。app.js 存完会发 claim:update，那是这里自己引起的，不用再重画一遍（见最下面）
  let saving = false;
  function save(list) {
    saving = true;
    try { A.savePlans(list); } finally { saving = false; }
  }

  // 一天里的顺序：没做完的在前；各自先按时间，没填时间的排在后面、按添加的先后
  const order = (a, b) =>
    (a.done - b.done) ||
    ((a.time ? 0 : 1) - (b.time ? 0 : 1)) ||
    (a.time < b.time ? -1 : a.time > b.time ? 1 : 0) ||
    (a.at - b.at);
  const onDay = d => items().filter(p => p.date === d).sort(order);
  const find = id => items().find(p => p.id === id);

  /* ================= 正在看哪一天 ================= */
  // null 表示「今天」：页面开过午夜后自动跟到新的一天
  let cur = null;
  const viewDate = () => cur || ymd(today());
  function go(d) {
    if (!isDate(d)) return;
    editing = null;
    cur = d === ymd(today()) ? null : d;
    render();
  }

  /* ================= 日期的说法（跟着界面语言） ================= */
  let fmtLocale = '';
  let longFmt = null;
  let relFmt = null;
  function formats() {
    if (fmtLocale === A.locale) return;
    fmtLocale = A.locale;
    longFmt = new Intl.DateTimeFormat(fmtLocale, { weekday: 'long', month: 'long', day: 'numeric' });
    try {
      const loc = Intl.RelativeTimeFormat.supportedLocalesOf([fmtLocale]).length ? fmtLocale : 'en';
      relFmt = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
    } catch { relFmt = null; }
  }
  const cap = s => (s ? s.charAt(0).toLocaleUpperCase(A.locale) + s.slice(1) : s);
  // 「今天」「明天」「3 天后」
  function relDay(day) {
    const n = dayDiff(today(), day);
    if (n === 0) return t('cal.today');
    return relFmt ? cap(relFmt.format(n, 'day')) : '';
  }
  // 小卡片里用的短日期：今天 / 明天 / 昨天，再远就写「周一 12月15日」
  function shortDay(day) {
    const n = dayDiff(today(), day);
    if (n === 0) return t('cal.today');
    if (Math.abs(n) === 1 && relFmt) return cap(relFmt.format(n, 'day'));
    return A.F.day.format(day);
  }

  /* ================= 画出来 ================= */
  const ICON_X = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  const ICON_MOVE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5"/></svg>';

  let editing = null;   // 正在改的那一条：{ id, text, time }（重画时保留输入框里还没保存的字）

  function itemRow(p) {
    if (editing && editing.id === p.id) {
      return `<li class="plan-item is-editing"><form class="plan-edit" data-id="${esc(p.id)}" novalidate>` +
        `<input class="input plan-edit-text" type="text" name="text" maxlength="${MAX_TEXT}" value="${esc(editing.text)}" aria-label="${esc(t('plan.edit'))}">` +
        `<input class="input plan-add-time" type="time" name="time" value="${esc(editing.time)}" aria-label="${esc(t('side.time'))}">` +
        `<button type="submit" class="btn btn-sm">${esc(t('btn.save'))}</button>` +
        `<button type="button" class="btn btn-sm btn-plain" data-plan="cancel-edit">${esc(t('btn.cancel'))}</button>` +
        `</form></li>`;
    }
    return `<li class="plan-item${p.done ? ' is-done' : ''}">` +
      `<input type="checkbox" class="plan-check" data-id="${esc(p.id)}"${p.done ? ' checked' : ''} aria-label="${esc(p.text)}">` +
      (p.time ? `<span class="plan-time">${esc(p.time)}</span>` : '') +
      // <bdi>：从右往左的语言里，自己写的内容保持自己的方向
      `<button type="button" class="plan-text" data-plan="edit" data-id="${esc(p.id)}" title="${esc(t('plan.edit'))}"><bdi>${esc(p.text)}</bdi></button>` +
      `<button type="button" class="icon-btn plan-x" data-plan="remove" data-id="${esc(p.id)}" ` +
      `aria-label="${esc(t('btn.delete'))}" title="${esc(t('btn.delete'))}">${ICON_X}</button></li>`;
  }

  function bodyHtml(d) {
    const list = onDay(d);
    if (!list.length) return `<p class="plan-empty">${esc(t('plan.empty'))}</p>`;
    const done = list.filter(p => p.done).length;
    const pct = Math.round((done / list.length) * 100);
    return `<div class="plan-progress">` +
      `<span class="plan-progress-text">${esc(t('plan.progress', { done, n: list.length }))}</span>` +
      `<div class="plan-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${done}" ` +
      `aria-label="${esc(t('plan.progress', { done, n: list.length }))}"><i style="width:${pct}%"></i></div></div>` +
      (done === list.length ? `<p class="plan-alldone">${esc(t('plan.allDone'))}</p>` : '') +
      `<ul class="plan-list">${list.map(itemRow).join('')}</ul>` +
      (done ? `<div class="plan-foot"><button type="button" class="btn btn-sm btn-plain" data-plan="clear-done">${esc(t('plan.clearDone'))}</button></div>` : '');
  }

  // 以前没做完的：日期在今天之前、还没打勾的
  function leftoverCard() {
    const td = ymd(today());
    const list = items().filter(p => !p.done && p.date < td)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : order(a, b)));
    if (!list.length) return '';
    const rows = list.slice(0, LEFT_MAX).map(p =>
      `<li class="plan-mini">` +
      `<input type="checkbox" class="plan-check" data-id="${esc(p.id)}" aria-label="${esc(p.text)}">` +
      `<button type="button" class="plan-mini-main" data-plan="go" data-date="${esc(p.date)}">` +
      `<bdi class="plan-mini-text">${esc(p.text)}</bdi><span class="plan-mini-when">${esc(shortDay(parseYmd(p.date)))}${p.time ? ` <bdi>${esc(p.time)}</bdi>` : ''}</span></button>` +
      `<button type="button" class="icon-btn plan-move" data-plan="move" data-id="${esc(p.id)}" ` +
      `aria-label="${esc(t('plan.moveToday'))}" title="${esc(t('plan.moveToday'))}">${ICON_MOVE}</button></li>`).join('');
    return `<section class="card plan-card plan-leftover"><span class="eyebrow" aria-hidden="true">carry · over</span>` +
      `<div class="plan-card-head"><h3 class="plan-card-h">${esc(t('plan.leftover'))}</h3><span class="plan-count">${list.length}</span></div>` +
      `<ul class="plan-minis">${rows}</ul>` +
      `<button type="button" class="add-inline" data-plan="move-all">${esc(t('plan.moveAll'))}</button></section>`;
  }

  // 这一天在日历里排的工作（点一下打开编辑弹窗，和日历里一样）
  function workCard(d) {
    const list = A.between(d, d);
    if (!list.length) return '';
    const rows = list.map(e => {
      const time = A.timeLabel(e);
      const star = A.isStar && A.isStar(e);     // 加了星标的重要工作：描边 + 一颗星（star.css）
      return `<button type="button" class="next-row t-${e.type}${star ? ' is-star' : ''}" data-action="edit" data-id="${esc(e.id)}">` +
        `<span class="next-type">${star ? A.starIcon() : ''}${A.TYPES[e.type].label}</span>` +
        `<span class="next-qty">${A.fmtQty(e.type, A.qtyOf(e))}</span>` +
        `<span class="next-when">${time ? `<bdi>${time}</bdi>` : esc(t('cal.noTime'))}` +
        `${e.note ? ` · <bdi>${esc(e.note)}</bdi>` : ''}</span></button>`;
    }).join('');
    return `<section class="card plan-card"><span class="eyebrow" aria-hidden="true">shift · log</span>` +
      `<h3 class="plan-card-h">${esc(t('plan.work'))}</h3>${rows}</section>`;
  }

  // 接下来：今天以后有计划的日子，一天一组，直接列出内容（打勾、改、删都和上面这一天的一样）。
  // 正在看的那一天上面已经列了，这里不重复；今天以后一条计划也没有时整块不显示。点日期跳到那一天
  function laterHtml(d) {
    const td = ymd(today());
    const days = [...new Set(items().filter(p => p.date > td && p.date !== d).map(p => p.date))].sort();
    if (!days.length) return '';
    return `<section class="plan-later" aria-label="${esc(t('plan.coming'))}">` +
      `<h3 class="plan-card-h">${esc(t('plan.coming'))}</h3>` +
      days.map(k => {
        const day = parseYmd(k);
        const rel = relDay(day);
        return `<div class="plan-later-day">` +
          `<button type="button" class="plan-later-date" data-plan="go" data-date="${k}">` +
          `<span>${esc(A.F.day.format(day))}</span>${rel ? `<small>${esc(rel)}</small>` : ''}</button>` +
          `<ul class="plan-list">${onDay(k).map(itemRow).join('')}</ul></div>`;
      }).join('') + `</section>`;
  }

  function render() {
    if (page.hidden) return;
    formats();
    if (editing && !find(editing.id)) editing = null;    // 正在改的那一条被别处删掉了
    const d = viewDate();
    const day = parseYmd(d);
    const rel = dayDiff(today(), day) === 0 ? t('cal.today') : relDay(day);
    elTitle.innerHTML = `<span>${esc(cap(longFmt.format(day)))}</span>${rel ? `<small>${esc(rel)}</small>` : ''}`;
    elDate.value = d;

    // 重画会换掉里面的元素：先记下正在改的字和键盘焦点，画完放回去
    const ed = $('.plan-edit', elBody);
    if (ed && editing && ed.dataset.id === editing.id) { editing.text = ed.elements.text.value; editing.time = ed.elements.time.value; }
    const el = document.activeElement;
    const focus = el && (elBody.contains(el) || elAside.contains(el))
      ? { plan: el.dataset.plan, id: el.dataset.id, date: el.dataset.date, check: el.classList.contains('plan-check'), name: el.name } : null;

    elBody.innerHTML = bodyHtml(d) + laterHtml(d);
    elAside.innerHTML = leftoverCard() + workCard(d);
    elAside.hidden = !elAside.innerHTML;

    const edNow = $('.plan-edit', elBody);
    if (edNow) {
      const input = focus && focus.name === 'time' ? edNow.elements.time : edNow.elements.text;
      input.focus();
    } else if (focus) {
      const attr = (k, v) => (v ? `[data-${k}="${CSS.escape(v)}"]` : '');
      const sel = focus.check ? `.plan-check${attr('id', focus.id)}`
        : focus.plan ? `${attr('plan', focus.plan)}${attr('id', focus.id)}${attr('date', focus.date)}` : '';
      const back = sel && page.querySelector(sel);
      if (back) back.focus();
    }
  }

  /* ================= 改动 ================= */
  function commit() { save(); render(); }

  addForm.addEventListener('submit', ev => {
    ev.preventDefault();
    const f = addForm.elements;
    const text = f.text.value.trim();
    if (!text) return f.text.focus();
    items().push({ id: uid(), date: viewDate(), text: text.slice(0, MAX_TEXT), time: isTime(f.time.value) ? f.time.value : '', done: false, at: Date.now() });
    f.text.value = '';
    f.time.value = '';
    commit();
    f.text.focus();       // 接着写下一条
  });

  function startEdit(id) {
    const p = find(id);
    if (!p) return;
    const open = $('.plan-edit', elBody);       // 另一行还开着：先把它存下来
    if (open) applyEdit(open);
    editing = { id, text: p.text, time: p.time };
    render();
    const input = $('.plan-edit-text', elBody);
    if (input) input.setSelectionRange(input.value.length, input.value.length);
  }

  // 把改的那一行存下来（不重画）；返回有没有改动。清空了文字当作没改
  function applyEdit(form) {
    const p = find(form.dataset.id);
    editing = null;
    if (!p) return false;
    const text = form.elements.text.value.trim();
    const time = isTime(form.elements.time.value) ? form.elements.time.value : '';
    if (!text || (text === p.text && time === p.time)) return false;
    p.text = text.slice(0, MAX_TEXT);
    p.time = time;
    save();
    return true;
  }

  function saveEdit(form) {
    const changed = applyEdit(form);
    render();
    if (changed) A.toast(t('toast.updated'));
  }

  function remove(id) {
    const left = items().filter(p => p.id !== id);
    if (left.length === items().length) return;
    if (editing && editing.id === id) editing = null;
    save(left);
    render();
    A.toast(t('toast.deleted'));
    $('.plan-add-text', addForm).focus();   // 删掉的那一行没了，焦点放回输入框
  }

  function moveToToday(ids) {
    const td = ymd(today());
    let n = 0;
    for (const p of items()) {
      if (ids.includes(p.id) && p.date !== td) { p.date = td; p.at = Date.now() + n; n++; }
    }
    if (!n) return;
    commit();
    A.toast(t('plan.moved'));
  }

  async function clearDone() {
    const d = viewDate();
    if (!items().some(p => p.date === d && p.done)) return;
    const ok = await A.ask({ title: t('plan.clearTitle'), text: t('del.text'), ok: t('btn.delete'), danger: true });
    if (!ok) return;
    save(items().filter(p => !(p.date === d && p.done)));
    render();
    A.toast(t('toast.deleted'));
  }

  /* ================= 事件 ================= */
  page.addEventListener('click', ev => {
    const el = ev.target.closest('[data-plan]');
    if (!el) return;
    const d = el.dataset;
    switch (d.plan) {
      case 'prev': return go(ymd(addDays(parseYmd(viewDate()), -1)));
      case 'next': return go(ymd(addDays(parseYmd(viewDate()), 1)));
      case 'today': return go(ymd(today()));
      case 'go': return go(d.date);
      case 'edit': return startEdit(d.id);
      case 'cancel-edit': editing = null; return render();
      case 'remove': return remove(d.id);
      case 'move': return moveToToday([d.id]);
      case 'move-all': {
        const td = ymd(today());
        return moveToToday(items().filter(p => !p.done && p.date < td).map(p => p.id));
      }
      case 'clear-done': return clearDone();
    }
  });

  page.addEventListener('change', ev => {
    const el = ev.target;
    if (el === elDate) return go(el.value);
    if (!el.classList.contains('plan-check')) return;
    const p = find(el.dataset.id);
    if (!p) return;
    p.done = el.checked;
    commit();
  });

  page.addEventListener('submit', ev => {
    const form = ev.target.closest('.plan-edit');
    if (!form) return;
    ev.preventDefault();
    saveEdit(form);
  });

  page.addEventListener('keydown', ev => {
    const form = ev.target.closest && ev.target.closest('.plan-edit');
    if (form && ev.key === 'Escape') {
      ev.preventDefault();
      const id = form.dataset.id;
      editing = null;
      render();
      const back = page.querySelector(`.plan-text[data-id="${CSS.escape(id)}"]`);
      if (back) back.focus();
    }
  });

  // 改的那一行里的「保存」「取消」：按下去时不抢走输入框的焦点（有的浏览器点按钮不给按钮焦点，会被当成点到了外面）
  page.addEventListener('mousedown', ev => {
    if (ev.target.closest('.plan-edit button')) ev.preventDefault();
  });

  // 焦点离开改的那一行（点到别处、按 Tab 出去）：保存。只换掉这一行，不整页重画，
  // 免得刚按下去的那个按钮被换掉、点击落空；顺序等下一次重画再排
  page.addEventListener('focusout', ev => {
    const form = ev.target.closest && ev.target.closest('.plan-edit');
    if (!form || !form.isConnected || !editing || editing.id !== form.dataset.id) return;
    if (ev.relatedTarget && form.contains(ev.relatedTarget)) return;
    const li = form.closest('li');
    const changed = applyEdit(form);
    const p = find(form.dataset.id);
    if (p) li.outerHTML = itemRow(p); else li.remove();
    if (changed) A.toast(t('toast.updated'));
  });

  // 切到这一页、换了语言、日历里的工作变了、云同步或别的标签页带来了新的计划（app.js 发 claim:update）：重画。
  // 这一页自己存计划时发的那一次跳过：已经重画过了，而且改的那一行离开焦点时只换了那一行，
  // 这时整页重画会把鼠标正按着的按钮换掉，点击就落空了
  let queued = false;
  document.addEventListener('claim:update', () => {
    if (saving || queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; render(); });
  });

  // 页面开过了午夜：「今天」换成新的一天，以前没做完的也跟着变
  let lastDay = ymd(today());
  function checkDay() {
    const td = ymd(today());
    if (td === lastDay) return;
    lastDay = td;
    if (!editing) render();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
  setInterval(checkDay, 60 * 1000);
})();
