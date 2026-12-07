# 读 4 个 PDF 的文字层，为每个 PDF 页（0 基）找页眉/页脚里的印刷页码，写 out/rml1977/pagemap.json：
#   { "vol1": [ [pdf页, 印刷页或null], ... ], ... }
# 只用文字层里的孤立数字（页眉页脚），不做 OCR。用法：python -I scripts/missale/rml-pagemap.py
import json, re, sys
from pathlib import Path
import fitz

sys.stdout.reconfigure(encoding='utf-8')
base = Path(__file__).resolve().parent / 'out' / 'rml1977'
num = re.compile(r'^\d{1,4}$')
out = {}
for n in (1, 2, 3, 4):
    doc = fitz.open(base / f'vol{n}.pdf')
    rows = []
    for i, p in enumerate(doc):
        lines = [l.strip() for l in p.get_text().split('\n') if l.strip()]
        cand = [l for l in lines[:3] + lines[-3:] if num.match(l)]
        rows.append([i, int(cand[0]) if len(cand) == 1 else (int(cand[0]) if cand and len(set(cand)) == 1 else None)])
    out[f'vol{n}'] = rows
    got = [r for r in rows if r[1] is not None]
    print(f'vol{n}: {len(rows)} 页，识别出页码 {len(got)}；前 5：{got[:5]}；末 5：{got[-5:]}')
(base / 'pagemap.json').write_text(json.dumps(out), encoding='utf-8')
