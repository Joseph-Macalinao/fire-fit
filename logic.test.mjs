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

import { GROUPS, groupOf, weekStart, recommend, suggestSession } from './logic.js';
assert.equal(groupOf(' deadlift '), 'hinge');
assert.equal(groupOf('Zumba'), null);
assert.equal(weekStart('2026-12-24'), '2026-12-21'); // Thu -> Mon
assert.equal(weekStart('2026-12-21'), '2026-12-21');
assert.equal(weekStart('2026-12-27'), '2026-12-21'); // Sunday belongs to the week before it
const W = (id, date, exercises) => ({ id, date, exercises });
const X = (name, sets, extra = {}) => ({ name, group: groupOf(name), sets, reps: '5', weight: null, ...extra });
const wos = [
  W('w0', '2026-12-18', [X('Pull-ups', 10), X('Back squat', 3, { weight: 185 })]), // last week: doesn't count
  W('w1', '2026-12-21', [X('Back squat', 4, { weight: 205 }), X('Bench press', 4), X('Deadlift', 3), X('Plank', 3)]),
  W('w2', '2026-12-23', [X('Back squat', 3), X('Overhead press', 4), X('Farmer carry', 3)]),
];
const r = recommend(wos, '2026-12-24');
assert.equal(r.find(g => g.id === 'legs').done, 2); // 2 workouts with legs, not 7 sets
assert.equal(r.find(g => g.id === 'legs').target, 3);
assert.equal(r.find(g => g.id === 'pull').done, 0); // last week's pull-ups excluded
assert.deepEqual(r.slice(0, 2).map(g => g.id), ['pull', 'cardio']); // nothing done there
assert.ok(r.find(g => g.id === 'carry').recent); // trained yesterday -> pushed back
assert.ok(r.findIndex(g => g.id === 'carry') > r.findIndex(g => g.id === 'hinge'));
const s = suggestSession(wos, '2026-12-24');
assert.equal(s.length, 4);
assert.deepEqual(s.slice(0, 2).map(x => x.name), ['Pull-ups', 'Trap bar deadlift']); // conditioning left to the cardio log
assert.equal(s[0].sets, 10); // prefilled from the last time
assert.equal(s[0].reps, '6'); // bodyweight pull-ups: 5 last time -> add a rep
assert.ok(!s.some(x => x.group === 'cardio'));
const legs = suggestSession(wos, '2026-12-24', 7).find(x => x.group === 'legs');
assert.equal(legs.name, 'Front squat'); // back squat already done this week -> rotate
// merge keeps workouts and their deletions
const mw = merge({ metrics: [], entries: [], workouts: [wos[1]], deleted: [] }, { metrics: [], entries: [], workouts: [wos[2], wos[0]], deleted: ['w0'] });
assert.deepEqual(mw.workouts.map(w => w.id), ['w1', 'w2']);
assert.equal(GROUPS.length, 7);
console.log('workout tests passed');

import { parseDuration, pace, cardioWeeks, CARDIO_TYPES } from './logic.js';
assert.equal(parseDuration('30'), 1800);
assert.equal(parseDuration('28:30'), 1710);
assert.equal(parseDuration('1:05:00'), 3900);
assert.ok(Number.isNaN(parseDuration('abc')));
assert.equal(pace({ seconds: 1500, distance: 3 }), 500); // 8:20/mi
assert.equal(pace({ seconds: 1500, distance: 0 }), null);
const cardio = [{ id: 'c1', date: '2026-12-22', seconds: 1800, distance: 3, type: 'Run' }, { id: 'c2', date: '2026-12-15', seconds: 1200, type: 'Stair climber' },
  { id: 'c3', date: '2026-10-01', seconds: 600, type: 'Run' }];
const cw = cardioWeeks(cardio, '2026-12-24');
assert.equal(cw.length, 8);
assert.deepEqual(cw.at(-1), { start: '2026-12-21', minutes: 30, miles: 3, sessions: 1 });
assert.equal(cw.at(-2).minutes, 20);
assert.equal(cw.reduce((a, w) => a + w.sessions, 0), 2); // October is outside the 8 weeks
// cardio fills the Conditioning target
const rc = recommend([], '2026-12-24', [cardio[0], { ...cardio[0], id: 'c9', date: '2026-12-21' }]).find(g => g.id === 'cardio');
assert.equal(rc.done, 2);
assert.ok(CARDIO_TYPES.includes('Run'));
// newer edit of a workout wins in sync
const v1 = { id: 'w', date: '2026-12-21', exercises: [], updated: 1 }, v2 = { ...v1, exercises: [X('Deadlift', 5)], updated: 2 };
assert.equal(merge({ metrics: [], entries: [], workouts: [v2], deleted: [] }, { metrics: [], entries: [], workouts: [v1], deleted: [] }).workouts[0].updated, 2);
assert.equal(merge({ metrics: [], entries: [], workouts: [v1], deleted: [] }, { metrics: [], entries: [], workouts: [v2], deleted: [] }).workouts[0].updated, 2);
assert.equal(merge({ metrics: [], entries: [], cardio: [cardio[0]], deleted: ['c2'] }, { metrics: [], entries: [], cardio: [cardio[1]], deleted: [] }).cardio.length, 1);
console.log('cardio tests passed');

import { exerciseSeries } from './logic.js';
const es = exerciseSeries([
  W('a', '2026-12-01', [X('Back squat', 3, { weight: 185 }), X('Back squat', 2, { weight: 205 }), X('Pull-ups', 3)]),
  W('c', '2026-12-10', [{ name: 'Bench press', group: 'push', sets: null, reps: '', weight: 155 }]),
  W('b', '2026-12-08', [X('back squat ', 3, { weight: 215 })]),
]);
assert.deepEqual(es.map(e => e.name), ['Bench press', 'back squat ']); // newest first, no-weight pull-ups skipped
assert.deepEqual(es[1].points, [{ date: '2026-12-01', value: 205 }, { date: '2026-12-08', value: 215 }]); // heaviest per day
// optional fields: no sets counts as 1, no group isn't counted
const ro = recommend([W('o', '2026-12-22', [{ name: 'Squat', group: 'legs', sets: null }, { name: 'Yoga', group: '', sets: 5 }])], '2026-12-22');
assert.equal(ro.find(g => g.id === 'legs').done, 1);
assert.equal(ro.reduce((n, g) => n + g.done, 0), 1);
assert.equal(pace({ seconds: null, distance: 3 }), null);
assert.equal(cardioWeeks([{ date: '2026-12-22', seconds: null, distance: 2 }], '2026-12-22').at(-1).minutes, 0);
console.log('exercise + optional tests passed');

import { sinceStart, advise } from './logic.js';
assert.equal(sinceStart([], 5), null);
const ss = sinceStart([e('2026-12-20', 765), e('2026-11-01', 850)], 720);
assert.equal(ss.start.value, 850); assert.equal(ss.diff, -85); assert.equal(ss.better, true); assert.ok(Math.abs(ss.pct - 0.1) < 1e-9);
assert.equal(sinceStart([e('2026-11-01', 200), e('2026-12-01', 195)], null).better, null);
const A = (date, x) => W(date, date, [x]);
const sq = (date, sets, reps, weight) => A(date, { name: 'Back squat', group: 'legs', sets, reps, weight });
assert.equal(advise([], 'Back squat'), null);
assert.deepEqual(advise([sq('2026-12-01', 4, '5', 205)], 'Back squat').next, { sets: 4, reps: '5', weight: 210 }); // every rep done -> +5
assert.deepEqual(advise([A('2026-12-01', { name: 'Bench press', group: 'push', sets: 3, reps: '8', weight: 155 })], 'Bench press').next, { sets: 3, reps: '8', weight: 160 });
assert.deepEqual(advise([A('2026-12-01', { name: 'Bench press', group: 'push', sets: 3, reps: '6', weight: 155 })], 'Bench press', 'push', '8').next, { sets: 3, reps: '8', weight: 155 }); // short of plan's 8 -> hold
assert.equal(advise([A('2026-12-01', { name: 'DB row', group: 'pull', sets: 3, reps: '5', weight: 60 })], 'DB row').next.weight, 65);
// reps dropped at the same weight -> hold
const held = advise([sq('2026-12-08', 3, '6', 205)], 'Back squat', 'legs', '8');
assert.deepEqual(held.next, { sets: 3, reps: '8', weight: 205 }); assert.match(held.why, /stay at 205/);
assert.equal(advise([sq('2026-12-01', 4, '5', 185), sq('2026-12-08', 4, '5', 205)], 'back SQUAT').last.weight, 205); // latest, any case
assert.match(advise([A('2026-12-01', { name: 'Farmer carry', group: 'carry', sets: 3, reps: '40 yd', weight: 70 })], 'Farmer carry').why, /beat/);
assert.deepEqual(advise([A('2026-12-01', { name: 'Plank', group: 'core', sets: null, reps: '', weight: null })], 'Plank').next, { sets: null, reps: '', weight: null });
console.log('start + advice tests passed');

import { outlook } from './logic.js';
assert.equal(outlook([e('2026-11-01', 850)], null), null);
const ol = outlook([e('2026-11-01', 850), e('2026-11-29', 822)], 720); // -1 s/day
assert.equal(ol.status, 'onpace'); assert.equal(ol.perWeek, -7); assert.equal(ol.eta, '2027-03-11'); // 102 more days
assert.equal(outlook([e('2026-11-01', 30), e('2026-12-01', 55)], 50).status, 'met');
assert.equal(outlook([e('2026-11-01', 30), e('2026-12-01', 25)], 50).status, 'away');
assert.equal(outlook([e('2026-11-01', 30), e('2026-12-01', 30)], 50).status, 'flat');
assert.equal(outlook([e('2026-11-01', 30)], 50).status, 'new');
assert.equal(outlook([e('2026-11-01', 30)], 50).eta, null);
// lift goals sync, newer wins
const lg = merge({ metrics: [], entries: [], liftGoals: [{ id: 'lift:squat', goal: 300, updated: 2 }], deleted: [] }, { metrics: [], entries: [], liftGoals: [{ id: 'lift:squat', goal: 275, updated: 1 }, { id: 'lift:bench', goal: 225, updated: 1 }], deleted: [] });
assert.deepEqual(lg.liftGoals.map(g => g.goal), [300, 225]);
console.log('goal outlook tests passed');

import { summarizeSets, setsText } from './logic.js';
const sl = [{ reps: '5', weight: 225 }, { reps: '5', weight: 235 }, { reps: '3', weight: 245 }, { reps: '8', weight: 205 }];
assert.deepEqual(summarizeSets(sl), { sets: 4, reps: '3', weight: 245 });
assert.deepEqual(summarizeSets([{ reps: '10', weight: null }, { reps: '12', weight: null }, { reps: '9', weight: null }]), { sets: 3, reps: '12', weight: null });
assert.deepEqual(summarizeSets([{ reps: '6', weight: 100 }, { reps: '8', weight: 100 }]), { sets: 2, reps: '8', weight: 100 }); // tie on weight -> more reps
assert.equal(setsText({ setList: sl }), '5×225, 5×235, 3×245, 8×205');
assert.equal(setsText({ setList: [{ reps: '10', weight: null }, { reps: '', weight: 50 }] }), '10, ?×50');
assert.equal(setsText({ sets: 3, reps: '5' }), null);
// charts and advice read the summary
const wps = [W('p', '2026-12-01', [{ name: 'Back squat', group: 'legs', ...summarizeSets(sl), setList: sl }])];
assert.equal(exerciseSeries(wps)[0].points[0].value, 245);
assert.deepEqual(advise(wps, 'Back squat').next, { sets: 4, reps: '3', weight: 250,
  setList: [{ reps: '5', weight: 230 }, { reps: '5', weight: 240 }, { reps: '3', weight: 250 }, { reps: '8', weight: 210 }] }); // every set +5
const missed = [{ reps: '8', weight: 185 }, { reps: '8', weight: 185 }, { reps: '6', weight: 185 }];
const am = advise([W('m', '2026-12-01', [{ name: 'Bench press', group: 'push', ...summarizeSets(missed), setList: missed }])], 'Bench press', 'push', '8');
assert.equal(am.next.weight, 185); assert.deepEqual(am.next.setList.map(x => x.reps), ['8', '8', '8']); // last set short -> hold, aim for 8s
const ap = advise([A('2026-12-01', { name: 'Assisted pull-up', group: 'pull', sets: 4, reps: '6', weight: 90 })], 'Assisted pull-up', 'pull', '6');
assert.equal(ap.next.weight, 85); assert.match(ap.why, /less assistance/);
const bw = [{ reps: '10', weight: null }, { reps: '8', weight: null }];
assert.deepEqual(advise([W('q', '2026-12-01', [{ name: 'Pull-ups', group: 'pull', ...summarizeSets(bw), setList: bw }])], 'Pull-ups').next.setList,
  [{ reps: '11', weight: null }, { reps: '9', weight: null }]); // bodyweight: a rep on each set
const hi = [{ reps: '12', weight: 100 }, { reps: '10', weight: 100 }];
assert.deepEqual(advise([W('h', '2026-12-01', [{ name: 'Bench press', group: 'push', ...summarizeSets(hi), setList: hi }])], 'Bench press').next.setList,
  [{ reps: '12', weight: 100 }, { reps: '10', weight: 100 }]); // 10 < top-set 12 -> hold
console.log('per-set tests passed');

// many exercises/sets for one area in one workout still count once
const one = recommend([W('z', '2026-12-22', [{ name: 'Back squat', group: 'legs', sets: 5, setList: [{}, {}, {}, {}, {}] }, { name: 'Lunges', group: 'legs', sets: 3 }, { name: 'Plank', group: 'core', sets: 3 }])], '2026-12-23');
assert.equal(one.find(g => g.id === 'legs').done, 1);
assert.equal(one.find(g => g.id === 'core').done, 1);
console.log('per-workout counting tests passed');

import { planFor, planWeek, shinStatus, caffeineCheck, WEEK_PLAN } from './logic.js';
const st = { planStart: '2026-12-21', days: 5, sled: false };
assert.equal(planWeek('2026-12-21', st.planStart), 1); assert.equal(planWeek('2026-12-28', st.planStart), 2); assert.equal(planWeek('2026-12-27', st.planStart), 1);
assert.equal(planFor('2026-12-21', st).title, 'Full Body A'); // Monday
assert.deepEqual(planFor('2026-12-21', st).items.map(i => i.name), ['Back squat', 'Bench press', 'Row', 'Farmer carry', 'Bike or rower']);
for (const d of [1, 2, 3, 5, 6]) assert.ok(WEEK_PLAN[d].items.some(i => i.kind === 'cardio'), `day ${d} has cardio`);
assert.equal(planFor('2026-12-22', st).items[0].type, 'Bike'); // Tue easy cardio on 5-day weeks
assert.ok(planFor('2026-12-22', { ...st, days: 4 }).skipped); // skipped on 4-day weeks
assert.equal(planFor('2026-12-26', st).items[0].rounds, 8); // Sat week 1
assert.equal(planFor('2027-01-09', st).items[0].rounds, 10); // week 3 -> +1 round a week
assert.equal(planFor('2027-04-10', st).items[0].rounds, 12); // stops growing at 12
assert.equal(planFor('2026-12-25', st).items[0].name, 'Rower intervals'); // no sled -> rower
assert.equal(planFor('2026-12-25', { ...st, sled: true }).items[0].name, 'Sled push');
assert.equal(planFor('2026-12-25', { ...st, sled: true }, { latest: { pain: 3 } }).items[0].name, 'Rower intervals'); // shins hurt -> rower
assert.equal(planFor('2026-12-24', st, { runUnlocked: true }).items[0].type, 'Run'); // Thu becomes run intervals once unlocked
assert.equal(planFor('2026-12-22', st, { runUnlocked: true }).items[0].type, 'Run');
assert.ok(planFor('2026-12-27', st).rest);
assert.equal(Object.keys(WEEK_PLAN).length, 7);

const S = (date, pain, extra = {}) => ({ id: 'shin-' + date, date, pain, ...extra });
const days = (from, n, pain) => Array.from({ length: n }, (_, i) => { const d = new Date(from + 'T12:00'); d.setDate(d.getDate() + i); return S(d.toLocaleDateString('en-CA'), pain); });
assert.deepEqual(shinStatus([], '2026-12-23').stairsUnlocked, false); // nothing logged = locked
const six = shinStatus(days('2026-12-17', 7, 0).slice(1), '2026-12-23');
assert.equal(six.streak, 6); assert.ok(six.stairsUnlocked); assert.ok(!six.runUnlocked);
assert.ok(shinStatus(days('2026-12-17', 7, 0), '2026-12-23').runUnlocked);
assert.ok(shinStatus(days('2026-12-16', 7, 0), '2026-12-23').runUnlocked); // today not logged yet: streak ends yesterday
const gap = [...days('2026-12-15', 3, 0), ...days('2026-12-19', 5, 0)]; // missing Dec 18 breaks the streak
assert.equal(shinStatus(gap, '2026-12-23').streak, 5);
assert.ok(!shinStatus([S('2026-12-23', 2)], '2026-12-23').stairsUnlocked);
assert.deepEqual(shinStatus([S('2026-12-23', 3, { spot: true, limp: true })], '2026-12-23').checkIt.length, 2);
assert.ok(shinStatus(days('2026-12-01', 15, 2), '2026-12-15').checkIt.some(r => /2 weeks/.test(r)));
assert.ok(!shinStatus(days('2026-12-01', 14, 2), '2026-12-14').checkIt.length);
assert.ok(shinStatus([...days('2026-12-01', 8, 0), S('2026-12-09', 3)], '2026-12-09').checkIt.some(r => /came back/.test(r)));
assert.ok(shinStatus([S('2026-12-23', 8, { numb: true })], '2026-12-23').sameDay);
assert.ok(!shinStatus([S('2026-12-23', 5, { numb: true })], '2026-12-23').sameDay);
assert.ok(!shinStatus([S('2026-12-23', 9)], '2026-12-23').sameDay);

assert.deepEqual(caffeineCheck({ energy: 1 }), []);
assert.deepEqual(caffeineCheck({ coffee: 3 }), []);
assert.equal(caffeineCheck({ energy: 1, coffee: 1 }).length, 1);
assert.equal(caffeineCheck({ coffee: 4 }).length, 1);
assert.match(caffeineCheck({ coffee: 1, lastCaffeine: '16:30' }, '23:00')[0], /6h 30m/);
assert.deepEqual(caffeineCheck({ coffee: 1, lastCaffeine: '14:00' }, '23:00'), []);
assert.deepEqual(caffeineCheck({ coffee: 1, lastCaffeine: '17:00' }, '01:00'), []); // bedtime after midnight

// settings and new logs sync; newer settings win
const ms = merge({ metrics: [], entries: [], settings: { days: 4, updated: 2 }, shin: [S('2026-12-22', 0)], deleted: [] },
  { metrics: [], entries: [], settings: { days: 5, updated: 1 }, shin: [S('2026-12-23', 1)], daily: [{ id: 'day-x', date: '2026-12-23', protein: 150 }], deleted: [] });
assert.equal(ms.settings.days, 4); assert.equal(ms.shin.length, 2); assert.equal(ms.daily.length, 1);
console.log('plan / shin / caffeine tests passed');

// how-to cards: every plan exercise has a drawing and cues
{
  const { howTo, figureSVG } = await import('./technique.js');
  const { WEEK_PLAN, GROUPS } = await import('./logic.js');
  const names = new Set(Object.values(WEEK_PLAN).flatMap(d => d.items ?? []).flatMap(it => [it.name, it.alt].filter(Boolean)));
  assert.ok(names.size > 10);
  for (const n of names) if (!/walk/i.test(n)) { const h = howTo(n); assert.ok(h.fig, n); assert.ok(h.tips.do.length >= 3, n); assert.ok(!/NaN|undefined/.test(figureSVG(h.fig)), n); }
  for (const n of GROUPS.flatMap(g => g.exercises)) { const h = howTo(n); assert.ok(h.fig, 'no drawing: ' + n); assert.ok(h.tips.do.length >= 3, n); assert.ok(!/NaN|undefined/.test(figureSVG(h.fig)), n); }
  const { alternatives } = await import('./technique.js');
  const alt = alternatives('Back squat', 'legs');
  assert.ok(!alt.includes('Back squat') && alt.length >= 10);
  assert.ok(alt.indexOf('Box squat') < alt.indexOf('Calf raises')); // same movement listed first
  assert.deepEqual(alternatives('Row', 'pull').slice(0, 1), ['Seated cable row']);
  assert.match(howTo('Assisted pull-up').tips.note, /assistance/);
  console.log('how-to tests passed');
}

// calories: low, net of resting burn, rounded down
{
  const { estimateKcal, recommend } = await import('./logic.js');
  const bike = { type: 'Bike', seconds: 1800 };
  assert.equal(estimateKcal({ cardio: [bike] }, 200), 170);
  assert.ok(estimateKcal({ cardio: [{ ...bike, style: 'Easy' }] }, 200) < 170);
  assert.equal(estimateKcal({ exercises: [{ group: 'legs', sets: 12 }] }, 200), 90);
  assert.equal(estimateKcal({ cardio: [{ type: 'Run', seconds: null }] }, 200), 0); // no duration, no guess
  // checked off on a later day of this week counts; next week doesn't
  const done = date => recommend([{ date, exercises: [{ group: 'legs', sets: 3 }] }], '2026-12-23').find(g => g.id === 'legs').done;
  assert.equal(done('2026-12-27'), 1); assert.equal(done('2026-12-28'), 0);
  console.log('calorie tests passed');
}

// daily / weekly stats: both ends of the range count, neighbours don't, missing numbers are fine
{
  const { periodStats } = await import('./logic.js');
  const ws = ['2026-12-20', '2026-12-21', '2026-12-27', '2026-12-28'].map(date => ({ date, exercises: [{ name: 'Anything', sets: 3 }, { name: 'No sets' }] }));
  const cs = [{ date: '2026-12-27', seconds: 1800, distance: 2 }, { date: '2026-12-22' }];
  const stats = (a, b) => periodStats(ws, cs, a, b, () => 50, () => 100);
  assert.deepEqual(stats('2026-12-21', '2026-12-27'), { workouts: 2, sets: 8, sessions: 2, minutes: 30, miles: 2, kcal: 300 });
  assert.deepEqual(stats('2026-12-27', '2026-12-27'), { workouts: 1, sets: 4, sessions: 1, minutes: 30, miles: 2, kcal: 150 });
  console.log('stats tests passed');
}

// a missed workout day moves to the next day; rest days and logged days don't
{
  const { planSlot, planFor } = await import('./logic.js');
  const st = { planStart: '2026-12-21', days: 5 }, at = (date, today, logged = [], s = st) => planSlot(date, today, s, new Set(logged));
  assert.equal(at('2026-12-28', '2026-12-28').day, 1); assert.equal(at('2026-12-28', '2026-12-28').week, 2);
  assert.deepEqual(at('2026-12-29', '2026-12-29'), { day: 1, week: 2, movedFrom: '2026-12-28', missed: false }); // Monday skipped
  assert.equal(at('2026-12-28', '2026-12-29').missed, true);
  assert.equal(at('2026-12-30', '2026-12-29').day, 2); // tomorrow assumes today gets done
  assert.equal(at('2026-12-31', '2026-12-31').movedFrom, '2026-12-28'); // three in a row still waits on Full Body A
  assert.equal(at('2026-12-29', '2026-12-29', ['2026-12-28']).day, 2);
  const four = ['2026-12-28', '2026-12-29', '2026-12-30'];
  assert.equal(at('2027-01-01', '2027-01-01', four).day, 5); // the unlogged Thursday was a rest day
  assert.equal(at('2026-12-30', '2026-12-30', ['2026-12-28'], { ...st, days: 4 }).day, 3); // easy cardio is a rest day on 4-day weeks
  assert.equal(at('2027-01-04', '2026-12-28').week, 3); assert.equal(at('2026-12-23', '2026-12-27').day, 3); // calendar before the start
  assert.equal(planFor('2026-12-29', st, null, at('2026-12-29', '2026-12-29')).title, 'Full Body A');
  console.log('shifting plan tests passed');
}

// muscle readiness
{
  const { muscleStatus, GROUPS, MUSCLES } = await import('./logic.js');
  const status = (exs, today = '2026-12-28') => muscleStatus([{ date: '2026-12-28', exercises: exs }], [], today);
  const bench = sets => [{ name: 'Bench press', group: 'push', sets }];
  assert.ok(Object.values(muscleStatus([], [], '2026-12-28')).every(m => m.status === 'fresh'));
  assert.equal(status(bench(3)).chest.status, 'fresh'); assert.equal(status(bench(4)).chest.status, 'ok');
  assert.equal(status(bench(6)).chest.status, 'rest'); assert.equal(status(bench(6)).triceps.sets, 3); assert.equal(status(bench(6)).quads.sets, 0);
  assert.equal(status(bench(6), '2026-12-30').chest.status, 'ok'); assert.equal(status(bench(6), '2027-01-01').chest.status, 'fresh'); // recovers
  assert.equal(status(bench(14), '2026-12-30').chest.status, 'rest'); assert.equal(status(bench(14), '2027-01-04').chest.sets, 0);
  // every exercise in the library lights something up
  for (const g of GROUPS) for (const name of g.exercises) assert.ok(Object.values(status([{ name, group: g.id, sets: 4 }])).some(m => m.sets >= 4), name);
  const hits = name => Object.entries(status([{ name, group: 'x', sets: 4 }])).filter(([, m]) => m.sets === 4).map(([k]) => k);
  assert.deepEqual(hits('Rower intervals'), ['lats']); assert.deepEqual(hits('Hanging leg raise'), ['abs']); assert.deepEqual(hits('Hammer curls'), ['biceps']);
  const { vitruvianSVG } = await import('./technique.js');
  const svg = vitruvianSVG(muscleStatus([], [], '2026-12-28')); assert.ok(!/undefined|NaN/.test(svg)); assert.equal(Object.keys(MUSCLES).length, 13);
  console.log('muscle tests passed');
}

// the plan varies with what was logged
{
  const { varyDay, planFor, WEEK_PLAN, groupOf } = await import('./logic.js');
  const { howTo } = await import('./technique.js');
  const st = { planStart: '2026-12-21', days: 5 }, D = '2027-01-04';
  const day = (ws, cs = [], opts) => varyDay(planFor(D, st), D, ws, cs, opts).items, names = its => its.map(i => i.name);
  const wo = (date, ...xs) => ({ date, exercises: xs.map(([name, sets]) => ({ name, group: groupOf(name), sets })) });
  assert.equal(day([])[0].name, 'Back squat'); assert.equal(day([])[1].startWeight, 185);
  const after = day([wo('2026-12-28', ['Back squat', 4], ['Bench press', 4])]);
  assert.equal(after[0].name, 'Front squat'); assert.equal(after[1].name, 'Incline DB press'); assert.equal(after[1].startWeight, undefined);
  const older = [wo('2026-12-21', ['Front squat', 4]), wo('2026-12-28', ['Back squat', 4])];
  assert.equal(day(older)[0].name, 'Leg press'); // front squat was more recent than leg press
  assert.equal(day([wo('2026-12-21', ['Back squat', 4])])[0].name, 'Back squat'); // main lift comes back after 10 days
  const tired = day([wo('2027-01-03', ['Leg extension', 8])]); // quads need rest: no squat pattern at all
  assert.match(tired[0].why, /^Instead of back squat/); assert.ok(!names(tired).some(n => /squat|leg press|leg ext/i.test(n)));
  assert.deepEqual(day([wo(D, ['Back squat', 9])]), day([])); // logging today's workout doesn't change today's plan
  assert.ok(!names(day([], [], { avoid: ['Back squat'], taken: ['Dips'] })).includes('Back squat'));
  assert.equal(day([], [{ date: '2027-01-02', type: 'Bike', seconds: 600 }]).at(-1).type, 'Rower');
  assert.ok(!names(day([], [], { shinPain: true })).includes('Calf raises'));
  assert.deepEqual(varyDay(planFor('2026-12-21', st), '2026-12-21', [], []), planFor('2026-12-21', st)); // earlier days stay as they were
  // six simulated weeks: no repeats inside a day, everything real, and weeks differ
  const ws = [], cs = [], weeks = [];
  for (let n = 0; n < 42; n++) {
    const date = new Date(Date.UTC(2026, 11, 28 + n, 12)).toISOString().slice(0, 10), p = varyDay(planFor(date, st), date, ws, cs);
    const lifts = p.items.filter(i => i.kind === 'lift');
    assert.equal(new Set(names(lifts)).size, lifts.length, date);
    for (const i of lifts) { assert.ok(groupOf(i.name), i.name); assert.ok(howTo(i.name).fig, i.name); assert.ok(i.sets && i.reps); }
    if (n % 7 === 0) weeks.push([]); weeks.at(-1).push(...names(p.items));
    if (lifts.length) ws.push({ date, exercises: lifts });
    for (const i of p.items.filter(i => i.kind === 'cardio')) cs.push({ date, type: i.type, seconds: i.minutes * 60 });
  }
  for (let i = 1; i < 6; i++) assert.notDeepEqual(weeks[i], weeks[i - 1]);
  if (process.env.SHOW) console.log(weeks.map(w => w.join(', ')).join('\n'));
  for (const i of Object.values(WEEK_PLAN).flatMap(d => d.items)) for (const n of i.vary ?? []) assert.ok(groupOf(n), n);
  console.log('varying plan tests passed');
}

// food log
{
  const { parseFood, fromUSDA, fromOFF, pickPortion, portionMacros, foodTotals, restKcal, merge } = await import('./logic.js');
  assert.deepEqual(parseFood('2 eggs'), { qty: 2, unit: null, query: 'eggs' });
  assert.deepEqual(parseFood('8 oz steak'), { qty: 8, unit: 'oz', query: 'steak' });
  assert.deepEqual(parseFood('200g rice'), { qty: 200, unit: 'g', query: 'rice' });
  assert.deepEqual(parseFood('1.5 cups of milk'), { qty: 1.5, unit: 'cup', query: 'milk' });
  assert.deepEqual(parseFood('2 grapes'), { qty: 2, unit: null, query: 'grapes' });
  assert.deepEqual(parseFood(' big mac '), { qty: null, unit: null, query: 'big mac' });
  const egg = fromUSDA({ description: 'Egg, scrambled', foodNutrients: [[1008, 182], [1003, 11.61], [1005, 0.9], [1004, 14.64]].map(([nutrientId, value]) => ({ nutrientId, value })),
    foodMeasures: [{ disseminationText: 'Quantity not specified', gramWeight: 110 }, { disseminationText: '1 cup', gramWeight: 135 }, { disseminationText: '1 egg', gramWeight: 55 }] });
  const macros = text => { const { i, qty } = pickPortion(egg.portions, parseFood(text)); return portionMacros(egg.per100, qty * egg.portions[i].grams).kcal; };
  assert.equal(macros('2 eggs'), 200); assert.equal(macros('eggs'), 200); assert.equal(macros('1 cup eggs'), 246); assert.equal(macros('100 g eggs'), 182); assert.equal(macros('4 oz eggs'), 206);
  const bar = fromUSDA({ description: 'BAR', brandName: 'X', servingSize: 60, householdServingFullText: '1 BAR', foodNutrients: [{ nutrientId: 1003, value: 30 }] });
  assert.equal(bar.per100.kcal, 120); assert.equal(bar.portions[0].label, 'serving (1 bar)'); // calories missing: worked out from macros
  assert.equal(fromOFF({ product_name: 'No numbers', nutriments: null }), null);
  const off = fromOFF({ product_name: 'Yogurt', brands: ['xx:chobani'], nutriments: { 'energy-kcal_100g': 74, proteins_100g: 8 } });
  assert.equal(off.brand, 'chobani'); assert.deepEqual(pickPortion(off.portions, parseFood('yogurt')), { i: 0, qty: 100 });
  const f = (id, date, kcal) => ({ id, date, kcal, protein: 10 });
  assert.deepEqual(foodTotals([f('a', '2026-12-27', 100), f('b', '2026-12-28', 50)], '2026-12-27', '2026-12-28'), { kcal: 150, protein: 20, carbs: 0, fat: 0 });
  assert.equal(foodTotals([f('a', '2026-12-27', 100)], '2026-12-28').kcal, 0); assert.equal(restKcal(199.6), 2000);
  const side = food => ({ metrics: [], entries: [], deleted: [], food });
  assert.deepEqual(merge(side([f('a', '2026-12-27', 1)]), side([f('b', '2026-12-27', 2)])).food.map(x => x.id).sort(), ['a', 'b']); // both devices' food survives a sync
  assert.deepEqual(merge(side([f('a', '2026-12-27', 1)]), { metrics: [], entries: [], deleted: [] }).food.length, 1);
  console.log('food tests passed');
}
