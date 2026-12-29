import { findExercise } from './exercises.js?v=1';

// Calories burned by exercise, on top of what the body burns at rest (so they can be added to resting burn).
// Lifting: work done against gravity (weight moved + body weight moved, times how far, times reps) times the measured
//   energy cost per unit of work, from Reis 2017 (PLoS ONE 12:e0181311, 8 lifts at 80% 1RM), plus a per-set cost for
//   the rest and moving about between sets, sized so a whole session agrees with Lytle 2019 (MSSE 51:1532).
// Walking, rucks, vests: US Army LCDA equations (Looney 2022, MSSE 54:646). Running, bike watts: ACSM equations.
// Rower: Concept2's formula. Heart rate: Keytel 2005 (J Sports Sci 23:289). Everything else: 2024 Compendium METs.
const G = 9.81, KG = 1 / 2.2046, J_PER_KCAL = 4184;
// Kept low on purpose: every estimate, lifting and cardio, is cut by a quarter. Calories typed in by hand are not touched.
export const LOW = 0.75;
const COMPOUND = 7.3, ISOLATION = 14; // energy burned per unit of work, medians from Reis 2017
const SET_KCAL = 1.4, LYTLE_REF = 103; // per-set cost of Lytle's average person, and that person's score below

// 5'10", 5 10, 5ft 10in, 70 (inches), 178 or 178 cm, 1.78 m. Returns cm, null when blank, NaN when it isn't a height.
export function parseHeight(text) {
  const t = String(text).trim().toLowerCase(), [a, b = 0] = (t.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  if (!t) return null;
  const cm = /cm/.test(t) || a >= 100 ? a : a < 3 ? a * 100 : a < 9 ? (a * 12 + b) * 2.54 : a * 2.54;
  return cm >= 120 && cm <= 230 ? Math.round(cm * 10) / 10 : NaN;
}
const ageOn = (p, date) => p.born ? Number(String(date ?? new Date().toISOString()).slice(0, 4)) - p.born : null;
// Job and everyday walking per day, on top of resting. Job: energy above rest (METs, low end of the Compendium's range
// for sitting, standing and manual work) for 40 hours a week, spread over 7 days. Steps: 0.5 kcal per kg per km.
const JOB_METS = { sit: 0.3, stand: 0.8, physical: 1.5 }, WORK_HOURS = 40 / 7;
export const DAILY_STEPS = 5000; // when not filled in
// `share` = how much of the day has gone; `walked` = steps typed in for that day, already taken, so counted in full.
export function movingKcal(lb, p = {}, share = 1, walked = null) {
  const kg = lb * KG, km = (walked ?? (p.steps ?? DAILY_STEPS) * share) * 0.41 * (p.cm || 170) / 1e5;
  return Math.round(kg * ((JOB_METS[p.job] ?? JOB_METS.sit) * WORK_HOURS * share + 0.5 * km));
}
// Resting burn per day: Mifflin-St Jeor when height, age and sex are known, else about 10 kcal per lb.
export function restKcal(lb, p = {}, date) {
  const age = ageOn(p, date);
  return Math.round(p.cm && age && p.sex ? 10 * lb * KG + 6.25 * p.cm - 5 * age + (p.sex === 'm' ? 5 : -161) : Math.round(lb) * 10);
}
const bodyOf = (lb, p, date) => {
  const kg = lb * KG, cm = p.cm || (p.sex === 'f' ? 163 : 176), fat = (p.fat || (p.sex === 'f' ? 30 : 22)) / 100;
  const lytle = 0.874 * cm - 0.596 * (ageOn(p, date) ?? 35) - 1.016 * kg * fat + 1.638 * kg * (1 - fat) - 110.742;
  return { kg, h: cm / 100, perSet: SET_KCAL * Math.min(2, Math.max(0.4, lytle / LYTLE_REF)), restPerHour: restKcal(lb, p, date) / 24 };
};

// How each exercise moves. First match wins, so specific names come first.
// rom / bodyRom: how far the weight and the body travel, as a share of height. bw: share of body weight moved.
// side: reps are per side. pair: the weight is per dumbbell. met: timed work. hold / carry / drag: see setKcal.
const M = (re, move) => [re, move];
const MOVES = [
  // names that would otherwise match something else below
  M(/chest-to-bar/i, { rom: .3, bw: .95, bodyRom: .3 }), M(/chest-supported|bench pull$/i, { rom: .28 }), M(/bicycle crunch|pull-in/i, { bw: .35, bodyRom: .1 }), M(/shoulder shrug/i, { rom: .06, iso: true }), M(/snatch-grip deadlift/i, { rom: .33, bw: .68, bodyRom: .22 }),
  M(/rollout/i, { bw: .6, bodyRom: .17 }), M(/bottoms-up clean/i, { rom: .4, side: true }), M(/(snatch|jerk) balance/i, { rom: .15, bw: .88, bodyRom: .25 }), M(/(single|one)[- ]leg.*(hip thrust|glute bridge)/i, { rom: .17, bw: .6, bodyRom: .12, side: true }), M(/single-leg leg press/i, { rom: .18, side: true }), M(/lying leg raise/i, { bw: .35, bodyRom: .2 }),
  // timed work and holds
  M(/battl|battle rope/i, { met: 7.5 }), M(/sledge|forcible/i, { met: 7.8, secs: 2 }), M(/heavy bag|speed bag|shadow box|boxing/i, { met: 7.8 }), M(/ceiling breach|pike pole/i, { met: 6.8, secs: 3 }), M(/ladder raise|ladder extension/i, { met: 8, secs: 15 }),
  M(/double-under/i, { met: 11, secs: 0.5 }), M(/jump rope|rope jump|fast skipping/i, { met: 11, secs: 0.5, kind: 'time' }), M(/rower interval|ski erg|versaclimber|jacob|(assault|air|fan) (bike|runner)|bike sprint/i, { met: 11 }), M(/treadmill sprint|^sprints|hill sprint|shuttle|bench sprint|sprint drill|power stairs|stair sprint|lunge sprint/i, { met: 13 }),
  M(/stair|step ?mill/i, { met: 9.3, vest: true, secs: 1, kind: 'time' }), M(/tabata/i, { met: 11 }), M(/man maker|devil press/i, { met: 11, secs: 6 }), M(/mountain climber|plank jack|high knee|butt kick|jumping jack|star jump|agility|shuffle|carioca|step aerobic|squat thrust/i, { met: 7.5, secs: 1, kind: 'time' }),
  M(/bear crawl|crab walk|maze crawl|spider crawl/i, { met: 8, vest: true, speed: 0.5 }), M(/band walk|monster walk/i, { met: 3.8, secs: 2, speed: .5 }), M(/push.?up to side plank/i, { bw: .65, bodyRom: .25 }), M(/bodyweight fly/i, { bw: .65, bodyRom: .15 }), M(/bike|bicycl/i, { met: 6.8 }), M(/elliptical/i, { met: 5 }), M(/rowing, (stat|on)/i, { met: 7.3 }), M(/swim|aqua/i, { met: 5.8 }), M(/^run|running|jogging/i, { met: 8.5 }), M(/skating/i, { met: 7.5 }), M(/incline treadmill/i, { met: 6.8, vest: true }), M(/walking, |ruck|hiking/i, { met: 4.8, vest: true }),
  M(/plank to push|renegade/i, { bw: .4, bodyRom: .1, rom: .28, side: true }), M(/shoulder tap|inchworm|body saw|stir the pot/i, { met: 3.8, secs: 3 }),
  M(/wall sit|spanish squat/i, { met: 3.8, hold: true }), M(/plank|side bridge/i, { met: 3.3, hold: true, vest: true }), M(/dead hang|\bhang\b(?!.*(clean|snatch))|hold\b|pinch|hollow hold|l-sit$|isometric|superman|balance/i, { met: 3, hold: true }),
  M(/dead bug|bird dog$|pallof|clamshell|hydrant|donkey kick|rotation|gripper|squeezes|finger curl|pronation|supination|tibialis|halo|figure 8/i, { met: 2.8, secs: 3 }),
  // moving loads over distance
  M(/sled (?!row|overhead|reverse)|prowler/i, { drag: 30, k: .3 }), M(/sled rope|hose pull|hose hoist/i, { drag: 25, k: .35 }), M(/(hose|dummy|tire|rescue|victim|backward|forward) (drag|advance)|hose(?! pack)/i, { drag: 0, k: .4 }),
  M(/farmer|equipment carry|rickshaw carry/i, { carry: 2 }), M(/carry|carries|yoke|conan|backpack/i, { carry: 1 }),
  // olympic lifts and full-body
  M(/turkish/i, { rom: .4, bw: .8, bodyRom: .35, side: true }), M(/burpee/i, { bw: 1, bodyRom: .55 }), M(/thruster|cluster/i, { rom: .6, bw: .88, bodyRom: .3 }), M(/wall ball/i, { rom: .85, bw: .88, bodyRom: .3 }),
  M(/hang.*snatch|muscle snatch/i, { rom: .8, bw: .88, bodyRom: .12 }), M(/snatch (dead|pull|shrug)|clean (dead|pull|shrug)/i, { rom: .45, bw: .68, bodyRom: .17 }), M(/jerk dip/i, { rom: .15, bw: .88, bodyRom: .25 }), M(/snatch/i, { rom: 1.05, bw: .88, bodyRom: .18 }),
  M(/clean (and|&) (jerk|press)|ground to overhead|over shoulder|bent press/i, { rom: 1, bw: .88, bodyRom: .2 }), M(/hang.*clean/i, { rom: .4, bw: .88, bodyRom: .1 }), M(/squat clean/i, { rom: .75, bw: .88, bodyRom: .35 }), M(/clean/i, { rom: .6, bw: .88, bodyRom: .17 }),
  M(/swing/i, { rom: .35, bw: .68, bodyRom: .06 }), M(/slam|throw|chest pass|toss/i, { rom: .7, bw: .5, bodyRom: .12 }), M(/tire flip/i, { rom: .25, half: true, bw: .7, bodyRom: .25 }), M(/atlas|keg load|sandbag load|stone/i, { rom: .65, bw: .7, bodyRom: .2 }),
  // jumps
  M(/box jump|jump.*box|step-over/i, { bw: 1, bodyRom: .33 }), M(/pogo|\bhops?\b|quick leap/i, { bw: 1, bodyRom: .1 }), M(/jump squat|squat jump|jumping lunge|split jump|rocket|knee tuck|tuck jump|scissors jump|frog hop/i, { bw: 1, bodyRom: .35 }), M(/jump|bound|leap/i, { bw: 1, bodyRom: .25 }),
  // hinge
  M(/hip thrust|glute bridge|hip bridge|hip lift|frog pump|\bbridge\b/i, { rom: .17, bw: .6, bodyRom: .12 }), M(/nordic|glute.?ham/i, { bw: .8, bodyRom: .22 }), M(/good morning/i, { rom: .27, bw: .68, bodyRom: .17 }), M(/hyperext|back extension/i, { rom: .28, bw: .6, bodyRom: .2 }),
  M(/pull.?through/i, { rom: .3, bw: .68, bodyRom: .12 }), M(/(single|one)-leg(ged)?.*(rdl|deadlift)/i, { rom: .27, bw: .7, bodyRom: .17, side: true }), M(/rdl|romanian|stiff|wide stance stiff/i, { rom: .27, bw: .68, bodyRom: .17 }), M(/rack pull|block pull/i, { rom: .18, bw: .68, bodyRom: .12 }), M(/deadlift/i, { rom: .3, bw: .68, bodyRom: .2 }),
  // legs
  M(/calf press|leg press calf/i, { rom: .06, iso: true }), M(/calf/i, { rom: .05, bw: .9, bodyRom: .05, iso: true, seated: /seated/i }), M(/leg press/i, { rom: .18 }), M(/leg ext|(leg|hamstring|ball|slider) curl|hamstring slide/i, { rom: .25, iso: true }),
  M(/hack squat|pendulum|lying machine squat/i, { rom: .26, bw: .6, bodyRom: .26 }), M(/adduct|abduct|cable kickback|glute kickback/i, { rom: .2, iso: true }),
  M(/lunge|split squat|step.?up|step-down|pistol|shrimp|cossack|(single|one)[- ]leg.*squat/i, { rom: .24, bw: .88, bodyRom: .24, side: true }), M(/sissy/i, { rom: .25, bw: .7, bodyRom: .25 }), M(/squat/i, { rom: .31, bw: .88, bodyRom: .31 }),
  // arms and shoulders, single-joint
  M(/wrist|forearm/i, { rom: .08, iso: true }), M(/shrug|scapular/i, { rom: .06, iso: true }), M(/curl(?!.*(crunch|leg))/i, { rom: .28, iso: true }), M(/tate|jm press|skull|kickback|pushdown|(tricep|overhead|handle).*(ext|press to|tricep)|lying tricep|body-up/i, { rom: .23, iso: true }),
  M(/pullover/i, { rom: .35, iso: true }), M(/straight-arm/i, { rom: .4, iso: true }), M(/lateral raise|laterals?\b|front.*raise|rear delt|delt.*raise|y raise|y-t-w|lu raise|scaption|crucifix|iron cross|deltoid raise/i, { rom: .36, iso: true }), M(/\bfly\b|crossover|pec deck|butterfly|cross over|around the world/i, { rom: .28, iso: true }), M(/face pull|pull.?apart/i, { rom: .28, iso: true }),
  // push
  M(/handstand|pike push/i, { bw: .85, bodyRom: .18 }), M(/wall push/i, { bw: .25, bodyRom: .15 }), M(/(knee|incline) push/i, { bw: .5, bodyRom: .18 }), M(/(single|one)-arm push/i, { bw: .65, bodyRom: .18, side: true }), M(/push.?up/i, { rom: .2, bw: .65, bodyRom: .2 }), M(/bench dip/i, { rom: .18, bw: .6, bodyRom: .18 }), M(/\bdips?\b/i, { rom: .2, bw: .93, bodyRom: .2 }),
  M(/push press|jerk|log press|log lift|viking/i, { rom: .32, bw: .88, bodyRom: .07 }), M(/bench|chest|floor press|incline.*press|decline.*press|board press|pin press|spoto|larsen|squeeze press|neck press/i, { rom: .22 }), M(/press(?! sit)/i, { rom: .3 }),
  // pull
  M(/rope climb/i, { climb: 4.5 }), M(/muscle.?up/i, { bw: .97, bodyRom: .55 }), M(/pull-?up|\bchin/i, { rom: .28, bw: .95, bodyRom: .28 }), M(/inverted row|ring row|trx row|suspended row|bodyweight.*row/i, { rom: .24, bw: .6, bodyRom: .24 }), M(/upright row|high pull/i, { rom: .3 }), M(/\brows?\b|pulldown|pull(?!-in)/i, { rom: .28 }),
  // core
  M(/russian twist|plate twist|full twist|barbell twist/i, { rom: .15, bw: .1, bodyRom: .08 }), M(/toes to bar|hanging leg|hanging pike|dragon|windshield|knees to elbow/i, { bw: .37, bodyRom: .3 }), M(/leg raise|v-up|jackknife|hanging knee|captain|parallel bars|leg lift/i, { bw: .35, bodyRom: .2 }),
  M(/ab wheel|rollout|fallout/i, { bw: .6, bodyRom: .17 }), M(/sit-?up/i, { rom: .25, bw: .5, bodyRom: .16 }), M(/(cable|rope|machine).*crunch/i, { rom: .18, iso: true }), M(/crunch|hollow rock|tuck|heel|scissor|flutter|cocoon|pull-in|hip raise|butt-up|elbow to knee|bottoms up/i, { rom: .08, bw: .35, bodyRom: .08, iso: true }), M(/side bend/i, { rom: .15, bw: .4, bodyRom: .05, side: true }), M(/wood ?chop|judo|cable lift|windmill/i, { rom: .4, side: true }),
];
export const BY_GROUP = { legs: { rom: .28, bw: .6, bodyRom: .25 }, hinge: { rom: .28, bw: .6, bodyRom: .17 }, push: { rom: .25 }, pull: { rom: .28 }, core: { rom: .15, bw: .35, bodyRom: .1 }, carry: { met: 4.5 }, cardio: { met: 7.5 } };
const TWO_HANDS_ONE_DB = /goblet|pullover|sumo|plie|heel-elevated|hip thrust|calf|overhead tricep|snatch|swing|side bend|single dumbbell|bird dog|suitcase/i;
const PAIR_BY_DEFAULT = /^(lateral raises|rear delt fly|hammer curls?|bicep curls|incline hammer)/i; // done with a dumbbell in each hand unless named otherwise
export function moveOf(name, group) {
  const e = findExercise(name), n = e?.name ?? name, flags = e?.flags ?? '';
  const move = { ...(MOVES.find(([re]) => re.test(n))?.[1] ?? BY_GROUP[group || e?.group] ?? { rom: .25 }) };
  if (move.seated?.test(n)) Object.assign(move, { bw: 0 });
  if (flags.includes('i') && move.met == null && !move.bw) move.iso = true;
  const oneArm = /(single|one)[- ]arm|alternat/i.test(n);
  if (move.rom && !move.side && ((flags.includes('d') || /\b(db|dumbbell|double kettlebell)\b/i.test(n)) && !TWO_HANDS_ONE_DB.test(n) || PAIR_BY_DEFAULT.test(n))) move.pair = true; // one arm at a time still lifts it with both arms
  else if (oneArm && move.rom && !move.bw) move.side = true;
  return move;
}

// "8", "8-10", "10/leg", "60 sec", "1:30", "100 ft", "2 trips", "max hold"
export function parseReps(text) {
  const s = String(text ?? '').trim().toLowerCase(), n = parseFloat(s), has = !Number.isNaN(n);
  if (/^\d+:\d\d$/.test(s)) return { secs: +s.split(':')[0] * 60 + +s.split(':')[1] };
  const range = s.match(/^(\d+)\s*(?:-|–|to)\s*(\d+)/), v = range ? (+range[1] + +range[2]) / 2 : n;
  if (has && /\d\s*(min|mins|minutes?)\b/.test(s)) return { secs: v * 60 };
  if (has && /\d\s*(s|secs?|seconds?|")(\s|$|\/)/.test(s)) return { secs: v };
  const unit = has && s.match(/\d\s*(ft|feet|foot|'|yds?|yards?|m|met(?:er|re)s?|miles?|mi|steps?)\b/)?.[1];
  if (unit) return { metres: v * (/^(f|')/.test(unit) ? .3048 : /^y/.test(unit) ? .9144 : /^mi/.test(unit) ? 1609 : /^s/.test(unit) ? .75 : 1) };
  if (/trip|length|lap|round/.test(s)) return { trips: has ? v : 1 };
  return has ? { reps: v } : {};
}

// ---------- what to ask for ----------
// Carries go by feet, holds and machines by time, everything else by reps. weight is the label for the weight box, null when there's nothing to load.
export function entryOf(name, group) {
  const move = moveOf(name, group), n = findExercise(name)?.name ?? name;
  const kind = !String(name).trim() ? 'reps' : move.kind ?? (move.carry || move.drag != null || move.speed ? 'distance' : move.hold || (move.met && !move.secs) ? 'time' : 'reps');
  const long = kind === 'time' && !move.hold && !/interval|sprint|ropes?\b|bag|tabata|erg|shuffle|climber(?!.*vest)|jacks?|knees|kicks?\b|thrusts|ladder|jump|shuttle/i.test(n); // steady machines and stairs
  const unit = kind === 'distance' ? 'ft' : kind === 'reps' ? 'reps' : long ? 'min' : 'sec';
  const weight = /assist/i.test(n) ? 'Assist' : move.pair || move.carry === 2 ? 'Per hand' : move.vest && !move.hold ? 'Vest' : kind === 'time' && !move.hold ? null
    : move.hold && !/hold|pinch|spanish/i.test(n) || findExercise(name)?.flags.includes('b') || /push-?up|pull-?up|chin-?up|\bdips?\b|burpee|jump|sit-?up/i.test(n) ? 'Added' : 'Weight';
  return { kind, unit, label: { reps: 'Reps', sec: 'Seconds', min: 'Minutes', ft: 'Feet' }[unit], placeholder: { reps: '8', sec: '30', min: '10', ft: '60' }[unit], weight, hold: !!move.hold };
}
const kindOf = r => r.secs != null ? 'time' : r.metres != null || r.trips != null ? 'distance' : r.reps != null ? 'reps' : null;
const PER = { sec: 1, min: 60 }, tidy = v => String(Math.round(v * 10) / 10);
// "60 sec" is saved with its unit and shown as 60 in a box labelled Seconds. Anything that doesn't fit the box keeps its own words.
export function toField(saved, { kind, unit, hold }) {
  const t = String(saved ?? '').trim(), r = parseReps(t);
  if (kind === 'reps' || !t) return t;
  if (kind === 'time') return r.secs != null ? tidy(r.secs / PER[unit]) : r.reps != null ? (hold ? t : `${t} reps`) : '';
  return /^[\d.]+\s*(ft|feet)$/i.test(t) ? tidy(parseFloat(t)) : /^\d+$/.test(t) ? (+t > 15 ? t : `${t} trips`) : /^(\d+ )?(trip|length)$/.test(t) ? '' : t;
}
export function toSaved(typed, { kind, unit }) {
  const t = String(typed ?? '').trim();
  if (kind === 'time' && /^\d+:\d\d$/.test(t)) return `${parseReps(t).secs} sec`;
  return kind !== 'reps' && /^\d*\.?\d+$/.test(t) ? `${t} ${unit}` : t;
}
// The planned amount, unless a different kind of exercise took its place ("60 sec" of dead bugs is 10 reps).
export function fitReps(name, group, reps) {
  const { kind, unit } = entryOf(name, group), has = kindOf(parseReps(reps));
  return !has || has === kind ? reps : { reps: '10', sec: '30 sec', min: '5 min', ft: '60 ft' }[unit];
}

// LCDA: W per kg of body weight above rest, for speed in m/s, load as a share of body weight and grade as a fraction.
const walkCost = (S, load = 0, grade = 0) => (0.19 + 1.78 * S ** 0.58 + 0.27 * S ** 4 + (grade > 0 ? 34 * S * grade * (1 - 1.05 ** (1 - 1.1 ** (100 * grade + 32))) : 0)) * (1 + 1.96 * load ** 1.36);
const W_TO_KCAL_H = 0.8604, TRIP = 20; // metres in a "trip" or "length" when none is given

function setKcal(move, reps, lb, body, assisted) {
  const { kg, h } = body, r = parseReps(reps), sides = move.side ? 2 : 1;
  let load = lb > 0 ? lb * KG : null;
  if (move.carry || move.drag != null) {
    // a bare number is trips when small, feet when large
    const metres = r.metres ?? (r.secs ? r.secs * 1.2 : (r.trips ?? (r.reps > 15 ? r.reps * .3048 / TRIP : r.reps) ?? 1) * TRIP), hours = metres / 1.2 / 3600;
    if (move.carry) return walkCost(1.2, (load ?? kg * .25) * move.carry / kg) * kg * W_TO_KCAL_H * hours;
    return walkCost(1.2) * kg * W_TO_KCAL_H * hours + move.k * ((load ?? kg * .5) + move.drag) * G * metres / J_PER_KCAL * 4.5; // 4.5: about 22% efficient, no lowering phase
  }
  if (move.climb) return kg * G * move.climb * (r.reps ?? r.trips ?? 1) * COMPOUND / J_PER_KCAL;
  if (move.met) {
    const secs = r.secs ?? (r.metres ? r.metres / (move.speed ?? 2.5) : move.hold ? (r.reps > 5 ? r.reps : 30) : (r.reps ?? 10) * (move.secs ?? 3));
    return (move.met - 1) * (kg + (move.vest && load ? load : 0)) * secs / 3600;
  }
  const count = r.reps ?? (r.secs ? r.secs / 3 : 8);
  let bodyKg = (move.bw ?? 0) * kg;
  if (assisted) { bodyKg = Math.max(0, bodyKg - (load ?? kg * .3)); load = 0; }
  load ??= move.bw ? 0 : kg * (move.iso ? .12 : .35); // no weight logged: a light guess
  const moved = load * (move.pair ? 2 : 1) * (move.half ? .5 : 1) * (move.rom ?? 0) + bodyKg * (move.bodyRom ?? 0);
  return G * h * moved * count * sides * (move.iso ? ISOLATION : COMPOUND) / J_PER_KCAL;
}
const exerciseRaw = (x, body) => {
  const move = moveOf(x.name ?? '', x.group), assisted = /assist/i.test(x.name ?? '');
  const sets = x.setList?.length ? x.setList : Array(Math.min(100, Math.max(1, Math.round(x.sets) || 1))).fill(x);
  return sets.reduce((sum, s) => sum + body.perSet + setKcal(move, s.reps, s.weight, body, assisted), 0);
};
export const exerciseKcal = (x, lb, p = {}, date) => Math.round(LOW * exerciseRaw(x, bodyOf(lb, p, date)));

// ---------- cardio ----------
// METs at easy / hard / all-out effort (ratings 1, 3 and 5). First match wins.
const METS = [[/burpee|devil press|man maker|double-under|versaclimber|jacob|tabata|^(?!.*bike).*\bsprints?\b/i, 5, 7, 11], [/step-over|step aerobic|jack|knees|kicks|squat thrust|battle|wall ball|slams|crawl|crab|shuffle|agility|forcible|sledgehammer/i, 4, 6, 9], [/prowler/i, 6, 8.5, 12], [/aqua/i, 4, 5.3, 8], [/stair|step ?mill/i, 6.8, 9.3, 12], [/assault|air bike|fan bike/i, 5, 8, 14], [/spin/i, 6.8, 9, 12], [/bike|cycl/i, 4, 6.8, 12], [/row(er|ing)?\b/i, 5, 7.3, 14], [/ski erg/i, 6.8, 10.5, 16], [/swim/i, 5.3, 6.8, 10.5], [/elliptical/i, 4, 5.5, 9],
  [/jump rope|skipping/i, 8, 11, 12.5], [/sled/i, 6, 8.5, 12], [/circuit|crossfit|wod/i, 3.5, 6, 9], [/hiit|interval|tabata/i, 6, 8, 11], [/yoga/i, 2, 2.5, 4], [/pilates/i, 1.8, 2.8, 4], [/stretch|mobility/i, 2, 2.3, 2.8], [/\bspar|\bring\b/i, 6, 7.8, 12.3], [/\bbox|bag/i, 5.8, 7.8, 10.8], [/kickbox|martial|karate|jiu|bjj|judo|mma/i, 5.3, 7.3, 10.3], [/wrestl/i, 5, 6, 8],
  [/basketball/i, 5, 7.5, 9], [/soccer/i, 5, 7, 9.5], [/football|rugby/i, 4, 8, 8.5], [/racquet|squash/i, 6, 7, 10], [/pickleball/i, 3.5, 4.5, 6], [/tennis/i, 5, 6.8, 8], [/volleyball/i, 3, 4, 6], [/baseball|softball/i, 4, 5, 6], [/hockey|lacrosse/i, 6, 8, 10], [/golf/i, 3.5, 4.5, 5.5], [/climb|boulder/i, 5, 6.5, 8.8], [/skat/i, 5.5, 7.5, 12], [/danc|zumba/i, 4.8, 6.5, 8], [/hose|fire|drill/i, 6.8, 8, 9]];
const DEFAULT_METS = [4, 5.5, 8];
// effort 1 (easy) to 5 (all-out): what you rated it, else a guess from the session type
const effortOf = c => c.difficulty || { Easy: 1, Long: 1.5, Steady: 2, Tempo: 3, Intervals: 2, HIIT: 3 }[c.style] || 2; // intervals average out with their easy minutes
const between = (e, [lo, mid, hi]) => e <= 3 ? lo + (mid - lo) * (e - 1) / 2 : mid + (hi - mid) * (e - 3) / 2;

function cardioRaw(c, lb, p) {
  const body = bodyOf(lb, p, c.date), { kg } = body, hours = (c.seconds || 0) / 3600, type = c.type ?? '';
  if (c.moves?.length) { // circuit: the work in every round, but never more than circuit training for that long
    const work = c.moves.reduce((sum, m) => sum + exerciseRaw({ ...m, sets: c.rounds }, body), 0);
    return hours ? Math.min(work, cardioRaw({ ...c, moves: null }, lb, p)) : work;
  }
  if (!hours) return 0;
  const vest = c.vest > 0 ? c.vest * KG : /vest/i.test(type) ? 9 : 0, metres = c.distance > 0 ? c.distance * 1609.34 : null, speed = metres && metres / c.seconds, effort = effortOf(c);
  const net = gross => Math.max(0, gross - body.restPerHour) * hours; // gross is kcal per hour
  const walking = (S, G) => walkCost(S, vest / kg, G) * kg * W_TO_KCAL_H * hours;
  if (/walk|ruck|hik/i.test(type) && !/jog|run|crab/i.test(type) && !(speed > 2.3)) {
    const grade = c.incline > 0 ? Math.min(c.incline, 40) / 100 : /incline/i.test(type) ? .08 : /hik/i.test(type) ? .04 : 0;
    return walking(speed > .3 ? speed : between(effort, [1.1, 1.34, 1.75]), grade);
  }
  // distance and time give a run's cost directly: 0.2 ml of oxygen per kg per metre, 0.9 more per metre climbed
  if (/run|jog|walk|ruck|hik|treadmill|sprint/i.test(type) && !/aqua|crab|bike/i.test(type) && speed > .5 && speed < 7)
    return speed < 1.6 ? walking(speed, (c.incline || 0) / 100) : (0.2 + 0.9 * (c.incline || 0) / 100) * metres * (kg + vest) * 0.005;
  if (c.watts > 0 && /bike|cycl|spin/i.test(type)) return (10.8 * c.watts / kg + 3.5) * kg * 0.005 * 60 * hours;
  if (/^row|rower|rowing|ski erg/i.test(type)) {
    const watts = c.watts > 0 ? c.watts : speed > 1 && speed < 6.5 ? 2.8 * speed ** 3 : 0;
    if (watts) return net(4 * W_TO_KCAL_H * watts + 1.714 * lb);
  }
  const age = ageOn(p, c.date);
  if (c.hr >= 90 && age && p.sex) // heart rate reads high for intervals, heat and stress, so it can only lower the estimate
    return Math.min(cardioRaw({ ...c, hr: null }, lb, p), net((p.sex === 'm' ? -55.0969 + 0.6309 * c.hr + 0.1988 * kg + 0.2017 * age : -20.4022 + 0.4472 * c.hr - 0.1263 * kg + 0.074 * age) / 4.184 * 60));
  if (c.floors > 0 && /stair|step/i.test(type)) // ACSM stepping: 16 steps of 8 inches a floor, climbing only
    return c.floors * 16 * (0.2 + 1.8 * 0.203) * (kg + vest) * 0.005;
  if (/swim/i.test(type) && metres) { const y = metres / .9144 / (c.seconds / 60); if (y > 10 && y < 120) return net(kg * Math.min(14.5, Math.max(5, 5.8 + (y - 40) * .15))); }
  if (/run|jog/i.test(type) && !/aqua/i.test(type)) return net((kg + vest) * between(c.style === 'Intervals' && !c.difficulty ? 1 : effort, [6, 8.5, 12.5]));
  return net((kg + (/stair|step/i.test(type) ? vest : 0)) * between(effort, METS.find(([re]) => re.test(type))?.slice(1) ?? DEFAULT_METS));
}

export const estimateKcal = ({ exercises = [], cardio = [] }, lb, p = {}, date) => {
  const body = bodyOf(lb, p, date);
  return Math.round(exercises.reduce((sum, x) => sum + LOW * exerciseRaw(x, body), 0) + cardio.reduce((sum, c) => sum + LOW * cardioRaw({ date, ...c }, lb, p), 0));
};
