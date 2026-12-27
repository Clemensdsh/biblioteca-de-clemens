"""Extract the texts used by /officium-sinicum/ from 《要经汇集》 (横排简体 PDF with a text layer).

Offline script (needs PyMuPDF):  python -I scripts/officium-sinicum/extract-yaojing.py <pdf> <out.json>

The PDF typesets headings in 黑体 / 华文中宋, rubrics in 楷体 and text in 宋体; other fonts
(Microsoft YaHei, Times, PMingLiU) only fill in punctuation and rare glyphs and take the style
of the span next to them. A line that reaches the right margin wraps into the next line.
"""
import json
import sys

import fitz

WRAP_X = 338.0  # a line whose right edge reaches this continues on the next line


def font_style(name):
    try:
        name = name.encode('latin-1').decode('utf-8')
    except (UnicodeDecodeError, UnicodeEncodeError):
        pass
    if '中宋' in name:
        return 'H'
    if '黑体' in name or 'Bold' in name:
        return 'h'
    if '楷体' in name:
        return 'r'
    if '宋体' in name:
        return 't'
    return None


def line_runs(spans):
    styles = [font_style(s['font']) for s in spans]
    # fallback fonts take the style of the previous styled span, else the next one
    last = None
    for i, st in enumerate(styles):
        if st is None:
            styles[i] = last
        else:
            last = st
    nxt = None
    for i in range(len(styles) - 1, -1, -1):
        if styles[i] is None:
            styles[i] = nxt
        else:
            nxt = styles[i]
    runs = []
    for st, s in zip(styles, spans):
        st = st or 't'
        if st == 't' and s['size'] < 11.5:
            st = 'r'  # rubrics are also set in smaller 宋体
        if runs and runs[-1][0] == st:
            runs[-1][1] += s['text']
        else:
            runs.append([st, s['text']])
    return runs


def page_lines(page):
    out = []
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            spans = [s for s in l['spans'] if s['text']]
            text = ''.join(s['text'] for s in spans)
            if not text.strip():
                continue
            if all(s['size'] < 10 for s in spans) and text.strip().isdigit():
                continue  # page number
            out.append({'runs': line_runs(spans), 'x0': l['bbox'][0], 'x1': l['bbox'][2], 'text': text})
    return out


def kind_of(runs):
    styles = {st for st, t in runs if t.strip()}
    if styles == {'H'}:
        return 'h1'
    first = next((st for st, t in runs if t.strip()), 't')
    if first == 'h':
        return 'h2'
    if styles == {'r'}:
        return 'rubric'
    return 'p'


def clean_runs(runs, strip_lead):
    out = []
    for st, t in runs:
        t = t.replace('　', ' ')
        if out and out[-1][0] == st:
            out[-1][1] += t
        else:
            out.append([st, t])
    if strip_lead and out:
        out[0][1] = out[0][1].lstrip()
    if out:
        out[-1][1] = out[-1][1].rstrip()
    return [[st, t] for st, t in out if t]


def extract(doc, first, last):
    items = []
    cur = None
    wrapped = False
    for pno in range(first, last + 1):
        for line in page_lines(doc[pno - 1]):
            runs = line['runs']
            kind = kind_of(runs)
            stripped = line['text'].lstrip(' 　\xa0')
            lead = len(line['text']) - len(stripped)
            continues = wrapped and cur is not None and lead < 2 and line['x0'] < 70 and (
                (kind == 'h2' and cur['k'] == 'h2')
                or (kind in ('p', 'rubric') and cur['k'] in ('p', 'rubric') and not stripped.startswith(('启：', '应：', '【')))
            )
            if continues:
                # continuation keeps the paragraph's kind; append runs
                for st, t in runs:
                    if cur['runs'] and cur['runs'][-1][0] == st:
                        cur['runs'][-1][1] += t
                    else:
                        cur['runs'].append([st, t])
            else:
                cur = {'k': kind, 'runs': runs, 'pdf': pno}
                if kind == 'p' and lead >= 2:
                    cur['ind'] = 1
                items.append(cur)
            # strip trailing spaces inside wrapped joins
            if cur['runs']:
                cur['runs'][-1][1] = cur['runs'][-1][1].rstrip(' ')
            wrapped = line['x1'] >= WRAP_X
    for it in items:
        it['runs'] = clean_runs(it['runs'], True)
    return [it for it in items if it['runs']]


import re

# a new paragraph starts here even when the previous line reached the margin
# (the PDF sets several short items on lines that happen to end at the margin)
SPLIT_BEFORE = re.compile(r'(?<=。)\s*(?=(?:启[：\s]|请众同祷|献\s|求\s|[一二三四五六七八九十]、))|(?<=亚孟。)\s*(?=\S)')

# conversion slips in the source PDF (simplified edition), corrected here and listed in the data
CORRECTIONS = [('雅各布布伯', '雅各伯')]


def split_item(item):
    text = ''.join(t for _, t in item['runs'])
    cuts = sorted({m.end() for m in SPLIT_BEFORE.finditer(text)} - {0, len(text)})
    if not cuts:
        return [item]
    # map character offsets back onto the runs
    pieces, bounds = [], [0] + cuts + [len(text)]
    for a, b in zip(bounds, bounds[1:]):
        runs, pos = [], 0
        for st, t in item['runs']:
            lo, hi = max(a, pos), min(b, pos + len(t))
            if lo < hi:
                runs.append([st, t[lo - pos:hi - pos]])
            pos += len(t)
        runs = clean_runs(runs, True)
        if not runs:
            continue
        styles = {st for st, t in runs if t.strip()}
        kind = 'rubric' if styles == {'r'} else 'p'
        piece = {'k': kind, 'runs': runs, 'pdf': item['pdf']}
        pieces.append(piece)
    return pieces


def tidy(items):
    out = []
    for it in items:
        for st_t in it['runs']:
            for bad, good in CORRECTIONS:
                st_t[1] = st_t[1].replace(bad, good)
        text = ''.join(t for _, t in it['runs'])
        # an indented short line without punctuation is a heading set in 宋体
        if it['k'] == 'p' and it.get('ind') and len(text) <= 14 and not re.search(r'[、。，；：！？]', text):
            it = {'k': 'h2', 'runs': it['runs'], 'pdf': it['pdf']}
        if it['k'] in ('p', 'rubric') and not it.get('ind'):
            out.extend(split_item(it))
        else:
            out.append(it)
    return out


def text_of(item):
    return ''.join(t for _, t in item['runs']).strip()


def slice_by_heading(items, start, stop=None, kinds=('h1', 'h2')):
    """items from the first heading starting with `start` up to (not incl.) the next heading starting with `stop`"""
    i = next(n for n, it in enumerate(items) if it['k'] in kinds and text_of(it).startswith(start))
    j = len(items)
    if stop is not None:
        j = next((n for n in range(i + 1, len(items)) if items[n]['k'] in kinds and text_of(items[n]).startswith(stop)), len(items))
    return items[i:j]


def split_h1(items):
    groups = []
    for it in items:
        if it['k'] == 'h1':
            groups.append({'title': text_of(it), 'items': []})
        elif groups:
            groups[-1]['items'].append(it)
    return groups


def body_after(items, title):
    """the text items under the first heading `title`"""
    i = next(n for n, it in enumerate(items) if it['k'] == 'h2' and text_of(it) == title)
    out = []
    for it in items[i + 1:]:
        if it['k'] in ('h1', 'h2'):
            break
        out.append(it)
    return out


# A heading line that only lists prayers to say (the book prints their text elsewhere): the prayers in it.
# 领圣灰经 = 圣灰经 (《15圣教日课》“领圣灰诵”即此文，其后注“念天主经圣母经信经各一遍”).
LISTS = {
    '天主经圣母经圣三光荣颂': ['天主经', '圣母经', '圣三光荣颂'],
    '领圣灰经天主经圣母经信经': ['圣灰经', '天主经', '圣母经', '信经'],
}


def fill_empty(items, sources):
    """A heading the book prints without its text (the text is printed elsewhere in the book):
    supply the text, marked `sup` so the page can say where it comes from."""
    out = []
    for n, it in enumerate(items):
        out.append(it)
        nxt = items[n + 1] if n + 1 < len(items) else None
        if it['k'] != 'h2' or not (nxt is None or nxt['k'] in ('h1', 'h2')):
            continue
        title = text_of(it)
        name = ''.join(t for st, t in it['runs'] if st != 'r').replace(' ', '').replace('　', '')
        if title in sources:
            for s in sources[title]:
                out.append({**s, 'runs': [list(r) for r in s['runs']], 'sup': 1})
        elif name in LISTS:
            # keep the book's line as a rubric, then each prayer under its own heading
            it['k'] = 'rubric'
            for prayer in LISTS[name]:
                out.append({'k': 'h2', 'runs': [['h', prayer]], 'pdf': it['pdf'], 'sup': 1})
                for s in sources[prayer]:
                    out.append({**s, 'runs': [list(r) for r in s['runs']], 'sup': 1})
    return out


def main():
    pdf, out_path = sys.argv[1], sys.argv[2]
    doc = fitz.open(pdf)
    common = tidy(extract(doc, 6, 12))
    morning = tidy(extract(doc, 14, 22))
    sources = {title: body_after(morning, title) for title in ('天主十诫', '天主经', '圣母经', '信经')}
    sources['圣三光荣颂'] = body_after(common, '圣三光荣颂')
    sources['圣灰经'] = [it for it in slice_by_heading(common, '圣灰经', '圣枝经') if it['k'] != 'h2']
    evening = fill_empty(tidy(extract(doc, 23, 33)), sources)
    weekly = fill_empty(tidy(extract(doc, 68, 108)), sources)
    rosary = tidy(extract(doc, 112, 123))
    via = tidy(extract(doc, 125, 158))

    data = {
        'source': '《要经汇集》（横排简体本）',
        'angelus': slice_by_heading(common, '三钟经', '圣母喜乐经'),
        'reginaCaeli': slice_by_heading(common, '圣母喜乐经', '又圣母经'),
        'ashes': slice_by_heading(common, '圣灰经', '圣枝经'),
        'palms': slice_by_heading(common, '圣枝经', '饭前祝文'),
        'morning': morning,
        'evening': evening,
        'weekly': split_h1(weekly),
        'rosary': split_h1(rosary),
        'via': via,
    }
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
