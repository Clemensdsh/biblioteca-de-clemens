# 用法：python -I rml-render.py <卷1-4> <PDF页0基> <输出.png> [缩放=1.4]   把 PDF 页渲染成 PNG 供目读
import sys
from pathlib import Path
import fitz
R = Path(__file__).resolve().parent / 'out' / 'rml1977'
d = fitz.open(R / f'vol{sys.argv[1]}.pdf')
z = float(sys.argv[4]) if len(sys.argv) > 4 else 1.4
d[int(sys.argv[2])].get_pixmap(matrix=fitz.Matrix(z, z)).save(sys.argv[3])
