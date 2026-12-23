import assert from 'node:assert/strict';
import { parseValue, formatValue, progress } from './logic.js';

assert.equal(parseValue('12:30', true), 750);
assert.equal(parseValue('1:02:03', true), 3723);
assert.equal(parseValue('185.5', false), 185.5);
assert.ok(Number.isNaN(parseValue('abc', false)));
assert.ok(Number.isNaN(parseValue('12:x', true)));
assert.ok(Number.isNaN(parseValue('', false)));
assert.equal(formatValue(750, true), '12:30');
assert.equal(formatValue(3723, true), '1:02:03');
assert.equal(formatValue(185.25, false), '185.3');

const e = (date, value) => ({ date, value });
// lower is better: 14:00 -> 13:00, goal 12:00 = halfway
assert.equal(progress([e('2026-01-02', 780), e('2026-01-01', 840)], 720), 0.5);
// higher is better, overshoot clamps to 1
assert.equal(progress([e('2026-01-01', 20), e('2026-02-01', 60)], 50), 1);
// went the wrong way clamps to 0
assert.equal(progress([e('2026-01-01', 20), e('2026-02-01', 10)], 50), 0);
assert.equal(progress([], 50), null);
assert.equal(progress([e('2026-01-01', 20)], null), null);
console.log('all tests passed');

import { trend, merge } from './logic.js';
assert.equal(trend([e('2026-01-01', 800)], 720), null);
assert.deepEqual(trend([e('2026-01-01', 800), e('2026-01-05', 780)], 720), { diff: -20, better: true });
assert.deepEqual(trend([e('2026-01-01', 30), e('2026-01-05', 28)], 50), { diff: -2, better: false });
assert.equal(trend([e('2026-01-01', 200), e('2026-01-05', 198)], null).better, null);

const M = (id, updated, goal) => ({ id, name: id, updated, goal });
const E = (id, metricId) => ({ id, metricId, date: '2026-01-01', value: 1 });
const phone = { metrics: [M('run', 5, 700), M('push', 1, 50)], entries: [E('p1', 'run'), E('x', 'push')], deleted: ['c2'] };
const pc = { metrics: [M('run', 2, 720), M('push', 1, 50), M('dl', 1, 400)], entries: [E('c1', 'run'), E('c2', 'run'), E('d1', 'dl')], deleted: ['x'] };
const m = merge(pc, phone);
assert.deepEqual(m.metrics.map(x => x.id), ['run', 'push', 'dl']);
assert.equal(m.metrics[0].goal, 700); // newer edit wins
assert.deepEqual(m.entries.map(x => x.id).sort(), ['c1', 'd1', 'p1']); // both deletions stick
// same result either way round
assert.deepEqual(new Set(merge(phone, pc).entries.map(x => x.id)), new Set(m.entries.map(x => x.id)));
// deleting a metric drops its entries
assert.deepEqual(merge(pc, { ...phone, deleted: ['dl'] }).entries.map(x => x.id).includes('d1'), false);
// fresh device yields
const fresh = { metrics: [M('run', 0, 720)], entries: [], deleted: [], pristine: true };
assert.deepEqual(merge(fresh, pc), pc);
assert.deepEqual(merge(pc, fresh), pc);
console.log('merge tests passed');
