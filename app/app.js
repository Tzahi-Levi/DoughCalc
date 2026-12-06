/* Dough calculator page: reads the form, runs DoughCalc.calculate, renders the label roll,
 * and saves settings and torn-off labels in this browser. */
(function () {
  'use strict';
  var D = window.DoughCalc;
  var KEY = 'doughcalc.v1';
  var form = document.getElementById('form');
  var kitchen = document.getElementById('kitchen-form');
  var forms = [form, kitchen];
  var $ = function (id) { return document.getElementById(id); };

  var TEMP_FIELDS = ['roomC', 'fridgeC', 'ovenC'];
  var MASS_FIELDS = ['weight'];
  var OZ = 28.3495;

  /* ---------- state ---------- */
  var saved = load();
  var state = saved && saved.settings ? Object.assign(D.defaults(saved.settings.preset), saved.settings) : D.defaults('neapolitan');
  var done = saved ? saved.done || [] : [];
  if (!state.bakeAt) state.bakeAt = firstFreeBake();

  /* the first evening at 19:00 whose plan has not already started */
  function firstFreeBake() {
    var base = D.nextDefaultBake();
    for (var i = 0; i < 7; i++) {
      var at = base + i * 86400000;
      var probe = Object.assign({}, state, { bakeAt: toLocalInput(at) });
      if (D.calculate(probe).startAt > Date.now() + 15 * 60000) return toLocalInput(at);
    }
    return toLocalInput(base);
  }
  var firstVisit = !saved;

  function load() {
    try { var raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ settings: state, done: done })); } catch (e) { /* private mode: keep working */ }
  }

  /* ---------- saved recipes ---------- */
  var RKEY = 'doughcalc.recipes.v1';
  var PERSONAL = ['bakeAt', 'units', 'roomC', 'fridgeC', 'quietOn', 'quietFrom', 'quietTo', 'notify', 'widget'];
  var NOT_IN_RECIPE = PERSONAL.concat(['recipeName']);
  function loadRecipes() {
    try { var raw = localStorage.getItem(RKEY); var list = raw ? JSON.parse(raw) : []; return Array.isArray(list) ? list : []; } catch (e) { return []; }
  }
  function storeRecipes(list) {
    try { localStorage.setItem(RKEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }
  function recipeSettings(src) {
    var out = {};
    Object.keys(src).sort().forEach(function (k) { if (NOT_IN_RECIPE.indexOf(k) < 0) out[k] = src[k]; });
    return out;
  }
  function sameSettings(a, b) { return JSON.stringify(recipeSettings(a)) === JSON.stringify(recipeSettings(b)); }
  function findRecipe(list, name) {
    var n = String(name || '').trim().toLowerCase();
    return list.find(function (r) { return r.name.toLowerCase() === n; });
  }

  /* ---------- units ---------- */
  var us = function () { return state.units === 'us'; };
  function cToShow(c) { return us() ? round(c * 9 / 5 + 32, 1) : c; }
  function showToC(v) { return us() ? (v - 32) * 5 / 9 : v; }
  function gToShow(g) { return us() ? round(g / OZ, 2) : g; }
  function showToG(v) { return us() ? v * OZ : v; }
  function round(v, d) { var f = Math.pow(10, d); return Math.round(v * f) / f; }
  function fmtMass(g) {
    if (us()) { var oz = g / OZ; return (oz < 1 ? oz.toFixed(2) : oz < 10 ? oz.toFixed(1) : Math.round(oz).toLocaleString('en-GB')) + ' oz'; }
    return (g < 10 ? g.toFixed(1) : Math.round(g).toLocaleString('en-GB')) + ' g';
  }
  function fmtTemp(c) { return us() ? Math.round(c * 9 / 5 + 32) + ' °F' : Math.round(c) + ' °C'; }

  /* ---------- time ---------- */
  function toLocalInput(ms) {
    var d = new Date(ms), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function hhmm(ms) { var d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function day(ms) { return new Date(ms).toLocaleDateString('en-GB', { weekday: 'short' }); }
  function dayLong(ms) { return new Date(ms).toLocaleDateString('en-GB', { weekday: 'long' }); }

  /* ---------- form <-> state ---------- */
  function fillForm() {
    forms.forEach(function (f) { Array.prototype.forEach.call(f.elements, function (el) {
      if (!el.name || !(el.name in state)) return;
      var v = state[el.name];
      if (el.type === 'radio') { el.checked = el.value === v; return; }
      if (el.type === 'checkbox') { el.checked = !!v; return; }
      if (TEMP_FIELDS.indexOf(el.name) >= 0) v = cToShow(Number(v));
      if (MASS_FIELDS.indexOf(el.name) >= 0) v = gToShow(Number(v));
      el.value = v;
    }); });
    document.querySelectorAll('[data-unit="temp"]').forEach(function (u) { u.textContent = us() ? '°F' : '°C'; });
    document.querySelectorAll('[data-unit="mass"]').forEach(function (u) { u.textContent = us() ? 'oz' : 'g'; });
    $('units-btn').textContent = us() ? '°C and grams' : '°F and oz';
  }

  function readField(el) {
    if (el.type === 'radio' && !el.checked) return;
    if (el.type === 'checkbox') { state[el.name] = el.checked; return; }
    var v = el.value;
    if (el.type === 'number') {
      if (v === '') return;
      v = Number(v);
      if (TEMP_FIELDS.indexOf(el.name) >= 0) v = showToC(v);
      if (MASS_FIELDS.indexOf(el.name) >= 0) v = showToG(v);
    }
    state[el.name] = v;
  }

  kitchen.addEventListener('input', function (e) {
    var el = e.target;
    if (!el.name) return;
    if (el.name === 'notify' || el.name === 'widget') { switchNotices(el); return; }
    readField(el);
    update();
  });
  form.addEventListener('input', function (e) {
    var el = e.target;
    if (!el.name || el.readOnly) return;
    if (el.name === 'preset') return;
    readField(el);
    if (el.name === 'preferment' && el.value === 'biga' && Number(state.pfHyd) > 70) { state.pfHyd = 50; $('pfHyd').value = 50; }
    if (el.name === 'preferment' && el.value === 'poolish' && Number(state.pfHyd) < 80) { state.pfHyd = 100; $('pfHyd').value = 100; }
    update();
  });
  form.addEventListener('change', function (e) {
    var el = e.target;
    if (el.name !== 'preset' || !el.checked) return;
    if (done.length && !window.confirm('A new style starts a new plan. Put every torn-off label back?')) {
      fillForm();
      return;
    }
    var keep = { lock: state.lock };
    PERSONAL.forEach(function (k) { keep[k] = state[k]; });
    state = D.defaults(el.value);
    Object.keys(keep).forEach(function (k) { state[k] = keep[k]; });
    state.recipeName = '';
    $('recipe-name').value = '';
    done = [];
    fillForm();
    update();
  });

  $('units-btn').addEventListener('click', function () {
    state.units = us() ? 'metric' : 'us';
    fillForm();
    update();
  });
  $('print-btn').addEventListener('click', function () { window.print(); });
  $('reset-btn').addEventListener('click', function () { done = []; update(); });
  $('rail').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-act]');
    if (!btn) return;
    var id = btn.getAttribute('data-step');
    if (btn.getAttribute('data-act') === 'tear') { if (done.indexOf(id) < 0) done.push(id); }
    else done = done.filter(function (x) { return x !== id; });
    update();
    var next = document.querySelector('.step.now .btn');
    if (next) next.focus({ preventScroll: false });
  });

  /* ---------- recipe actions ---------- */
  function say(msg) { $('recipe-help').textContent = msg; }

  $('save-recipe').addEventListener('click', saveRecipe);
  $('recipe-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveRecipe(); } });

  function saveRecipe() {
    var name = $('recipe-name').value.trim();
    if (!name) { say('Give it a name first.'); $('recipe-name').focus(); return; }
    var list = loadRecipes();
    var existing = findRecipe(list, name);
    if (existing && existing.name !== state.recipeName && !window.confirm('Replace the saved recipe “' + existing.name + '”?')) return;
    var entry = { name: existing ? existing.name : name, settings: recipeSettings(state), savedAt: Date.now() };
    if (existing) list[list.indexOf(existing)] = entry; else list.push(entry);
    list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (!storeRecipes(list)) { say('This browser would not save it. Private browsing can block saving.'); return; }
    state.recipeName = entry.name;
    $('recipe-name').value = entry.name;
    say(existing ? 'Updated “' + entry.name + '”.' : 'Saved “' + entry.name + '”.');
    update();
  }

  $('recipe-list').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-recipe]');
    if (!btn) return;
    var list = loadRecipes();
    var r = findRecipe(list, btn.getAttribute('data-recipe'));
    if (!r) return;
    if (btn.getAttribute('data-act') === 'delete') {
      if (!window.confirm('Delete the saved recipe “' + r.name + '”?')) return;
      storeRecipes(list.filter(function (x) { return x !== r; }));
      if (state.recipeName === r.name) state.recipeName = '';
      say('Deleted “' + r.name + '”.');
      update();
      return;
    }
    if (done.length && !window.confirm('Loading a recipe starts a new plan. Put every torn-off label back?')) return;
    var keep = {};
    PERSONAL.forEach(function (k) { keep[k] = state[k]; });
    state = Object.assign(D.defaults(r.settings.preset), r.settings, keep, { recipeName: r.name });
    done = [];
    $('recipe-name').value = r.name;
    fillForm();
    say('Loaded “' + r.name + '”. The bake time stays as you set it.');
    update();
  });

  /* ---------- export and import ---------- */
  var FILE_APP = 'dough-calculator';
  var KNOWN = Object.keys(D.defaults('neapolitan'));

  $('export-recipes').addEventListener('click', function () {
    var list = loadRecipes();
    if (!list.length) { say('Nothing to export yet. Save a recipe first.'); return; }
    var data = JSON.stringify({ app: FILE_APP, version: 1, exportedAt: new Date().toISOString(), recipes: list }, null, 2);
    var url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = 'dough-recipes-' + toLocalInput(Date.now()).slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    say('Exported ' + list.length + (list.length === 1 ? ' recipe.' : ' recipes.') + ' Open the file here or on another device with Import.');
  });

  $('import-recipes').addEventListener('click', function () { $('import-file').click(); });
  $('import-file').addEventListener('change', function () {
    var file = this.files && this.files[0];
    this.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) { say('That file is too big to be a recipe export.'); return; }
    var reader = new FileReader();
    reader.onerror = function () { say('That file could not be read.'); };
    reader.onload = function () { importRecipes(String(reader.result)); };
    reader.readAsText(file);
  });

  /* keep only settings this calculator knows, with sane types */
  function cleanRecipe(r) {
    if (!r || typeof r !== 'object' || typeof r.name !== 'string' || !r.name.trim() || !r.settings || typeof r.settings !== 'object') return null;
    if (!D.PRESETS[r.settings.preset]) return null;
    var base = D.defaults(r.settings.preset);
    var settings = {};
    KNOWN.forEach(function (k) {
      if (NOT_IN_RECIPE.indexOf(k) >= 0) return;
      var v = r.settings[k];
      if (v === undefined || v === null) { settings[k] = base[k]; return; }
      if (typeof base[k] === 'number') { v = Number(v); settings[k] = isFinite(v) ? v : base[k]; }
      else settings[k] = String(v).slice(0, 60);
    });
    return { name: r.name.trim().slice(0, 60), settings: recipeSettings(settings), savedAt: Number(r.savedAt) || Date.now() };
  }

  function importRecipes(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { say('That file is not a recipe export.'); return; }
    var incoming = Array.isArray(data) ? data : (data && Array.isArray(data.recipes) ? data.recipes : null);
    if (!incoming) { say('That file is not a recipe export.'); return; }
    var clean = incoming.map(cleanRecipe).filter(Boolean);
    var skippedBad = incoming.length - clean.length;
    if (!clean.length) { say('No recipes in that file could be read.'); return; }

    var list = loadRecipes();
    var clashes = clean.filter(function (r) { return findRecipe(list, r.name); });
    var replace = false;
    if (clashes.length) {
      replace = window.confirm(clashes.length + (clashes.length === 1 ? ' recipe has' : ' recipes have') +
        ' the same name as one you already saved (' + clashes.map(function (r) { return r.name; }).join(', ') +
        '). Replace them? Cancel keeps yours and skips those.');
    }
    var added = 0, replaced = 0, kept = 0;
    clean.forEach(function (r) {
      var existing = findRecipe(list, r.name);
      if (existing) {
        if (replace) { r.name = existing.name; list[list.indexOf(existing)] = r; replaced++; } else kept++;
      } else { list.push(r); added++; }
    });
    list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (!storeRecipes(list)) { say('This browser would not save them. Private browsing can block saving.'); return; }
    var parts = [];
    if (added) parts.push('added ' + added);
    if (replaced) parts.push('replaced ' + replaced);
    if (kept) parts.push('kept ' + kept + ' of yours');
    if (skippedBad) parts.push('skipped ' + skippedBad + ' that could not be read');
    say('Import done: ' + parts.join(', ') + '.');
    update();
  }

  function renderRecipes() {
    var list = loadRecipes();
    var current = state.recipeName ? findRecipe(list, state.recipeName) : null;
    if (state.recipeName && !current) state.recipeName = '';
    $('recipe-status').textContent = !current ? '' : (sameSettings(current.settings, state) ? 'Saved' : 'Changed since saved');
    $('save-recipe').textContent = current && $('recipe-name').value.trim().toLowerCase() === current.name.toLowerCase() ? 'Update' : 'Save';
    $('recipe-list').innerHTML = list.map(function (r) {
      var p = D.PRESETS[r.settings.preset] || D.PRESETS.neapolitan;
      var mass = fmtMass(Number(r.settings.weight) || 0);
      var meta = p.name + ', ' + r.settings.pieces + '\u00a0×\u00a0' + mass + ', ' + r.settings.hydration + '\u00a0%' +
        (r.settings.preferment && r.settings.preferment !== 'none' && r.settings.yeastType !== 'starter' ? ', ' + r.settings.preferment : '');
      var inUse = current && current.name === r.name;
      return '<li class="recipe' + (inUse ? ' in-use' : '') + '">' +
        '<button class="recipe-load" type="button" data-act="load" data-recipe="' + esc(r.name) + '"' + (inUse ? ' aria-current="true"' : '') + '>' +
        '<b>' + esc(r.name) + '</b><small>' + esc(meta) + '</small></button>' +
        (inUse ? '<span class="stamp">In use</span>' : '') +
        '<button class="link" type="button" data-act="delete" data-recipe="' + esc(r.name) + '" aria-label="Delete ' + esc(r.name) + '">Delete</button></li>';
    }).join('');
    $('export-recipes').hidden = !list.length;
    if (!list.length && !$('recipe-help').textContent) say('Nothing saved yet. Name this dough and save it, or import a recipe file.');
  }
  $('recipe-name').addEventListener('input', function () { say(''); renderRecipes(); });

  /* ---------- render ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- reminders: a notification when a step's time arrives (page open) ---------- */
  var plan = null;
  var NKEY = 'doughcalc.notified.v1';
  var LATE_MS = 10 * 60000;
  function notifyOk() { return typeof window.Notification === 'function' && window.isSecureContext; }
  function notified() { try { return JSON.parse(sessionStorage.getItem(NKEY)) || {}; } catch (e) { return {}; } }
  function markNotified(m) { try { sessionStorage.setItem(NKEY, JSON.stringify(m)); } catch (e) { /* fine */ } }
  /* the service worker (https or localhost only) lets phones show notifications and keeps the app working offline */
  var swReg = null;
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(function (reg) { swReg = reg; syncNextStep(); }).catch(function () { /* the page still works without it */ });
  }
  var ICON = 'icons/icon-192.png';
  function show(title, opts) {
    opts.icon = ICON;
    if (swReg) { try { swReg.showNotification(title, opts); return; } catch (e) { /* fall through */ } }
    try {
      var n = new Notification(title, opts);
      n.onclick = function () { window.focus(); n.close(); };
    } catch (e) { /* this browser cannot show it */ }
  }
  function remindersHelp() {
    var h = $('notify-help'), w = $('widget-help');
    if (!notifyOk()) { h.textContent = w.textContent = 'This browser or address cannot show notifications. Open the page over https, or install it as an app.'; return; }
    if (Notification.permission === 'denied') { h.textContent = w.textContent = 'Notifications are blocked for this site. Allow them in the browser’s site settings, then switch this on.'; return; }
    h.textContent = state.notify ? 'A step is announced when its time arrives, never in quiet hours. Works while the app is open or in the background.' : 'Asks the browser for permission when you switch it on.';
    w.textContent = state.widget
      ? (swReg ? 'The next step stays in your notifications and updates as you tear labels off.' : 'Needs the page over https or localhost; install it to the home screen for the best result.')
      : 'Keeps the next step in your notifications, like a small widget. Add the page to your home screen to use it as an app.';
  }
  function switchNotices(el) {
    var key = el.name;
    if (!el.checked) { state[key] = false; update(); return; }
    if (!notifyOk() || Notification.permission === 'denied') { el.checked = false; state[key] = false; remindersHelp(); update(); return; }
    var done_ = function (p) { state[key] = p === 'granted'; el.checked = state[key]; update(); };
    try {
      var res = Notification.requestPermission(done_);
      if (res && res.then) res.then(done_);
    } catch (e) { done_('denied'); }
  }
  /* the next step, kept as one quiet notification; it names times, never "in 20 min", so it stays true when the app is closed */
  var lastNext = '';
  function syncNextStep() {
    if (!swReg || !notifyOk()) return;
    var on = state.widget && plan && Notification.permission === 'granted';
    var s = on && plan.steps.find(function (x) { return done.indexOf(x.id) < 0; });
    var title = '', body = '';
    if (s) {
      var live = s.start <= Date.now();
      title = (live ? 'Now: ' : 'Next: ') + s.title;
      body = (live ? 'Until ' + hhmm(s.end) : day(s.start) + ' at ' + hhmm(s.start)) + (s.note ? '. ' + s.note : '');
    }
    var text = title + '|' + body;
    if (text === lastNext) return;
    lastNext = text;
    if (!title) { swReg.getNotifications({ tag: 'next-step' }).then(function (l) { l.forEach(function (n) { n.close(); }); }); return; }
    show(title, { body: body, tag: 'next-step', silent: true, requireInteraction: true, badge: ICON });
  }
  setInterval(syncNextStep, 30000);

  function remind() {
    if (!state.notify || !plan || !notifyOk() || Notification.permission !== 'granted') return;
    var now = Date.now(), seen = notified(), changed = false;
    var from = D.minutesOf(state.quietFrom), to = D.minutesOf(state.quietTo);
    plan.steps.forEach(function (s, i) {
      var key = s.id + '@' + s.start;
      var prev = plan.steps[i - 1];
      if (prev && prev.hours === 0 && prev.start === s.start) return; /* weigh out and mix start together: one notice */
      if (done.indexOf(s.id) >= 0 || seen[key] || s.start > now || now - s.start > LATE_MS) return;
      seen[key] = 1; changed = true;
      if (state.quietOn && D.inQuiet(s.start, from, to)) return;
      show(s.title, { body: (s.note ? s.note + '. ' : '') + 'Until ' + hhmm(s.end) + '.', tag: key });
    });
    if (changed) markNotified(seen);
  }
  setInterval(remind, 15000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) remind(); });

  function update() {
    var r = D.calculate(state);
    plan = r;
    var ids = r.steps.map(function (s) { return s.id; });
    done = done.filter(function (id) { return ids.indexOf(id) >= 0; });

    /* settings that depend on others */
    var starter = state.yeastType === 'starter';
    var pf = !starter && state.preferment && state.preferment !== 'none';
    document.querySelectorAll('[data-show]').forEach(function (el) {
      var k = el.getAttribute('data-show');
      var show = k === 'commercial' ? !starter : k === 'starter' ? starter : pf;
      if (show) el.removeAttribute('data-hidden'); else el.setAttribute('data-hidden', '');
    });
    $('quiet-times').hidden = !state.quietOn;
    var timesLock = state.lock === 'times';
    $('yeastPct').readOnly = timesLock;
    $('starterPct').readOnly = timesLock;
    if (timesLock) {
      if (!starter) $('yeastPct').value = round(r.yeastPct, 3);
      else $('starterPct').value = round(r.starterPct, 1);
    }
    var factor = { instant: 1, active: 1.25, fresh: 3 }[state.yeastType] || 1;
    $('yeast-help').textContent = timesLock ? 'Worked out from the temperature' :
      (state.yeastType === 'instant' ? 'As instant dry' : 'As instant dry; that is ' + round((r.yeastPct || 0) * factor, 2) + ' % ' + (state.yeastType === 'fresh' ? 'fresh' : 'active dry'));
    $('starter-help').textContent = timesLock ? 'Worked out from the temperature' : 'Of the total flour';
    $('pieces-label').textContent = r.pieceWord[1].charAt(0).toUpperCase() + r.pieceWord[1].slice(1);
    $('sugar-label').textContent = state.sweetener === 'honey' ? 'Honey' : 'Sugar';

    /* heading, summary, progress */
    $('title').textContent = r.presetName + ' on ' + dayLong(r.bakeAt) + ' at ' + hhmm(r.bakeAt);
    document.title = r.presetName + ', dough calculator';
    renderRecipes();
    remindersHelp();
    syncNextStep();
    $('kitchen-summary').textContent = fmtTemp(state.roomC) + ' room, ' + fmtTemp(state.fridgeC) + ' fridge' + (state.quietOn ? ', quiet ' + state.quietFrom + ' to ' + state.quietTo : '') + (state.notify ? ', reminders on' : '') + (state.widget ? ', next step shown' : '');
    $('summary').textContent = (state.recipeName ? state.recipeName + ', ' : '') + r.pieces + ' × ' + fmtMass(r.weight) + ', ' + round(r.hydration, 1) + ' %';
    var total = r.steps.length;
    var cells = '';
    var nextIdx = r.steps.findIndex(function (s) { return done.indexOf(s.id) < 0; });
    for (var i = 0; i < total; i++) {
      var isDone = done.indexOf(r.steps[i].id) >= 0;
      cells += '<i class="' + (isDone ? 'on' : (i === nextIdx ? 'next' : '')) + '"></i>';
    }
    var cellsEl = $('cells');
    cellsEl.innerHTML = cells;
    cellsEl.style.gridTemplateColumns = 'repeat(' + total + ', minmax(0, 1fr))';
    cellsEl.setAttribute('aria-valuemax', total);
    cellsEl.setAttribute('aria-valuenow', done.length);
    $('progress-text').textContent = done.length ? done.length + ' of ' + total + ' torn off' : total + ' labels to go';
    $('start-text').textContent = 'Start ' + day(r.startAt) + ' ' + hhmm(r.startAt);
    $('reset-btn').hidden = !done.length;
    $('warnings').innerHTML = r.warnings.map(function (w) { return '<li><span class="stamp stamp--wait">Note</span><span>' + esc(w) + '</span></li>'; }).join('');

    /* the label roll */
    var html = r.steps.map(function (s, i) {
      var when = '<span class="when"><b>' + hhmm(s.start) + '</b>' + day(s.start) + '</span>';
      var isDone = done.indexOf(s.id) >= 0;
      if (isDone) {
        return '<li class="step gone">' + when + '<div class="label perf-top"><span>' + esc(s.title) + '</span><span class="stamp">Done</span>' +
          '<button class="link" type="button" data-act="undo" data-step="' + s.id + '" aria-label="Put back ' + esc(s.title) + '">Put back</button></div></li>';
      }
      var detail = stepDetail(s, r);
      if (i === nextIdx) {
        var after = r.steps.slice(i + 1).find(function (x) { return done.indexOf(x.id) < 0; });
        return '<li class="step now">' + when + '<article class="label" aria-labelledby="now-' + s.id + '">' +
          '<div class="label-head"><h3 id="now-' + s.id + '">' + esc(s.title) + '</h3><span>Next</span></div>' +
          detail.rows + (s.note ? '<p class="note">' + esc(s.note) + '</p>' : '') +
          '<div class="stub"><span>' + (after ? 'Then ' + esc(after.title.toLowerCase()) : 'The last label') + '</span>' +
          '<button class="btn btn--primary" type="button" data-act="tear" data-step="' + s.id + '">Tear off</button></div></article></li>';
      }
      return '<li class="step later">' + when + '<div class="label"><div class="label-head"><h3>' + esc(s.title) + '</h3>' +
        (detail.tag ? '<span>' + detail.tag + '</span>' : '') + '</div><p>' + detail.line + '</p></div></li>';
    }).join('');
    if (nextIdx < 0) {
      html += '<li class="step done-all"><span class="when"><b>' + hhmm(r.bakeAt) + '</b>' + day(r.bakeAt) + '</span><div class="label"><div class="label-head"><h3>Every label torn off</h3></div><span class="stamp">Enjoy</span></div></li>';
    }
    $('rail').innerHTML = html;
    save();
  }

  function stepDetail(s, r) {
    if (s.items) {
      var rows = '<dl class="rows">' + s.items.map(function (it) {
        return '<div><dt>' + esc(it.name) + '</dt><dd>' + (it.g > 0 ? fmtMass(it.g) : esc(it.note || '')) + '</dd></div>';
      }).join('');
      var sum = s.items.reduce(function (a, it) { return a + it.g; }, 0);
      if (s.id === 'weigh') rows += '<div class="sum"><dt>Dough in all</dt><dd>' + fmtMass(r.totalDough) + '</dd></div>';
      rows += '</dl>';
      var extra = s.id === 'weigh' ? '' : '<dl class="rows"><div><dt>Rest</dt><dd>' + D.fmtHours(s.hours) + ' at ' + fmtTemp(s.temp) + '</dd></div><div><dt>Until</dt><dd>' + day(s.end) + ' ' + hhmm(s.end) + '</dd></div></dl>';
      return { rows: rows + extra, tag: fmtMass(sum), line: s.id === 'weigh' ? 'Everything for the main dough' : D.fmtHours(s.hours) + ' at ' + fmtTemp(s.temp) };
    }
    var timed = s.where === 'room' || s.where === 'fridge';
    if (timed) {
      var where = s.where === 'fridge' ? 'Fridge' : 'Room';
      return {
        rows: '<dl class="rows"><div><dt>Rest</dt><dd>' + D.fmtHours(s.hours) + '</dd></div><div><dt>' + where + '</dt><dd>' + fmtTemp(s.temp) + '</dd></div><div><dt>Until</dt><dd>' + day(s.end) + ' ' + hhmm(s.end) + '</dd></div></dl>',
        tag: D.fmtHours(s.hours), line: esc(s.note)
      };
    }
    if (s.where === 'oven') {
      var ovenRows = s.id === 'bake'
        ? '<dl class="rows"><div><dt>Oven</dt><dd>' + fmtTemp(s.temp) + '</dd></div><div><dt>Bake</dt><dd>' + D.fmtMinutes(s.bakeMin) + (r.family === 'pizza' ? ' each' : '') + '</dd></div></dl>'
        : '<dl class="rows"><div><dt>Heat for</dt><dd>' + D.fmtHours(s.hours) + '</dd></div><div><dt>To</dt><dd>' + fmtTemp(s.temp) + '</dd></div></dl>';
      return { rows: ovenRows, tag: fmtTemp(s.temp), line: esc(s.note) };
    }
    return { rows: '<dl class="rows"><div><dt>Takes</dt><dd>' + D.fmtHours(s.hours) + '</dd></div></dl>', tag: D.fmtHours(s.hours), line: esc(s.note) };
  }

  fillForm();
  $('recipe-name').value = state.recipeName || '';
  if (firstVisit) $('tray').open = true;
  update();
  remind();
})();
