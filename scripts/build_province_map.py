"""Build the 29N map snapshot from downloaded public data.

Inputs in SOURCE_DIR:
  colpol-01.json ... colpol-52.json: each province's municipal results from
    https://www.colpolsoc.org/colpolsoc_electoral_pool/static/src/29n/datos/
  portal-demographics.csv.gz: https://portalelectoral.com/datos/abierto/secciones-renta.csv.gz
  ign-provinces-full.json: https://api-features.ign.es/collections/administrativeunit/items?nationallevelname=Provincia&limit=100&f=json

Usage: python3 scripts/build_province_map.py SOURCE_DIR public/wahlabend-provinzen.json
"""
import argparse
from collections import Counter, defaultdict
import csv
import gzip
import json
import re
from pathlib import Path


DEMOGRAPHY_YEAR = '2024'
PROVINCES = {f'{number:02}' for number in range(1, 53)}
FILTERS = [
    ('size', 'Einwohnerzahl', [
        ('Bis 1.000 Einwohner', 1_001), ('1.001 bis 10.000 Einwohner', 10_001),
        ('10.001 bis 50.000 Einwohner', 50_001), ('Über 50.000 Einwohner', None),
    ]),
    ('income', 'Ø Nettoeinkommen pro Person', [
        ('Unter 13.500 €', 13_500), ('13.500 bis unter 16.000 €', 16_000),
        ('16.000 bis unter 20.000 €', 20_000), ('Ab 20.000 €', None),
    ]),
    ('seniors', 'Anteil der Bevölkerung ab 65 Jahren', [
        ('Unter 20 %', 20), ('20 bis unter 30 %', 30), ('Ab 30 %', None),
    ]),
    ('turnout', 'Wahlbeteiligung', [
        ('Unter 70 %', 70), ('70 bis unter 75 %', 75),
        ('75 bis unter 80 %', 80), ('Ab 80 %', None),
    ]),
]
PARTY_ALIASES = {
    'PSC': 'PSOE', 'PSN-PSOE': 'PSOE', 'PSE-EE (PSOE)': 'PSOE',
    'PSIB-PSOE': 'PSOE', 'PSdeG-PSOE': 'PSOE', 'EH Bildu': 'EH BILDU',
}
PARTY_COLORS = {'PP': '#1685cb', 'PSOE': '#e11318', 'VOX': '#388830', 'EH BILDU': '#a3c940'}


def demographics(path):
    totals = defaultdict(Counter)
    with gzip.open(path, 'rt', encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream):
            if row['anio'] != DEMOGRAPHY_YEAR or not row['poblacion']:
                continue
            people = int(row['poblacion'])
            municipality = totals[row['cod_municipio']]
            municipality['size'] += people
            for key, column in [('income', 'renta_neta_persona'), ('seniors', 'pct_mayores_65')]:
                if row[column]:
                    municipality[key] += float(row[column]) * people
                    municipality[f'{key}_population'] += people
    return {
        code: {
            'size': row['size'],
            **{key: row[key] / row['size'] for key in ('income', 'seniors')
               if row['size'] > 0 and row[f'{key}_population'] == row['size']},
        }
        for code, row in totals.items()
        if row['size'] > 0
    }


def results(folder, indicators):
    groups = {key: [defaultdict(Counter) for _ in ranges] for key, _, ranges in FILTERS}
    municipalities = {key: [Counter() for _ in ranges] for key, _, ranges in FILTERS}
    parties, stamps = {}, []
    counted = 0

    for province in sorted(PROVINCES):
        shard = json.loads((folder / f'colpol-{province}.json').read_bytes())
        for code, row in shard.items():
            if len(code) != 5 or not code.startswith(province):
                raise ValueError(f'Unexpected municipality {code} for province {province}')
            result = row.get('congreso') or {}
            votes = Counter()
            for item in result.get('rows', []):
                if not isinstance(item['votes'], int) or item['votes'] <= 0:
                    continue
                short = item['short'] or item['name']
                label = PARTY_ALIASES.get(short, short)
                color = PARTY_COLORS.get(label, item['color'])
                if not re.fullmatch(r'#[a-fA-F0-9]{6}', color or ''):
                    color = '#6e7885'
                parties.setdefault(label, color)
                votes[label] += item['votes']
            if not votes:
                continue
            counted += 1
            if result.get('reported_at'):
                stamps.append(result['reported_at'])
            values = {**indicators.get(code, {}), 'turnout': result.get('participation')}
            for key, _, ranges in FILTERS:
                value = values.get(key)
                if value is None:
                    continue
                index = next(i for i, (_, maximum) in enumerate(ranges) if maximum is None or value < maximum)
                groups[key][index][province].update(votes)
                municipalities[key][index][province] += 1

    def summary(votes, count):
        leaders = sorted(votes.items(), key=lambda row: (-row[1], row[0]))
        cutoff = leaders[min(2, len(leaders) - 1)][1]
        return [count, votes.total(), [[label, number] for label, number in leaders if number >= cutoff]]

    filters = [
        {'id': key, 'name': name, 'groups': [
            {'name': label, 'areas': {
                province: summary(votes, municipalities[key][i][province])
                for province, votes in sorted(groups[key][i].items())
            }}
            for i, (label, _) in enumerate(ranges)
        ]}
        for key, name, ranges in FILTERS
    ]
    return {'latestReport': max(stamps), 'municipalities': counted, 'filters': filters,
            'colors': dict(sorted(parties.items()))}


def simplified(points, tolerance=0.36):
    """Keep ring vertices whose distance from the simplified line exceeds a screen pixel fraction."""
    keep = {0, len(points) - 1}
    segments = [(0, len(points) - 1)]
    while segments:
        start, end = segments.pop()
        x, y = points[start]
        dx, dy = points[end][0] - x, points[end][1] - y
        length_squared = dx * dx + dy * dy
        farthest, max_distance = None, tolerance ** 2
        for index in range(start + 1, end):
            px, py = points[index][0] - x, points[index][1] - y
            fraction = min(1, max(0, (px * dx + py * dy) / length_squared)) if length_squared else 0
            distance = (px - fraction * dx) ** 2 + (py - fraction * dy) ** 2
            if distance > max_distance:
                farthest, max_distance = index, distance
        if farthest is not None:
            keep.add(farthest)
            segments.extend([(start, farthest), (farthest, end)])
    return [points[i] for i in sorted(keep)]


def geometry(path):
    areas = []
    for feature in json.loads(path.read_bytes())['features']:
        properties = feature['properties']
        code = properties['nationalcode'][4:6]
        if code not in PROVINCES:
            continue
        shape = feature['geometry']
        polygons = shape['coordinates'] if shape['type'] == 'MultiPolygon' else [shape['coordinates']]
        path_segments = []
        for polygon in polygons:
            for index, ring in enumerate(polygon):
                if code in {'35', '38'}:
                    points = [(24 + (lon + 18.3) * 35, 507 + (29.6 - lat) * 39) for lon, lat in ring]
                else:
                    points = [(25 + (lon + 9.5) * 41, 22 + (44 - lat) * 54) for lon, lat in ring]
                vertices = simplified(points)
                if len(vertices) < 4:
                    if index == 0:
                        break
                    continue
                pairs = ' '.join(f'{x:.1f},{y:.1f}' for x, y in vertices[:-1])
                path_segments.append(f'M{pairs}Z')
        if not path_segments:
            raise ValueError(f'Missing geometry for province {code}')
        areas.append([code, properties['nameunit'], ''.join(path_segments)])
    if len(areas) != len(PROVINCES) or {code for code, _, _ in areas} != PROVINCES:
        raise ValueError('Expected exactly 52 province geometries')
    return sorted(areas)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_dir', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    source = args.source_dir
    snapshot = results(source, demographics(source / 'portal-demographics.csv.gz'))
    snapshot['areas'] = geometry(source / 'ign-provinces-full.json')
    args.output.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
