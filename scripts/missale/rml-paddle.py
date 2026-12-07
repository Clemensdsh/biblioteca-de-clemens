# 用 PaddleOCR（latin 模型，GPU）读 1977 年读经集的若干页：python -I rml-paddle.py <卷1-4> <起PDF页0基> <止(含)> [输出名]
# 输出 out/paddle/<输出名|vol卷-起-止>.json：{ "页": [ {x0,y0,x1,y1,t,s}... ] }，行按（y,x）排序；页图缓存在 out/paddle/img/。
# 本机 4060 必须先经用户同意才能跑。环境变量 PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK=True 可省联网检查。
import sys, json, time
from pathlib import Path
import fitz
sys.stdout.reconfigure(encoding='utf-8')
here = Path(__file__).resolve().parent
vol, a, b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
name = sys.argv[4] if len(sys.argv) > 4 else f'vol{vol}-{a}-{b}'
out = here / 'out' / 'paddle'; (out / 'img').mkdir(parents=True, exist_ok=True)
doc = fitz.open(here / 'out' / 'rml1977' / f'vol{vol}.pdf')
from paddleocr import PaddleOCR
ocr = PaddleOCR(lang='la', use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False, device='gpu')
res_all = {}
t0 = time.time()
for p in range(a, b + 1):
    png = out / 'img' / f'vol{vol}-p{p}.png'
    if not png.exists():
        doc[p].get_pixmap(matrix=fitz.Matrix(3, 3)).save(png)
    r = ocr.predict(str(png))[0]
    d = r.json['res'] if 'res' in r.json else r.json
    rows = [dict(x0=int(bx[0]), y0=int(bx[1]), x1=int(bx[2]), y1=int(bx[3]), t=t, s=round(float(s), 3)) for t, s, bx in zip(d['rec_texts'], d['rec_scores'], d['rec_boxes'])]
    rows.sort(key=lambda z: (z['y0'], z['x0']))
    res_all[str(p)] = rows
    print(p, len(rows), f'{time.time() - t0:.0f}s', flush=True)
(out / f'{name}.json').write_text(json.dumps(res_all, ensure_ascii=False), encoding='utf-8')
print('已写', out / f'{name}.json')
