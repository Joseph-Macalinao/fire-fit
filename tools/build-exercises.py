"""Rebuilds exercise-list.js:  python3 tools/build-exercises.py exercises.json
exercises.json = https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json (public domain)

Order is priority: the plan's own exercises (GROUPS in logic.js), then EXTRA below, then the database.
Line: name|group|muscles worked|muscles helping|flags   flags: i isolation, d dumbbells, b bodyweight
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).parent.parent
MUSCLE = {'quadriceps': 'quads', 'abdominals': 'abs', 'middle back': 'lats', 'lower back': 'lowerback', 'adductors': 'quads', 'abductors': 'glutes', 'neck': ''}
GROUP = {'quads': 'legs', 'calves': 'legs', 'hamstrings': 'hinge', 'glutes': 'hinge', 'lowerback': 'hinge', 'chest': 'push', 'shoulders': 'push', 'triceps': 'push',
         'lats': 'pull', 'biceps': 'pull', 'traps': 'pull', 'abs': 'core', 'forearms': 'carry', '': ''}
# Same exercise as one already in the list under another name (typing these still finds it: see ALIASES in exercises.js)
SAME = {s.strip().lower() for s in '''Barbell Bench Press - Medium Grip;Barbell Incline Bench Press - Medium Grip;Incline Dumbbell Press;Dumbbell Bench Press;Dumbbell Shoulder Press;Barbell Squat;Barbell Full Squat
Front Barbell Squat;Front Squat (Clean Grip);Barbell Deadlift;Barbell Shoulder Press;Standing Military Press;Bent Over Barbell Row;One-Arm Dumbbell Row;Seated Cable Rows;Pullups;Weighted Pull Ups;Pushups;Parallel Bar Dip
Dumbbell Bicep Curl;Side Lateral Raise;Triceps Pushdown;EZ-Bar Skullcrusher;Barbell Hip Thrust;Butt Lift (Bridge);Hyperextensions (Back Extensions);Farmer's Walk;Rope Jumping;Battling Ropes;Sledgehammer Swings
Kettlebell Turkish Get-Up (Squat style);Side Bridge;Ab Roller;Barbell Walking Lunge;Bodyweight Walking Lunge;Dumbbell Raise;Squats - With Bands;Weighted Squat;Barbell Step Ups;Dumbbell Rear Lunge;Fan Bike;Standing Calf Raises
Front Box Jump;Crunches;Kettlebell Pistol Squat;Chest Push (single response);Balance Board;Standing Olympic Plate Hand Squeeze;Vertical Swing;Speed Squats;Side Standing Long Jump;Moving Claw Series;Return Push from Stance'''.replace('\n', ';').split(';')}
EXTRA = '''
# squat & lunge
Bodyweight squat|legs|quads glutes|hamstrings|b;Pause squat|legs|quads glutes|hamstrings;Tempo squat|legs|quads glutes|hamstrings;Safety bar squat|legs|quads glutes|hamstrings;Low bar squat|legs|glutes quads|hamstrings lowerback
High bar squat|legs|quads glutes|hamstrings;Belt squat|legs|quads glutes|hamstrings;Landmine squat|legs|quads glutes|abs;Pendulum squat|legs|quads|glutes;V-squat|legs|quads glutes|hamstrings;Sandbag squat|legs|quads glutes|abs;Heel-elevated goblet squat|legs|quads|glutes
DB front squat|legs|quads glutes|abs|d;Air squat|legs|quads glutes|hamstrings|b;Pistol squat|legs|quads glutes|hamstrings|b;Shrimp squat|legs|quads glutes||b;Cossack squat|legs|quads glutes|hamstrings|b;Sissy squat|legs|quads||bi;Jump squat|legs|quads glutes|calves|b
Spanish squat|legs|quads||b;Curtsy lunge|legs|glutes quads|hamstrings|b;Lateral lunge|legs|quads glutes|hamstrings|b;Forward lunge|legs|quads glutes|hamstrings|b;Lunges|legs|quads glutes|hamstrings|b;DB walking lunge|legs|quads glutes|hamstrings|d;DB reverse lunge|legs|quads glutes|hamstrings|d
Deficit reverse lunge|legs|quads glutes|hamstrings;Front rack lunge|legs|quads glutes|abs;Overhead lunge|legs|quads glutes|shoulders abs;Jumping lunge|legs|quads glutes|calves|b;DB Bulgarian split squat|legs|quads glutes|hamstrings|d;Split squat|legs|quads glutes|hamstrings|b
Step-ups|legs|quads glutes|hamstrings|b;Lateral step-up|legs|quads glutes||b;Step-down|legs|quads|glutes|b;Single-leg leg press|legs|quads glutes|hamstrings;Leg press calf raise|legs|calves||i;Single-leg calf raise|legs|calves||bi;Tibialis raise|legs|||bi;Hip adduction machine|legs|quads||i;Hip abduction machine|hinge|glutes||i
Reverse Nordic curl|legs|quads||bi;Copenhagen plank|core|abs|quads|b;Stair sprints|cardio|quads glutes|calves|b;Broad jump|legs|quads glutes|calves hamstrings|b;Tuck jump|legs|quads|calves abs|b;Skater jumps|legs|glutes quads|calves|b;Depth jump|legs|quads glutes|calves|b;Pogo hops|legs|calves||b;Box step-overs|cardio|quads glutes|calves|b
# hinge
Conventional deadlift|hinge|hamstrings glutes|lowerback traps;Pause deadlift|hinge|hamstrings glutes|lowerback traps;Block pull|hinge|lowerback glutes|traps hamstrings;DB deadlift|hinge|hamstrings glutes|lowerback|d;DB Romanian deadlift|hinge|hamstrings glutes|lowerback|d;Kettlebell sumo deadlift|hinge|glutes hamstrings|quads
Single-leg deadlift|hinge|hamstrings glutes|lowerback|b;B-stance RDL|hinge|hamstrings glutes|lowerback;Snatch-grip deadlift|hinge|hamstrings glutes|traps lowerback;Landmine Romanian deadlift|hinge|hamstrings glutes|lowerback;American kettlebell swing|hinge|glutes hamstrings|shoulders lowerback;DB swing|hinge|glutes hamstrings|shoulders lowerback
Single-leg hip thrust|hinge|glutes|hamstrings|b;DB hip thrust|hinge|glutes|hamstrings;Smith machine hip thrust|hinge|glutes|hamstrings;Frog pump|hinge|glutes||b;Cable pull-through|hinge|glutes hamstrings|lowerback;45-degree back extension|hinge|lowerback hamstrings|glutes|b;Superman|hinge|lowerback|glutes|b
Nordic curl|hinge|hamstrings||bi;Stability ball hamstring curl|hinge|hamstrings|glutes|b;Slider hamstring curl|hinge|hamstrings|glutes|b;Clamshell|hinge|glutes||bi;Fire hydrant|hinge|glutes||bi;Donkey kick|hinge|glutes||bi;Lateral band walk|hinge|glutes||b
Hang power clean|hinge|hamstrings glutes|traps quads;Squat clean|hinge|quads glutes|traps hamstrings;Hang squat snatch|hinge|hamstrings glutes|shoulders traps;DB snatch|hinge|glutes shoulders|hamstrings traps;DB clean and press|hinge|shoulders glutes|hamstrings traps|d;DB hang clean|hinge|glutes hamstrings|traps|d
Clean and press|push|shoulders glutes|triceps traps;Sandbag clean|hinge|glutes hamstrings|lowerback biceps;Sandbag over shoulder|hinge|glutes lowerback|hamstrings lats;D-ball over shoulder|hinge|glutes lowerback|hamstrings lats;Sandbag ground to overhead|hinge|glutes shoulders|hamstrings triceps;Devil press|cardio|glutes shoulders|chest quads|d
# push
Paused bench press|push|chest|triceps shoulders;Spoto press|push|chest|triceps shoulders;Larsen press|push|chest|triceps shoulders;Close-grip bench press|push|triceps chest|shoulders;Decline bench press|push|chest|triceps shoulders;Smith machine incline press|push|chest|shoulders triceps;Hammer Strength chest press|push|chest|triceps shoulders
Machine chest press|push|chest|triceps shoulders;Machine shoulder press|push|shoulders|triceps;Pec deck|push|chest||i;Cable fly|push|chest|shoulders|i;Low-to-high cable fly|push|chest|shoulders|i;High-to-low cable fly|push|chest||i;DB fly|push|chest|shoulders|di;Incline DB fly|push|chest|shoulders|di
DB squeeze press|push|chest|triceps|d;DB floor press|push|chest triceps|shoulders|d;Seated DB shoulder press|push|shoulders|triceps|d;Arnold press|push|shoulders|triceps|d;Seated overhead press|push|shoulders|triceps;Z press|push|shoulders|triceps abs;Single-arm DB press|push|shoulders|triceps abs|d
Kettlebell press|push|shoulders|triceps;Bottoms-up kettlebell press|push|shoulders|forearms triceps;Viking press|push|shoulders|triceps;Half-kneeling landmine press|push|shoulders|triceps abs;Log press|push|shoulders|triceps traps;Push jerk|push|shoulders|triceps quads;Thruster|legs|quads shoulders|glutes triceps;DB thruster|legs|quads shoulders|glutes triceps|d
Cluster|legs|quads shoulders|glutes triceps hamstrings;Wall balls|cardio|quads shoulders|glutes triceps;Diamond push-ups|push|triceps chest|shoulders|b;Pike push-ups|push|shoulders|triceps|b;Wall push-ups|push|chest|triceps|b;Knee push-ups|push|chest|triceps|b;Archer push-ups|push|chest|triceps shoulders|b
Hand-release push-ups|push|chest|triceps shoulders|b;Deficit push-ups|push|chest|triceps shoulders|b;Banded push-ups|push|chest|triceps shoulders|b;TRX push-ups|push|chest|triceps abs|b;Hindu push-ups|push|chest shoulders|triceps|b;Clapping push-ups|push|chest|triceps shoulders|b;Pseudo planche push-ups|push|chest shoulders|triceps|b
Weighted dips|push|chest triceps|shoulders;Assisted dips|push|chest triceps|shoulders;Cable lateral raise|push|shoulders||i;Machine lateral raise|push|shoulders||i;Leaning lateral raise|push|shoulders||di;DB front raise|push|shoulders||di;Lu raise|push|shoulders||di;Y raise|pull|traps shoulders||di
Rope pushdown|push|triceps||i;Overhead tricep extension|push|triceps||i;DB overhead tricep extension|push|triceps||i;Cable overhead tricep extension|push|triceps||i;DB skull crusher|push|triceps||di;Tricep kickback|push|triceps||di;Single-arm tricep pushdown|push|triceps||i;Bench dips|push|triceps|chest shoulders|b
# pull
Neutral-grip pull-up|pull|lats|biceps traps|b;Wide-grip pull-up|pull|lats|biceps traps|b;Close-grip pull-up|pull|lats|biceps|b;Commando pull-up|pull|lats biceps|forearms|b;Towel pull-up|pull|lats forearms|biceps|b;Negative pull-up|pull|lats|biceps|b;Kipping pull-up|pull|lats|biceps shoulders|b
Chest-to-bar pull-up|pull|lats|biceps traps|b;L-sit pull-up|pull|lats abs|biceps|b;Weighted chin-up|pull|lats biceps|traps;Assisted chin-up|pull|lats biceps|traps;Legless rope climb|pull|lats biceps|forearms|b;Ring row|pull|lats|biceps traps|b;TRX row|pull|lats|biceps traps|b;Scapular pull-ups|pull|traps lats||bi
Pendlay row|pull|lats|biceps traps;Yates row|pull|lats|biceps traps;Meadows row|pull|lats|biceps traps;Seal row|pull|lats|biceps traps;Chest-supported row|pull|lats|biceps traps;Chest-supported DB row|pull|lats|biceps traps|d;T-bar row|pull|lats|biceps traps;Landmine row|pull|lats|biceps traps;Machine row|pull|lats|biceps traps
Single-arm cable row|pull|lats|biceps;Hammer Strength row|pull|lats|biceps traps;Kroc row|pull|lats forearms|biceps traps|d;Gorilla row|pull|lats|biceps abs;Renegade row|pull|lats abs|biceps chest|d;Close-grip lat pulldown|pull|lats|biceps;Neutral-grip lat pulldown|pull|lats|biceps;Reverse-grip lat pulldown|pull|lats biceps|;Single-arm lat pulldown|pull|lats|biceps
Straight-arm pulldown|pull|lats||i;DB pullover|pull|lats chest|triceps|i;Machine pullover|pull|lats||i;Barbell shrugs|pull|traps|forearms|i;DB shrugs|pull|traps|forearms|di;Trap bar shrugs|pull|traps|forearms|i;Upright row|pull|traps shoulders|biceps;High pull|pull|traps shoulders|hamstrings glutes
Reverse pec deck|pull|shoulders traps||i;Cable rear delt fly|pull|shoulders traps||i;Prone Y-T-W raise|pull|traps shoulders||bi;Bayesian curl|pull|biceps||i;Cable curl|pull|biceps|forearms|i;Rope hammer curl|pull|biceps forearms||i;Incline DB curl|pull|biceps||di;Cross-body hammer curl|pull|biceps forearms||di;21s bicep curls|pull|biceps||i
Fat grip curl|pull|biceps forearms||i;Reverse curl|pull|forearms biceps||i;Preacher curl|pull|biceps||i;Spider curl|pull|biceps||i;Concentration curl|pull|biceps||di;Zottman curl|pull|biceps forearms||di;EZ bar curl|pull|biceps||i;Chin-up hold|pull|lats biceps||b
# core
Weighted plank|core|abs|;RKC plank|core|abs||b;Plank shoulder taps|core|abs|shoulders|b;Plank to push-up|core|abs|triceps chest|b;Plank jacks|core|abs|calves|b;Bear plank|core|abs|quads|b;Reverse plank|core|glutes lowerback|abs|b;Stir the pot|core|abs||b;Body saw|core|abs||b;Hollow rocks|core|abs||b
L-sit|core|abs|triceps|b;V-ups|core|abs||b;Tuck-ups|core|abs||b;Toes to bar|core|abs|lats forearms|b;Knees to elbows|core|abs|lats forearms|b;Captain's chair knee raise|core|abs||b;Lying leg raise|core|abs||b;Dragon flag|core|abs|lats|b;Windshield wipers|core|abs|lats|b;GHD sit-ups|core|abs|quads|b
Weighted sit-ups|core|abs|;Decline sit-ups|core|abs||b;Bicycle crunch|core|abs||b;Reverse crunch|core|abs||b;Machine crunch|core|abs||i;Heel taps|core|abs||b;Scissor kicks|core|abs||b;Cable wood chop|core|abs|shoulders;Landmine rotation|core|abs|shoulders;Med ball rotational throw|core|abs|shoulders
DB side bend|core|abs||i;Suitcase hold|core|abs forearms|;Bird dog row|core|abs lats||d;Single-leg V-up|core|abs||b;Bear crawl|cardio|abs shoulders|quads triceps|b;Crab walk|cardio|triceps shoulders|glutes|b;Inchworm|core|abs|shoulders hamstrings|b
# carries, grip & fireground
Front carry|carry|abs forearms|traps;Bear hug carry|carry|abs lowerback|forearms biceps;Zercher carry|carry|abs biceps|traps;Waiter carry|carry|shoulders abs|forearms;Trap bar carry|carry|forearms traps|abs;Kettlebell rack carry|carry|abs traps|forearms;Bucket carry|carry|forearms abs|traps;Keg carry|carry|abs lowerback|forearms
Husafell stone carry|carry|abs lowerback|biceps;Yoke carry|carry|traps abs|quads glutes;Fat grip hold|carry|forearms|;Barbell hold|carry|forearms traps|;Towel hang|carry|forearms||b;One-arm dead hang|carry|forearms|lats|b;Gripper squeezes|carry|forearms||i;Farmer hold|carry|forearms traps|
Hose advance|carry|quads glutes|abs forearms;Hose hoist|carry|lats biceps|forearms abs;Hose pull|carry|lats biceps|forearms quads;Charged hose drag|carry|quads glutes|abs forearms;Hose pack carry|carry|quads traps|abs;High-rise pack stair climb|cardio|quads glutes|calves traps|b;Ladder raise|carry|shoulders|triceps abs;Ladder extension|carry|lats shoulders|biceps forearms;Ladder carry|carry|forearms traps|abs
Equipment carry|carry|forearms traps|abs;Saw carry|carry|forearms traps|abs;Ceiling breach and pull|carry|shoulders lats|abs triceps;Pike pole pull|carry|lats shoulders|abs biceps;Forcible entry strikes|cardio|shoulders abs|forearms lats;Victim rescue drag|carry|quads glutes|lowerback forearms;Firefighter's carry|carry|quads glutes|lowerback traps
Maze crawl|cardio|abs shoulders|quads triceps|b;Stair climb with gear|cardio|quads glutes|calves|b;Stair climb|cardio|quads glutes|calves|b;Backward sled drag|carry|quads|calves;Sled rope pull|carry|lats biceps|forearms abs;Sled row|pull|lats|biceps traps;Tire drag|carry|quads glutes|calves
# conditioning
Burpee box jumps|cardio|quads chest|shoulders calves|b;Burpee broad jumps|cardio|quads chest|shoulders calves|b;Burpee pull-ups|cardio|lats chest|quads shoulders|b;Bar-facing burpees|cardio|chest quads|shoulders|b;Man makers|cardio|chest shoulders|lats quads|d;Double-unders|cardio|calves|quads shoulders|b
Med ball slams|cardio|abs lats|shoulders;Med ball chest pass|push|chest|triceps;Shuttle run|cardio|quads|calves hamstrings|b;Hill sprints|cardio|quads glutes|calves hamstrings|b;Treadmill sprints|cardio|quads glutes|calves hamstrings|b;Sprints|cardio|quads glutes|calves hamstrings|b;Ski erg|cardio|lats abs|triceps;Ski erg intervals|cardio|lats abs|triceps
Bike erg|cardio|quads|calves glutes;Bike sprints|cardio|quads|calves glutes;Spin bike|cardio|quads|calves glutes;Incline treadmill walk|cardio|quads glutes|calves;VersaClimber|cardio|quads lats|shoulders;Jacob's ladder|cardio|quads lats|shoulders;Agility ladder|cardio|calves|quads|b;Heavy bag|cardio|shoulders abs|triceps
Heavy bag intervals|cardio|shoulders abs|triceps;Speed bag|cardio|shoulders|;Flutter kicks (timed)|core|abs||b;Lateral shuffles|cardio|glutes quads|calves|b;Squat thrusts|cardio|quads abs|shoulders|b;Step aerobics|cardio|quads|calves|b;Swimming laps|cardio|lats shoulders|triceps|b;Tabata|cardio|quads|chest abs|b
'''
PROPER = 'Romanian Bulgarian Smith Turkish Russian Arnold Zercher Svend Pallof Zottman Bradford Cuban Olympic Conan\'s Jefferson Frankenstein Janda Tate Gironda Rocky Guillotine JM EZ T-Bar V-Bar Bosu London Otis-Up Nordic Superman'.split()

def clean(n):
    n = re.sub(r'\s*/\s*', '/', n).replace('Skullcrusher', 'skull crusher').replace('Flyes', 'Fly').replace('Flye', 'Fly').replace('Triceps', 'Tricep').replace('Dumbbell', 'DB').replace('EZ-Bar', 'EZ bar')
    keep = {p.lower(): p for p in PROPER} | {'t-bar': 'T-bar', 'v-bar': 'V-bar', 'db': 'DB', 'dbs': 'DBs', 'ez': 'EZ'}
    words = [keep.get(w.lower(), w.lower()) for w in n.split()]
    s = ' '.join(words)
    return s[0].upper() + s[1:]

def key(n):  # only to drop repeats here; the app's own matching is in exercises.js
    n = re.sub(r'\b(with|the|a|on)\b', ' ', n.lower().replace('dumbbell', 'db').replace('single', 'one'))
    return ' '.join(sorted(re.sub(r'(?<=[a-z]{3})s$', '', w) for w in re.findall(r"[a-z0-9]+", n)))

out, seen = [], set()
def add(name, group='', main='', help='', flags=''):
    if key(name) in seen: return
    seen.add(key(name)); out.append('|'.join([name, group, main, help, flags]).rstrip('|'))

src = (ROOT / 'logic.js').read_text()
for gid, names in re.findall(r"\{ id: '(\w+)', label: .*?exercises: \[(.*?)\] \}", src, re.S):
    for n in re.findall(r"'([^']+)'", names): add(n, gid)
for line in EXTRA.splitlines():
    if line.startswith('#'): continue
    for item in filter(None, line.split(';')): add(*item.split('|'))
for x in json.load(open(sys.argv[1])):
    n = x['name']
    if x['category'] == 'stretching' or x['equipment'] == 'foam roll' or n.lower() in SAME: continue
    if '`' in n or '\\' in n or '|' in n: raise SystemExit(f'odd name: {n}')
    main = [MUSCLE.get(m, m) for m in x['primaryMuscles']]
    helps = [m for m in dict.fromkeys(MUSCLE.get(m, m) for m in x['secondaryMuscles']) if m and m not in main]
    g = GROUP[main[0]]
    if x['category'] == 'cardio': g = 'cardio'
    elif re.search(r'deadlift|clean|snatch|good morning|swing', n, re.I) and not re.search('balance', n, re.I): g = 'hinge'
    elif re.search(r'\b(walk|carry|drag|wheel)\b', n, re.I) and x['category'] == 'strongman': g = 'carry'
    elif main[0] == 'shoulders' and re.search(r'rear|reverse|face pull|row|pull apart|back fly', n, re.I): g = 'pull'
    flags = ('d' if x['equipment'] == 'dumbbell' else '') + ('b' if x['equipment'] == 'body only' else '') + ('i' if x['mechanic'] == 'isolation' else '')
    add(clean(n), g, ' '.join(m for m in main if m), ' '.join(helps), flags)
(ROOT / 'exercise-list.js').write_text('// Built by tools/build-exercises.py: name|group|muscles worked|muscles helping|flags\nexport default `' + '\n'.join(out) + '`;\n')
print(len(out), 'exercises')
