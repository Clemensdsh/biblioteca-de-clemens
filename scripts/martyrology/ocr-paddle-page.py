"""用 PaddleOCR（拉丁文识别模型）识别页图，按阅读顺序输出文字行（UTF-8 文本文件）。
用法：python -I ocr-paddle-page.py <outfile.txt> <image.png> [<image.png> ...]
每个输入图片的结果以 "=== <文件名>" 分隔；每行前面带最低置信度："0.97 | 文字"。
"""
import sys
from pathlib import Path

from paddleocr import PaddleOCR

out = Path(sys.argv[1])
images = sys.argv[2:]
ocr = PaddleOCR(
    text_detection_model_name='PP-OCRv5_server_det',
    text_recognition_model_name='latin_PP-OCRv5_mobile_rec',
    use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False,
)


def lines_of(result):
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


with out.open('w', encoding='utf-8') as f:
    for image in images:
        f.write(f'=== {Path(image).name}\n')
        for result in ocr.predict(image):
            for score, text in lines_of(result):
                f.write(f'{score:.2f} | {text}\n')
