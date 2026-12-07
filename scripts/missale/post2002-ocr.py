# 小 PDF 的 PaddleOCR（latin，GPU）：python -I post2002-ocr.py <pdf> [缩放=4]
# 输出 <pdf>.txt（按行）与 <pdf>.json。先问用户再用本机 4060。
import sys, json
from pathlib import Path
import fitz, numpy as np
sys.stdout.reconfigure(encoding='utf-8')
pdf = Path(sys.argv[1]); z = float(sys.argv[2]) if len(sys.argv) > 2 else 4
from paddleocr import PaddleOCR
ocr = PaddleOCR(lang='la', use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False, device='gpu', text_det_limit_side_len=4096, text_det_limit_type='max', text_det_unclip_ratio=1.8)
doc = fitz.open(pdf); out = []; txt = []
for p in range(len(doc)):
    print('layer chars', p, len(doc[p].get_text()))
    pix = doc[p].get_pixmap(matrix=fitz.Matrix(z, z), colorspace=fitz.csRGB, alpha=False)
    img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.h, pix.w, 3)[:, :, ::-1].copy()
    r = ocr.predict(img)[0]; d = r.json['res'] if 'res' in r.json else r.json
    rows = [dict(x0=int(b[0]), y0=int(b[1]), x1=int(b[2]), y1=int(b[3]), t=t, s=round(float(s), 3)) for t, s, b in zip(d['rec_texts'], d['rec_scores'], d['rec_boxes'])]
    rows.sort(key=lambda q: (q['y0'], q['x0'])); out.append(dict(p=p, w=pix.w, h=pix.h, rows=rows))
    txt.append(f'=== p{p} ==='); txt += [f"{q['t']}   [{q['s']}]" for q in rows]
pdf.with_suffix('.json').write_text(json.dumps(out, ensure_ascii=False), encoding='utf-8')
pdf.with_suffix('.txt').write_text('\n'.join(txt), encoding='utf-8')
print('done', len(doc))
