# 对最终文本里仍标 truncated 的读经块：用 PDF 文字层在【整卷】里找截断处所在页 p（不限块页范围），输出需要补 OCR 的页段（p-1..p+2），
# 写 out/rml1977/chunks-gap5.json（tag v），供 rml-marker.ps1 -CustomChunks chunks-gap5.json -CustomTag v 跑本机 Marker；之后重跑 rml-clean 即由续页定位接上。
import json, re, sys, unicodedata
from pathlib import Path
import fitz
sys.stdout.reconfigure(encoding='utf-8')
here = Path(__file__).resolve().parent
R = here / 'out' / 'rml1977'
blocks = json.loads((here / 'out' / 'parsed' / 'rml-blocks-fixed.json').read_text(encoding='utf-8'))
def norm(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    s = s.replace('æ', 'e').replace('œ', 'e').replace('ae', 'e').replace('oe', 'e')
    return re.sub(r'[^a-z ]+', ' ', s)
docs = {}
def pw(vol, p):
    d = docs.setdefault(vol, {'pdf': fitz.open(R / f'{vol}.pdf'), 'c': {}})
    if p not in d['c']: d['c'][p] = norm(d['pdf'][p].get_text()).split()
    return d['c'][p]
used = set()   # 页面实际用到的（readings/*.json 里 la.truncated 的）块，只补这些
for f in (here.parent.parent / 'public' / 'data' / 'missale' / 'proper' / 'readings').glob('*.json'):
    if f.name in ('index.json', 'report.json', 'ps.json', 'al.json'): continue
    for k, v in json.loads(f.read_text(encoding='utf-8')).items():
        la = v.get('la') or {}
        if la.get('truncated'): used.add((la.get('vol'), la.get('chunk'), la.get('ref')))
out = {}
rows = []
seen = set()
for b in blocks:
    if not b.get('truncated') or b['kind'] not in ('reading', 'gospel'): continue
    if (b['vol'], b['chunk'], b.get('ref')) not in used: continue
    key = (b['book'], b['ref'])
    if key in seen: continue
    seen.add(key)
    vol = b['vol']
    tail = norm(' '.join(b['paras'][-2:])).split()[-6:]
    if len(tail) < 3:
        rows.append((key, '尾词太少')); continue
    n = len(fitz.open(R / f'{vol}.pdf'))
    best = (0, -1)
    for p in range(n):
        w = pw(vol, p)
        if not w: continue
        sc = sum(1 for t in tail if t in w)
        if sc >= 4:
            idx = [w.index(t) for t in tail if t in w]
            span = max(idx) - min(idx)
            if span <= 14 and sc > best[0]: best = (sc, p)
    if best[1] < 0:
        # 回退：用读经开头的词（首段前 8 个词）定位起始页 p0，续页在 p0..p0+2
        head = norm(b['paras'][0]).split()[:8]
        for p in range(n):
            w = pw(vol, p)
            if w and sum(1 for t in head if t in w) >= 6:
                idx = [w.index(t) for t in head if t in w]
                if max(idx) - min(idx) <= 16 and sum(1 for t in head if t in w) > best[0]: best = (sum(1 for t in head if t in w), p)
        if best[1] < 0:
            rows.append((key, '整卷未找到截断处/起始处')); continue
        p0 = best[1]
        out.setdefault(vol, set()).update(range(max(0, p0 - 1), p0 + 4))
        rows.append((key, f'{vol} 起始页 {p0}（回退）')); continue
    p = best[1]
    out.setdefault(vol, set()).update(range(max(0, p - 1), p + 3))
    rows.append((key, f'{vol} 页 {p}'))
for r in rows: print(r)
def fmt(ps):
    ps = sorted(ps); parts = []; a = b = ps[0]
    for p in ps[1:]:
        if p == b + 1: b = p
        else:
            parts.append(f'{a}-{b}' if a != b else str(a)); a = b = p
    parts.append(f'{a}-{b}' if a != b else str(a)); return ','.join(parts)
chunks = {}
for vol, ps in out.items():
    ps = sorted(ps); grp = []; cur = [ps[0]]
    for p in ps[1:]:
        if p == cur[-1] + 1: cur.append(p)
        else:
            grp.append(cur); cur = [p]
    grp.append(cur)
    chunks[vol] = [fmt(g) for g in grp]
(R / 'chunks-gap5.json').write_text(json.dumps(chunks), encoding='utf-8')
print(json.dumps(chunks))
