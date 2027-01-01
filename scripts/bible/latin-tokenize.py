# 用 LatinCy 给克肋孟武加大分词、标词元与词形，输出按章的逐词 JSON。
# 环境：Q:\Web-biblioteca\_sources\latin-env（uv，Python 3.12，spaCy + la_core_web_md）
# 用法（在仓库根目录）：
#   <latin-env>\Scripts\python.exe -X utf8 -I scripts/bible/latin-tokenize.py <卷id> <起章> <止章> [输出根目录]
# 输出：<out>/<卷id>/<章>.json   {"verses":[{"v":1,"lines":[[{"t":"Et","l":"et","p":"CCONJ","m":"","sp":true}, ...], ...]}]}
#   t 原文表面形（按字符偏移从克肋孟原文里切出，保留 J/V/ë 等原拼写；LatinCy 内部把 j→i、v→u，长度不变）
#   l 词元（LatinCy 的写法，u/v 不分，如 uirgo）  p 词性(UPOS)  m 词形（"Case=Nom|Number=Sing" 的精简串，空则省略）
#   sp 该词后面有空格；诗体换行在 lines 里分成多行
# 另写 <out>/lemmas-<卷id>.json：每个词元的出现次数与首个用例，供生成中文释义用。
import json
import sys
from collections import OrderedDict
from pathlib import Path

import os

import spacy

book, c0, c1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
out = Path(sys.argv[4] if len(sys.argv) > 4 else "public/data/biblia/interlinear/la")
src = json.loads(Path(f"public/data/biblia/vulgata/{book}.json").read_text(encoding="utf-8"))
MODEL = os.environ.get("LATIN_MODEL", "la_core_web_md")
# 可选：OLD_DIR 指向另一套逐词数据（如 md 模型的旧数据）；两套标注不一致的词加 u:1，页面据此提示“标注把握较低”
OLD_DIR = os.environ.get("OLD_DIR")
nlp = spacy.load(MODEL)
CMP = ("Case", "Gender", "Number", "Person", "Tense", "Mood", "Voice", "VerbForm")


def fmap(m):
    return dict(kv.split("=") for kv in m.split("|")) if m else {}


def differs(a, b):
    """两套标注在词性、词元或关键词形特征上是否不一致"""
    if a["p"] != b["p"] or a["l"] != b["l"]:
        return True
    fa, fb = fmap(a.get("m")), fmap(b.get("m"))
    return any(fa.get(k) != fb.get(k) for k in CMP)
KEEP = ("Case", "Gender", "Number", "Person", "Tense", "Mood", "Voice", "VerbForm", "Degree", "Aspect", "PronType", "Poss")
lemmas = OrderedDict()

LIG = {"æ": "ae", "Æ": "Ae", "œ": "oe", "Œ": "Oe"}


def normalize(s):
    """æ/œ 展开成 ae/oe 交给模型（否则词元会变成 pnitentia 之类），并记下每个新字符对应原文的位置。"""
    out, idx = [], []
    for i, ch in enumerate(s):
        for x in LIG.get(ch, ch):
            out.append(x)
            idx.append(i)
    return "".join(out), idx


def morph(tok):
    d = tok.morph.to_dict()
    return "|".join(f"{k}={d[k]}" for k in KEEP if k in d)

for c in range(c0, c1 + 1):
    verses = []
    old = None
    if OLD_DIR and (Path(OLD_DIR) / book / f"{c}.json").exists():
        old = {v["v"]: v["lines"] for v in json.loads((Path(OLD_DIR) / book / f"{c}.json").read_text(encoding="utf-8"))["verses"]}
    for vi, text in enumerate(src["chapters"][c - 1], 1):
        lines = []
        for li, line in enumerate(text.split("\n")):
            norm, omap = normalize(line)
            doc = nlp(norm)
            toks = []
            for t in doc:
                o = line[omap[t.idx]:omap[t.idx + len(t.text) - 1] + 1]
                item = {"t": o, "l": t.lemma_, "p": t.pos_}
                m = morph(t)
                if m:
                    item["m"] = m
                if t.whitespace_:
                    item["sp"] = True
                toks.append(item)
                if t.pos_ not in ("PUNCT", "SPACE", "X") and t.lemma_:
                    e = lemmas.setdefault(t.lemma_, {"n": 0, "pos": {}, "ex": f"{c}:{vi} {line}"})
                    e["n"] += 1
                    e["pos"][t.pos_] = e["pos"].get(t.pos_, 0) + 1
            if old and vi in old and li < len(old[vi]):
                # 按“表面形＋第几次出现”对位，不一致的标 u
                seen = {}
                for o in old[vi][li]:
                    seen.setdefault(o["t"], []).append(o)
                used = {}
                for tk in toks:
                    cand = seen.get(tk["t"], [])
                    k = used.get(tk["t"], 0)
                    used[tk["t"]] = k + 1
                    if k < len(cand) and tk["p"] not in ("PUNCT", "SPACE") and differs(tk, cand[k]):
                        tk["u"] = 1
            lines.append(toks)
        verses.append({"v": vi, "lines": lines})
    d = out / book
    d.mkdir(parents=True, exist_ok=True)
    (d / f"{c}.json").write_text(json.dumps({"verses": verses}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("chapter", c, len(verses), "verses", flush=True)
(out / f"lemmas-{book}.json").write_text(json.dumps(lemmas, ensure_ascii=False, indent=0), encoding="utf-8")
print("lemmas", len(lemmas))
