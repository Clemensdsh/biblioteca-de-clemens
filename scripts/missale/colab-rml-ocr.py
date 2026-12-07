# 在 Colab 上运行（本地用 colab exec -s rml-ocr -f colab-rml-ocr.py 前台执行，让内核一直处于“忙”，避免 Colab 因闲置回收会话——
# 2026-12-02 第一次把它作为 VM 后台进程跑，内核空闲，会话约 1.5 小时后被服务器端结束）：对《Missale Romanum cum lectionibus》1977 的含读经页分块 OCR，
# 等价于本地的 rml-marker.ps1：同一份 chunks.json、同样的 marker_single 参数、同样的输出目录结构，可续跑（已有 .md 的块跳过）。
# 环境（在 VM 里布置好）：pip marker-pdf==2.0.0 surya-ocr==0.22.1；/content/llcpp/bin/llama-server（conda-forge llama.cpp 10751，CUDA 12.9）；
#   /content/hf-cache 里的 datalab-to/surya-ocr-2-gguf；/content/rml/{chunks.json,volN.pdf}。
# 参数（环境变量，由 colab exec --env 传入）：RML_VOLS=3,4  RML_SKIP=3:0,3:1（本地已有的块，跳过）  RML_OUT=/content/out
# 副产物：/content/ocr.log（进度日志，本地同步脚本下载它判断是否完成）、/content/out.tgz（每完成一块更新一次：全部 md + meta.json，同步脚本下载它）。
# 注意：内核忙时 colab exec 不能再发命令（会排队），所以本地同步只用 colab download（文件接口）。
import glob
import json
import os
import subprocess
import sys
import time

VOLS = [int(v) for v in os.environ.get("RML_VOLS", "3,4").split(",")]
CHUNKS = os.environ.get("RML_CHUNKS", "chunks.json")  # 补页轮用 chunks-gap.json
TAG = os.environ.get("RML_TAG", "")  # 补页轮输出到 vol<N>x/，与第一轮的 vol<N>/ 分开
SKIP = set(s for s in os.environ.get("RML_SKIP", "").split(",") if s)
ONLY = os.environ.get("RML_ONLY")
OUT = os.environ.get("RML_OUT", "/content/out")
BASE = "/content/rml"
LOG = "/content/ocr.log"


def say(msg):
    line = f"{time.strftime('%H:%M:%S')} {msg}"
    print(line, flush=True)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(line + "\n")


env = dict(os.environ)
for k in ("RML_VOLS", "RML_SKIP", "RML_ONLY", "RML_OUT", "RML_CHUNKS", "RML_TAG"):
    env.pop(k, None)
env["SURYA_INFERENCE_BACKEND"] = "llamacpp"
env["SURYA_INFERENCE_PARALLEL"] = "1"
env["HF_HOME"] = "/content/hf-cache"
env["MODEL_CACHE_DIR"] = "/content/model-cache"
env["TORCH_DEVICE"] = "cuda"
env["LLAMA_CPP_NGL"] = "99"
env["LLAMA_CPP_EXTRA_ARGS"] = "--main-gpu 0"
# llama.cpp：conda-forge 的 CUDA 12.9 预编译版（micromamba create -p /content/llcpp -c conda-forge "llama.cpp=10751=cuda129*"）；
# 自己编译 CUDA 版在 2 核 VM 上要两小时以上，不可取。
env["PATH"] = "/content/llcpp/bin:" + env.get("PATH", "")
env["LD_LIBRARY_PATH"] = "/content/llcpp/lib:/usr/lib64-nvidia:" + env.get("LD_LIBRARY_PATH", "")
snap = glob.glob("/content/hf-cache/hub/models--datalab-to--surya-ocr-2-gguf/snapshots/*/surya-2.gguf")[0]
env["SURYA_GGUF_LOCAL_MODEL_PATH"] = snap
env["SURYA_GGUF_LOCAL_MMPROJ_PATH"] = snap.replace("surya-2.gguf", "surya-2-mmproj.gguf")

chunks = json.load(open(f"{BASE}/{CHUNKS}"))
todo = []
for v in VOLS:
    for k, pages in enumerate(chunks[f"vol{v}"]):
        if ONLY and ONLY != f"{v}:{k}":
            continue
        if f"{v}:{k}" in SKIP:
            continue
        todo.append((v, k, pages))


def pack():
    """把已完成的 md 与 meta.json 打成 /content/out.tgz（先写临时文件再改名，下载时不会拿到半截文件）"""
    subprocess.run(
        f"cd {OUT} && find . \\( -name '*.md' -o -name '*_meta.json' \\) > /tmp/files.txt && "
        f"tar czf /content/out.tmp.tgz -T /tmp/files.txt && mv /content/out.tmp.tgz /content/out.tgz",
        shell=True,
    )


say(f"开始：待跑 {len(todo)} 块（跳过 {len(SKIP)} 块）")
done = 0
for v, k, pages in todo:
    d = f"{OUT}/vol{v}{TAG}/{k:03d}"
    md = f"{d}/vol{v}/vol{v}.md"
    if os.path.exists(md):
        continue
    t0 = time.time()
    say(f"vol{v} 块 {k}/{len(chunks[f'vol{v}'])} 页 {pages}")
    r = subprocess.run(["marker_single", f"{BASE}/vol{v}.pdf", "--output_dir", d, "--page_range", pages, "--mode", "balanced"],
                       env=env, capture_output=True, text=True)
    ok = os.path.exists(md)
    say(f"  {'完成' if ok else '失败(rc=%d)' % r.returncode} 用时 {time.time() - t0:.0f} 秒")
    if not ok:
        say((r.stdout + r.stderr)[-800:])
        if ONLY:
            sys.exit(1)
    else:
        done += 1
        pack()
say(f"RML COLAB OCR 本次完成块数 {done}")
pack()
