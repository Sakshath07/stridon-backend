"""
Builds STRIDON's district -> school data from the UDISE+ registry CSV.

Why this exists: the raw registry is ~1.66M rows / 352 MB. Nothing that size
can ship in a client bundle, so this script does two reductions:

  1. Filters to schools a STRIDON user could actually attend -- operational
     schools whose category includes a Secondary or Higher Secondary section
     (classes 9-12). That takes 1.66M rows down to ~292K.
  2. Splits the result one file per district into public/schools/, so the app
     fetches ~20 KB for the district the student picked instead of 12 MB for
     the whole country.

Outputs:
  src/data/indiaDistricts.js   STATES + DISTRICTS_BY_STATE   (bundled, small)
  public/schools/index.json    "State|District" -> [slug, count]
  public/schools/<slug>.json   [[name] or [name, village], ...] sorted by name

Re-run with:  python scripts/build_schools.py "<path to schools.csv>"
"""
import json
import os
import re
import sys
from collections import defaultdict

import pandas as pd

# Categories that include a class 9-12 section. The leading number is UDISE's
# own category code; anything Primary/Upper-Primary only is dropped.
SECONDARY_CATEGORIES = {
    '3',   # Pr. with Up.Pr. Sec. and H.Sec.
    '5',   # Up. Pr. Secondary and Higher Sec
    '6',   # Pr. Up Pr. and Secondary Only
    '7',   # Upper Pr. and Secondary
    '8',   # Secondary Only
    '10',  # Secondary with Higher Secondary
    '11',  # Higher Secondary only / Jr. College
}

# UDISE spells some states differently from the names STRIDON already shows
# elsewhere in the app. Normalise so state names stay consistent app-wide.
STATE_ALIASES = {
    'Andaman & Nicobar Islands': 'Andaman and Nicobar Islands',
    'Dadra & Nagar Haveli and Daman & Diu': 'Dadra and Nagar Haveli and Daman and Diu',
    'Jammu & Kashmir': 'Jammu and Kashmir',
    'Delhi': 'Delhi (NCT)',
    'Tamilnadu': 'Tamil Nadu',
}

# Abbreviations that read wrong in plain title case.
UPPER_WORDS = {'ps', 'ups', 'hs', 'hss', 'ghs', 'ghss', 'gjc', 'jc', 'kv', 'jnv',
               'shs', 'mps', 'ms', 'nps', 'zphs', 'zpps', 'gms', 'gsss', 'ashs',
               'up', 'lp', 'ii', 'iii', 'iv', 'vi', 'vii', 'viii'}
LOWER_WORDS = {'of', 'the', 'and', 'for', 'at', 'in', 'de', 'la'}

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def titlecase(raw):
    """UDISE stores everything in caps; render it as a readable name."""
    s = re.sub(r'\s+', ' ', (raw or '').strip())
    if not s:
        return ''
    out = []
    for i, word in enumerate(s.split(' ')):
        core = re.sub(r'[^a-z0-9]', '', word.lower())
        if core in UPPER_WORDS:
            out.append(word.upper())
        elif core in LOWER_WORDS and i > 0:
            out.append(word.lower())
        else:
            out.append(word.capitalize())
    return ' '.join(out)


def slugify(state, district):
    return re.sub(r'[^a-z0-9]+', '-', f'{state}-{district}'.lower()).strip('-')


def main():
    csv_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'schools.csv')
    if not os.path.exists(csv_path):
        sys.exit('schools.csv not found at: ' + csv_path)

    out_dir = os.path.join(ROOT, 'public', 'schools')
    os.makedirs(out_dir, exist_ok=True)

    buckets = defaultdict(set)   # (state, district) -> {(schoolName, village)}
    scanned = 0

    cols = ['school_name', 'state', 'district', 'village',
            'school_category', 'school_status']
    for chunk in pd.read_csv(csv_path, chunksize=250_000, usecols=cols,
                             dtype=str, low_memory=False):
        scanned += len(chunk)
        chunk = chunk.dropna(subset=['school_name', 'state', 'district'])
        chunk = chunk[chunk['school_status'].fillna('').str.strip().str.startswith('0-')]
        codes = chunk['school_category'].fillna('').str.strip().str.split('-').str[0]
        chunk = chunk[codes.isin(SECONDARY_CATEGORIES)]

        for state, district, name, village in zip(
                chunk['state'], chunk['district'],
                chunk['school_name'], chunk['village'].fillna('')):
            state = STATE_ALIASES.get(state.strip(), state.strip())
            buckets[(state, titlecase(district))].add((titlecase(name), titlecase(village)))
        print('  scanned {:,} rows...'.format(scanned), flush=True)

    districts_by_state = defaultdict(list)
    index = {}
    total = 0

    for (state, district), schools in sorted(buckets.items()):
        slug = slugify(state, district)
        rows = sorted(schools, key=lambda r: (r[0], r[1]))

        # The village only earns its bytes when it disambiguates a repeated
        # school name -- and "Govt High School" repeats in the thousands.
        seen = defaultdict(int)
        for name, _ in rows:
            seen[name] += 1
        payload = [[n, v] if (seen[n] > 1 and v) else [n] for n, v in rows]

        with open(os.path.join(out_dir, slug + '.json'), 'w', encoding='utf-8') as f:
            json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))

        districts_by_state[state].append(district)
        index[state + '|' + district] = [slug, len(payload)]
        total += len(payload)

    with open(os.path.join(out_dir, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, separators=(',', ':'))

    states = sorted(districts_by_state)
    lines = [
        '// src/data/indiaDistricts.js',
        '// GENERATED FILE -- do not edit by hand.',
        '// Built by scripts/build_schools.py from the UDISE+ school registry.',
        '// {:,} operational secondary/higher-secondary schools across'.format(total),
        '// {} districts in {} states and union territories.'.format(len(index), len(states)),
        '// The school lists themselves live in public/schools/<slug>.json and are',
        '// fetched on demand -- see loadSchoolsForDistrict() in indiaLocations.js.',
        '',
        'export const STATES = [',
    ]
    for state in states:
        lines.append('  ' + json.dumps(state, ensure_ascii=False) + ',')
    lines += [']', '', 'export const DISTRICTS_BY_STATE = {']
    for state in states:
        ds = ','.join(json.dumps(d, ensure_ascii=False) for d in sorted(districts_by_state[state]))
        lines.append('  ' + json.dumps(state, ensure_ascii=False) + ': [' + ds + '],')
    lines += ['}', '']

    with open(os.path.join(ROOT, 'src', 'data', 'indiaDistricts.js'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))

    print('\nscanned  {:,} rows'.format(scanned))
    print('kept     {:,} schools'.format(total))
    print('wrote    {} district files + index.json to public/schools/'.format(len(index)))
    print('wrote    src/data/indiaDistricts.js ({} states)'.format(len(states)))


if __name__ == '__main__':
    main()
