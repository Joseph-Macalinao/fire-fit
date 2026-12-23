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
