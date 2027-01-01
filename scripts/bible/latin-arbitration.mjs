// 拉丁逐词标注的“两个模型不一致”仲裁：导出待仲裁项、落地仲裁结果。
//   导出：node scripts/bible/latin-arbitration.mjs export <输出目录> <批大小> [md 目录]
//         对 u=1 的词，按节分组写 in-NN.json（每节含拉丁原文、同节思高，及 A=lg 与 B=md 两套标注）
//   落地：node scripts/bible/latin-arbitration.mjs apply <批次目录> [md 目录]
//         读 out-NN.json：{ "<词号>": "A" | "B" | { "c": "C", "l": 词元, "p": 词性, "m": 词形 } | "skip" }
//         A=保留 lg；B=改用 md；C=自定；skip=不定（保留 lg 与 u 标记）。落地后删除已裁定词的 u，并列出缺简义的新词元。
// 词号格式：<卷>.<章>.<节>.<行>.<词序>，如 mt.1.2.0.3
import fs from 'node:fs'
import path from 'node:path'

const [cmd, dir, a3, a4] = process.argv.slice(2)
const books = JSON.parse(fs.readFileSync('public/data/biblia/vulgata/books.json', 'utf8')).books
const IDS = ['mt', 'mc', 'lc', 'jo']
const chFile = (id, c) => `public/data/biblia/interlinear/la/${id}/${c}.json`
const mdDefault = 'Q:/Web-biblioteca/_sources/latin-gloss/md'
const keyOf = (l) => l

function align(lgVerse, mdVerse) {
  // 返回 Map<词号后缀 "行.词序", md 词>，按“表面形＋第几次出现”对位
  const m = new Map()
  lgVerse.lines.forEach((ln, li) => {
    const seen = {}
    ;(mdVerse?.lines[li] ?? []).forEach((o) => (seen[o.t] ??= []).push(o))
    const used = {}
    ln.forEach((t, ti) => {
      const k = (used[t.t] ??= 0)
      used[t.t]++
      const o = (seen[t.t] ?? [])[k]
      if (o) m.set(`${li}.${ti}`, o)
    })
  })
  return m
}
const tag = (t) => ({ l: t.l, p: t.p, m: t.m ?? '' })
const zhVerse = (id, c, v) => JSON.parse(fs.readFileSync(`public/data/biblia/sigao/${id}.json`, 'utf8')).chapters.find((x) => x.n === c)?.verses.find((x) => x.v === v)?.text ?? ''

if (cmd === 'export') {
  const md = a4 ?? mdDefault
  const size = +a3
  const groups = []
  for (const id of IDS) {
    const sg = JSON.parse(fs.readFileSync(`public/data/biblia/sigao/${id}.json`, 'utf8'))
    const nCh = books.find((b) => b.id === id).chapters
    for (let c = 1; c <= nCh; c++) {
      const a = JSON.parse(fs.readFileSync(chFile(id, c), 'utf8'))
      const b = JSON.parse(fs.readFileSync(`${md}/${id}/${c}.json`, 'utf8'))
      for (const v of a.verses) {
        const mp = align(v, b.verses.find((x) => x.v === v.v))
        const items = []
        v.lines.forEach((ln, li) => ln.forEach((t, ti) => {
          if (!t.u) return
          const o = mp.get(`${li}.${ti}`)
          if (!o) return
          items.push({ id: `${id}.${c}.${v.v}.${li}.${ti}`, word: t.t, A: tag(t), B: tag(o) })
        }))
        if (!items.length) continue
        const latin = v.lines.map((ln) => ln.map((t, ti) => t.t + (t.sp ? ' ' : '')).join('').trim()).join(' / ')
        // 在原文里把每个待裁的词用 [n] 标出，n 是该词在本节里的序号（从 0 起，按行内顺序），便于对照
        const marked = v.lines.map((ln, li) => ln.map((t, ti) => (t.u ? `${t.t}«${li}.${ti}»` : t.t) + (t.sp ? ' ' : '')).join('').trim()).join(' / ')
        groups.push({ ref: `${id} ${c}:${v.v}`, latin, marked, sigao: zhVerse(id, c, v.v), items })
      }
    }
  }
  fs.mkdirSync(dir, { recursive: true })
  const files = []
  let cur = []
  let n = 0
  const flush = () => {
    if (!cur.length) return
    const name = `in-${String(files.length + 1).padStart(2, '0')}.json`
    fs.writeFileSync(path.join(dir, name), JSON.stringify(cur, null, 1))
    files.push(name)
    cur = []
    n = 0
  }
  for (const g of groups) {
    cur.push(g)
    n += g.items.length
    if (n >= size) flush()
  }
  flush()
  fs.writeFileSync(path.join(dir, 'batches.json'), JSON.stringify(files))
  const total = groups.reduce((s, g) => s + g.items.length, 0)
  console.log(`待仲裁 ${total} 词，分布在 ${groups.length} 节，分 ${files.length} 批（每批约 ${size} 词）`)
}
else if (cmd === 'check') {
  // 只校验 out-NN.json（不写任何数据）：键是否齐全、取值是否合法
  const batches = JSON.parse(fs.readFileSync(path.join(dir, 'batches.json'), 'utf8'))
  const UPOS = new Set(['NOUN', 'PROPN', 'VERB', 'AUX', 'ADJ', 'ADV', 'PRON', 'DET', 'ADP', 'CCONJ', 'SCONJ', 'NUM', 'PART', 'INTJ', 'X'])
  const stat = { A: 0, B: 0, C: 0, skip: 0 }
  const problems = []
  let missingFiles = 0
  for (const f of batches) {
    const of = path.join(dir, f.replace('in-', 'out-'))
    if (!fs.existsSync(of)) {
      missingFiles++
      continue
    }
    let out
    try {
      out = JSON.parse(fs.readFileSync(of, 'utf8'))
    }
    catch (e) {
      problems.push(`${path.basename(of)} 不是合法 JSON：${e.message}`)
      continue
    }
    const inp = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    const want = new Set(inp.flatMap((g) => g.items.map((i) => i.id)))
    for (const k of want) if (!(k in out)) problems.push(`${path.basename(of)} 缺 ${k}`)
    for (const [k, v] of Object.entries(out)) {
      if (!want.has(k)) {
        problems.push(`${path.basename(of)} 多余 ${k}`)
        continue
      }
      const c = typeof v === 'string' ? v : v?.c
      if (!['A', 'B', 'C', 'skip'].includes(c)) problems.push(`${k} 选择不合法 ${JSON.stringify(v)}`)
      else stat[c]++
      if (c === 'C' && (typeof v !== 'object' || !v.l || !UPOS.has(v.p))) problems.push(`${k} 自定标注缺 l 或 p 不是合法词性 ${JSON.stringify(v)}`)
    }
  }
  console.log('校验', stat, `缺文件 ${missingFiles} 个，问题 ${problems.length} 个`)
  for (const p of problems.slice(0, 30)) console.log('  ', p)
}
else if (cmd === 'apply') {
  const md = a3 ?? mdDefault
  const dict = JSON.parse(fs.readFileSync('public/data/biblia/interlinear/la/dict.json', 'utf8'))
  const batches = JSON.parse(fs.readFileSync(path.join(dir, 'batches.json'), 'utf8'))
  const dec = {}
  const problems = []
  for (const f of batches) {
    const of = path.join(dir, f.replace('in-', 'out-'))
    if (!fs.existsSync(of)) {
      problems.push(`${path.basename(of)} 还没有`)
      continue
    }
    const inp = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    const out = JSON.parse(fs.readFileSync(of, 'utf8'))
    const want = new Set(inp.flatMap((g) => g.items.map((i) => i.id)))
    for (const k of want) if (!(k in out)) problems.push(`${path.basename(of)} 缺 ${k}`)
    for (const [k, v] of Object.entries(out)) {
      if (!want.has(k)) problems.push(`${path.basename(of)} 多余 ${k}`)
      else dec[k] = v
    }
  }
  const stat = { A: 0, B: 0, C: 0, skip: 0 }
  const newLemmas = new Set()
  const byCh = new Map()
  for (const k of Object.keys(dec)) {
    const [id, c] = k.split('.')
    const key = `${id}.${c}`
    byCh.set(key, [...(byCh.get(key) ?? []), k])
  }
  for (const [key, ks] of byCh) {
    const [id, c] = key.split('.')
    const file = chFile(id, +c)
    const a = JSON.parse(fs.readFileSync(file, 'utf8'))
    const b = JSON.parse(fs.readFileSync(`${md}/${id}/${c}.json`, 'utf8'))
    for (const k of ks) {
      const [, , v, li, ti] = k.split('.').map((x, i) => (i < 2 ? x : +x))
      const verse = a.verses.find((x) => x.v === v)
      const t = verse?.lines[li]?.[ti]
      if (!t) {
        problems.push(`${k} 找不到词`)
        continue
      }
      let d = dec[k]
      const choice = typeof d === 'string' ? d : d.c
      if (choice === 'skip') {
        stat.skip++
        continue
      }
      if (choice === 'B') {
        const o = align(verse, b.verses.find((x) => x.v === v)).get(`${li}.${ti}`)
        if (!o) {
          problems.push(`${k} 找不到 md 词`)
          continue
        }
        t.l = o.l
        t.p = o.p
        if (o.m) t.m = o.m
        else delete t.m
      }
      else if (choice === 'C') {
        if (!d.l || !d.p) {
          problems.push(`${k} 自定标注缺 l 或 p`)
          continue
        }
        t.l = d.l
        t.p = d.p
        if (d.m) t.m = d.m
        else delete t.m
      }
      else if (choice !== 'A') {
        problems.push(`${k} 未知选择 ${JSON.stringify(d)}`)
        continue
      }
      stat[choice]++
      delete t.u
      if (!dict[t.l] && /[A-Za-z]/.test(t.t) && t.p !== 'PUNCT') newLemmas.add(t.l)
    }
    fs.writeFileSync(file, JSON.stringify(a))
  }
  console.log('仲裁结果', stat, '缺简义的新词元', newLemmas.size, [...newLemmas].slice(0, 30).join(' '))
  if (problems.length) console.log('问题', problems.length, '\n  ' + problems.slice(0, 20).join('\n  '))
  fs.writeFileSync(path.join(dir, 'new-lemmas.json'), JSON.stringify([...newLemmas]))
}
else {
  console.log('用法：export <输出目录> <批大小> [md 目录] | apply <批次目录> [md 目录]')
}
void keyOf
