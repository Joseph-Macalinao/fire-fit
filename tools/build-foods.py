"""Builds foods.tsv, the food list the site searches. Run: python3 tools/build-foods.py <folder with the downloads>
Downloads (all free public data):
  sr.json, fndds.json  USDA SR Legacy and FNDDS JSON, https://fdc.nal.usda.gov/download-datasets
  m2017.json, m2018.json  NYC DOHMH MenuStat rows, https://data.cityofnewyork.us/resource/qgc5-ecnb.json
Columns: source, brand, name, category, kcal, protein, carbs, fat, portions ("label:grams|...").
Nutrients are per 100 g for USDA (U) and per item for menus (M, whose portion may have no weight)."""
import json, re, sys
from pathlib import Path

src = Path(sys.argv[1])
clean = lambda s: re.sub(r'\s+', ' ', str(s or '')).replace('|', '/').strip()
n = lambda v: f'{float(v):.1f}'.removesuffix('.0')
rows = []

def usda(path, key, portions):
    for f in json.loads((src / path).read_text())[key]:
        v = {x['nutrient']['id']: x.get('amount') for x in f['foodNutrients']}
        if any(v.get(k) is None for k in (1008, 1003, 1005, 1004)):
            continue
        name = clean(f['description'])
        m = re.match(r"([A-Z][A-Z'&.\- ]{3,}), (.+)", name)  # "SUBWAY, tuna sub ..."
        brand, name = (m[1].title().replace("'S", "'s"), m[2]) if m else ('', name)
        rows.append(['U', brand, name, '', *(n(v[k]) for k in (1008, 1003, 1005, 1004)), portions(f)])

def packed(pairs):
    return '|'.join(f'{clean(l).replace(":", " ")}:{n(g)}' for l, g in pairs if g and float(g) >= 0.05)

usda('fndds.json', 'SurveyFoods', lambda f: packed(
    ('typical serving' if 'not specified' in p['portionDescription'] else p['portionDescription'], p['gramWeight'])
    for p in sorted(f['foodPortions'], key=lambda p: p.get('sequenceNumber', 0))))
usda('sr.json', 'SRLegacyFoods', lambda f: packed(
    (f"{n(p.get('amount') or 1)} {p.get('modifier') or p['measureUnit']['name']}", p['gramWeight'])
    for p in sorted(f['foodPortions'], key=lambda p: p.get('sequenceNumber', 0))))

menu = {}
for year in ('2017', '2018'):  # the newer year replaces the older
    for r in json.loads((src / f'm{year}.json').read_text()):
        if any(r.get(k) in (None, '') for k in ('protein', 'carbohydrates', 'total_fat')):
            continue
        grams = r.get('serving_size') if (r.get('serving_size_unit') or '').lower() == 'g' else ''
        name = clean(r['item_name'])
        menu[r['restaurant'].lower(), name.lower()] = ['M', clean(r['restaurant']), name, clean(r.get('food_category')),
            *(n(r[k]) for k in ('calories', 'protein', 'carbohydrates', 'total_fat')), f'item:{n(grams)}' if grams and float(grams) > 0 else 'item:']
rows += sorted(menu.values(), key=lambda r: (r[1], r[2]))
Path(__file__).parent.parent.joinpath('foods.tsv').write_text('\n'.join('\t'.join(r) for r in rows) + '\n', encoding='utf-8')
print(len(rows), 'foods')
