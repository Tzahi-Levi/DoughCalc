// Checks for the dough maths. Run: node tests/calc.test.js
const assert = require('assert');
const D = require('../app/calc.js');
const bake = '2030-06-15T19:00';
let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

t('Neapolitan grams match baker\'s percentages', () => {
  const r = D.calculate({ preset: 'neapolitan', bakeAt: bake, yeastPct: 0.2 });
  const w = Object.fromEntries(r.steps.find(s => s.id === 'weigh').items.map(i => [i.id, i.g]));
  assert(Math.abs(r.totalFlour - 1500 / 1.68) < 0.5);
  assert(Math.abs(w.water / r.totalFlour - 0.65) < 1e-6);
  assert(Math.abs(w.salt / r.totalFlour - 0.028) < 1e-6);
  const sum = Object.values(w).reduce((a, b) => a + b, 0);
  assert(Math.abs(sum - 1500) < 0.01, 'ingredients add up to the dough weight');
});

t('a hotter room shortens the room steps when yeast is locked', () => {
  const cool = D.calculate({ preset: 'neapolitan', bakeAt: bake, roomC: 18 });
  const hot = D.calculate({ preset: 'neapolitan', bakeAt: bake, roomC: 28 });
  assert(hot.bulkH < cool.bulkH && hot.proofH < cool.proofH);
  assert(hot.startAt > cool.startAt, 'start moves later when steps shrink; bake stays');
  assert.strictEqual(hot.bakeAt, cool.bakeAt);
});

t('a hotter room lowers the yeast when times are locked', () => {
  const cool = D.calculate({ preset: 'neapolitan', bakeAt: bake, roomC: 18, lock: 'times' });
  const hot = D.calculate({ preset: 'neapolitan', bakeAt: bake, roomC: 28, lock: 'times' });
  assert(hot.yeastPct < cool.yeastPct);
  assert.strictEqual(hot.bulkH, cool.bulkH);
});

t('8 °C warmer roughly halves a room step', () => {
  const a = D.calculate({ preset: 'challah', bakeAt: bake, roomC: 20 });
  const b = D.calculate({ preset: 'challah', bakeAt: bake, roomC: 28 });
  assert(Math.abs(a.bulkH / b.bulkH - 2) < 0.01);
});

t('poolish keeps the overall hydration and adds its own step', () => {
  const r = D.calculate({ preset: 'neapolitan', bakeAt: bake, preferment: 'poolish', pfShare: 30 });
  const pf = r.steps.find(s => s.id === 'pf');
  assert(pf && pf.start < r.steps.find(s => s.id === 'mix').start);
  const pfFlour = pf.items[0].g, pfWater = pf.items[1].g;
  const w = Object.fromEntries(r.steps.find(s => s.id === 'weigh').items.map(i => [i.id, i.g]));
  assert(Math.abs(pfFlour - r.totalFlour * 0.3) < 1e-6);
  assert(Math.abs((w.water + pfWater) / r.totalFlour - 0.65) < 1e-6);
  assert(Math.abs((w.flour1 + pfFlour) - r.totalFlour) < 1e-6);
});

t('sourdough starter flour and water count toward the totals', () => {
  const r = D.calculate({ preset: 'sourdough', bakeAt: bake });
  const w = Object.fromEntries(r.steps.find(s => s.id === 'weigh').items.map(i => [i.id, i.g]));
  const sf = w.starter / 2;
  assert(Math.abs((w.flour1 + w.flour2 + sf) - r.totalFlour) < 1e-6);
  assert(Math.abs((w.water + sf) / r.totalFlour - 0.75) < 1e-6);
  assert(r.steps[0].id === 'feed');
});

t('challah egg water counts as hydration', () => {
  const r = D.calculate({ preset: 'challah', bakeAt: bake });
  const w = Object.fromEntries(r.steps.find(s => s.id === 'weigh').items.map(i => [i.id, i.g]));
  assert(Math.abs((w.water + w.eggs * 0.75) / r.totalFlour - 0.56) < 1e-6);
});

t('fresh yeast is three times instant', () => {
  const a = D.calculate({ preset: 'newyork', bakeAt: bake, yeastType: 'instant' });
  const b = D.calculate({ preset: 'newyork', bakeAt: bake, yeastType: 'fresh' });
  const y = r => r.steps.find(s => s.id === 'weigh').items.find(i => i.id === 'yeast').g;
  assert(Math.abs(y(b) / y(a) - 3) < 0.01);
});

t('fridge 0 makes a same-day plan without a fridge step', () => {
  const r = D.calculate({ preset: 'neapolitan', bakeAt: bake, fridgeH: 0 });
  assert(!r.steps.some(s => s.id === 'cold'));
});

t('every preset bakes at the bake time and steps run in order', () => {
  for (const p of Object.keys(D.PRESETS)) for (const lock of ['yeast', 'times']) {
    const r = D.calculate({ preset: p, bakeAt: bake, lock });
    const b = r.steps[r.steps.length - 1];
    assert.strictEqual(b.id, 'bake');
    assert.strictEqual(b.start, new Date(bake).getTime());
    for (let i = 1; i < r.steps.length; i++) assert(r.steps[i].start >= r.steps[i - 1].start, p + ' order');
  }
});

t('too much yeast for a long fridge time is flagged', () => {
  const r = D.calculate({ preset: 'newyork', bakeAt: bake, yeastPct: 1.5, fridgeH: 72 });
  assert(r.warnings.some(w => /over-ferments/.test(w)));
});

t('quiet hours stretch the fridge so no step lands in the night', () => {
  const q = { quietOn: true, quietFrom: '23:00', quietTo: '07:00' };
  const plain = D.calculate({ preset: 'neapolitan', bakeAt: '2030-06-15T12:00', fridgeH: 24 });
  assert(plain.steps.some(s => D.inQuiet(s.start, 23 * 60, 7 * 60)), 'the plain plan has a night step');
  const r = D.calculate({ preset: 'neapolitan', bakeAt: '2030-06-15T12:00', fridgeH: 24, ...q });
  assert(!r.steps.some(s => D.inQuiet(s.start, 23 * 60, 7 * 60)));
  assert.strictEqual(r.quiet.changes[0].what, 'fridge');
  assert.strictEqual(r.bakeAt, plain.bakeAt);
});

t('quiet hours move a poolish start out of the night', () => {
  const q = { quietOn: true, quietFrom: '23:00', quietTo: '07:00' };
  const r = D.calculate({ preset: 'neapolitan', bakeAt: '2030-06-15T19:00', roomC: 28, preferment: 'poolish', ...q });
  const pf = r.steps.find(s => s.id === 'pf');
  assert(!D.inQuiet(pf.start, 23 * 60, 7 * 60));
});

t('steps tied to the bake time are reported when they cannot move', () => {
  const r = D.calculate({ preset: 'neapolitan', bakeAt: '2030-06-15T08:00', fridgeH: 0, quietOn: true, quietFrom: '23:00', quietTo: '07:00' });
  assert(r.quiet.unresolved.length > 0);
  assert(r.warnings.some(w => /quiet hours/.test(w)));
});

t('the preferment flour can come from the second flour and the flour still adds up', () => {
  const base = { preset: 'neapolitan', bakeAt: bake, preferment: 'poolish', pfShare: 20, flour2Pct: 40 };
  const g = (r, id) => (r.steps.find(s => s.id === 'pf').items.find(i => i.id === id) || { g: 0 }).g;
  const mixG = (r, id) => (r.steps.find(s => s.id === 'weigh').items.find(i => i.id === id) || { g: 0 }).g;
  const a = D.calculate({ ...base, pfFlour: 'flour2' });
  const b = D.calculate({ ...base, pfFlour: 'flour1' });
  assert(Math.abs(g(a, 'pfFlour2') - a.totalFlour * 0.2) < 0.01 && g(a, 'pfFlour') < 0.01);
  assert(Math.abs(g(b, 'pfFlour') - b.totalFlour * 0.2) < 0.01 && g(b, 'pfFlour2') < 0.01);
  [a, b].forEach(r => {
    const f1 = g(r, 'pfFlour') + mixG(r, 'flour1'), f2 = g(r, 'pfFlour2') + mixG(r, 'flour2');
    assert(Math.abs(f1 + f2 - r.totalFlour) < 0.01);
    assert(Math.abs(f2 - r.totalFlour * 0.4) < 0.01);
  });
});

t('a preferment that needs more second flour than there is takes the rest from the main flour', () => {
  const r = D.calculate({ preset: 'neapolitan', bakeAt: bake, preferment: 'biga', pfShare: 30, flour2Pct: 10, pfFlour: 'flour2' });
  assert(r.warnings.some(w => /second flour/.test(w)));
});

console.log(n + ' checks passed');
