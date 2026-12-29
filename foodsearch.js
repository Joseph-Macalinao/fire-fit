// Finds the closest foods for a plain description. Works on foods.tsv (see tools/build-foods.py) and on online results alike.
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').replace(/(\d)\s*(?:"|”|-?\s*inch(?:es)?|-?\s*in)(?![a-z])/g, '$1in').replace(/&/g, ' ');
const SKIP = new Set('a an the of from with and at in on some my from w n plus order for i had ate restaurant style pc pcs piece pieces'.split(' '));
const SAME = { coke: 'cola', hamburger: 'burger', submarine: 'sub', hoagie: 'sub', hero: 'sub', grinder: 'sub', fry: 'fries', frie: 'fries', oj: 'orange', yoghurt: 'yogurt', footlong: '12in',
  mcnugget: 'nugget', veggie: 'vegetable', pb: 'peanut', tater: 'potato', catsup: 'ketchup', barbecue: 'bbq', barbeque: 'bbq', donut: 'doughnut', grill: 'grilled', scramble: 'scrambled' };
// Words that satisfy each other, but not as well as the word itself.
const NEAR = { sub: ['sandwich'], sandwich: ['sub', 'burger'], '12in': ['footlong'], grilled: ['roasted'], fries: ['potato'], steak: ['beef'] };
const PHRASES = [[/\b(?:bowl|plate|glass|cup|can|bottle|piece|slice|serving|side|order|bag|handful|scoop)s? of\b/g, ' '], [/\bin ?(?:n|and) ?out\b/g, 'innout'],
  [/(?<!\b(?:and|n) )\b(?:coke|coca cola|pepsi)\b/g, 'soft drink cola'], [/(?<!(?:and|n|baking|club|cream) )\bsoda\b/g, 'soft drink'],
  [/\bmcds?\b/g, 'mcdonalds'], [/\bbk\b/g, 'burger king'], [/\bdq\b/g, 'dairy queen'], [/\bchick ?fil ?a\b/g, 'chickfila'], [/\bpb ?(?:and|n) ?j\b/g, 'peanut butter jelly sandwich'], [/\bfrench fr(?:y|ies)\b/g, 'fries'], [/\bmac(?:aroni)?(?: and| n)? cheese\b/g, 'macaroni cheese'], [/\bdr pepper\b/g, 'pepper cola']];
const stem = w => { const s = w.length > 3 && /[^su]s$/.test(w) ? w.replace(/(?<=ch|sh|x|o)es$|ies$|s$/, m => m === 'ies' ? 'y' : '') : w; return SAME[s] ?? s; };
const words = text => PHRASES.reduce((s, [re, to]) => s.replace(re, to), plain(text).replace(/-/g, ' ').replace(/\s+/g, ' ')).split(/[^a-z0-9%]+/).filter(w => w && !SKIP.has(w));
// what a food or a request leaves out ("no cheese") must not count as containing it
const tokens = text => [...new Set(words(String(text).replace(/\b(?:without|no) [^,(]+/gi, '')).map(stem))];

function editsWithin(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]));
    prev = row;
  }
  return prev.at(-1) <= max;
}

const memo = fn => { const seen = new Map(); return k => seen.get(k) ?? (seen.set(k, fn(k)), seen.get(k)); };
const NEUTRAL = new Set('whole plain regular cooked nfs ns as to cooking method fat eaten fresh item no added'.split(' '));
// Built in slices with a breather between them, so typing stays smooth on a phone.
export async function buildIndex(foods) {
  const shared = memo(tokens), sharedWords = memo(words), docs = [], df = new Map(), postings = new Map();
  for (let i = 0; i < foods.length; i++) {
    if (i && i % 3000 === 0) await new Promise(r => setTimeout(r));
    const f = foods[i], d = { f, name: tokens(f.name), brand: shared(f.brand), brandWords: sharedWords(f.brand), extra: shared(f.category ?? '') };
    docs.push(d);
    for (const t of new Set([...d.name, ...d.brand, ...d.extra])) { const p = postings.get(t); if (p) p.push(i); else postings.set(t, [i]); }
  }
  for (const [t, p] of postings) df.set(t, p.length);
  return { docs, df, postings };
}
const UNLIKE = /\b(raw|dry|dehydrated|powder|uncooked|baby ?food|babyfood|infant|unprepared|mix|dough|kids?|child|meatless|imitation|gluten[- ]free|low[- ]sodium)\b/i;

// Best matches first. `score` 1 or more means every word asked for was found.
export function searchFoods(ix, text, limit = 25) {
  const { docs, df, postings } = ix, raw = new Set(words(text));
  // a word hardly any food uses is probably misspelled: use the commonest word one or two letters away
  const fix = t => { const uses = df.get(t) ?? 0; if (uses > 5 || NEAR[t]?.some(n => df.has(n)) || t.length < 4 || /\d/.test(t)) return t;
    let best = null; for (const [w, n] of df) if (n > uses * 20 && w[0] === t[0] && w.length > 3 && editsWithin(t, w, t.length > 5 ? 2 : 1) && (!best || n > df.get(best))) best = w; return best ?? t; };
  const want = tokens(text).map(fix); // a known word is left alone
  if (!want.length) return [];
  const idf = t => Math.log(1 + docs.length / (1 + (df.get(t) ?? 0))), total = want.reduce((n, t) => n + idf(t), 0);
  const candidates = new Set(want.flatMap(t => [t, ...(NEAR[t] ?? [])]).flatMap(t => postings.get(t) ?? []));
  const seen = new Set(want), found = [];
  for (const i of candidates) {
    const d = docs[i];
    const hit = t => d.name.includes(t) || d.brand.includes(t) ? 1 : NEAR[t]?.some(n => d.name.includes(n) || d.extra.includes(n)) ? 0.9 : d.extra.includes(t) ? 0.9 : 0;
    const hits = want.map(hit), coverage = want.reduce((n, t, k) => n + hits[k] * idf(t), 0) / total;
    // the restaurant was named: its own items win. Not named: plain foods beat one chain's version.
    const named = d.brand.length > 0 && d.brandWords.every(w => raw.has(w) || (seen.has(stem(w)) && !raw.has(stem(w))));
    const dish = want.filter(t => !named || !d.brand.includes(t)), dishTotal = dish.reduce((n, t) => n + idf(t), 0);
    const dishFound = dishTotal ? dish.reduce((n, t) => n + hit(t) * idf(t), 0) / dishTotal : 1;
    const other = d.name.filter(t => !seen.has(t) && !NEUTRAL.has(t)).length;
    const head = tokens(d.f.name.split(',')[0]), plainRaw = /^[^,]+, raw$/i.test(d.f.name); // "Banana, raw" is how USDA lists a plain banana
    const score = coverage + (named ? 0.35 * dishFound + (d.f.source === 'M' ? 0.05 : 0) : d.brand.length ? -0.12 : 0) - Math.min(0.2, other * 0.03)
      + (head.length && head.every(t => seen.has(t)) ? 0.08 : 0) + (plainRaw || (other < 2 && /\bNFS\b|\bNS as to\b/.test(d.f.name)) ? 0.04 : 0)
      - (/, for |\bfor (?:\d|burrito|taco|salad)/i.test(d.f.name) ? 0.4 : 0) // a topping, not the dish
      - (!plainRaw && UNLIKE.test(d.f.name) && !UNLIKE.test(text) ? 0.15 : 0);
    const sized = /^[BO]$/.test(d.f.source) && d.f.portions[0].label.startsWith('serving') ? 0.06 : 0; // of two entries for one package, the one with a serving size
    found.push({ ...d.f, score: score + sized, full: hits.every(Boolean) });
  }
  return found.sort((a, b) => b.score - a.score || a.name.length - b.name.length).slice(0, limit);
}

// Search plus how much was eaten. In "10 nuggets from mcdonalds" the 10 is the menu item, not ten orders of it.
export function findFoods(ix, text, asked) {
  const whole = asked.qty && !asked.unit ? searchFoods(ix, text) : [];
  if (whole[0]?.full && words(whole[0].brand).includes(words(text)[0])) return { foods: whole, asked: { qty: null, unit: null, query: text } }; // Five Guys, 7 Eleven
  if (whole[0]?.full && whole[0].score > 1.1 && tokens(whole[0].name).includes(String(asked.qty))) return { foods: whole, asked: { ...asked, qty: null } };
  return { foods: searchFoods(ix, asked.query), asked };
}

export function parseFoods(tsv) {
  return tsv.split('\n').filter(Boolean).map(line => {
    const [source, brand, name, category, kcal, protein, carbs, fat, packed] = line.split('\t');
    const portions = (packed ? packed.split('|') : []).map(p => { const i = p.lastIndexOf(':'); return { label: p.slice(0, i), grams: Number(p.slice(i + 1)) }; });
    let per100 = { kcal: +kcal, protein: +protein, carbs: +carbs, fat: +fat };
    const weighed = source === 'U' || portions[0].grams > 0;
    if (source === 'M') { // stored per item; one with no listed weight can only be counted in items
      const grams = portions[0].grams || 100;
      portions[0].grams = grams;
      per100 = Object.fromEntries(Object.entries(per100).map(([k, v]) => [k, v * 100 / grams]));
    }
    return { source, brand, name, category, per100, weighed, portions: weighed ? [...portions, { label: 'g', grams: 1 }, { label: 'oz', grams: 28.35 }] : portions };
  });
}
