# 在《Missale Romanum cum lectionibus》1977（archive.org MissaleRomanumCumLectionibus1977Vol34，4 卷）里找出含读经的页（及其下一页），
# 写 scripts/missale/out/rml1977/chunks.json：{ "vol1": ["19-24,29-34", ...] }，每块至多 25 页（0 基，供 Marker --page_range）。
# 文字层错字多，只用来判页类型，不用作正文。用法：python -I scripts/missale/rml-pages.py
import json, re
from pathlib import Path
import fitz

base = Path(__file__).resolve().parent / 'out' / 'rml1977'
pat = re.compile(r'^\s*(L[ec]ctio\b|Lectio libri|Evangelium secundum|Evangelium sec|Psalmus responsorius|Responsorium)', re.M)
out = {}
extra = {}
title = re.compile(r'^\s*(DOMINICA|Dominica|HEBDOMADA|Feria|FERIA|Sabbato|SABBATO|Die \d+|IN |TEMPUS|S\. |Ss\. |SS\.|Missa|Ad Missam|COMMUNE|Commune)', re.M)
for n in (1, 2, 3, 4):
    doc = fitz.open(base / f'vol{n}.pdf')
    pages = sorted({q for i, p in enumerate(doc) if pat.search(p.get_text()) for q in (i, i + 1) if q < len(doc)})
    # 补页：读经页的前两页若含日期/节日标题（标题常在上一页的祷词之前），另作 chunks-extra.json 第二遍处理
    xs = sorted({q for i, p in enumerate(doc) if pat.search(p.get_text()) for q in (i - 1, i - 2) if q >= 0 and q not in pages and title.search(doc[q].get_text())})
    chunks, cur = [], []
    for p in pages:
        cur.append(p)
        if len(cur) == 25:
            chunks.append(cur); cur = []
    if cur: chunks.append(cur)
    def fmt(c):
        parts, a, b = [], c[0], c[0]
        for p in c[1:]:
            if p == b + 1: b = p
            else: parts.append(f'{a}-{b}' if a != b else str(a)); a = b = p
        parts.append(f'{a}-{b}' if a != b else str(a))
        return ','.join(parts)
    out[f'vol{n}'] = [fmt(c) for c in chunks]
    xc = [xs[k:k + 25] for k in range(0, len(xs), 25)]
    extra[f'vol{n}'] = [fmt(c) for c in xc]
    print(n, len(pages), len(chunks), '补页', len(xs))
(base / 'chunks.json').write_text(json.dumps(out), encoding='utf-8')
(base / 'chunks-extra.json').write_text(json.dumps(extra), encoding='utf-8')
