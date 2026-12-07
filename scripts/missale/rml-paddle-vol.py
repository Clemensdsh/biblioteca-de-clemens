# 整卷 PaddleOCR（latin 模型，GPU）：python -I rml-paddle-vol.py <卷1-4>[,<卷>…] [起页 止页]
# 每页一行 JSONL 追加到 out/paddle/vol<N>.jsonl：{"p": 页(0基), "w": 宽, "h": 高, "rows": [{x0,y0,x1,y1,t,s}...]}，行按 (y0,x0) 排序。
# 可续跑：已有的页跳过。页图不落盘（3 倍缩放，内存里直接识别）。本机 4060 必须先经用户同意才能跑（2026-12-08 用户同意用于“重做全部读经页”）。
import sys, json, time
from pathlib import Path
import fitz
import numpy as np
sys.stdout.reconfigure(encoding='utf-8')
here = Path(__file__).resolve().parent
vols = sys.argv[1].split(',')
out = here / 'out' / 'paddle'; out.mkdir(parents=True, exist_ok=True)
from paddleocr import PaddleOCR
ocr = PaddleOCR(lang='la', use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False, device='gpu')
for vol in vols:
    doc = fitz.open(here / 'out' / 'rml1977' / f'vol{vol}.pdf')
    a = int(sys.argv[2]) if len(sys.argv) > 3 else 0
    b = int(sys.argv[3]) if len(sys.argv) > 3 else len(doc) - 1
    f = out / f'vol{vol}.jsonl'
    done = set()
    if f.exists():
        for line in f.read_text(encoding='utf-8').splitlines():
            try: done.add(json.loads(line)['p'])
            except Exception: pass
    t0 = time.time(); n = 0
    with f.open('a', encoding='utf-8') as fo:
        for p in range(a, b + 1):
            if p in done: continue
            pix = doc[p].get_pixmap(matrix=fitz.Matrix(3, 3), colorspace=fitz.csRGB, alpha=False)
            img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.h, pix.w, 3)[:, :, ::-1].copy()  # RGB→BGR
            try:
                r = ocr.predict(img)[0]
                d = r.json['res'] if 'res' in r.json else r.json
                rows = [dict(x0=int(bx[0]), y0=int(bx[1]), x1=int(bx[2]), y1=int(bx[3]), t=t, s=round(float(s), 3)) for t, s, bx in zip(d['rec_texts'], d['rec_scores'], d['rec_boxes'])]
            except Exception as e:
                rows = []; print('ERR', vol, p, e, flush=True)
            rows.sort(key=lambda z: (z['y0'], z['x0']))
            fo.write(json.dumps(dict(p=p, w=pix.w, h=pix.h, rows=rows), ensure_ascii=False) + '\n'); fo.flush()
            n += 1
            if n % 50 == 0: print(f'vol{vol} p{p} 已 {n} 页 {time.time()-t0:.0f}s', flush=True)
    print(f'vol{vol} 完成 {n} 页 {time.time()-t0:.0f}s', flush=True)
