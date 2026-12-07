# 把 scripts/missale/out/taiwan/pdf/*.pdf 的文字层导出为 out/taiwan/text/<id>.txt（UTF-8，页间空行）。
# 用法：python -I scripts/missale/pdf-text-dump.py
import sys
from pathlib import Path

import fitz

base = Path(__file__).resolve().parent / 'out' / 'taiwan'
dst = base / 'text'
dst.mkdir(parents=True, exist_ok=True)
n = 0
for pdf in sorted((base / 'pdf').glob('*.pdf')):
    out = dst / (pdf.stem + '.txt')
    if out.exists() and out.stat().st_mtime >= pdf.stat().st_mtime:
        continue
    try:
        doc = fitz.open(pdf)
        out.write_text('\n'.join(p.get_text() for p in doc), encoding='utf-8')
        n += 1
    except Exception as e:  # noqa: BLE001
        print('失败', pdf.name, e, file=sys.stderr)
print('导出', n)
