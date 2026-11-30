#!/usr/bin/env python3
"""Fetch the weekly menu from rootbistro.is/matsedill into studkenni/data/calendar.json.

The page is a Nuxt site that embeds its data as a flattened JSON payload
(<script id="__NUXT_DATA__">). We unflatten it and read data.menu:
a list of weeks, each with a title like "30. Nóvember - 4. Desember" and
days (MON..FRI) whose items have name.is.

Usage:
  fetch_menu.py            # dry run: print what would change
  fetch_menu.py --apply    # write calendar.json
"""
import datetime as dt
import json
import re
import sys
import urllib.request
from pathlib import Path

URL = 'https://rootbistro.is/matsedill'
CALENDAR = Path(__file__).resolve().parents[3] / 'studkenni' / 'data' / 'calendar.json'
CAFETERIA = 'root'
WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI']
MONTHS = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí',
          'ágúst', 'september', 'október', 'nóvember', 'desember']
INVISIBLE = re.compile('[­​‌‍﻿]')


def fetch_payload():
    req = urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0'})
    html = urllib.request.urlopen(req, timeout=30).read().decode('utf-8')
    m = re.search(r'<script[^>]*id="__NUXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        sys.exit('Could not find __NUXT_DATA__ on the page; the site may have changed.')
    return json.loads(m.group(1))


def unflatten(d):
    """Nuxt's devalue format: values reference other entries by index."""
    wrappers = {'Reactive', 'ShallowReactive', 'Ref', 'ShallowRef'}

    def rev(i):
        if not isinstance(i, int) or i < 0:
            return None
        v = d[i]
        if isinstance(v, list):
            if v and isinstance(v[0], str):
                if v[0] in wrappers:
                    return rev(v[1])
                if v[0] in ('EmptyRef', 'EmptyShallowRef'):
                    return None
                if v[0] == 'Date':
                    return v[1]
                if v[0] == 'Set':
                    return [rev(x) for x in v[1:]]
                if v[0] == 'Map':
                    return {str(rev(v[k])): rev(v[k + 1]) for k in range(1, len(v), 2)}
            return [rev(x) for x in v]
        if isinstance(v, dict):
            return {k: rev(x) for k, x in v.items()}
        return v

    return rev(0)


def week_monday(title, today):
    """'30. Nóvember - 4. Desember' or '23.-27. Nóvember' -> date of the first day."""
    t = title.lower()
    m = re.match(r'\s*(\d{1,2})\.\s*([a-záðéíóúýþæö]+)?\s*[-–]\s*(\d{1,2})\.\s*([a-záðéíóúýþæö]+)', t)
    if not m:
        sys.exit(f'Could not read the dates in week title {title!r}')
    first_day, first_month, _, last_month = m.groups()
    month = MONTHS.index(first_month or last_month) + 1
    year = today.year
    # A January week seen in December belongs to next year, and vice versa
    if month == 1 and today.month == 12:
        year += 1
    elif month == 12 and today.month == 1:
        year -= 1
    monday = dt.date(year, month, int(first_day))
    if monday.weekday() != 0:
        sys.exit(f'Week {title!r} starts on {monday}, which is not a Monday')
    return monday


def clean(name):
    return INVISIBLE.sub('', name).replace(' ', ' ').strip()


def site_menu(today):
    root = unflatten(fetch_payload())
    weeks = (root.get('data') or {}).get('menu') or []
    entries = {}
    for week in weeks:
        monday = week_monday(week['title'], today)
        for day in week['days']:
            if day['weekday'] not in WEEKDAYS:
                continue
            date = monday + dt.timedelta(days=WEEKDAYS.index(day['weekday']))
            names = [clean(it['name']['is']) for it in day['items'] if it.get('name', {}).get('is')]
            if names:
                entries[date] = names
    return entries


def parse_date(s):
    d, m, y = map(int, s.split('/'))
    return dt.date(y, m, d)


def menu_block(menu):
    """Same formatting as the rest of calendar.json."""
    objs = []
    for m in menu:
        fields = ',\n'.join(f'      {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in m.items())
        objs.append('    {\n' + fields + '\n    }')
    return '  "menu": [\n' + ',\n'.join(objs) + '\n  ],'


def main():
    apply = '--apply' in sys.argv
    today = dt.date.today()
    this_monday = today - dt.timedelta(days=today.weekday())

    site = site_menu(today)
    text = CALENDAR.read_text(encoding='utf-8')
    current = {parse_date(m['date']): m for m in json.loads(text)['menu']}

    merged = {d: m for d, m in current.items() if d >= this_monday}
    dropped = sorted(d for d in current if d < this_monday)
    added, changed = [], []
    for date, names in site.items():
        if date < this_monday:
            continue
        items = '\n'.join(names)
        old = merged.get(date)
        if old is None:
            added.append(date)
        elif old['items'] != items:
            changed.append(date)
        merged[date] = {'date': date.strftime('%d/%m/%Y'), 'cafeteria': CAFETERIA, 'items': items}

    for label, dates in (('added', added), ('changed', changed), ('dropped (past)', dropped)):
        print(f'{label}: {", ".join(d.strftime("%d/%m") for d in sorted(dates)) or "-"}')
    for date in sorted(added + changed):
        names = merged[date]['items'].split('\n')
        flag = '' if 3 <= len(names) <= 5 else f'  <-- {len(names)} items'
        print(f'\n{date.strftime("%a %d/%m/%Y")}{flag}')
        for n in names:
            print(f'  - {n}')

    if not apply:
        print('\n(dry run; pass --apply to write calendar.json)')
        return
    menu = [merged[d] for d in sorted(merged)]
    m = re.search(r'  "menu": \[\n.*?\n  \],', text, re.S)
    new_text = text[:m.start()] + menu_block(menu) + text[m.end():]
    json.loads(new_text)  # never write invalid JSON
    CALENDAR.write_text(new_text, encoding='utf-8')
    print(f'\nWrote {CALENDAR}')


if __name__ == '__main__':
    main()
