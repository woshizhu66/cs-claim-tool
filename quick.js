/* 日历上的快捷操作：复制、剪切（挪到别的日期）、粘贴、拖动、快速删除、删除全部重复。
 * · 右键（手机上长按）一条工作：编辑 / 复制 / 剪切 / 标为已申报 / 加星标 / 删除 / 删除全部重复；右键一天：粘贴到这一天 / 添加工作。
 * · 键盘：鼠标指着（或键盘焦点在）一条工作时 Ctrl+C 复制、Ctrl+X 剪切、Delete 删除；指着一天时 Ctrl+V 粘贴（Mac 用 ⌘）。
 * · 复制或剪切以后，日历上面出现一条提示，这时点哪一天就粘贴到哪一天（复制的可以连着粘贴好几天，按 Esc 或「取消」结束）。
 * · 拖动一条工作到别的日期就是挪过去；按住 Ctrl（Mac 上按住 Option）拖就是复制一份。
 * 复制出来的是新的一条：开始、结束时间和其他内容都一样，但还没申报，也不算在原来那一组重复里。
 * 删除、粘贴、挪动以后提示条里有「撤销」。和别的工作时间重叠时不粘贴，提示是哪一条。
 * 公共假日什么都不能粘贴、拖过去，右键那一天也没有「粘贴 / 添加工作」，只说为什么；周末只能放监考（app.js 的 offDay）。
 * 「删除全部重复」：一次「重复」加出来的几条共用一个 series（app.js 添加时写上）；以前加的没有 series，
 * 就找内容完全一样、而且同一个星期几或同一个几号的那些。会先问一下，列出条数和日期范围。
 * 文字在 quick-lang.js（qk. 开头的词条）；要用 app.js 提供的接口（window.ClaimApp），排在它后面。
 */
(() => {
  'use strict';

  const A = window.ClaimApp;
  const page = document.getElementById('page-calendar');
  const dlg = document.getElementById('entry-dialog');
  if (!A || !page) return;
  const { t, esc, toast, ask, uid } = A;

  const MOD = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl+';
  const byId = id => A.entries.find(e => e.id === id) || null;
  const dayLabel = date => A.md(A.parseYmd(date));
  // 一条工作的简短说明，例如「Invigilation · 09:00 – 12:00 · COMP10010」
  const label = e => [A.TYPES[e.type].label, A.timeLabel(e), e.note].filter(Boolean).join(' · ');
  const undo = run => ({ label: t('qk.undo'), run: () => { run(); toast(t('qk.undone')); } });

  /* ================= 改记录 ================= */
  // 和这一天别的工作时间重叠：不改，提示是哪一条
  function clashes(entry, date) {
    const c = A.findOverlap({ ...entry, date }, [date]);
    if (!c) return false;
    toast(t('err.overlap', { date: A.F.day.format(A.parseYmd(c.date)), time: A.timeLabel(c), type: A.TYPES[c.type].label }));
    return true;
  }

  // 公共假日什么都不能加，周末只能加监考（app.js 的 offDay）：这种工作不能放的日子不粘贴、不挪过去，提示为什么
  const isOff = (date, type) => !!(A.offDay && A.offDay(date, type));
  const isHoliday = date => !!(A.holidayAt && A.holidayAt(date));
  function blocked(date, type) {
    if (!isOff(date, type)) return false;
    toast(A.offText(date, type));
    return true;
  }

  // 复制一份到 date：新的一条，还没申报，不算在原来那一组重复里
  function copyTo(src, date) {
    if (blocked(date, src.type)) return false;
    const { claimed: _c, claimedOn: _o, series: _s, ...rest } = src;
    const e = { ...rest, id: uid(), date };
    if (clashes(e, date)) return false;
    A.setEntries([...A.entries, e]);
    toast(t('qk.pasted', { date: dayLabel(date) }), undo(() => A.setEntries(A.entries.filter(x => x.id !== e.id))));
    return true;
  }

  // 挪到 date：还是原来那一条（申报状态、所属的重复都不变）
  function moveTo(cur, date) {
    if (cur.date === date) return true;
    if (blocked(date, cur.type) || clashes(cur, date)) return false;
    const from = cur.date;
    const setDate = d => A.setEntries(A.entries.map(x => (x.id === cur.id ? { ...x, date: d } : x)));
    setDate(date);
    toast(t('qk.moved', { date: dayLabel(date) }), undo(() => setDate(from)));
    return true;
  }

  // 加上 / 去掉星标（重要）：还是原来那一条，只改这一项
  function toggleStar(cur) {
    const on = !A.isStar(cur);
    A.setEntries(A.entries.map(x => {
      if (x.id !== cur.id) return x;
      const { star: _s, ...rest } = x;
      return on ? { ...rest, star: true } : rest;
    }));
    toast(t(on ? 'star.marked' : 'star.unmarked'));
  }

  // 删掉这几条；「撤销」放回来（这期间别处又有同一条的就不重复放）
  function remove(ids, msg) {
    const want = new Set(ids);
    const gone = A.entries.filter(e => want.has(e.id));
    if (!gone.length) return;
    A.setEntries(A.entries.filter(e => !want.has(e.id)));
    toast(msg, undo(() => {
      const have = new Set(A.entries.map(e => e.id));
      A.setEntries([...A.entries, ...gone.filter(e => !have.has(e.id))]);
    }));
  }

  /* ================= 一组重复 ================= */
  const SAME = ['type', 'start', 'end', 'hours', 'count', 'weight', 'note', 'location', 'rate'];
  // 和 e 同一次「重复」加出来的全部（含 e 自己），按日期排
  function seriesOf(e) {
    let list;
    if (e.series) list = A.entries.filter(x => x.series === e.series);
    else {
      const d = A.parseYmd(e.date);
      list = A.entries.filter(x => {
        if (x.series || !SAME.every(k => x[k] === e[k])) return false;
        const y = A.parseYmd(x.date);
        return y.getDay() === d.getDay() || y.getDate() === d.getDate();
      });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }

  async function removeSeries(e) {
    const list = seriesOf(e);
    if (list.length < 2) return remove([e.id], t('toast.deleted'));
    const ok = await ask({
      title: t('qk.seriesTitle'),
      text: t('qk.seriesText', { n: list.length, from: dayLabel(list[0].date), to: dayLabel(list[list.length - 1].date), what: label(e) }),
      ok: t('qk.deleteSeries', { n: list.length }),
      danger: true,
    });
    if (!ok) return;
    if (dlg && dlg.open) dlg.close();
    remove(list.map(x => x.id), t('qk.deletedN', { n: list.length }));
  }

  // 编辑弹窗底部：这一条属于一组重复时，「删除」旁边多一个「删除全部重复（N 条）」
  const delBtn = document.getElementById('entry-delete');
  const seriesBtn = document.createElement('button');
  seriesBtn.type = 'button';
  seriesBtn.className = 'btn btn-quiet-danger';
  seriesBtn.id = 'entry-delete-series';
  seriesBtn.hidden = true;
  if (delBtn) delBtn.after(seriesBtn);
  document.addEventListener('claim:entry', ev => {
    const e = ev.detail && ev.detail.id ? byId(ev.detail.id) : null;
    const n = e ? seriesOf(e).length : 0;
    seriesBtn.hidden = n < 2;
    seriesBtn.textContent = t('qk.deleteSeries', { n });
  });
  seriesBtn.addEventListener('click', () => { const e = byId(A.editingId); if (e) removeSeries(e); });

  /* ================= 复制 / 剪切 / 粘贴 ================= */
  let clip = null;   // { e: 复制下来的那一条（副本）, cut: 是不是剪切 }
  const bar = document.createElement('div');
  bar.className = 'paste-bar';
  bar.setAttribute('role', 'status');
  bar.hidden = true;
  const layout = page.querySelector('.cal-layout');
  page.insertBefore(bar, layout);

  function showBar() {
    page.classList.toggle('is-pasting', !!clip);
    bar.hidden = !clip;
    if (!clip) { bar.innerHTML = ''; return; }
    bar.innerHTML =
      `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="8.5" height="8.5" rx="1"/><path d="M11 2.5H3.5a1 1 0 0 0-1 1V11"/></svg>` +
      `<span class="paste-text">${esc(t(clip.cut ? 'qk.cutBar' : 'qk.copyBar', { what: label(clip.e), date: dayLabel(clip.e.date) }))}</span>` +
      `<button type="button" class="btn paste-cancel" data-qk="cancel">${esc(t('btn.cancel'))}</button>`;
  }
  function setClip(e, cut) {
    if (!e) return;
    clip = { e: JSON.parse(JSON.stringify(e)), cut };
    showBar();
  }
  function clearClip() { clip = null; showBar(); }

  function paste(date) {
    if (!clip || !date) return;
    if (!clip.cut) { copyTo(clip.e, date); return; }   // 复制的可以接着粘贴到别的日期
    const cur = byId(clip.e.id);
    if (!cur) { clearClip(); return; }
    if (moveTo(cur, date)) clearClip();
  }

  bar.addEventListener('click', ev => { if (ev.target.closest('[data-qk="cancel"]')) clearClip(); });
  // 日历重画了（换了月份、语言等）：提示条的文字跟着更新
  document.addEventListener('claim:view', () => { if (clip) showBar(); });

  // 有东西可以粘贴时，点日历上的一天就粘贴到那一天（点工作本身照常打开编辑）
  const DAY = '#page-calendar .day[data-date], #page-calendar .wday[data-date]';
  document.addEventListener('click', ev => {
    if (!clip || page.hidden) return;
    if (ev.target.closest('.paste-bar, .ctx-menu, [data-action="edit"], [data-action="toggle-claim"], [data-action="open-week"]')) return;
    const day = ev.target.closest(DAY);
    if (!day) return;
    ev.preventDefault();
    ev.stopPropagation();
    paste(day.dataset.date);
  }, true);

  /* ================= 右键菜单 ================= */
  const menu = document.createElement('div');
  menu.className = 'ctx-menu';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  document.body.appendChild(menu);
  let menuFor = null;   // { id, date }：右键的是哪一条工作 / 哪一天

  // 鼠标、手指下面是哪一条工作 / 哪一天
  function targetOf(el) {
    const chip = el.closest('#page-calendar [data-action="edit"][data-id]');
    if (chip) { const e = byId(chip.dataset.id); return e ? { id: e.id, date: e.date } : null; }
    const day = el.closest('#page-calendar [data-date]');
    return day ? { id: null, date: day.dataset.date } : null;
  }

  function openMenu(x, y, target) {
    const e = target.id ? byId(target.id) : null;
    const items = [];
    let why = '';   // 右键的这一天为什么不能粘贴 / 添加
    if (e) {
      const n = seriesOf(e).length;
      items.push(['edit', t('qk.edit')], ['copy', t('qk.copy'), `${MOD}C`], ['cut', t('qk.cut'), `${MOD}X`]);
      if (clip) items.push(['paste', t('qk.paste'), `${MOD}V`]);
      items.push(['claim', t(A.isClaimed(e) ? 'qk.untick' : 'qk.tick')], ['star', t(A.isStar(e) ? 'star.unmark' : 'star.mark')],
        ['sep'], ['delete', t('btn.delete'), 'Del']);
      if (n > 1) items.push(['delete-series', t('qk.deleteSeries', { n })]);
    } else if (isHoliday(target.date)) {
      why = A.offText(target.date);              // 公共假日：不给「粘贴 / 添加工作」，只说为什么
    } else {
      // 周末：复制下来的不是监考就不给「粘贴」，说为什么；「添加工作」照旧（默认是监考）
      if (clip && isOff(target.date, clip.e.type)) why = A.offText(target.date, clip.e.type);
      else if (clip) items.push(['paste', t('qk.paste'), `${MOD}V`]);
      items.push(['add', t('cal.add')]);
    }
    const note = why ? `<p class="ctx-note">${esc(why)}</p>` : '';
    menu.innerHTML = `<div class="ctx-head">${esc(e ? label(e) : dayLabel(target.date))}</div>` + note + items.map(([k, text, key]) => (k === 'sep' ? '<hr>'
      : `<button type="button" role="menuitem" data-qk="${k}"${k.startsWith('delete') ? ' class="is-danger"' : ''}>` +
        `<span>${esc(text)}</span>${key ? `<kbd>${esc(key)}</kbd>` : ''}</button>`)).join('');
    menuFor = target;
    menu.hidden = false;
    const r = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
    const first = menu.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }
  function closeMenu() { menu.hidden = true; menuFor = null; }

  function act(k, target) {
    const e = target.id ? byId(target.id) : null;
    switch (k) {
      case 'edit': return e && A.openEntry({ id: e.id });
      case 'copy': return setClip(e, false);
      case 'cut': return setClip(e, true);
      case 'paste': return paste(target.date);
      case 'claim': return e && A.setClaimed([e.id], !A.isClaimed(e));
      case 'star': return e && toggleStar(e);
      case 'delete': return e && remove([e.id], t('toast.deleted'));
      case 'delete-series': return e && removeSeries(e);
      case 'add': return A.openEntry({ date: target.date });
      default: return undefined;
    }
  }

  menu.addEventListener('click', ev => {
    const b = ev.target.closest('[data-qk]');
    if (!b) return;
    const target = menuFor;
    closeMenu();
    if (target) act(b.dataset.qk, target);
  });
  page.addEventListener('contextmenu', ev => {
    const target = targetOf(ev.target);
    if (!target) return;
    ev.preventDefault();
    cancelPress();
    openMenu(ev.clientX, ev.clientY, target);
  });
  document.addEventListener('mousedown', ev => { if (!menu.hidden && !menu.contains(ev.target)) closeMenu(); }, true);
  addEventListener('resize', closeMenu);
  addEventListener('scroll', () => { if (!menu.hidden) closeMenu(); }, true);

  // 手机上长按：iPhone 的 Safari 没有右键菜单事件，按住半秒自己弹出来
  let press = null;
  function cancelPress() { if (press) clearTimeout(press.timer); press = null; }
  page.addEventListener('touchstart', ev => {
    cancelPress();
    if (ev.touches.length !== 1) return;
    const target = targetOf(ev.target);
    if (!target) return;
    const { clientX: x, clientY: y } = ev.touches[0];
    press = { x, y, fired: false };
    press.timer = setTimeout(() => { if (press) { press.fired = true; openMenu(x, y, target); } }, 550);
  }, { passive: true });
  page.addEventListener('touchmove', ev => {
    if (!press) return;
    const p = ev.touches[0];
    if (Math.hypot(p.clientX - press.x, p.clientY - press.y) > 10) cancelPress();
  }, { passive: true });
  page.addEventListener('touchend', ev => {
    if (press && press.fired) ev.preventDefault();   // 菜单已经弹出来了：不再当成一次点击
    cancelPress();
  });

  /* ================= 键盘 ================= */
  let hoverId = null;
  let hoverDate = null;
  page.addEventListener('mouseover', ev => {
    const target = targetOf(ev.target);
    hoverId = target ? target.id : null;
    hoverDate = target ? target.date : null;
  });
  page.addEventListener('mouseleave', () => { hoverId = null; hoverDate = null; });

  document.addEventListener('keydown', ev => {
    // 菜单开着：上下键换一项，Esc 关掉
    if (!menu.hidden) {
      const items = [...menu.querySelectorAll('button')];
      const i = items.indexOf(document.activeElement);
      if (ev.key === 'Escape') { ev.preventDefault(); closeMenu(); }
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        const next = items[(i + (ev.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
        if (next) next.focus();
      }
      return;
    }
    if (page.hidden || document.querySelector('dialog[open]')) return;
    const el = ev.target;
    if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
    if (ev.key === 'Escape' && clip) { clearClip(); return; }

    const focused = el && el.closest ? targetOf(el) : null;
    const id = (focused && focused.id) || hoverId;
    const date = (focused && focused.date) || hoverDate;
    const mod = (ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey;
    const key = ev.key.toLowerCase();
    if (mod && (key === 'c' || key === 'x')) {
      if (!id) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;   // 选中了文字：照常复制文字
      ev.preventDefault();
      setClip(byId(id), key === 'x');
    } else if (mod && key === 'v') {
      if (!clip || !date) return;
      ev.preventDefault();
      paste(date);
    } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && !ev.ctrlKey && !ev.metaKey && id) {
      ev.preventDefault();
      remove([id], t('toast.deleted'));
    }
  });

  /* ================= 拖动 ================= */
  let dragId = null;
  let dropEl = null;
  const copyKey = ev => ev.ctrlKey || ev.altKey || ev.metaKey;
  function markDrop(el) {
    if (dropEl === el) return;
    if (dropEl) dropEl.classList.remove('is-drop');
    dropEl = el;
    if (dropEl) dropEl.classList.add('is-drop');
  }
  page.addEventListener('dragstart', ev => {
    const chip = ev.target.closest && ev.target.closest('[data-action="edit"][data-id]');
    const e = chip && byId(chip.dataset.id);
    if (!e) return;
    cancelPress();
    closeMenu();
    dragId = e.id;
    ev.dataTransfer.effectAllowed = 'copyMove';
    ev.dataTransfer.setData('text/plain', label(e));
    chip.classList.add('is-dragging');
  });
  page.addEventListener('dragend', ev => {
    dragId = null;
    markDrop(null);
    if (ev.target.classList) ev.target.classList.remove('is-dragging');
  });
  page.addEventListener('dragover', ev => {
    if (!dragId) return;
    const found = ev.target.closest(DAY);
    const dragged = byId(dragId);
    const day = found && dragged && !isOff(found.dataset.date, dragged.type) ? found : null;   // 放不下的日子（鼠标显示禁止）
    markDrop(day);
    if (!day) return;
    ev.preventDefault();
    ev.dataTransfer.dropEffect = copyKey(ev) ? 'copy' : 'move';
  });
  page.addEventListener('dragleave', ev => { if (!page.contains(ev.relatedTarget)) markDrop(null); });
  page.addEventListener('drop', ev => {
    if (!dragId) return;
    const day = ev.target.closest(DAY);
    const e = byId(dragId);
    markDrop(null);
    if (!day || !e) return;
    ev.preventDefault();
    if (copyKey(ev)) copyTo(e, day.dataset.date);
    else moveTo(e, day.dataset.date);
  });
})();
