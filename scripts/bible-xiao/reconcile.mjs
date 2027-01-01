// 用 2020 整理版（独立 OCR）的分节校正 1981 版的节号。
// 用法：node reconcile.mjs <ocr1981Parsed 目录(parsed)> <ocr20Dir> <outDir> <firstBookIdx> <lastBookIdx>
// 2020 版只取各章正文（“注解”起到下一章标题为注释，略去），按节号切开；两版去掉标点后按文字对位。
import fs from 'node:fs'
import path from 'node:path'

const [parsedDir, ocr20Dir, outDir, a0, a1] = process.argv.slice(2)
const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
const cnNum = (s) => {
  let n = 0
  let t = s
  const d = t.indexOf('十')
  if (d >= 0) {
    n += (d === 0 ? 1 : CN[t[0]]) * 10
    t = t.slice(d + 1)
  }
  if (t) n += CN[t[0]] ?? 0
  return n
}
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' }
const norm = (s) => s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => SUP[c])
const CJK = /[一-鿿]/
const PUNCT = /[，。、；：！？（）()“”‘’「」『』《》—…·,.;:!?]/
const BOOK_TITLES = ['圣玛窦福音', '圣玛尔谷福音', '圣路加福音', '圣若望福音', '宗徒行实', '圣保禄致罗马人书', '圣保禄致格林多人一书', '圣保禄致格林多人二书', '圣保禄致加拉达人书', '圣保禄致厄弗所人书', '圣保禄致斐理伯人书', '圣保禄致格罗森人书', '圣保禄致德撒洛尼人一书', '圣保禄致德撒洛尼人二书', '圣保禄致弟茂德一书', '圣保禄致弟茂德二书', '圣保禄致弟铎书', '圣保禄致费赖孟书', '圣保禄致希伯来人书', '圣雅各伯书', '圣伯多禄一书', '圣伯多禄二书', '圣若望一书', '圣若望二书', '圣若望三书', '圣如达书', '圣若望默示录']
// 字形变体：两版 OCR/排版的常见差异，比较前先归一
const VARIANT = { 撤: '撒', 坏: '壤', 他: '他', 她: '他', 祂: '他' }
const key = (s) => [...s].filter((c) => CJK.test(c)).map((c) => VARIANT[c] ?? c).join('')

// ---------- 2020 版：按书/章/节切正文 ----------
function parse2020(firstPdf, lastPdf) {
  const books = []
  let book = null
  let ch = null
  let state = 'skip' // skip | text | notes
  let para = null
  const flushPara = () => {
    if (!para || !ch) return (para = null)
    const chars = para.chars
    const pieces = []
    let cur = { num: null, text: '' }
    for (let i = 0; i < chars.length; ) {
      if (/\d/.test(chars[i])) {
        let s = ''
        while (i < chars.length && /\d/.test(chars[i])) s += chars[i++]
        pieces.push(cur)
        cur = { num: +s, text: '' }
        continue
      }
      cur.text += chars[i++]
    }
    pieces.push(cur)
    pieces.forEach((pc, k) => {
      if (pc.num == null) {
        // 段首无节号：小标题（无标点短词，后接节号）或上一节续文
        if (k === 0 && pieces.length > 1 && pieces[1].num != null && !PUNCT.test(pc.text) && pc.text.length >= 2 && pc.text.length <= 14) return
        const last = ch.verses[ch.verses.length - 1]
        if (last) last.text += pc.text
        return
      }
      ch.verses.push({ v: pc.num, text: pc.text })
    })
    para = null
  }
  for (let p = firstPdf; p <= lastPdf; p++) {
    const f = path.join(ocr20Dir, 'json', `p${String(p).padStart(4, '0')}.json`)
    if (!fs.existsSync(f)) continue
    const pg = JSON.parse(fs.readFileSync(f, 'utf8'))
    const main = pg.lines.filter((l) => l.t.length > 6)
    const xs = main.map((l) => l.box[0]).sort((a, b) => a - b)
    const left = xs[Math.floor(xs.length * 0.25)] ?? 110
    for (const l of pg.lines) {
      const flat = norm(l.t.replace(/\s+/g, ''))
      if (!flat) continue
      if (l.box[1] > 1400 && /^[\d]+$/.test(flat)) continue // 页码
      if (flat.length <= 3 && /^\d+$/.test(flat)) continue
      if (flat === '新经全集') continue
      const bi = l.box[0] > 250 ? BOOK_TITLES.findIndex((x) => flat.replace(/[.．。]+$/, '') === x || (x === '圣如达书' && flat.startsWith(x))) : -1
      if (bi >= 0 && (bi !== 5 || p > 290) && (bi !== 4 || p > 230)) {
        flushPara()
        book = { name: BOOK_TITLES[bi], chapters: [] }
        books.push(book)
        ch = null
        state = 'skip'
        continue
      }
      const m = flat.match(/^第([一二三四五六七八九十百零]+)章(.*)$/)
      if (m && book && l.box[0] > left + 50 && flat.length <= 14) {
        flushPara()
        ch = { n: cnNum(m[1]), title: m[2] || undefined, verses: [] }
        book.chapters.push(ch)
        state = 'text'
        continue
      }
      if (state === 'text' && /^注解/.test(flat)) {
        flushPara()
        state = 'notes'
        continue
      }
      if (state !== 'text') continue
      const indent = l.box[0] - left > 25
      if (para && indent) flushPara()
      if (!para) para = { chars: [] }
      para.chars.push(...flat)
    }
  }
  flushPara()
  return books
}

/** 两串字的差异（简单 LCS 回溯）：返回 [{a:'81 的字', b:'2020 的字', ctx:'…上下文…'}] */
function diffOps(a, b) {
  const n = a.length
  const m = b.length
  if (Math.abs(n - m) > Math.max(12, n * 0.3)) return [{ a: `(长度 ${n})`, b: `(长度 ${m})`, ctx: a.slice(0, 10), big: true }]
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const ops = []
  let i = 0
  let j = 0
  let da = ''
  let db = ''
  const flush = (i0) => {
    if (da || db) ops.push({ a: da, b: db, at: i0 - da.length, ctx: a.slice(Math.max(0, i0 - da.length - 4), i0 + 3) })
    da = db = ''
  }
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      flush(i)
      i++
      j++
    } else if (j < m && (i === n || dp[i][j + 1] >= dp[i + 1][j])) db += b[j++]
    else da += a[i++]
  }
  flush(i)
  return ops
}

// ---------- 对位 ----------
function reconcileChapter(c81, c20, rep, tag) {
  // 1981 整章连成一条字流，记下每个字符属于哪一节
  let stream = ''
  const map = [] // 流位置 → {vi, off}
  c81.verses.forEach((v, vi) => {
    const t = v.text
    for (let i = 0; i < t.length; i++) {
      if (CJK.test(t[i])) {
        map.push({ vi, off: i })
        stream += VARIANT[t[i]] ?? t[i]
      }
    }
  })
  // 2020 各节起点在流里的位置
  let cursor = 0
  const starts = []
  for (const v of c20.verses) {
    const k = key(v.text)
    let pos = -1
    for (const n of [8, 6, 5, 4, 3]) {
      if (k.length < n) continue
      const probe = k.slice(0, n)
      const at = stream.indexOf(probe, Math.max(0, cursor - 2))
      if (at >= 0 && at - cursor < 400) {
        pos = at
        break
      }
    }
    starts.push({ v: v.v, pos })
    if (pos >= 0) cursor = pos
  }
  // 1981 各节起点
  const s81 = new Map()
  c81.verses.forEach((v, vi) => {
    const first = map.findIndex((m) => m.vi === vi)
    s81.set(v.v, first)
  })
  const out = []
  let changed = 0
  // 以 2020 的节号与分界为准重新切 1981 文本；2020 找不到的节沿用 1981
  const newBounds = []
  for (const s of starts) {
    if (s.pos < 0) {
      const v20 = c20.verses.find((x) => x.v === s.v)
      const v81 = c81.verses.find((x) => x.v === s.v)
      rep.unmatched20.push({ ...tag, v: s.v, t20: v20?.text.slice(0, 14), t81: v81?.text.slice(0, 14) })
      continue
    }
    newBounds.push(s)
  }
  // 两版一致性统计
  for (const s of newBounds) {
    const p81 = s81.get(s.v)
    const t81 = c81.verses.find((x) => x.v === s.v)?.text.slice(0, 14)
    const t20 = c20.verses.find((x) => x.v === s.v)?.text.slice(0, 14)
    if (p81 === undefined) {
      rep.only20.push({ ...tag, v: s.v, t20, note: '1981 缺此节号，据 2020 切分' })
      // 在 1981 的 s.pos 处切开：pos 所在节的 off 处
      const { vi, off } = map[s.pos]
      const host = c81.verses[vi]
      if (host.v < s.v) {
        const head = { ...host, text: host.text.slice(0, off) }
        const tail = { v: s.v, text: host.text.slice(off), x: 'split2020' }
        const gs = host.g ?? []
        head.g = gs.map(([a, b]) => [a, Math.min(b, off)]).filter(([a, b]) => b > a)
        const tg = gs.map(([a, b]) => [Math.max(a, off) - off, b - off]).filter(([a, b]) => b > a)
        if (!head.g.length) delete head.g
        if (tg.length) tail.g = tg
        c81.verses.splice(vi, 1, head, tail)
      }
    }
    else if (p81 !== s.pos) rep.moved.push({ ...tag, v: s.v, pos81: p81, pos20: s.pos, t81, t20 })
  }
  for (const v of c81.verses) {
    const w = c20.verses.find((x) => x.v === v.v)
    if (!w) {
      rep.only81.push({ ...tag, v: v.v })
      continue
    }
    // 同节号逐字比对（去标点；括号内夹排小字两版都保留）
    const a = key(v.text)
    const b = key(w.text)
    if (a === b) {
      rep.same++
      continue
    }
    const d = diffOps(a, b)
    if (d.length) {
      rep.textDiff.push({ ...tag, v: v.v, ops: d })
      // 小差异（每处不超过 2 字、至多 3 处）进裁图核对；tpos = 1981 该节文字里的字序（插入/缺字时为插入点）
      if (d.length <= 3 && d.every((o) => !o.big && o.a.length <= 2 && o.b.length <= 2)) {
        const idxs = [...v.text].map((ch, i) => (CJK.test(ch) ? i : -1)).filter((i) => i >= 0)
        d.forEach((o, k) => rep.review.push({ id: `${tag.book}.${tag.ch}.${v.v}.${k}`, ...tag, v: v.v, a: o.a, b: o.b, tpos: idxs[o.at] ?? v.text.length, ctx81: v.text.slice(Math.max(0, (idxs[o.at] ?? v.text.length) - 5), (idxs[o.at] ?? v.text.length) + 6) }))
      }
    } else rep.same++
  }
  return { newBounds, stream, map }
}

const books81 = []
for (let i = +a0; i <= +a1; i++) books81.push(JSON.parse(fs.readFileSync(path.join(parsedDir, 'books', `${String(i + 1).padStart(2, '0')}.json`), 'utf8')))
const books20 = parse2020(8, 612)
const rep = { same: 0, textDiff: [], review: [], unmatched20: [], only20: [], only81: [], moved: [], chapterMismatch: [] }
for (const b81 of books81) {
  const b20 = books20.find((b) => b.name === b81.title || b.name.endsWith(b81.title))
  if (!b20) continue
  for (const c81 of b81.chapters) {
    const c20 = b20.chapters.find((c) => c.n === c81.n)
    if (!c20) {
      rep.chapterMismatch.push({ book: b81.name, ch: c81.n, note: '2020 无此章' })
      continue
    }
    reconcileChapter(c81, c20, rep, { book: b81.name, ch: c81.n })
  }
  const n20 = b20.chapters.reduce((s, c) => s + c.verses.length, 0)
  const n81 = b81.chapters.reduce((s, c) => s + c.verses.length, 0)
  console.log(b81.name, '1981 节', n81, '2020 节', n20, '章', b81.chapters.length, b20.chapters.length)
}
// 清理 OCR 杂质：节首误认的字母（节号 11 被读成 u）、注释里孤立的单个字母/无汉字碎片
rep.cleaned = []
for (const b of books81) {
  for (const c of b.chapters) {
    for (const v of c.verses) {
      const t = v.text.replace(/^[A-Za-z]+(?=[一-鿿（(])/, '')
      if (t !== v.text) {
        rep.cleaned.push({ book: b.name, ch: c.n, v: v.v, was: v.text.slice(0, 6) })
        const cut = v.text.length - t.length
        v.text = t
        if (v.g) v.g = v.g.map(([s, e]) => [Math.max(0, s - cut), e - cut]).filter(([s, e]) => e > s)
      }
    }
    c.notes = c.notes.filter((n) => {
      const keep = CJK.test(n.text)
      if (!keep) rep.cleaned.push({ book: b.name, ch: c.n, note: n.text })
      return keep
    })
    for (const n of c.notes) {
      const t = n.text.replace(/\s+[A-Za-z]\.?$/, '')
      if (t !== n.text) {
        rep.cleaned.push({ book: b.name, ch: c.n, noteTail: n.text.slice(-4) })
        n.text = t
      }
    }
  }
}
fs.mkdirSync(outDir, { recursive: true })
fs.mkdirSync(path.join(outDir, 'final'), { recursive: true })
for (const b of books81) fs.writeFileSync(path.join(outDir, 'final', `${String(b.idx).padStart(2, '0')}.json`), JSON.stringify(b, null, 1))
fs.writeFileSync(path.join(outDir, 'reconcile-report.json'), JSON.stringify(rep, null, 1))
for (const k of Object.keys(rep)) console.log(k, Array.isArray(rep[k]) ? rep[k].length : rep[k])
