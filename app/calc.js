/* Dough calculator maths: presets, ingredients, fermentation and the timeline.
 * Pure functions only. Loaded as a classic script in the page (window.DoughCalc)
 * and with require() in Node for the tests. See SPEC.md for the model. */
(function (root) {
  'use strict';

  var K = 1.75;                 // hour·% of instant yeast for one full fermentation at 24 °C
  var STARTER_TO_IDY = 0.0175;  // 1 % starter ≈ 0.0175 % instant yeast
  var YEAST_FACTOR = { instant: 1, active: 1.25, fresh: 3 };
  var EGG_WATER = 0.75;
  var EGG_GRAMS = 50;

  function roomRate(c) { return Math.pow(2, (c - 24) / 8); }
  function coldRate(c) { return 0.1 * Math.pow(2, (c - 4) / 5); }

  /* ---------- presets ---------- */
  var PRESETS = {
    neapolitan: { name: 'Neapolitan', family: 'pizza', piece: 'ball', pieces: 6, weight: 250,
      hydration: 65, salt: 2.8, oil: 0, sugar: 0, sweetener: 'sugar', eggs: 0,
      flour1: 'Tipo 00', flour2: 'Wholemeal', flour2Pct: 0,
      yeastType: 'instant', yeastPct: 0.2, starterPct: 20, starterHyd: 100,
      preferment: 'none', pfShare: 30, pfHyd: 100, pfHours: 14,
      fridgeH: 24, ovenC: 450, bakeMin: 2, bulkShare: 0.5,
      times: { cold: { bulk: 2, proof: 4 }, same: { bulk: 2, proof: 6 } } },
    newyork: { name: 'New York', family: 'pizza', piece: 'ball', pieces: 4, weight: 280,
      hydration: 63, salt: 2.5, oil: 3, sugar: 2, sweetener: 'sugar', eggs: 0,
      flour1: 'Bread flour', flour2: 'Wholemeal', flour2Pct: 0,
      yeastType: 'instant', yeastPct: 0.3, starterPct: 20, starterHyd: 100,
      preferment: 'none', pfShare: 30, pfHyd: 100, pfHours: 14,
      fridgeH: 48, ovenC: 290, bakeMin: 8, bulkShare: 0.4,
      times: { cold: { bulk: 1, proof: 2 }, same: { bulk: 2, proof: 3 } } },
    pan: { name: 'Pan / Detroit', family: 'pan', piece: 'pan', pieces: 2, weight: 450,
      hydration: 72, salt: 2.2, oil: 2, sugar: 1, sweetener: 'sugar', eggs: 0,
      flour1: 'Bread flour', flour2: 'Wholemeal', flour2Pct: 0,
      yeastType: 'instant', yeastPct: 0.4, starterPct: 20, starterHyd: 100,
      preferment: 'none', pfShare: 30, pfHyd: 100, pfHours: 14,
      fridgeH: 24, ovenC: 260, bakeMin: 14, bulkShare: 0.4,
      times: { cold: { bulk: 1.5, proof: 3 }, same: { bulk: 2, proof: 2.5 } } },
    focaccia: { name: 'Focaccia', family: 'pan', piece: 'tray', pieces: 1, weight: 950,
      hydration: 78, salt: 2.5, oil: 5, sugar: 0, sweetener: 'sugar', eggs: 0,
      flour1: 'Bread flour', flour2: 'Wholemeal', flour2Pct: 0,
      yeastType: 'instant', yeastPct: 0.3, starterPct: 20, starterHyd: 100,
      preferment: 'none', pfShare: 30, pfHyd: 100, pfHours: 14,
      fridgeH: 18, ovenC: 230, bakeMin: 25, bulkShare: 0.5,
      times: { cold: { bulk: 2, proof: 3 }, same: { bulk: 3, proof: 2 } } },
    sourdough: { name: 'Sourdough bread', family: 'bread', piece: 'loaf', pieces: 1, weight: 900,
      hydration: 75, salt: 2, oil: 0, sugar: 0, sweetener: 'sugar', eggs: 0,
      flour1: 'Bread flour', flour2: 'Wholemeal', flour2Pct: 10,
      yeastType: 'starter', yeastPct: 0.2, starterPct: 20, starterHyd: 100,
      preferment: 'none', pfShare: 30, pfHyd: 100, pfHours: 14,
      fridgeH: 14, ovenC: 250, bakeMin: 45, bulkShare: 0.75,
      times: { cold: { bulk: 5, proof: 0 }, same: { bulk: 5, proof: 2 } } },
    baguette: { name: 'Baguette', family: 'baguette', piece: 'baguette', pieces: 3, weight: 350,
      hydration: 72, salt: 2, oil: 0, sugar: 0, sweetener: 'sugar', eggs: 0,
      flour1: 'Bread flour', flour2: 'Wholemeal', flour2Pct: 0,
      yeastType: 'instant', yeastPct: 0.35, starterPct: 20, starterHyd: 100,
      preferment: 'poolish', pfShare: 30, pfHyd: 100, pfHours: 14,
      fridgeH: 0, ovenC: 250, bakeMin: 25, bulkShare: 0.6,
      times: { cold: { bulk: 2, proof: 1.5 }, same: { bulk: 2, proof: 1 } } },
    challah: { name: 'Challah', family: 'challah', piece: 'loaf', pieces: 2, weight: 500,
      hydration: 56, salt: 1.8, oil: 8, sugar: 10, sweetener: 'honey', eggs: 25,
      flour1: 'Bread flour', flour2: 'Wholemeal', flour2Pct: 0,
      yeastType: 'instant', yeastPct: 1, starterPct: 20, starterHyd: 100,
      preferment: 'none', pfShare: 30, pfHyd: 100, pfHours: 14,
      fridgeH: 0, ovenC: 180, bakeMin: 30, bulkShare: 0.6,
      times: { cold: { bulk: 1.5, proof: 1.5 }, same: { bulk: 1.5, proof: 1 } } }
  };

  var PIECE = {
    ball: ['ball', 'balls'], pan: ['pan', 'pans'], tray: ['tray', 'trays'],
    loaf: ['loaf', 'loaves'], baguette: ['baguette', 'baguettes']
  };

  function defaults(presetId) {
    var p = PRESETS[presetId] || PRESETS.neapolitan;
    var s = {};
    for (var k in p) if (k !== 'times' && k !== 'name' && k !== 'family' && k !== 'bulkShare') s[k] = p[k];
    s.preset = PRESETS[presetId] ? presetId : 'neapolitan';
    s.roomC = 22;
    s.fridgeC = 4;
    s.lock = 'yeast';
    s.pfFlour = 'flour1';
    s.units = 'metric';
    s.notify = false;
    s.widget = false;
    s.quietOn = true;
    s.quietFrom = '23:00';
    s.quietTo = '07:00';
    return s;
  }

  /* ---------- the steps each family makes ---------- */
  function template(family, cold) {
    var t = [];
    if (family === 'pizza') {
      t.push({ id: 'mix', title: 'Mix and knead', mins: 15, note: 'Until smooth and springy' });
      t.push({ id: 'bulk', title: 'Bulk rise', role: 'bulk', minH: 0.5, note: 'Covered. Until about 1.5 × its size' });
      t.push({ id: 'ball', title: 'Divide and ball', mins: 15, note: 'Into a lidded tray' });
      if (cold) t.push({ id: 'cold', title: 'Into the fridge', role: 'cold', note: 'Lidded, so the balls do not dry out' });
      t.push({ id: 'proof', title: cold ? 'Out of the fridge' : 'Ball proof', role: 'proof', minH: cold ? 1.5 : 0.75, note: 'Until puffy and a light poke springs back slowly' });
    } else if (family === 'pan') {
      t.push({ id: 'mix', title: 'Mix', mins: 15, note: 'A wet, shaggy dough is right' });
      t.push({ id: 'bulk', title: 'Bulk with folds', role: 'bulk', minH: 0.5, note: 'A set of folds every 30 minutes for the first 2 hours' });
      t.push({ id: 'pan', title: 'Into the oiled pan', mins: 10, note: 'Stretch it toward the corners' });
      if (cold) t.push({ id: 'cold', title: 'Into the fridge', role: 'cold', note: 'Covered, in the pan' });
      t.push({ id: 'proof', title: cold ? 'Out of the fridge, pan proof' : 'Pan proof', role: 'proof', minH: cold ? 1.5 : 0.75, note: 'Until it fills the pan and wobbles' });
    } else if (family === 'bread') {
      t.push({ id: 'mix', title: 'Mix', mins: 20, note: 'Salt in after the starter is mixed through' });
      t.push({ id: 'bulk', title: 'Bulk with folds', role: 'bulk', minH: 1, note: 'Folds every 30 minutes for 2 hours. Until about 50 % bigger and airy' });
      t.push({ id: 'shape', title: 'Shape', mins: 20, note: 'Pre-shape, rest 15 minutes, then shape into the basket' });
      if (cold) t.push({ id: 'cold', title: 'Fridge retard', role: 'cold', note: 'Covered, in the basket' });
      t.push({ id: 'proof', title: cold ? 'Straight from the fridge' : 'Final proof', role: 'proof', minH: cold ? 0 : 0.75, note: cold ? 'Score it cold' : 'Until a poke springs back slowly' });
    } else if (family === 'baguette') {
      t.push({ id: 'mix', title: 'Mix', mins: 15, note: 'Add the poolish with the water' });
      t.push({ id: 'bulk', title: 'Bulk with folds', role: 'bulk', minH: 0.5, note: 'Two sets of folds' });
      t.push({ id: 'divide', title: 'Divide and preshape', mins: 25, note: 'Loose cylinders, rest 20 minutes' });
      if (cold) t.push({ id: 'cold', title: 'Into the fridge', role: 'cold', note: 'Preshaped, covered' });
      t.push({ id: 'shape', title: 'Shape', mins: 15, note: 'Long and even, seam down on a floured couche' });
      t.push({ id: 'proof', title: 'Final proof', role: 'proof', minH: 0.5, note: 'Until puffy, not doubled' });
    } else {
      t.push({ id: 'mix', title: 'Mix and knead', mins: 15, note: 'Eggs, oil and honey in with the water' });
      t.push({ id: 'bulk', title: 'Bulk rise', role: 'bulk', minH: 0.5, note: 'Covered. Until about doubled' });
      t.push({ id: 'braid', title: 'Divide and braid', mins: 25, note: 'Strands about 40 cm long' });
      if (cold) t.push({ id: 'cold', title: 'Into the fridge', role: 'cold', note: 'Braided, covered' });
      t.push({ id: 'proof', title: 'Final proof', role: 'proof', minH: 0.75, note: 'Until puffy and soft' });
      t.push({ id: 'wash', title: 'Egg wash', mins: 5, note: 'One beaten egg, brushed on' });
    }
    t.push({ id: 'preheat', title: 'Heat the oven', mins: 60, parallel: true, note: '' });
    t.push({ id: 'bake', title: 'Bake', mins: 0, note: '' });
    return t;
  }

  /* ---------- helpers ---------- */
  function num(v, d) { v = parseFloat(v); return isFinite(v) ? v : d; }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function round5(ms) { var f = 5 * 60000; return Math.round(ms / f) * f; }

  /* ---------- the whole calculation ---------- */
  function calcCore(input) {
    var p = PRESETS[input.preset] || PRESETS.neapolitan;
    var s = defaults(input.preset);
    for (var k in input) if (input[k] !== undefined && input[k] !== '') s[k] = input[k];

    var pieces = Math.max(1, Math.round(num(s.pieces, 1)));
    var weight = Math.max(10, num(s.weight, 250));
    var hyd = clamp(num(s.hydration, 65), 30, 120);
    var salt = clamp(num(s.salt, 2), 0, 5);
    var oil = clamp(num(s.oil, 0), 0, 20);
    var sugar = clamp(num(s.sugar, 0), 0, 25);
    var eggs = clamp(num(s.eggs, 0), 0, 60);
    var flour2Pct = clamp(num(s.flour2Pct, 0), 0, 100);
    var roomC = clamp(num(s.roomC, 22), 5, 40);
    var fridgeC = clamp(num(s.fridgeC, 4), 0, 12);
    var fridgeH = clamp(num(s.fridgeH, 0), 0, 120);
    var starter = s.yeastType === 'starter';
    var pfType = starter ? 'none' : (s.preferment || 'none');
    var pfShare = pfType === 'none' ? 0 : clamp(num(s.pfShare, 30), 5, 100) / 100;
    var pfHyd = clamp(num(s.pfHyd, pfType === 'biga' ? 50 : 100), 40, 130) / 100;
    var pfHours = clamp(num(s.pfHours, 14), 2, 48);
    var starterHyd = clamp(num(s.starterHyd, 100), 50, 200) / 100;
    var cold = fridgeH > 0;
    var R = roomRate(roomC);
    var Rc = coldRate(fridgeC);
    var need = Math.max(0.15, 1 - 0.7 * pfShare);
    var warnings = [];

    /* fermentation: yeast (instant-equivalent %) and the two room-step times */
    var y, bulkH, proofH, starterPct = num(s.starterPct, 20);
    var bulkShare = (p.family === 'bread' && cold) ? 1 : p.bulkShare;
    if (s.lock === 'times') {
      var dt = cold ? p.times.cold : p.times.same;
      bulkH = dt.bulk; proofH = dt.proof;
      y = K * need / (bulkH * R + proofH * R + fridgeH * Rc);
      if (starter) starterPct = y / STARTER_TO_IDY;
    } else {
      y = starter ? clamp(starterPct, 1, 100) * STARTER_TO_IDY : Math.max(0.01, num(s.yeastPct, 0.2));
      var fc = fridgeH * Rc * y / K;
      if (fc > need) warnings.push('The fridge alone over-ferments this dough. Use less yeast or fewer fridge hours.');
      var rem = Math.max(0, need - fc);
      var tmpl0 = template(p.family, cold);
      var bulkMin = 0.5, proofMin = 0.5;
      tmpl0.forEach(function (t) { if (t.role === 'bulk') bulkMin = t.minH; if (t.role === 'proof') proofMin = t.minH; });
      bulkH = Math.max(bulkMin, rem * bulkShare * K / (y * R));
      proofH = Math.max(proofMin, rem * (1 - bulkShare) * K / (y * R));
    }
    if (!starter && y < 0.05) warnings.push('Less than 0.05 % yeast is hard to weigh and slow to start.');
    if (bulkH > 24 || proofH > 24) warnings.push('A room-temperature step runs past 24 hours. Use more yeast, a warmer spot or some fridge time.');

    /* ingredients */
    var yeastIdyPct = starter ? 0 : y;
    var sum = 100 + hyd + salt + yeastIdyPct + oil + sugar + 0.25 * eggs;
    var W = pieces * weight;
    var TF = W * 100 / sum;
    var starterW = starter ? TF * starterPct / 100 : 0;
    var starterFlour = starterW / (1 + starterHyd);
    var starterWater = starterW - starterFlour;
    var pfFlour = TF * pfShare;
    var pfWater = pfFlour * pfHyd;
    var pfYeastPct = pfType === 'none' ? 0 : (K / (pfHours * R)) * (pfType === 'biga' ? 0.8 : 1);
    var pfYeastIdy = pfFlour * pfYeastPct / 100;
    var eggW = TF * eggs / 100;
    /* the preferment's flour comes out of the main or the second flour, so the totals still add up */
    var avail1 = Math.max(0, TF - TF * flour2Pct / 100 - starterFlour);
    var avail2 = TF * flour2Pct / 100;
    var pfFromSecond = s.pfFlour === 'flour2';
    var pfTakeA = Math.min(pfFlour, pfFromSecond ? avail2 : avail1);
    var pfTakeB = Math.min(pfFlour - pfTakeA, pfFromSecond ? avail1 : avail2);
    var pf1 = pfFromSecond ? pfTakeB : pfTakeA;
    var pf2 = pfFromSecond ? pfTakeA : pfTakeB;
    if (pfType !== 'none' && pfFromSecond && pfTakeB > 0.05) warnings.push('The second flour is only ' + Math.round(flour2Pct) + ' % of the flour, so part of the ' + pfType + ' uses the main flour. Raise the second flour share to use more of it.');
    var flour1 = avail1 - pf1;
    var flour2 = avail2 - pf2;
    var water = TF * hyd / 100 - starterWater - pfWater - eggW * EGG_WATER;
    if (water < 0) warnings.push('The eggs, starter and preferment already hold more water than this hydration allows.');
    var factor = starter ? 1 : (YEAST_FACTOR[s.yeastType] || 1);
    var yeastFinal = starter ? 0 : TF * y / 100 * factor;
    var pfYeast = pfYeastIdy * factor;

    var yeastName = { instant: 'Instant dry yeast', active: 'Active dry yeast', fresh: 'Fresh yeast' }[s.yeastType] || 'Yeast';
    var main = [];
    main.push({ id: 'flour1', name: s.flour1 || 'Flour', g: flour1 });
    if (flour2 > 0.05) main.push({ id: 'flour2', name: s.flour2 || 'Second flour', g: flour2 });
    main.push({ id: 'water', name: 'Water', g: Math.max(0, water) });
    if (pfType !== 'none') main.push({ id: 'pf', name: 'The ' + pfType, g: pfFlour + pfWater + pfYeast, note: 'all of it' });
    if (starter) main.push({ id: 'starter', name: 'Starter, at its peak', g: starterW });
    main.push({ id: 'salt', name: 'Salt', g: TF * salt / 100 });
    if (!starter) main.push({ id: 'yeast', name: yeastName, g: yeastFinal });
    if (oil > 0) main.push({ id: 'oil', name: 'Olive oil', g: TF * oil / 100 });
    if (sugar > 0) main.push({ id: 'sugar', name: s.sweetener === 'honey' ? 'Honey' : 'Sugar', g: TF * sugar / 100 });
    if (eggs > 0) main.push({ id: 'eggs', name: 'Eggs, about ' + Math.max(1, Math.round(eggW / EGG_GRAMS)), g: eggW });

    var pfList = pfType === 'none' ? null : [
      { id: 'pfFlour', name: s.flour1 || 'Flour', g: pf1 },
      { id: 'pfFlour2', name: s.flour2 || 'Second flour', g: pf2 },
      { id: 'pfWater', name: 'Water', g: pfWater },
      { id: 'pfYeast', name: yeastName, g: pfYeast }
    ].filter(function (x) { return x.id !== 'pfFlour2' || x.g > 0.05; });
    var feed = starter ? [
      { id: 'sFlour', name: 'Flour', g: starterFlour },
      { id: 'sWater', name: 'Water', g: starterWater },
      { id: 'sSeed', name: 'Some of your starter', g: 0, note: 'a spoonful' }
    ] : null;

    /* timeline, backwards from the bake time */
    var tmpl = template(p.family, cold);
    var steps = [];
    tmpl.forEach(function (t) {
      var st = { id: t.id, title: t.title, note: t.note, parallel: !!t.parallel };
      if (t.role === 'bulk') { st.hours = bulkH; st.temp = roomC; st.where = 'room'; }
      else if (t.role === 'proof') { st.hours = proofH; st.temp = roomC; st.where = 'room'; if (st.hours === 0) st.hours = 0; }
      else if (t.role === 'cold') { st.hours = fridgeH; st.temp = fridgeC; st.where = 'fridge'; }
      else { st.hours = t.mins / 60; }
      if (t.id === 'preheat') { st.temp = num(s.ovenC, 250); st.where = 'oven'; st.note = { pizza: 'Stone or steel in, as hot as it goes', bread: 'Dutch oven in to heat with it', baguette: 'Stone in, a tray below for steam' }[p.family] || 'Rack in the middle'; }
      if (t.id === 'bake') { st.temp = num(s.ovenC, 250); st.where = 'oven'; st.bakeMin = num(s.bakeMin, 10); st.note = 'About ' + fmtMinutes(num(s.bakeMin, 10)) + (p.family === 'pizza' ? ' each' : ''); }
      steps.push(st);
    });
    if (p.family === 'bread' && cold) steps = steps.filter(function (x) { return x.id !== 'proof' || x.hours > 0; });
    if (pfType !== 'none') steps.unshift({ id: 'pf', title: 'Mix the ' + pfType, hours: pfHours, temp: roomC, where: 'room',
      note: pfType === 'poolish' ? 'Stir to a batter, cover. Ready when bubbly and just starting to dome' : 'Mix to rough, dry crumbs, cover. Ready when it smells sweet and boozy', items: pfList });
    if (starter) steps.unshift({ id: 'feed', title: 'Feed the starter', hours: s.feedHours ? clamp(num(s.feedHours, 6), 3, 16) : clamp(6 / R, 3, 16), temp: roomC, where: 'room',
      note: 'Ready at its peak: domed, bubbly, about doubled', items: feed });

    var bakeAt = s.bakeAt ? new Date(s.bakeAt).getTime() : NaN;
    if (!isFinite(bakeAt)) bakeAt = nextDefaultBake();
    var cursor = bakeAt;
    for (var i = steps.length - 1; i >= 0; i--) {
      var st2 = steps[i];
      if (st2.id === 'bake') { st2.start = bakeAt; st2.end = bakeAt + st2.bakeMin * 60000; continue; }
      if (st2.parallel) { st2.end = bakeAt; st2.start = bakeAt - st2.hours * 3600000; continue; }
      st2.end = cursor;
      st2.start = round5(cursor - st2.hours * 3600000);
      cursor = st2.start;
    }
    steps.forEach(function (x, n) { x.order = n; });
    steps.sort(function (a, b) { return (a.id === 'bake') - (b.id === 'bake') || a.start - b.start || a.order - b.order; });
    var weighIdx = steps.findIndex(function (x) { return x.id === 'mix'; });
    var mixStart = steps[weighIdx].start;
    steps.splice(weighIdx, 0, { id: 'weigh', title: 'Weigh out', hours: 0, start: mixStart, end: mixStart, items: main, note: 'Everything for the main dough' });

    var startAt = steps[0].start;
    if (startAt < Date.now() && !s.ignorePast) warnings.push('The first step should already have started. Move the bake time later or shorten the fridge time.');

    return {
      preset: s.preset, presetName: p.name, family: p.family,
      pieces: pieces, weight: weight, pieceWord: PIECE[s.piece] || PIECE.ball,
      totalDough: W, totalFlour: TF, hydration: hyd,
      yeastPct: starter ? null : y, yeastType: s.yeastType, starterPct: starter ? starterPct : null,
      lock: s.lock, bulkH: bulkH, proofH: proofH,
      preferment: pfType, steps: steps, startAt: startAt, bakeAt: bakeAt, warnings: warnings
    };
  }

  function fmtMinutes(m) {
    if (m < 60) return Math.round(m) + ' min';
    var h = Math.floor(m / 60), r = Math.round(m % 60);
    return h + ' h' + (r ? ' ' + r + ' min' : '');
  }
  function fmtHours(h) { return fmtMinutes(h * 60); }

  function nextDefaultBake(now) {
    var d = new Date(now || Date.now());
    d.setDate(d.getDate() + 1);
    d.setHours(19, 0, 0, 0);
    return d.getTime();
  }

  /* ---------- quiet hours ----------
   * Steps you act on (every step's start) should not fall between quietFrom and quietTo.
   * The waits that can stretch are the fridge, the preferment and the starter feed;
   * everything after the fridge is tied to the bake time and is only reported. */
  function minutesOf(hhmm) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
    return m ? (Number(m[1]) % 24) * 60 + Number(m[2]) : null;
  }
  function inQuiet(ms, from, to) {
    var d = new Date(ms), m = d.getHours() * 60 + d.getMinutes();
    if (from === to) return false;
    return from < to ? (m >= from && m < to) : (m >= from || m < to);
  }
  function candidates(lo, hi, base, step) {
    var out = [];
    for (var d = 0; d <= Math.max(base - lo, hi - base) + 1e-9; d += step) {
      if (base + d <= hi + 1e-9) out.push(base + d);
      if (d > 0 && base - d >= lo - 1e-9) out.push(base - d);
    }
    return out;
  }
  function firstClear(input, key, values, test) {
    for (var i = 0; i < values.length; i++) {
      var probe = Object.assign({}, input); probe[key] = values[i];
      var r = calcCore(probe);
      if (test(r)) return { value: values[i], r: r };
    }
    return null;
  }

  function calculate(input) {
    var base = calcCore(input);
    var from = minutesOf(input.quietFrom), to = minutesOf(input.quietTo);
    if (!input.quietOn || from === null || to === null || from === to) return base;
    var quiet = function (ms) { return inQuiet(ms, from, to); };
    var cur = Object.assign({}, input);
    var r = base, changes = [];

    /* 1. the main dough: everything before the fridge moves with the fridge length */
    var coldStep = r.steps.find(function (x) { return x.id === 'cold'; });
    var preFridgeClear = function (res) {
      var c = res.steps.find(function (x) { return x.id === 'cold'; });
      return res.steps.every(function (x) { return x.id === 'pf' || x.id === 'feed' || x.start > c.start || !quiet(x.start); });
    };
    if (coldStep && !preFridgeClear(r)) {
      var f0 = coldStep.hours;
      var hit = firstClear(cur, 'fridgeH', candidates(Math.max(6, f0 - Math.min(6, f0 * 0.25)), f0 + 12, f0, 0.25), preFridgeClear);
      if (hit) { cur.fridgeH = hit.value; r = hit.r; changes.push({ what: 'fridge', from: f0, to: hit.value }); }
    }

    /* 2. the preferment or the starter feed starts earlier or later by changing its own length */
    var pfClear = function (res) { return res.steps.every(function (x) { return (x.id !== 'pf' && x.id !== 'feed') || !quiet(x.start); }); };
    if (!pfClear(r)) {
      var pf = r.steps.find(function (x) { return x.id === 'pf'; });
      var feed = r.steps.find(function (x) { return x.id === 'feed'; });
      if (pf) {
        var p0 = pf.hours;
        var hp = firstClear(cur, 'pfHours', candidates(Math.max(6, p0 - 4), Math.min(24, p0 + 8), p0, 0.25), pfClear);
        if (hp) { cur.pfHours = hp.value; r = hp.r; changes.push({ what: 'preferment', from: p0, to: hp.value }); }
      } else if (feed) {
        var q0 = feed.hours;
        var hf = firstClear(cur, 'feedHours', candidates(3, 14, q0, 0.25), pfClear);
        if (hf) { cur.feedHours = hf.value; r = hf.r; changes.push({ what: 'feed', from: q0, to: hf.value }); }
      }
    }

    var left = r.steps.filter(function (x) { return x.id !== 'weigh' && quiet(x.start); }).map(function (x) { return x.title; });
    r.quiet = { changes: changes, unresolved: left, from: input.quietFrom, to: input.quietTo };
    changes.forEach(function (c) {
      var name = { fridge: 'Fridge time', preferment: 'The preferment', feed: 'The starter feed' }[c.what];
      r.warnings.unshift(name + ' is ' + fmtHours(c.to) + ' instead of ' + fmtHours(c.from) + ', to keep steps out of your quiet hours.');
    });
    if (left.length) r.warnings.unshift('Still inside your quiet hours: ' + left.join(', ').toLowerCase() + '. Move the bake time or the quiet hours.');
    return r;
  }

  var api = { PRESETS: PRESETS, defaults: defaults, calculate: calculate, roomRate: roomRate, coldRate: coldRate,
    fmtHours: fmtHours, fmtMinutes: fmtMinutes, inQuiet: inQuiet, minutesOf: minutesOf, nextDefaultBake: nextDefaultBake, K: K };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DoughCalc = api;
})(this);
