# 用法：python -I rml-find.py <卷1-4> <词1> [词2 ...]  在 PDF 文字层里找同时含这些词（去重音、小写）的页，打印页号与含首词处前后文
import sys, re, unicodedata
from pathlib import Path
import fitz
sys.stdout.reconfigure(encoding='utf-8')
R = Path(__file__).resolve().parent / 'out' / 'rml1977'
def norm(s):
    s = unicodedata.normalize('NFD', s.lower()); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return s.replace('æ','ae').replace('œ','oe')
vol = sys.argv[1]; words = [norm(w) for w in sys.argv[2:]]
d = fitz.open(R / f'vol{vol}.pdf')
for i, p in enumerate(d):
    t = norm(p.get_text())
    if all(w in t for w in words):
        j = t.find(words[0]); print('PDF页', i, '|', re.sub(r'\s+',' ', t[max(0,j-80):j+160]))
