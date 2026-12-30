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
// only last time counts, not the plan: 6 reps means 6 reps next time
assert.deepEqual(advise([sq('2026-12-01', 4, '8', 200), sq('2026-12-08', 3, '6', 205)], 'Back squat').next, { sets: 3, reps: '6', weight: 210 });
const nx = (name, group, reps, weight, sets = 3) => { const n = advise([A('2026-12-01', { name, group, sets, reps, weight })], name).next; return [n.sets, n.reps, n.weight]; };
assert.deepEqual(nx('DB row', 'pull', '5', 60), [3, '5', 65]);
assert.deepEqual(nx('Bicep curls', 'pull', '10', 30), [3, '10', 32.5]); // small muscles go up 2.5
assert.deepEqual(nx('Lateral raises', 'push', '12', 15), [3, '13', 15]); // 2.5 on 15 lb is a big jump: a rep first
assert.deepEqual(nx('Lateral raises', 'push', '15', 15), [3, '8', 17.5]); // enough reps: heavier, for fewer
assert.deepEqual(nx('Push-ups', 'push', '20', null), [3, '21', null]);
assert.deepEqual(nx('Plank', 'core', '30 sec', null), [3, '35 sec', null]);
assert.deepEqual(nx('Farmer carry', 'carry', '40 yd', 70), [3, '40 yd', 75]);
assert.deepEqual(nx('Back squat', 'legs', '8 each', 100), [3, '8 each', 100]); // can't read it: repeat
assert.equal(advise([sq('2026-12-01', 4, '5', 185), sq('2026-12-08', 4, '5', 205)], 'back SQUAT').last.weight, 205); // latest, any case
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
const am = advise([W('m', '2026-12-01', [{ name: 'Bench press', group: 'push', ...summarizeSets(missed), setList: missed }])], 'Bench press');
assert.equal(am.next.weight, 185); assert.deepEqual(am.next.setList.map(x => x.reps), ['8', '8', '7']); // the set that fell short of your best goes up first
const ap = advise([A('2026-12-01', { name: 'Assisted pull-up', group: 'pull', sets: 4, reps: '6', weight: 90 })], 'Assisted pull-up');
assert.equal(ap.next.weight, 85); assert.match(ap.why, /less assistance/);
const bw = [{ reps: '10', weight: null }, { reps: '8', weight: null }];
assert.deepEqual(advise([W('q', '2026-12-01', [{ name: 'Pull-ups', group: 'pull', ...summarizeSets(bw), setList: bw }])], 'Pull-ups').next.setList,
  [{ reps: '10', weight: null }, { reps: '9', weight: null }]);
const hi = [{ reps: '12', weight: 100 }, { reps: '10', weight: 100 }];
assert.deepEqual(advise([W('h', '2026-12-01', [{ name: 'Bench press', group: 'push', ...summarizeSets(hi), setList: hi }])], 'Bench press').next.setList,
  [{ reps: '12', weight: 100 }, { reps: '11', weight: 100 }]);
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

// calories: checked against published measurements, on top of resting burn
{
  const { recommend, GROUPS } = await import('./logic.js');
  const { estimateKcal, exerciseKcal, restKcal, parseReps, parseHeight, moveOf, LOW, entryOf, toField, toSaved, fitReps } = await import('./calories.js');
  const near = (v, want, share, what) => assert.ok(Math.abs(v - want) <= want * share, `${what}: ${v}, expected about ${want}`);
  const lifts = (list, lb, p) => estimateKcal({ exercises: list.map(([name, sets, reps, weight]) => ({ name, sets, reps, weight })) }, lb, p, '2026-01-01') / LOW; // compared before the deliberate cut
  // Reis 2017, one set of 8 lifts to failure at 80% 1RM by 78.7 kg men: 84 kcal measured in all, leg press 18.7, squat 16.9
  const men = { cm: 178, sex: 'm', born: 1998 }, reis = [['Bench press', 1, '8.6', 166], ['Incline bench press', 1, '11', 150], ['Back squat', 1, '11.6', 208], ['Leg press', 1, '14', 535], ['Leg extension', 1, '8', 263], ['Lat pulldown', 1, '11', 164], ['Barbell curl', 1, '12.7', 68], ['Overhead tricep extension', 1, '11.6', 82]];
  near(lifts(reis, 173.4, men) - 8 * 1.6, 84, 0.1, 'Reis total');
  near(lifts([reis[3]], 173.4, men) - 1.6, 18.7, 0.15, 'leg press set'); near(lifts([reis[2]], 173.4, men) - 1.6, 16.9, 0.15, 'squat set');
  // Lytle 2019 whole-session equation (standard error 28.5 kcal) for its average person and protocol: 7 machine lifts, about 3.5 sets of 10
  const lytle = [['Leg press', 3, '10', 290], ['Machine chest press', 3, '10', 90], ['Hamstring curl', 3, '10', 75], ['Lat pulldown', 3, '10', 90], ['Leg extension', 3, '10', 110], ['Tricep pushdown', 3, '10', 45], ['Bicep curls', 3, '10', 20]];
  const kg = 85.6, tv = 3 * 10 * (290 + 90 + 75 + 90 + 110 + 45 + 40) / 2.2046 / 1000;
  const eq = 0.874 * 174.1 - 0.596 * 35 - 1.016 * kg * .22 + 1.638 * kg * .78 + 2.461 * tv - 110.742;
  assert.ok(Math.abs(lifts(lytle, 188.7, { cm: 174.1, born: 1991, fat: 22 }) - eq) < 28.5, `Lytle: ${lifts(lytle, 188.7, { cm: 174.1, born: 1991, fat: 22 })} vs ${eq}`);
  // more weight, more reps, more body, more sets: more calories
  const k = (name, reps, weight, lb = 190, sets = 3) => exerciseKcal({ name, sets, reps, weight }, lb);
  assert.ok(k('Back squat', '8', 225) > k('Back squat', '8', 135) && k('Back squat', '12', 135) > k('Back squat', '8', 135) && k('Push-ups', '15', null, 220) > k('Push-ups', '15', null, 160));
  assert.ok(k('Assisted pull-up', '8', 80) < k('Pull-ups', '8') && k('Pull-ups', '8') < k('Weighted pull-ups', '8', 45));
  assert.equal(exerciseKcal({ name: 'Bench press', setList: [{ reps: '8', weight: 135 }, { reps: '8', weight: 135 }] }, 190), k('Bench press', '8', 135, 190, 2));
  assert.ok(moveOf('DB bench press').pair && !moveOf('Goblet squat').pair && moveOf('Bulgarian split squat').side && !moveOf('Machine crunch').pair);
  for (const name of ['Plank', 'Farmer carry', 'Sled push', 'Burpees', 'Dead hang', 'Something new']) assert.ok(k(name, name === 'Plank' ? '60 sec' : '') > 0, name);
  assert.deepEqual([parseReps('8-10'), parseReps('10/leg'), parseReps('1 min'), parseReps('1:30'), parseReps('45s'), parseReps('4 trips'), parseReps('max hold')], [{ reps: 9 }, { reps: 10 }, { secs: 60 }, { secs: 90 }, { secs: 45 }, { trips: 4 }, {}]);
  near(parseReps('100 ft').metres, 30.5, 0.01, '100 ft');
  // each exercise asks for what it's measured in
  const asks = (n, g) => { const e = entryOf(n, g); return `${e.unit} ${e.weight}`; };
  for (const [n, want] of Object.entries({ 'Farmer carry': 'ft Per hand', 'Sandbag carry': 'ft Weight', 'Sled push': 'ft Weight', 'Bear crawl': 'ft Vest', Plank: 'sec Added', 'Trap bar carry': 'ft Weight', 'Dead hang': 'sec Added', 'Plate pinch': 'sec Weight', 'Wall sit': 'sec Added', 'Battle ropes': 'sec null', 'Rower intervals': 'sec null',
    'Stair climber (vest)': 'min Vest', 'Jump rope': 'sec null', 'Mountain climbers': 'sec null', 'Elliptical trainer': 'min null', 'Pull-ups': 'reps Added', 'Assisted pull-up': 'reps Assist', 'DB bench press': 'reps Per hand', 'Back squat': 'reps Weight', 'Dead bug': 'reps Weight', 'My own lift': 'reps Weight', '': 'reps Weight' })) assert.equal(asks(n), want, n);
  const e = n => entryOf(n), round = (n, saved) => toSaved(toField(saved, e(n)), e(n));
  assert.deepEqual([toSaved('60', e('Farmer carry')), toSaved('1:30', e('Plank')), toSaved('100 yd', e('Sled push')), toSaved('8', e('Bench press')), toSaved('', e('Plank'))], ['60 ft', '90 sec', '100 yd', '8', '']);
  for (const [n, v] of [['Farmer carry', '60 ft'], ['Plank', '60 sec'], ['Bench press', '8-10'], ['Farmer carry', '50 m']]) assert.equal(round(n, v), v, `${n} ${v}`); // editing an old workout changes nothing
  assert.deepEqual([round('Farmer carry', '3'), round('Plank', '45'), round('Rower intervals', '1 min'), toField('max hold', e('Dead hang'))], ['3 trips', '45 sec', '60 sec', '']);
  assert.deepEqual([fitReps('Dead bug', 'core', '60 sec'), fitReps('Side plank', 'core', '60 sec'), fitReps('Dead hang', 'carry', '60 ft'), fitReps('DB row', 'pull', '10')], ['10', '60 sec', '30 sec', '10']);
  // every conditioning exercise can be logged as cardio, and gives a sane number: 20 minutes at 200 lb
  const { EXERCISES: ALL } = await import('./exercises.js');
  for (const x of ALL.filter(x => x.group === 'cardio')) { const v = estimateKcal({ cardio: [{ type: x.name, seconds: 1200 }] }, 200); assert.ok(v >= 50 && v <= 233, `${x.name}: ${v}`); }
  // cardio: standard values for an 80 kg person, resting burn left out
  // (compared before the deliberate cut)
  const c = (o, p = {}) => estimateKcal({ cardio: [{ seconds: 1800, ...o }] }, 176.4, p, '2026-01-01') / LOW;
  assert.equal(LOW, 0.875);
  { // the cut reaches lifting and cardio alike
    const x = { name: "Back squat", sets: 100, reps: "8", weight: 185 }, me = { cm: 177.8, born: 1998, sex: "m" };
    assert.equal(estimateKcal({ exercises: [{ ...x, sets: 3 }] }, 185, me, "2026-01-01"), 35); // 40.5 before the cut
    assert.equal(exerciseKcal(x, 185, me, "2026-01-01"), estimateKcal({ exercises: [x] }, 185, me, "2026-01-01"));
    assert.equal(estimateKcal({ cardio: [{ type: "Run", seconds: 1800, distance: 3 }] }, 185, me, "2026-01-01"), 355); // 405 before the cut
  }
  assert.ok(c({ type: 'Stair climber', floors: 100 }) > c({ type: 'Stair climber', floors: 60 }));
  near(c({ type: 'Run', distance: 3 }), 386, 0.02, '6 mph run'); // about 1 kcal per kg per km
  near(c({ type: 'Walk', distance: 1.5 }), 112, 0.1, '3 mph walk'); // Compendium: 3.8 METs
  near(c({ type: 'Incline walk', distance: 1.5, incline: 10 }), 256, 0.1, '3 mph at 10%'); // ACSM: 7.4 METs
  near(c({ type: 'Bike', watts: 150 }), 285, 0.03, '150 W bike'); // ACSM
  near(c({ type: 'Rower', distance: 7500 / 1609.34 }), 465, 0.1, '2:00/500 m row'); // Concept2: 202 W, about 1000 kcal/h gross
  assert.ok(c({ type: 'Ruck', distance: 1.5, vest: 45 }) > c({ type: 'Ruck', distance: 1.5 }) * 1.2 && c({ type: 'Stair climber', vest: 50 }) > c({ type: 'Stair climber' }));
  assert.ok(c({ type: 'Bike', style: 'Easy' }) < c({ type: 'Bike' }) && c({ type: 'Bike' }) < c({ type: 'Bike', difficulty: 5 }));
  near(c({ type: 'Bike' }), c({ type: 'Bike', watts: 80 }), 0.12, 'unrated ride is about 80 W'); near(c({ type: 'Bike', difficulty: 3 }), c({ type: 'Bike', watts: 115 }), 0.12, 'hard ride is about 115 W');
  const man = { cm: 178, sex: 'm', born: 1996 };
  assert.equal(c({ type: 'Bike', hr: 160 }, man), c({ type: 'Bike' }, man)); assert.ok(c({ type: 'Bike', hr: 95 }, man) < c({ type: 'Bike' }, man)); // heart rate only ever lowers it
  near(c({ type: 'Run', distance: 300 }), c({ type: 'Run' }), 0.001, 'impossible distance ignored');
  assert.equal(c({ type: 'Run', seconds: null }), 0); // no duration, no guess
  assert.equal(restKcal(200), 2000); near(restKcal(200, { cm: 178, sex: 'm', born: 1996 }, '2026-01-01'), 1875, 0.01, 'Mifflin');
  assert.deepEqual([`5'10"`, '5 10', '70', '178 cm', '1.78 m', ''].map(parseHeight), [177.8, 177.8, 177.8, 178, 178, null]); assert.ok(Number.isNaN(parseHeight('tall')));

  // exercise list and matching
  const { EXERCISES, closestExercise, suggestExercises, findExercise } = await import('./exercises.js');
  const { groupOf, MUSCLES } = await import('./logic.js');
  assert.ok(EXERCISES.length > 1000 && new Set(EXERCISES.map(e => e.name.toLowerCase())).size === EXERCISES.length);
  for (const n of GROUPS.flatMap(g => g.exercises)) assert.equal(findExercise(n)?.name, n); // the plan's own names win
  for (const e of EXERCISES) {
    assert.ok(e.group === '' || GROUPS.some(g => g.id === e.group), e.name);
    for (const m of `${e.main} ${e.help}`.split(' ').filter(Boolean)) assert.ok(MUSCLES[m] || m === 'shoulders' || m === 'traps', `${e.name}: ${m}`); // these two are split into parts later
    const kcal = exerciseKcal({ name: e.name, group: e.group, sets: 1, reps: '10', weight: 50 }, 190); assert.ok(kcal > 0 && kcal < 130, `${e.name}: ${kcal}`);
  }
  assert.equal(EXERCISES[86].name, GROUPS.at(-1).exercises.at(-1)); // COMMON in exercises.js
  const fixes = { 'bech press': 'Bench press', benchpress: 'Bench press', pushups: 'Push-ups', 'dead lift': 'Deadlift', 'romanain deadlift': 'Romanian deadlift', RDL: 'Romanian deadlift', 'leg pres': 'Leg press', 'goblet sqaut': 'Goblet squat',
    burpies: 'Burpees', 'benh pres': 'Bench press', 'barbell bench press': 'Bench press', 'lat pull down': 'Lat pulldown', squats: 'Back squat', 'hack squat': 'Hack squat', 'farmers walk': 'Farmer carry' };
  for (const [typed, want] of Object.entries(fixes)) assert.equal(closestExercise(typed)?.name, want, typed);
  for (const typed of ['front leg raise', 'leg raise', 'my own thing', 'x', '']) assert.equal(closestExercise(typed), null, typed); // real or unknown exercises stay as typed
  assert.equal(groupOf('Zottman curl'), 'pull'); assert.equal(suggestExercises('ben')[0], 'Bench press'); assert.equal(suggestExercises('romainian')[0], 'Romanian deadlift');
  assert.deepEqual(suggestExercises('', ['Leg press', 'Dips']), ['Leg press', 'Dips']); assert.equal(suggestExercises('press', ['Leg press'])[0], 'Leg press');
  console.log('exercise list tests passed');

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
  const { muscleStatus, GROUPS, MUSCLES, groupOf } = await import('./logic.js');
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
  assert.deepEqual(hits('Rower intervals'), ['midback', 'lats']); assert.deepEqual(hits('Hanging leg raise'), ['abs']); assert.deepEqual(hits('Hammer curls'), ['biceps']);
  const { vitruvianSVG } = await import('./technique.js');
  const svg = vitruvianSVG(muscleStatus([], [], '2026-12-28')); assert.ok(!/undefined|NaN/.test(svg)); for (const m of Object.keys(MUSCLES)) assert.ok(svg.includes(`data-m="${m}"`), m); // all of them can be seen and tapped
  // parts trained separately are counted separately
  for (const [name, main] of Object.entries({ 'Lateral raises': 'sidedelt', 'Rear delt fly': 'reardelt midback', 'Overhead press': 'frontdelt', 'Incline DB press': 'upperchest', 'Bench press': 'chest', 'Barbell shrugs': 'uppertraps', 'Upright row': 'sidedelt uppertraps',
    'Barbell row': 'midback lats', 'Pull-ups': 'lats', 'Side plank': 'obliques', 'Hip adduction machine': 'adductors', 'Hip abduction machine': 'sideglutes', 'Copenhagen plank': 'obliques adductors', 'Smith machine behind the back shrug': 'uppertraps' }))
    assert.deepEqual(Object.entries(status([{ name, group: groupOf(name), sets: 4 }])).filter(([, m]) => m.sets === 4).map(([k]) => k).sort(), main.split(' ').sort(), name);
  // the plan's first Monday used to turn "traps" red through rows and carries added together
  const monday = status([{ name: 'Row', group: 'pull', sets: 4 }, { name: 'Farmer carry', group: 'carry', sets: 4 }]); assert.equal(monday.uppertraps.status, 'ok'); assert.equal(monday.midback.status, 'ok');
  const { musclesWorked } = await import('./logic.js');
  assert.deepEqual(musclesWorked([{ name: 'Row', group: 'pull', sets: 4 }]), { main: ['Lats', 'Mid back'], help: ['Biceps'] });
  assert.deepEqual(musclesWorked([{ name: 'Bench press', group: 'push', sets: 3 }, { name: 'Tricep pushdown', group: 'push', sets: 4 }]), { main: ['Triceps', 'Chest'], help: ['Upper chest', 'Front delts'] }); // most sets first; worked beats helping
  assert.deepEqual(musclesWorked([{ name: 'xyz' }]), { main: [], help: [] });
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
  const { parseFood, fromUSDA, fromOFF, pickPortion, portionMacros, foodTotals, merge } = await import('./logic.js');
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
  assert.equal(foodTotals([f('a', '2026-12-27', 100)], '2026-12-28').kcal, 0);
  const side = food => ({ metrics: [], entries: [], deleted: [], food });
  assert.deepEqual(merge(side([f('a', '2026-12-27', 1)]), side([f('b', '2026-12-27', 2)])).food.map(x => x.id).sort(), ['a', 'b']); // both devices' food survives a sync
  assert.deepEqual(merge(side([f('a', '2026-12-27', 1)]), { metrics: [], entries: [], deleted: [] }).food.length, 1);
  console.log('food tests passed');
}

// food search against the real list
{
  const { readFileSync } = await import('node:fs');
  const { parseFood, pickPortion, portionMacros } = await import('./logic.js');
  const { parseFoods, buildIndex, findFoods } = await import('./foodsearch.js');
  const foods = parseFoods(readFileSync(new URL('./foods.tsv', import.meta.url), 'utf8')), ix = await buildIndex(foods);
  assert.ok(foods.length > 50000);
  for (const f of foods) assert.ok(f.portions.length && f.portions.every(p => p.label && p.grams > 0) && Object.values(f.per100).every(Number.isFinite), f.name);
  const top = text => { const { foods: [f], asked } = findFoods(ix, text, parseFood(text)), { i, qty } = pickPortion(f.portions, asked); return { f, ...portionMacros(f.per100, qty * f.portions[i].grams) }; };
  const is = (text, brand, name, lo, hi) => { const t = top(text); assert.ok(t.f.full && t.f.brand === brand && name.test(t.f.name) && t.kcal >= lo && t.kcal <= hi, `${text} -> ${t.f.brand} ${t.f.name} ${t.kcal}`); };
  const sub = top('meatball sub from subway');
  assert.deepEqual([sub.kcal, sub.protein, sub.carbs, sub.fat], [480, 21, 60, 18]);
  is('footlong meatball sub from subway', 'Subway', /Meatball Marinara, Footlong/, 970, 970);
  is('6 inch turkey breast sub subway', 'Subway', /^Turkey Breast, 6 in/, 280, 280);
  is('large fries from mcdonalds', "McDonald's", /Fries, Large/, 510, 510);
  is('mcdonalds 10 piece nuggets', "McDonald's", /10 Chicken McNuggets/, 440, 440);
  is('10 nuggets from mcdonalds', "McDonald's", /10 Chicken McNuggets/, 440, 440);
  is('2 crunchy tacos from taco bell', 'Taco Bell', /^Crunchy Taco$/, 340, 340);
  is("wendy's baconator", "Wendy's", /^Baconator$/, 940, 940);
  is('five guys cheeseburger', 'Five Guys', /^Cheeseburger$/, 840, 840);
  is('3 five guys cheeseburgers', 'Five Guys', /^Cheeseburger$/, 2520, 2520); is('subway tuna sub', 'Subway', /tuna/i, 300, 900);
  is('two eggs', '', /^Egg, whole/, 140, 210); is('a banana', '', /^Banana, raw/, 90, 130); is('spagetti and meatballs', '', /spaghetti/i, 200, 1000);
  is('coke', '', /^Soft drink, cola$/, 100, 250); is('8 oz ribeye steak', '', /ribeye/, 450, 750); is('whole milk', '', /^Milk, whole$/, 120, 170); is('mashed potatoes', '', /mashed/i, 100, 350);
  assert.match(top('ceasar salad with chicken').f.name, /caesar/i); assert.match(top('whopper with cheese').f.name, /with cheese/i);
  assert.deepEqual(parseFood('2% milk').qty, null); assert.deepEqual(parseFood('half a bagel'), { qty: 0.5, unit: null, query: 'bagel' });
  assert.deepEqual(findFoods(ix, 'zzqx', parseFood('zzqx')).foods, []);
  console.log('food search tests passed');
}

// a new device's defaults (stamped 1) never replace saved settings or goals, whichever side they're on
{
  const { merge } = await import('./logic.js');
  const mine = { metrics: [{ id: 'pushups', goal: 55, updated: 1766000000000 }], entries: [], settings: { protein: [170, 190], body: { cm: 178 }, updated: 1766000000000 } };
  const blank = { metrics: [{ id: 'pushups', goal: 40, updated: 1 }], entries: [], settings: { benchStart: null, planApplied: true, updated: 1 } };
  for (const m of [merge(mine, blank), merge(blank, mine)]) { assert.deepEqual(m.settings, mine.settings); assert.equal(m.metrics[0].goal, 55); }
  console.log('new device tests passed');
}

// circuits
{
  const { CIRCUIT, buildCircuit, swapMove, circuitText, muscleStatus, merge } = await import('./logic.js');
  const { estimateKcal, entryOf, parseReps } = await import('./calories.js');
  const { findExercise } = await import('./exercises.js');
  const D = '2026-12-29', names = ms => ms.map(m => m.name);
  for (const pool of Object.values(CIRCUIT)) for (const [n, reps] of Object.entries(pool)) { assert.equal(findExercise(n)?.name, n); // on the list, and measured the way its box asks
    const r = parseReps(reps); assert.equal(r.secs ? 'time' : r.metres ? 'distance' : 'reps', entryOf(n).kind, n); }
  for (let k = 0; k < 200; k++) {
    const c = buildCircuit([], [], D, { shinPain: true, avoid: ['Push-ups'] });
    assert.equal(new Set(names(c)).size, 6); assert.ok(!names(c).some(n => /jump|burpee|mountain|sled push|^push-ups/i.test(n)), String(names(c)));
  }
  const first = buildCircuit([], [], D), again = buildCircuit([], [], D, { taken: names(first) });
  assert.ok(!names(again).some(n => names(first).includes(n))); // asking again gives different exercises
  // chest and triceps are worn out: the press picked is for shoulders
  const heavy = [{ date: '2026-12-28', exercises: [{ name: 'Bench press', group: 'push', sets: 8 }, { name: 'Tricep pushdown', group: 'push', sets: 8 }] }];
  for (let k = 0; k < 50; k++) assert.ok(['DB shoulder press', 'Pike push-ups', 'Push press'].includes(buildCircuit(heavy, [], D)[1].name));
  // swapping keeps the kind of exercise, never repeats one in the circuit, and works through the choices
  const seen = []; let moves = first;
  for (let k = 0; k < 4; k++) { const n = swapMove(moves, 1, [], [], D, { seen }); assert.ok(n.name in CIRCUIT.push && !seen.includes(n.name) && !names(moves).includes(n.name)); seen.push(moves[1].name); moves = moves.map((m, i) => i === 1 ? n : m); }
  assert.ok(swapMove([{ name: 'My own thing', group: '' }], 0, [], [], D).name in CIRCUIT.cardio);
  const c = { id: 'c', date: D, type: 'Circuit', rounds: 3, moves: [{ name: 'Goblet squat', group: 'legs', reps: '12', weight: 50 }, { name: 'Plank', group: 'core', reps: '30 sec', weight: null }] };
  assert.equal(circuitText(c), '3 rounds: Goblet squat × 12 @ 50 lb, Plank × 30 sec'); assert.equal(circuitText({ type: 'Bike' }), '');
  assert.equal(muscleStatus([], [c], D).quads.sets, 3); assert.equal(muscleStatus([], [c], D).abs.sets, 3);
  assert.equal(buildCircuit([], [{ ...c, moves: Object.keys(CIRCUIT.legs).filter(n => n !== 'Step-ups').map(name => ({ name })) }], D)[0].name, 'Step-ups'); // longest ago first
  const k = o => estimateKcal({ cardio: [{ ...c, ...o }] }, 200);
  assert.ok(k({}) > 0 && k({ rounds: 5 }) > k({}) && k({ seconds: 60 }) < k({}) && k({ seconds: 7200 }) === k({}));
  assert.deepEqual(merge({ metrics: [], entries: [], cardio: [c] }, { metrics: [], entries: [] }).cardio, [c]);
  console.log('circuit tests passed');
}

// the plan has a circuit every week, on the hard cardio day
{
  const { planFor, varyDay, buildCircuit } = await import('./logic.js');
  const st = { planStart: '2026-12-21', days: 5 }, plan = (d, o, ws = [], cs = []) => varyDay(planFor(d, st), d, ws, cs, o);
  const sat = plan('2027-01-02'), [circuit, intervals] = sat.items;
  assert.equal(sat.title, 'Circuit + intervals'); assert.equal(circuit.type, 'Circuit'); assert.equal(circuit.moves.length, 6); assert.equal(circuit.rounds, 3);
  assert.deepEqual([intervals.key, intervals.rounds, intervals.minutes], ['hard', 5, 15]); // half of week 2's nine
  assert.deepEqual(plan('2027-01-02').items, sat.items); // doesn't change between looks
  assert.equal(new Set(['2027-01-02', '2027-01-09', '2027-01-16', '2027-01-23'].map(d => plan(d).items[0].moves.map(m => m.name).join())).size, 4); // differs by week
  assert.ok(!plan('2027-01-02', { shinPain: true }).items[0].moves.some(m => /jump|burpee|mountain/i.test(m.name)));
  assert.equal(plan('2026-12-26').items.length, 1); // days before the varying plan keep what they had
  for (const d of ['2026-12-28', '2026-12-29', '2026-12-30', '2027-01-01']) assert.ok(!plan(d).items.some(i => i.type === 'Circuit'), d);
  console.log('planned circuit tests passed');
}

// calories burned just being alive
{
  const { energyBalance } = await import('./logic.js'), { restKcal } = await import('./calories.js');
  const p = { cm: 178, sex: 'm', born: 1996 }, D = '2026-12-30';
  assert.equal(restKcal(200, p, D), 1875); assert.equal(restKcal(200, { ...p, sex: 'f' }, D), 1709); // Mifflin-St Jeor worked by hand
  const bal = (food, from, to) => energyBalance(food, from, to, D, () => 1600, () => 200, () => 100), none = { days: 0, eaten: 0, burned: 0 };
  assert.deepEqual(bal([], '2026-12-28', '2027-01-03'), { maintenance: 5784, burned: 6084, fed: none }); // Mon, Tue and all of today; nothing for the days ahead
  assert.deepEqual(bal([{ date: '2026-12-29', kcal: 1500 }, { date: '2026-12-29', kcal: 1000 }], '2026-12-28', '2027-01-03'), { maintenance: 5856, burned: 6156, fed: { days: 1, eaten: 2500, burned: 2100 } }); // compares only the day with food
  assert.deepEqual(bal([{ date: D, kcal: 500 }], D, D).fed, { days: 1, eaten: 500, burned: 2028 }); // today counts as a whole day
  assert.deepEqual(bal([], '2027-01-01', '2027-01-01'), { maintenance: 0, burned: 0, fed: none });
  const { movingKcal } = await import('./calories.js'), m = o => movingKcal(200, { ...p, ...o });
  assert.equal(m({}), m({ job: 'sit', steps: 5000 })); assert.ok(m({ steps: 0 }) < m({}) && m({}) < m({ job: 'stand' }) && m({ job: 'stand' }) < m({ job: 'physical' }) && m({ steps: 10000 }) > m({}));
  // steps typed in for the day replace the usual number
  const at = walked => movingKcal(200, p, walked);
  assert.equal(at(5000), at()); assert.ok(at(0) < at() && at(9000) > at());
  // whole day against resting: at or under the usual activity factors (at 3,000 steps: 1.2 sitting, 1.375 light, 1.55 moderate)
  for (const [job, most] of [['sit', 1.22], ['stand', 1.375], ['physical', 1.55]]) { const f = 1.08 + m({ job, steps: 3000 }) / restKcal(200, p, D); assert.ok(f > 1.15 && f <= most, job + f); }
  console.log('alive calories tests passed');
}

// lifts by muscle
{
  const { MUSCLES, MUSCLE_GROUPS, exercisesFor, nextSets } = await import('./logic.js');
  for (const m of Object.keys(MUSCLES)) { const l = exercisesFor([m]); assert.ok(l.length >= 4 && l.every(e => e.main.includes(m) && e.group !== 'cardio'), m); }
  for (const ms of Object.values(MUSCLE_GROUPS)) for (const m of ms.split(' ')) { assert.ok(m in MUSCLES); // every muscle of a group is on the first page
    assert.ok(exercisesFor(ms.split(' ')).slice(0, 12).filter(e => e.main.includes(m)).length >= 2, m); }
  const names = (...a) => exercisesFor(...a).map(e => e.name);
  assert.equal(new Set(names(['quads', 'glutes'])).size, names(['quads', 'glutes']).length); assert.deepEqual(names([]), []);
  assert.equal(names(['chest'])[0], 'Bench press'); assert.ok(!names(['chest'], { avoid: ['bench press'] }).includes('Bench press'));
  assert.ok(names(['quads']).some(n => /jump/i.test(n)) && !names(['quads'], { shinPain: true }).some(n => /jump/i.test(n)));
  const ws = [{ date: '2026-12-20', exercises: [{ name: 'Bench press', group: 'push', sets: 3, reps: '8', weight: 175 }] }];
  assert.ok(nextSets(ws, 'Bench press', 'push', '2026-12-29').weight >= 175); assert.equal(nextSets(ws, 'Pec deck', 'push', '2026-12-29').weight, null);
  console.log('muscle picker tests passed');
}

// foods the user saved
{
  const { withOwn, parseFood, pickPortion, portionMacros } = await import('./logic.js');
  const own = (id, name, amount = '') => ({ id, name, amount, kcal: 300, protein: 30, carbs: 20, fat: 10 });
  const saved = [own('a', "Mom's chicken soup", '1 bowl'), own('b', 'Protein shake'), own('c', '2 egg bake')], usda = { name: 'Chicken', full: true };
  const find = (text, foods) => { const p = parseFood(text), r = withOwn(saved, foods, text, p, p); return { names: r.foods.map(f => f.name), first: r.foods[0], asked: r.asked }; };
  assert.deepEqual(find('chicken', [usda]).names, ['Chicken', "Mom's chicken soup"]); // sharing a word doesn't push the plain food aside
  assert.deepEqual(find('chicken soup', [{ ...usda, full: false }]).names, ["Mom's chicken soup", 'Chicken']);
  const two = find('2 protein shake', [usda]), { i, qty } = pickPortion(two.first.portions, two.asked);
  assert.equal(two.names[0], 'Protein shake'); assert.equal(portionMacros(two.first.per100, qty * two.first.portions[i].grams).kcal, 600);
  const bake = find('2 egg bake', []); assert.equal(bake.names[0], '2 egg bake'); assert.equal(pickPortion(bake.first.portions, bake.asked).qty, 1); // the 2 is its name
  assert.deepEqual(find('pizza', [usda]).names, ['Chicken']);
  const d = x => ({ metrics: [], entries: [], deleted: [], ...x });
  assert.deepEqual(merge(d({ myFoods: saved }), d({ deleted: ['b'] })).myFoods.map(f => f.id), ['a', 'c']); // sync keeps them, even from a copy without any
  console.log('saved food tests passed');
}

// training splits
{
  const { SPLITS, WEEK_PLAN, GROUPS, splitOn, chooseSplit, splitTargets, planSlot, planFor, varyDay, recommend, musclesWorked, MUSCLES, groupOf } = await import('./logic.js');
  const { howTo } = await import('./technique.js');
  const base = { planStart: '2026-12-21', days: 5 }, on = (id, from = '2026-12-30') => ({ ...base, splits: [{ id, from }] });
  const dateAt = n => new Date(Date.UTC(2026, 11, 30 + n, 12)).toISOString().slice(0, 10);
  assert.equal(splitOn(base, '2027-01-01').id, 'full'); assert.equal(SPLITS.full.week, WEEK_PLAN);
  assert.equal(splitOn(on('ppl'), '2026-12-29').id, 'full'); assert.equal(splitOn(on('ppl'), '2026-12-30').id, 'ppl'); // days before the switch keep their plan
  assert.equal(splitOn(on('gone'), '2027-01-01').id, 'full'); // a split this version doesn't know
  assert.deepEqual(chooseSplit(base, 'ppl', '2026-12-30'), [{ id: 'ppl', from: '2026-12-30' }]);
  assert.deepEqual(chooseSplit(on('ppl'), 'full', '2026-12-30'), []); // changed back the same day
  assert.deepEqual(chooseSplit(on('ppl'), 'ul', '2027-01-05'), [{ id: 'ppl', from: '2026-12-30' }, { id: 'ul', from: '2027-01-05' }]);
  assert.deepEqual(chooseSplit(on('ppl'), 'ppl', '2027-01-05'), [{ id: 'ppl', from: '2026-12-30' }]);
  // starts on its first day whatever the weekday, and a missed day still waits
  const at = (date, today, logged, s) => planFor(date, s, null, planSlot(date, today, s, new Set(logged))).title;
  assert.deepEqual([0, 1, 2].map(n => at(dateAt(n), dateAt(0), [], on('ppl'))), ['Push', 'Pull', 'Legs']);
  assert.equal(at(dateAt(1), dateAt(1), [], on('ppl')), 'Push'); assert.equal(at('2026-12-29', dateAt(1), [], on('ppl')), at('2026-12-29', dateAt(1), [], base));
  assert.equal(planFor('2027-01-04', { ...on('ul'), days: 4 }, null, { day: 6, week: 3 }).skipped, true);
  // shins: running only takes the walk day, never a lifting day
  assert.equal(planFor('2027-01-04', on('ppl'), { runUnlocked: true }, { day: 2, week: 3 }).title, 'Pull'); assert.equal(planFor('2027-01-04', on('ppl'), { runUnlocked: true }, { day: 2, week: 3 }).items[0].kind, 'lift');
  assert.equal(planFor('2027-01-04', on('ppl'), { runUnlocked: true }, { day: 4, week: 3 }).items[0].type, 'Run');
  assert.ok(!planFor('2027-01-04', on('ppl'), { latest: { pain: 3 } }, { day: 3, week: 3 }).items.some(i => i.name === 'Calf raises'));
  const names = new Set(Object.values(MUSCLES));
  for (const [id, split] of Object.entries(SPLITS)) {
    assert.deepEqual(Object.keys(split.week).sort(), ['0', '1', '2', '3', '4', '5', '6'], id);
    const all = Object.values(split.week).flatMap(d => d.items), keys = all.map(i => i.key);
    assert.equal(new Set(keys).size, keys.length, `${id}: keys`); assert.ok(keys.every(Boolean), id);
    for (const i of all.filter(i => i.kind === 'lift')) for (const n of [i.name, ...(i.vary ?? [])]) { assert.ok(groupOf(n), n); assert.ok(howTo(n).fig, n); }
    for (const g of GROUPS) assert.ok(all.some(i => i.group === g.id || (g.id === 'cardio' && i.kind === 'cardio')), `${id} trains ${g.id}`);
    if (id === 'full') continue;
    // six weeks done to plan
    const s = on(id), ws = [], cs = [], t = splitTargets(id), full = [];
    for (let n = 0; n < 42; n++) {
      const date = dateAt(n), logged = new Set([...ws, ...cs].map(x => x.date)), p = varyDay(planFor(date, s, null, planSlot(date, date, s, logged)), date, ws, cs), lifts = p.items.filter(i => i.kind === 'lift');
      assert.equal(p.day, (n + 1) % 7, `${id} ${date}`);
      assert.equal(new Set(lifts.map(i => i.name)).size, lifts.length, `${id} ${date}: ${lifts.map(i => i.name)}`);
      if (p.muscles) {
        assert.ok(lifts.length >= 4 && lifts.length <= 7, `${id} ${date}: ${lifts.length} lifts`);
        // every lift is the day's own or its listed stand-in, so leg day always has its squat and hinge
        for (const i of lifts.filter(i => i.key !== 'focus')) { const own = split.week[p.day].items.find(x => x.key === i.key); assert.ok([own.name, ...own.vary].includes(i.name), `${id} ${date}: ${i.name}`); }
        const extra = lifts.find(i => i.key === 'focus');
        if (extra) assert.ok(musclesWorked([extra]).main.some(m => p.muscles.some(k => MUSCLES[k] === m)), `${id} ${p.title}: ${extra.name}`);
      }
      for (const i of lifts) assert.ok(i.sets && i.reps && groupOf(i.name), i.name);
      if (lifts.length) ws.push({ date, exercises: lifts });
      for (const i of p.items.filter(i => i.kind === 'cardio' && !i.optional)) cs.push({ date, type: i.type, seconds: i.minutes * 60, moves: i.moves, rounds: i.rounds });
      if (n >= 7) full.push(lifts.length);
    }
    for (const g of GROUPS) assert.ok(t[g.id] >= 1 && t[g.id] <= 6, `${id} ${g.id}`);
  }
  { // squatted hard yesterday: leg day keeps the squat, with fewer sets
    const legs = varyDay(planFor('2027-01-04', on('ppl'), null, { day: 3, week: 3 }), '2027-01-04', [{ date: '2027-01-03', exercises: [{ name: 'Leg extension', group: 'legs', sets: 8 }] }], []).items;
    assert.equal(legs[0].name, 'Back squat'); assert.equal(legs[0].sets, 2); assert.match(legs[0].why, /fewer sets/); assert.equal(legs[1].sets, 4);
  }
  assert.deepEqual(splitTargets('full'), {}); assert.equal(splitTargets('bro').legs, 1); assert.equal(splitTargets('ul').push, 2);
  assert.equal(recommend([], '2026-12-30', [], splitTargets('bro')).find(g => g.id === 'legs').target, 1); assert.equal(recommend([], '2026-12-30').find(g => g.id === 'legs').target, 3);
  // no push lifts on pull day, and so on
  const groups = (id, day) => new Set(SPLITS[id].week[day].items.map(i => i.group));
  assert.ok(!groups('ppl', 1).has('pull') && !groups('ppl', 2).has('push') && !groups('ppl', 3).has('push') && !groups('ul', 2).has('pull'));
  console.log('split tests passed');
}
