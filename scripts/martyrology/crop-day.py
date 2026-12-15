"""把 PDF 某页里某一天（"Die 6 februarii"）开头的区域裁成一张图，供人工对照。
用法：python -I crop-day.py <pdf> <PDF页码> <标题如 "Die 6 februarii"> <输出.png> [dpi] [高度pt]
在页面文字层里找标题；找不到时输出整页。只读 PDF。
"""
import sys
import unicodedata
from pathlib import Path

import fitz

pdf, page_no, heading, out = sys.argv[1], int(sys.argv[2]), sys.argv[3], Path(sys.argv[4])
dpi = int(sys.argv[5]) if len(sys.argv) > 5 else 110
height = float(sys.argv[6]) if len(sys.argv) > 6 else 300

page = fitz.open(pdf)[page_no - 1]
rect = page.rect
hits = page.search_for(heading)
if hits:
    y0 = max(hits[0].y0 - 8, 0)
    clip = fitz.Rect(rect.x0, y0, rect.x1, min(y0 + height, rect.y1))
else:
    clip = rect
    print('没找到标题，输出整页', file=sys.stderr)
page.get_pixmap(dpi=dpi, clip=clip).save(out)
print(out)
