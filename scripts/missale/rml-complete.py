# 补全“被截断”的拉丁读经（页末截断，后面接的是别的页的开头/祷词）。
# 做法：对每个被截断的块，用 PDF 文字层找到截断处所在的 PDF 页 p（限于该块所在 OCR 块的页范围，取与尾词吻合最好者），
# 再找 p+1 页在哪个 OCR 块、md 的第几行（用 p+1 页文字层开头的词在该块 md 里匹配），写 rml-continuations.json：
#   [{vol, chunk, line, keep, file, from, page}]   keep＝保留前几段；file/from＝续文所在 md（块名 volNx/NNN）与起始行
# parse-rml.mjs 末尾（rml-continue 步骤）按此接上续文直到“Verbum Dómini”。用法：python -I scripts/missale/rml-complete.py
import json, re, sys, unicodedata
from pathlib import Path
import fitz

sys.stdout.reconfigure(encoding='utf-8')
here = Path(__file__).resolve().parent
R = here / 'out' / 'rml1977'
blocks = json.loads((here / 'out' / 'parsed' / 'rml-blocks.json').read_text(encoding='utf-8'))
cuts = {}   # rml-nvcut.mjs 找出的“混入别页文字”截断点：key vol/chunk:line → {pi, at}
try:
    cuts = json.loads((here / 'out' / 'parsed' / 'rml-nvcut.json').read_text(encoding='utf-8'))
except Exception:
    pass
CJ = {'': 'chunks.json', 'x': 'chunks-gap.json', 'y': 'chunks-gap2.json', 'z': 'chunks-gap3.json', 'w': 'chunks-gap4.json', 'v': 'chunks-gap5.json'}

def pages_of(s):
    out = []
    for r in s.split(','):
        a, _, b = r.partition('-')
        out += list(range(int(a), int(b or a) + 1))
    return out

chunk_pages = {}   # (vol, tag, n) -> [pages]
for tag, cj in CJ.items():
    j = json.loads((R / cj).read_text(encoding='utf-8'))
    for v, lst in j.items():
        for n, s in enumerate(lst):
            chunk_pages[(v, tag, n)] = pages_of(s)

def norm(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    s = s.replace('æ', 'e').replace('œ', 'e').replace('ae', 'e').replace('oe', 'e')
    return re.sub(r'[^a-z ]+', ' ', s)

docs = {}
def page_words(vol, p):
    d = docs.get(vol)
    if d is None:
        d = docs[vol] = {'pdf': fitz.open(R / f'{vol}.pdf'), 'cache': {}}
    c = d['cache']
    if p not in c:
        c[p] = norm(d['pdf'][p].get_text()).split()
    return c[p]

PRAY = re.compile(r'^(#|Ant\. ad|Collecta|Super oblata|Post communionem|Psalmus responsorius|Lectio (prima|primae|prior|secunda)|Anno (primo|secundo)|Alleluia|Versus ante)|\bPer (Christum|D[oó]minum)\b\.?\s*$')
def flagged(b):
    paras = b.get('paras') or []
    if not paras: return None
    cut = next((i for i, p in enumerate(paras) if i > 0 and PRAY.search(p.strip())), None)
    last = (paras[cut - 1] if cut else paras[-1]).strip()
    if cut is None and re.search(r'[.»?!:”"’)]\s*$', last): return None
    keep = cut if cut else len(paras)
    return keep

def best_window(words, tail):
    # 在 words 里找尾词（最后 5 个）连续或近连续出现的位置，返回(得分, 尾词之后的下标)
    best = (0, -1)
    T = tail[-5:]
    if len(T) < 3: return best
    for i in range(len(words)):
        if words[i] != T[-1] and words[i] != T[-2]: continue
        win = words[max(0, i - 8): i + 3]
        sc = sum(1 for t in T if t in win)
        if sc > best[0]: best = (sc, i)
    return best

def md_of(vol, tag, n):
    return R / 'marker' / f'{vol}{tag}' / f'{n:03d}' / vol / f'{vol}.md'

# 页 → (tag, n)
page_chunk = {}
for (v, tag, n), pg in chunk_pages.items():
    for k, p in enumerate(pg):
        page_chunk.setdefault((v, p), []).append((tag, n, k))

out, stats = [], {'flagged': 0, 'found_page': 0, 'found_next': 0}
fails = []
for b in blocks:
    if b.get('kind') not in ('reading', 'gospel'): continue
    keep = flagged(b)
    cut = cuts.get("%s/%s:%s" % (b['vol'], b['chunk'], b.get('line')))
    cutChar = None
    if cut:
        keep = cut['pi'] + 1
        cutChar = cut['at']
    if keep is None: continue
    stats['flagged'] += 1
    vol = b['vol']; ch = b['chunk']
    tag = ch[0] if ch[0] in 'vwxyz' else ''
    n = int(ch[1:] if tag else ch)
    pg = chunk_pages.get((vol, tag, n))
    tagk = '%s/%s:%s %s %s' % (vol, ch, b.get('line'), b.get('book'), b.get('ref'))
    if not pg:
        fails.append([tagk, '块页表缺']); continue
    paras = b['paras'][:keep]
    if cutChar is not None and paras:
        paras[-1] = paras[-1][:cutChar]
    tail = norm(' '.join(paras[-3:])).split()   # 取最后 3 段的词（单段太短时也有足够的尾词）
    if len(tail) < 3:
        fails.append([tagk, '尾词太少']); continue
    # 候选页：块页范围内，选尾词得分最高者
    cand = sorted(((best_window(page_words(vol, p), tail)[0], p) for p in pg), reverse=True)
    sc, p = cand[0]
    if sc < 3 and not (sc == 2 and cand[1][0] < 2):
        fails.append([tagk, '块页范围内找不到截断处(最佳得分%d) 尾词:%s' % (sc, ' '.join(tail[-6:]))]); continue
    stats['found_page'] += 1
    if p + 1 >= len(docs[vol]['pdf']): continue
    nxt = page_words(vol, p + 1)
    head = nxt[:40]
    # p+1 页在哪个块、哪一行
    hit = None
    for (t2, n2, k2) in page_chunk.get((vol, p + 1), []):
        f = md_of(vol, t2, n2)
        if not f.exists(): continue
        lines = f.read_text(encoding='utf-8').split('\n')
        if k2 == 0:
            hit = (t2, n2, 1, 9); break
        # 在 md 里找与 p+1 页开头最吻合的行（每行取其词与 head 前 14 词的交集）
        # 用“相邻双词”匹配（页首若干实词的 2-gram 出现在 md 某行及其后两行里），避免 in/et/me 这类常用词造成的误配
        hw = [w for w in head[:24] if len(w) > 2]
        H2 = set(zip(hw, hw[1:]))
        est = int(len(lines) * (k2 / max(1, len(chunk_pages[(vol, t2, n2)]))))
        bestl = (0, 0, 10**9)
        for li, l in enumerate(lines):
            w = norm(l).split()
            if len(w) < 4: continue
            win = [x for x in norm(' '.join(lines[li:li + 3])).split() if len(x) > 2][:30]
            s = len(H2 & set(zip(win, win[1:])))
            if s > bestl[0] or (s == bestl[0] and s > 0 and abs(li - est) < bestl[2]): bestl = (s, li + 1, abs(li - est))
        if bestl[0] >= 2:
            hit = (t2, n2, bestl[1], bestl[0]); break
    if not hit:
        fails.append([tagk, '续页 p+1=%d 未在任何块里定位(p=%d)' % (p + 1, p)])
        continue
    stats['found_next'] += 1
    out.append({'vol': vol, 'chunk': ch, 'line': b.get('line'), 'keep': keep, 'cutChar': cutChar, 'file': f'{vol}{hit[0]}/{hit[1]:03d}', 'from': hit[2], 'page': p, 'score': hit[3], 'ref': b.get('ref')})
(here / 'rml-continuations.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
(here / 'out' / 'parsed' / 'rml-continuations-fail.json').write_text(json.dumps(fails, ensure_ascii=False, indent=1), encoding='utf-8')
print(stats, len(out), '失败', len(fails))
