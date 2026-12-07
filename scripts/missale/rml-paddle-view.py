# 看 Paddle 整卷结果里某几页的行（坐标、行距、置信度）：python -I scripts/missale/rml-paddle-view.py <卷> <页> [页…]
import json,sys,re
sys.stdout.reconfigure(encoding='utf-8')
vol=sys.argv[1]; pages=[int(x) for x in sys.argv[2:]]
for line in open(f'out/paddle/vol{vol}.jsonl',encoding='utf-8'):
    d=json.loads(line)
    if d['p'] in pages:
        print('=== vol',vol,'page',d['p'],'size',d['w'],d['h']); prev=None
        for r in d['rows']:
            gap = r['y0']-prev if prev is not None else 0; prev=r['y0']
            print(f"x{r['x0']:4d} y{r['y0']:4d} g{gap:3d} w{r['x1']-r['x0']:4d} s{r['s']:.2f} {r['t'][:80]}")
