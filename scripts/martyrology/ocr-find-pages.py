"""在 PDF 的（质量较差的）文字层里，按关键词找页码，并把指定页渲染成图片。
用法：python -I ocr-find-pages.py <pdf> <outdir> <关键词>[,<关键词>...]
只读 PDF；图片写到 outdir。
"""
import sys
import unicodedata
from pathlib import Path

import fitz  # PyMuPDF

pdf, outdir, keywords = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3].split(',')
outdir.mkdir(parents=True, exist_ok=True)


def fold(s: str) -> str:
    s = unicodedata.normalize('NFD', s)
    return ''.join(c for c in s if not unicodedata.combining(c)).lower().replace('æ', 'ae').replace('œ', 'oe')


doc = fitz.open(pdf)
texts = [fold(page.get_text()) for page in doc]
for kw in keywords:
    hits = [i for i, t in enumerate(texts) if fold(kw) in t]
    print(kw, '->', [h + 1 for h in hits][:8])
    for h in hits[:1]:
        pix = doc[h].get_pixmap(dpi=200)
        out = outdir / f'p{h + 1:04d}.png'
        pix.save(out)
        print('  rendered', out, pix.width, 'x', pix.height)
