"""批量重新 OCR 殉道圣人录 PDF 的指定页（PaddleOCR PP-OCRv5 拉丁文识别模型）。可断点续跑。
用法：python -I ocr-paddle-batch.py <pdf> <outdir> <页码范围 79-697 或页码列表 131,164,170> [dpi]
页码从 1 起（PDF 页，不是书页：书页 + 2）。每页写 <outdir>/pNNNN.txt（UTF-8，每行 "最低置信度 | 文字"）。
只读 PDF；已存在的 txt 会跳过。
"""
import sys
import tempfile
import time
from pathlib import Path

import fitz
from paddleocr import PaddleOCR

pdf, outdir = Path(sys.argv[1]), Path(sys.argv[2])
# 第 3 个参数：页码范围 "79-697"，或逗号分隔的页码列表 "131,164,170"；第 4 个参数 dpi（默认 200）
spec = sys.argv[3]
if '-' in spec:
    first, last = (int(n) for n in spec.split('-'))
    page_list = list(range(first, last + 1))
else:
    page_list = [int(n) for n in spec.split(',')]
dpi = int(sys.argv[4]) if len(sys.argv) > 4 else 200
outdir.mkdir(parents=True, exist_ok=True)

ocr = PaddleOCR(
    text_detection_model_name='PP-OCRv5_server_det',
    text_recognition_model_name='latin_PP-OCRv5_mobile_rec',
    use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False,
)


def rows_of(result):
    items = []
    for box, text, score in zip(result['rec_boxes'], result['rec_texts'], result['rec_scores']):
        x1, y1, x2, y2 = (float(v) for v in box)
        items.append({'cy': (y1 + y2) / 2, 'h': y2 - y1, 'x': x1, 'text': text, 'score': float(score)})
    items.sort(key=lambda i: i['cy'])
    rows, current = [], []
    for item in items:
        if current and abs(item['cy'] - current[-1]['cy']) > 0.5 * item['h']:
            rows.append(current)
            current = []
        current.append(item)
    if current:
        rows.append(current)
    for row in rows:
        row.sort(key=lambda i: i['x'])
        yield min(i['score'] for i in row), ' '.join(i['text'] for i in row)


doc = fitz.open(pdf)
started = time.time()
done = 0
with tempfile.TemporaryDirectory() as tmp:
    for number in (n for n in page_list if 1 <= n <= len(doc)):
        target = outdir / f'p{number:04d}.txt'
        if target.exists():
            continue
        image = Path(tmp) / 'page.png'
        doc[number - 1].get_pixmap(dpi=dpi).save(image)
        lines = []
        for result in ocr.predict(str(image)):
            lines.extend(f'{score:.2f} | {text}' for score, text in rows_of(result))
        target.write_text('\n'.join(lines) + '\n', encoding='utf-8')
        done += 1
        if done % 10 == 0:
            print(f'{number} done={done} {time.time() - started:.0f}s', flush=True)
print('finished', done, 'pages', f'{time.time() - started:.0f}s', flush=True)
