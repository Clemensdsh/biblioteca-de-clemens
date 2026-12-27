"""瞻礼单（/dies/）叙利亚文字体子集：只保留加色丁、东叙利亚传统两行实际用到的叙利亚字母。

源字体：resources/fonts/NotoSansSyriacEastern-Regular.ttf（Noto Sans Syriac Eastern，SIL OFL 1.1，
https://github.com/notofonts/syriac ；许可证 resources/fonts/OFL-NotoSansSyriac.txt）。
输出：public/fonts/syriac/noto-sans-syriac-eastern-dies.woff 与 features/dies/syriacFontChars.json（子集里有哪些字，
测试 features/dies/syriacFont.test.ts 用它检查：源码里新加的叙利亚字母必须在子集里，否则要重跑本脚本）。

用法（离线脚本，需要 fontTools）：python -I scripts/dies/build-syriac-font.py
"""
import io
import json
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SOURCES = ['features/dies/chaldean.ts', 'features/dies/eastSyriac.ts', 'features/dies/eastSyriacData.ts']
FONT = os.path.join(ROOT, 'resources/fonts/NotoSansSyriacEastern-Regular.ttf')
OUT = os.path.join(ROOT, 'public/fonts/syriac/noto-sans-syriac-eastern-dies.woff')
CHARS = os.path.join(ROOT, 'features/dies/syriacFontChars.json')


def syriac(c: str) -> bool:
    return '܀' <= c <= 'ݏ'


chars = set()
for path in SOURCES:
    chars |= {c for c in io.open(os.path.join(ROOT, path), encoding='utf-8').read() if syriac(c)}

font = TTFont(FONT)
cmap = font.getBestCmap()
missing = sorted(c for c in chars if ord(c) not in cmap)
if missing:
    sys.exit(f'font lacks: {[hex(ord(c)) for c in missing]}')

options = subset.Options()
options.flavor = 'woff'
options.layout_features = ['*']
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=sorted(ord(c) for c in chars))
subsetter.subset(font)
font.flavor = 'woff'
os.makedirs(os.path.dirname(OUT), exist_ok=True)
font.save(OUT)

with io.open(CHARS, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(sorted(f'{ord(c):04X}' for c in chars), f)
    f.write('\n')
print(f'{len(chars)} chars, {os.path.getsize(OUT)} bytes -> {os.path.relpath(OUT, ROOT)}')
