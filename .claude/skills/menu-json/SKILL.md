---
name: menu-json
description: Update the weekly cafeteria menu ("menu" array in studkenni/data/calendar.json) from rootbistro.is/matsedill, or from pasted menu text. Use whenever the user asks to update the menu, says "next week's menu", or pastes weekly menu text.
---

# Weekly menu → calendar.json

## Default: fetch from the Róót website

The source of truth is https://rootbistro.is/matsedill. It embeds the menu as
structured data (current week and usually the next), so no parsing of text is
needed. Use the script in this skill's directory:

```sh
python3 .claude/skills/menu-json/fetch_menu.py          # dry run: shows what would change
python3 .claude/skills/menu-json/fetch_menu.py --apply  # writes calendar.json
```

What it does:
- Reads each week's title (e.g. "30. Nóvember - 4. Desember") to get the
  Monday date, and each day's dishes (Icelandic names only, in site order).
- Adds weeks that aren't in calendar.json yet, and overwrites days whose
  dishes changed on the site.
- Drops days before the current week's Monday (the app only shows the
  current and next week).
- Keeps calendar.json's formatting and refuses to write invalid JSON.

Steps:
1. Run the dry run and show the user what will be added, changed and dropped,
   including the dishes for each new day. Days with fewer than 3 or more than
   5 items are flagged with `<--`; mention them but keep them as is.
2. Run with `--apply`.
3. Ask before committing and pushing, as usual.

If the next week isn't on the site yet, say so; it usually appears late in
the week. If the script fails (e.g. "Could not find __NUXT_DATA__" or can't
read a week title), the site has changed: tell the user and fall back to
asking them to paste the menu.

## Fallback: pasted menu text

### Input
Raw Icelandic text for one week. Days are separated by divider lines of dashes
(`--`, `---`, `-----`, any length). Blocks appear in order Monday to Friday.
Each dish is: a name line, then a description line, then optionally an
"Ofnæmisvaldar: ..." line, then optionally a block of nutrition values: lines
containing only a number (e.g. `205`, `9.3`, `15`), usually five in a row,
placed directly before the next dish name. Blank lines may be scattered anywhere.

### Output
One object per day in the "menu" array of studkenni/data/calendar.json:

"menu": [
{
"date": "DD/MM/YYYY",
"cafeteria": "root",
"items": "Dish 1\nDish 2\nDish 3"
}
],

### Rules
- Keep ONLY the dish name lines, in the original order (soup first, as given).
- Drop every description line and every "Ofnæmisvaldar:" line.
- Drop every line that is only a number (integer or decimal, `.` or `,`):
  these are nutrition values, not dishes. They don't count as name or
  description lines, so the next non-numeric line after them is a dish name.
- Keep names verbatim: same wording, punctuation, dashes and any "(V)" tag.
  Do not translate or "fix" Icelandic.
- Trim trailing whitespace and strip invisible characters (soft hyphens U+00AD,
  zero-width spaces, non-breaking spaces) from names.
- Dessert or extra items (e.g. a cake) count as normal items; include them.
- Items are joined with a literal `\n` inside a single JSON string.
- `cafeteria` is always "root".
- Dates are DD/MM/YYYY, Monday to Friday, continuing directly from the previous
  week's Friday. If the start date isn't stated or obvious from the existing
  data file, ask for it rather than guessing.
- Days can have 3-5 items; don't pad or merge.
- Append the new week to menu object in data/calendar.json and delete any old
  weeks that are no longer relevant (e.g. past weeks). The app only shows the
  current week and the next week.

### Checks before answering
- Exactly 5 day blocks (if not, flag it).
- No "Ofnæmisvaldar" text in the output.
- No item is a bare number.
- Dates are consecutive weekdays.
