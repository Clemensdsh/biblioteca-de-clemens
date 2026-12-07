// OCR 文本质量检查：对 out/rml1977/marker/vol<N>[xyz]/NNN/vol<N>/vol<N>.md 逐文件算指标，建立基线，标出离群的块。
// 用法：node scripts/missale/rml-ocr-qc.mjs [--tag z]（只看某一轮）  → out/parsed/rml-ocr-qc.tsv、rml-ocr-qc.json，并打印摘要与告警。
// 指标（均为相对量，用稳健统计量〔中位数 + MAD〕找离群，不设死阈值）：
//   cpp     每页字符数（太低＝漏页/空输出；太高＝重复循环）
//   unk     不在词表的词比例（词长≥4；词表＝2002 弥撒经书全文词；错字多的块会偏高）
//   weird   非拉丁文字符比例（含 U+FFFD、西里尔/汉字等误识）
//   digitw  “字母夹数字”的词比例（d6minus 类误识）
//   rep     同一行重复出现的最大次数（Marker/模型陷入循环的典型表现）
//   hdr     含 Léctio/Evangélii 标题的行数（读经页应有；用来看读经是否被识别出来）
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const base = join(here, 'out', 'rml1977')
const only = process.argv.includes('--tag') ? process.argv[process.argv.indexOf('--tag') + 1] : null
const CHUNKFILE = { '': 'chunks.json', x: 'chunks-gap.json', y: 'chunks-gap2.json', z: 'chunks-gap3.json' }
const chunkCache = {}
const chunks = (tag) => chunkCache[tag] ||= (existsSync(join(base, CHUNKFILE[tag])) ? JSON.parse(readFileSync(join(base, CHUNKFILE[tag]), 'utf8')) : null)
const pageCount = (s) => s.split(',').reduce((n, seg) => { const m = /^(\d+)-(\d+)$/.exec(seg); return n + (m ? +m[2] - +m[1] + 1 : 1) }, 0)

const fold = w => w.toLowerCase().replace(/[æǽ]/g, 'ae').replace(/œ/g, 'oe').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/j/g, 'i')
const lex = new Set()
const walk = (o) => { if (typeof o === 'string') for (const t of o.match(/\p{L}+/gu) || []) lex.add(fold(t)); else if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') Object.values(o).forEach(walk) }
walk(JSON.parse(readFileSync(join(here, 'out', 'parsed', 'missal-la.json'), 'utf8')))

const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0 }
const mad = (a, m) => med(a.map(x => Math.abs(x - m))) || 1e-9

const rows = []
const mk = join(base, 'marker')
for (const dir of readdirSync(mk).filter(d => /^vol\d[vwxyz]?$/.test(d)).sort()) {
  const tag = dir.length > 4 ? dir[4] : ''
  if (only !== null && tag !== only) continue
  const vol = dir.slice(0, 4)
  for (const chunk of readdirSync(join(mk, dir)).sort()) {
    const p = join(mk, dir, chunk, vol, `${vol}.md`)
    if (!existsSync(p)) continue
    const raw = readFileSync(p, 'utf8')
    const text = raw.replace(/<\/?sup>/g, '').replace(/!\[.*?\]\(.*?\)/g, '')
    const k = +chunk
    const spec = chunks(tag)?.[vol]?.[k]
    const pages = spec ? pageCount(spec) : null
    const toks = (text.match(/\p{L}[\p{L}\d]*/gu) || [])
    const long = toks.filter(t => /^\p{L}+$/u.test(t) && t.length >= 4)
    const unk = long.length ? long.filter(t => !lex.has(fold(t))).length / long.length : 0
    const nonSpace = text.replace(/\s/g, '').length || 1
    const weird = (text.match(/[^\p{Script=Latin}\d\s.,;:?!«»"“”'’()\[\]\-—–†✠*+#_&/<>=·℣℟|]/gu) || []).length / nonSpace // “|” 是表格（目录页）的画线，不算
    const digitw = toks.length ? toks.filter(t => /\p{L}/u.test(t) && /\d/.test(t)).length / toks.length : 0
    // 循环故障＝同一行连续重复（run），或很长的同一行（>60 字符）反复出现（rep）；读经里的固定句式（In illo témpore…、Verbum Dómini）重复是正常的，不计
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 8)
    let run = 1, maxRun = 1
    for (let i = 1; i < lines.length; i++) { run = lines[i] === lines[i - 1] ? run + 1 : 1; if (run > maxRun) maxRun = run }
    const cnt = {}; let rep = 0
    for (const l of lines) if (l.length > 60) { cnt[l] = (cnt[l] || 0) + 1; if (cnt[l] > rep) rep = cnt[l] }
    // 礼仪里的对经/叠句本来就会在多处重复（同一领主咏出现 3–5 次是正常的）：长行重复要≥8 次才算，连续重复≥3 次才算
    rep = Math.max(rep >= 8 ? rep : 0, maxRun >= 3 ? maxRun : 0)
    const hdr = (text.match(/L[eé]ctio\s+(libri|Epist|Actuum|Apocalyp|sancti)|Evang[eé]lii/gi) || []).length
    rows.push({ file: `${dir}/${chunk}`, tag, vol, pages, chars: text.length, cpp: pages ? Math.round(text.length / pages) : null, words: toks.length, unk: +unk.toFixed(4), weird: +weird.toFixed(5), digitw: +digitw.toFixed(4), rep, hdr })
  }
}
// 基线：按“环境”分组（本地 vol1/vol2 第一轮 vs Colab 其余），各自稳健统计
const group = r => (r.tag === '' && (r.vol === 'vol1' || r.vol === 'vol2')) ? '本地(第一轮 vol1-2)' : 'Colab'
const metrics = ['cpp', 'unk', 'weird', 'digitw']
const stat = {}
for (const g of new Set(rows.map(group))) {
  const rs = rows.filter(r => group(r) === g)
  stat[g] = { n: rs.length }
  for (const m of metrics) { const v = rs.map(r => r[m]).filter(x => x != null); const md = med(v); stat[g][m] = { median: +md.toFixed(4), mad: +mad(v, md).toFixed(4) } }
}
// 离群：用全体的中位数/MAD（环境差异另行报告）
const all = {}
for (const m of metrics) { const v = rows.map(r => r[m]).filter(x => x != null); const md = med(v); all[m] = { md, mad: mad(v, md) } }
const flags = []
for (const r of rows) {
  const f = []
  if (r.unk > all.unk.md + 4 * all.unk.mad) f.push(`unk 高 ${r.unk}`)
  if (r.weird > Math.max(0.002, all.weird.md + 6 * all.weird.mad)) f.push(`weird 高 ${r.weird}`)
  if (r.digitw > all.digitw.md + 5 * all.digitw.mad) f.push(`digitw 高 ${r.digitw}`)
  if (r.cpp != null && r.cpp < all.cpp.md * 0.35) f.push(`cpp 低 ${r.cpp}（漏页/空输出？）`)
  if (r.cpp != null && r.cpp > all.cpp.md * 2.2) f.push(`cpp 高 ${r.cpp}（重复循环？）`)
  if (r.rep >= 3) f.push(`长行或连续行重复 ${r.rep} 次（循环？）`)
  if (f.length) flags.push({ file: r.file, flags: f })
}
writeFileSync(join(here, 'out', 'parsed', 'rml-ocr-qc.json'), JSON.stringify({ stat, flags, rows }, null, 1))
writeFileSync(join(here, 'out', 'parsed', 'rml-ocr-qc.tsv'), ['file\tpages\tchars\tcpp\twords\tunk\tweird\tdigitw\trep\thdr', ...rows.map(r => [r.file, r.pages, r.chars, r.cpp, r.words, r.unk, r.weird, r.digitw, r.rep, r.hdr].join('\t'))].join('\n'))
console.log(`检查 ${rows.length} 个文件${only !== null ? `（tag=${only || '第一轮'}）` : ''}`)
for (const [g, s] of Object.entries(stat)) console.log(`  ${g}（${s.n} 块）：每页字符 中位 ${s.cpp.median}；不在词表词比例 中位 ${s.unk.median}；字母夹数字 中位 ${s.digitw.median}；非拉丁字符比例 中位 ${s.weird.median}`)
console.log(`告警 ${flags.length} 个：`)
for (const f of flags.slice(0, 30)) console.log(`  ${f.file}: ${f.flags.join('；')}`)
