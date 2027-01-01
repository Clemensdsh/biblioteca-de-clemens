// 萧静山《新经全集》（1981 中国天主教教务委员会准）OCR → 结构化 JSON。
// 输入：OCR 目录（json/pNNNN.json：lines[{t,box,s,c:[[ch,x0,x1,y0,y1]...]}]，由 _sources/xiao-tools/ocr_pages_w.py 生成，2× 渲染）
// 用法：node parse-1981.mjs <ocrDir> <outDir> [firstBookIdx lastBookIdx]
// 输出：<outDir>/books/NN.json 与 <outDir>/report.json（待核对清单）
import fs from 'node:fs'
import path from 'node:path'

const LA_VERSES = (() => {
  try {
    return JSON.parse(fs.readFileSync('public/data/biblia/vulgata/books.json', 'utf8')).books.map((b) => b.verses)
  }
  catch {
    return []
  }
})()
const PDF_OFFSET = 11 // pdf 页 = 印刷页 + 11
const MAIN_MIN_H = 41 // 行框高 ≥ 此值为正文，否则为章末注释
const INDENT_X = 128 // 首行缩进起点
const SMALL_RATIO = 0.9 // 字宽 < 正文字宽 × 此值 → 夹排小字

export const BOOKS = [
  ['玛窦福音', '圣玛窦福音', 1, 97],
  ['玛尔谷福音', '圣玛尔谷福音', 98, 161],
  ['路加福音', '圣路加福音', 162, 273],
  ['若望福音', '圣若望福音', 274, 367],
  ['宗徒行实', '宗徒行实', 368, 470],
  ['罗马人书', '圣保禄致罗马人书', 471, 520],
  ['格林多前书', '致格林多人一书', 520, 569],
  ['格林多后书', '致格林多人二书', 570, 603],
  ['加拉达书', '致加拉达人书', 604, 622],
  ['厄弗所书', '致厄弗所人书', 622, 638],
  ['斐理伯书', '致斐理伯人书', 639, 650],
  ['格罗森书', '致格罗森人书', 651, 662],
  ['得撒洛尼前书', '致德撒洛尼人一书', 663, 673],
  ['得撒洛尼后书', '致德撒洛尼人二书', 674, 679],
  ['弟茂德前书', '致弟茂德一书', 680, 691],
  ['弟茂德后书', '致弟茂德二书', 692, 701],
  ['弟铎书', '致弟铎书', 702, 707],
  ['费赖孟书', '致费赖孟书', 708, 710],
  ['希伯来书', '致希伯来人书', 711, 743],
  ['雅各伯书', '圣雅各伯书', 744, 755],
  ['伯多禄前书', '圣伯多禄一书', 756, 768],
  ['伯多禄后书', '圣伯多禄二书', 769, 776],
  ['若望一书', '圣若望一书', 777, 789],
  ['若望二书', '圣若望二书', 790, 791],
  ['若望三书', '圣若望三书', 792, 793],
  ['如达书', '圣如达书', 794, 797],
  ['默示录', '圣若望默示录', 798, 845],
]

const ALL_TITLES = BOOKS.map((b) => b[1])
/** 书名标题行：正文页上写作“圣保禄致格林多人一书”，目录里省作“致格林多人一书” */
const isTitle = (flat, full) => flat === full || (flat.endsWith(full) && flat.length <= full.length + 4) || (full === '圣若望默示录' && flat === '默示录')
const HEADER_RE = new RegExp(`^(?:${BOOKS.map((b) => b[0]).join('|')}|宗徒行实|默示录)(?:[一二三四五六七八九十百]+章)?$`)
const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
export function cnNum(s) {
  let n = 0
  let t = s
  const h = t.indexOf('百')
  if (h >= 0) {
    n += (h === 0 ? 1 : CN[t[0]]) * 100
    t = t.slice(h + 1).replace(/^零/, '')
  }
  const d = t.indexOf('十')
  if (d >= 0) {
    n += (d === 0 ? 1 : CN[t[0]]) * 10
    t = t.slice(d + 1)
  }
  if (t) n += CN[t[0]] ?? 0
  return n
}
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' }
const normDigits = (s) => s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => SUP[c])
const PUNCT = /[，。、；：！？（）()“”‘’「」『』《》—…·,.;:!?]/
const CJK = /[一-鿿]/

// ---------- 读页 ----------
function loadPage(ocrDir, pdfPage) {
  const f = path.join(ocrDir, 'json', `p${String(pdfPage).padStart(4, '0')}.json`)
  return JSON.parse(fs.readFileSync(f, 'utf8'))
}

const q = (arr, p) => {
  const s = [...arr].sort((a, b) => a - b)
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0
}
/** 行的汉字宽度 85 分位：正文 ≈ 46–50，章末注释 ≈ 35–38 */
const lineW = (l) => q((l.c ?? []).filter(([c]) => CJK.test(c)).map(([, a, b]) => b - a), 0.85)
const isMainLine = (l) => lineW(l) >= 42 || l.box[3] - l.box[1] >= 44 // 夹有粗体小标题的行字宽偏小，靠行高补判

/** 本页正文汉字的典型墨迹高度（取 70 分位，偏向正文而非夹排小字） */
function mainCharWidth(pg) {
  const hs = []
  for (const l of pg.lines) {
    if (l.box[1] < 245 || !isMainLine(l)) continue
    for (const c of l.c ?? []) if (CJK.test(c[0]) && c[5]) hs.push(c[5])
  }
  return hs.length ? q(hs, 0.7) : 36
}

/** 一页 → {printed, lines:[{kind,t,x0,y0,h,s,chars:[{c,w}],page}]}；kind: main|note|chapter|title */
function readPage(ocrDir, pdfPage, bookFull) {
  const pg = loadPage(ocrDir, pdfPage)
  const mainW = mainCharWidth(pg)
  const out = { printed: null, lines: [], mainW }
  // 本页左缘：缩进按相对左缘判断（各页裁切不同）
  const leftOf = (pred) => q(pg.lines.filter((l) => l.box[1] >= 245 && pred(l)).map((l) => l.box[0]), 0.25)
  const leftMain = leftOf(isMainLine)
  const leftNote = leftOf((l) => !isMainLine(l))
  for (const l of pg.lines) {
    const [x0, y0, x1, y1] = l.box
    const h = y1 - y0
    const raw = normDigits(l.t.trim())
    const flat = raw.replace(/\s+/g, '')
    if (!flat) continue
    if (y1 < 245) continue // 页眉（书名＋章号）
    if (y0 < 330 && flat.length <= 12 && (HEADER_RE.test(flat) || /^[一二三四五六七八九十百]+章$/.test(flat) || (/章$/.test(flat) && /[书录音实]/.test(flat) && h < 55))) continue // 偏低的页眉
    if (y0 > 1600 && flat.length <= 8 && /\d/.test(flat) && !CJK.test(flat)) {
      out.printed = +flat.match(/\d+/)[0]
      continue
    }
    // 字框有时把标点与上标数字并成一个“字”（如“。⁴”）：拆开，宽度平分
    let chars = (l.c ?? []).flatMap(([c, a, b, , , ih]) => {
      const cs = [...normDigits(c)]
      const wd = (b - a) / cs.length
      return cs.map((x, k) => ({ c: x, w: wd, a: a + k * wd, b: a + (k + 1) * wd, ln: y0, ih: ih ?? null }))
    })
    if (chars.map((x) => x.c).join('') !== flat) chars = [...flat].map((c) => ({ c, w: null }))
    const main = isMainLine(l)
    const indent = x0 - (main ? leftMain : leftNote) > 45
    const base = { t: flat, x0, y0, h, s: l.s, chars, pdfPage, indent, nw: lineW(l) }
    if (flat === '新经全集') {
      out.lines.push({ ...base, kind: 'title' })
      continue
    }
    const m = flat.match(/^第([一二三四五六七八九十百零]+)章(.*)$/)
    if (m && main && x0 > leftMain + 150) {
      out.lines.push({ ...base, kind: 'chapter', n: cnNum(m[1]), title: m[2] })
      continue
    }
    if (main && x0 > leftMain + 100 && h >= 55 && ALL_TITLES.some((t) => isTitle(flat, t))) {
      out.lines.push({ ...base, kind: 'title' })
      continue
    }
    out.lines.push({ ...base, kind: main ? 'main' : 'note' })
  }
  return out
}

// ---------- 小字（夹排释义）检测 ----------
function markSmall(chars, mainW) {
  // 汉字墨迹高度（正文 34–39，夹排小字 27–30）取 5 字滚动中位数，避免“一”“二”等矮字干扰
  const thr = mainW * 0.83 // 此处 mainW 实为本页正文墨迹高度
  const idxs = chars.map((x, i) => (CJK.test(x.c) && x.ih ? i : -1)).filter((i) => i >= 0)
  const sm = new Map()
  idxs.forEach((i, k) => {
    const win = idxs.slice(Math.max(0, k - 2), k + 3).map((j) => chars[j].ih)
    sm.set(i, q(win, 0.5))
  })
  const f = chars.map((x, i) => (sm.has(i) && sm.get(i) < thr ? 1 : 0))
  // 汉字之间的标点、单字翻转：用两侧邻居补齐
  const isCJK = chars.map((x) => CJK.test(x.c))
  for (let i = 1; i < chars.length - 1; i++) {
    if (f[i]) continue
    // 标点：前后最近的汉字都是小字
    if (!isCJK[i]) {
      let a = i - 1
      while (a >= 0 && !isCJK[a]) a--
      let b = i + 1
      while (b < chars.length && !isCJK[b]) b++
      if (a >= 0 && b < chars.length && f[a] && f[b]) f[i] = 2
    } else if (f[i - 1] && f[i + 1]) f[i] = 3
  }
  // 连续小字段长度 ≥ 3（汉字）才算；其后紧跟的标点归入
  const small = new Array(chars.length).fill(false)
  let i = 0
  while (i < chars.length) {
    if (!f[i]) {
      i++
      continue
    }
    let j = i
    let n = 0
    while (j < chars.length && (f[j] || (!isCJK[j] && !/\d/.test(chars[j].c) && f[j - 1] && j + 1 < chars.length && f[j + 1]))) {
      if (isCJK[j]) n++
      j++
    }
    if (n >= 3) {
      while (j < chars.length && !isCJK[j] && PUNCT.test(chars[j].c)) j++
      for (let k = i; k < j; k++) small[k] = true
    }
    i = j
  }
  return small
}

// ---------- 解析一本书 ----------
export function parseBook(ocrDir, idx, report) {
  const [short, full, p0, p1] = BOOKS[idx]
  const prevEnd = idx > 0 ? BOOKS[idx - 1][3] : -1
  const nextStart = idx < BOOKS.length - 1 ? BOOKS[idx + 1][2] : -1
  const book = { idx: idx + 1, name: short, title: full, printed: [p0, p1], chapters: [] }
  let started = p0 !== prevEnd // 与前书共页时，要等到本书书名才开始
  let ended = false
  let ch = null
  let mode = 'text'
  let inNotes = false
  let para = null // 当前段落 {kind,chars:[],first:line}
  const pushCh = (n, title) => {
    ch = { n, title: title || undefined, verses: [], notes: [] }
    book.chapters.push(ch)
    inNotes = false
    mode = 'text'
    para = null
  }
  const flushPara = () => {
    if (!para) return
    if (para.kind === 'main') flushMain(para)
    else flushNote(para)
    para = null
  }

  const flushMain = (pa) => {
    if (!ch) pushCh(1)
    const chars = pa.chars
    const small = markSmall(chars, pa.mainW)
    // 按数字串切成节
    let i = 0
    const pieces = [] // {num|null, chars, small, cand}
    let cur = { num: null, chars: [], small: [], cand: [] }
    while (i < chars.length) {
      const c = chars[i].c
      if (/\d/.test(c)) {
        let j = i
        let s = ''
        while (j < chars.length && /\d/.test(chars[j].c)) s += chars[j++].c
        if (cur.chars.length || cur.num != null) pieces.push(cur)
        cur = { num: +s, chars: [], small: [], cand: [] }
        i = j
        continue
      }
      // 句末标点之后空隙异常大（>55px）：此处多半有一个没认出来的节号
      const pc = chars[i - 1]
      if (cur.chars.length && pc && '。！？；'.includes(pc.c) && pc.ln === chars[i].ln && chars[i].a - pc.b > 55) cur.cand.push({ at: cur.chars.length, gx: chars[i].a - pc.b })
      cur.chars.push(c)
      cur.small.push(small[i])
      i++
    }
    pieces.push(cur)
    pieces.forEach((pc, k) => {
      let text = pc.chars.join('')
      if (pc.num == null) {
        // 段首，无节号：标题 or 上一节的续文
        // 小标题：无标点的短词；或带标点但字体明显比正文小（粗体小标题字宽 ≈ 40–43，正文 ≈ 46–48）
        const punct = PUNCT.test(text)
        const ws = pc.chars.map((_, idx) => chars[idx]?.w).filter(Boolean)
        const smallFont = q(chars.slice(0, pc.chars.length).map((x) => x.w), 0.5) <= 44
        if (k === 0 && pieces.length > 1 && pieces[1].num != null && text.length >= 2 && ((!punct && text.length <= 14) || (smallFont && text.length <= 20))) {
          pa._heading = text
          return
        }
        if (text) {
          const last = ch.verses[ch.verses.length - 1]
          if (last) {
            last.text += '\n' + text
            addGloss(last, pc, text.length, true)
          } else report.odd.push({ page: pa.page, what: '无节号文字且无上一节', text })
        }
        return
      }
      const v = { v: pc.num, text }
      if (pa._heading && k === 1) {
        v.h = pa._heading
      }
      if (k === (pa._heading ? 1 : 0) && pa.newPara) v.pb = true
      addGloss(v, pc, text.length, false)
      v._cand = pc.cand
      let prev = ch.verses[ch.verses.length - 1]
      let expect = prev ? prev.v + 1 : 1
      // 漏认的节号：在上一节里按“句末大空隙”切出来
      if (pc.num > expect && prev?._cand?.length >= pc.num - expect && pc.num - expect <= 3) {
        const need = pc.num - expect
        const cuts = [...prev._cand].sort((a, b) => b.gx - a.gx).slice(0, need).sort((a, b) => a.at - b.at)
        let rest = prev
        let base = 0
        for (const cut of cuts) {
          const at = cut.at - base
          const head = { ...rest, text: rest.text.slice(0, at), g: undefined, _cand: [] }
          const tail = { v: rest.v + 1, text: rest.text.slice(at), _cand: [] }
          const splitG = (g, off) => g.map(([s, e]) => [Math.max(s, off) - off, Math.min(e, off + 9999) - off]).filter(([s, e]) => e > s)
          const gs = rest.g ?? []
          const hg = gs.map(([s, e]) => [s, Math.min(e, at)]).filter(([s, e]) => e > s)
          const tg = splitG(gs.map(([s, e]) => [Math.max(s, at), e]).filter(([s, e]) => e > s), at)
          if (hg.length) head.g = hg
          if (tg.length) tail.g = tg
          ch.verses.splice(ch.verses.indexOf(rest), 1, head, tail)
          report.guessed.push({ book: short, ch: ch.n, verse: tail.v, page: pa.page, before: head.text.slice(-12), after: tail.text.slice(0, 12) })
          rest = tail
          base = cut.at
        }
        prev = ch.verses[ch.verses.length - 1]
        expect = prev.v + 1
      }
      if (pc.num !== expect) {
        const a = String(pc.num)
        const e = String(expect)
        const CONF = ['38', '56', '35', '17', '08', '68', '49', '13', '29']
        const confused = a.length === e.length && [...a].filter((d, i) => d !== e[i]).length === 1 && [...a].every((d, i) => d === e[i] || CONF.includes([d, e[i]].sort().join('')))
        if (confused) {
          // 上标数字单个数位认错（3↔8、5↔6 等）：按序号改回
          report.repaired.push({ book: short, ch: ch.n, got: pc.num, fixed: expect, page: pa.page, how: 'confusion' })
          v.v = expect
        } else if (pc.num < expect && String(expect).endsWith(String(pc.num)) && String(expect).length > String(pc.num).length) {
          report.repaired.push({ book: short, ch: ch.n, got: pc.num, fixed: expect, page: pa.page })
          v.v = expect
        } else report.verseGaps.push({ book: short, ch: ch.n, got: pc.num, expect, page: pa.page })
      }
      ch.verses.push(v)
    })
  }
  const addGloss = (v, pc, len, cont) => {
    // 小字区间 → v.g = [[start,end]]（相对 v.text）
    const offset = cont ? v.text.length - len : 0
    let s = -1
    const g = v.g ?? []
    for (let k = 0; k <= pc.small.length; k++) {
      if (k < pc.small.length && pc.small[k]) {
        if (s < 0) s = k
      } else if (s >= 0) {
        g.push([offset + s, offset + k])
        s = -1
      }
    }
    if (g.length) v.g = g
  }

  const flushNote = (pa) => {
    if (!ch) pushCh(1)
    const t = pa.chars.map((x) => x.c).join('')
    const m = t.match(/^(\d+)(?:[—一\-–~～](\d+))?/)
    let note
    if (m) {
      const a = +m[1]
      const b = m[2] ? +m[2] : a
      note = { a, b, text: t.slice(m[0].length) }
    } else {
      // 无节号的注释：本章第一条是通章总注；其余多半是上一条的后续段落（换页后缩进丢失）
      const last = ch.notes[ch.notes.length - 1]
      if (last) {
        last.text += '\n' + t
        return
      }
      note = { a: null, b: null, text: t }
    }
    ch.notes.push(note)
  }

  for (let p = p0 + PDF_OFFSET; p <= p1 + PDF_OFFSET && !ended; p++) {
    const pg = readPage(ocrDir, p, full)
    for (const [li, ln] of pg.lines.entries()) {
      // 注释区开始前、不以节号起头、后面紧跟正文行的小字行＝正文里夹排释义的行（整行小字）
      if (ln.kind === 'note' && !inNotes && !/^\d/.test(ln.t) && pg.lines[li + 1]?.kind === 'main' && pg.lines[li + 1].t.length > 16) ln.kind = 'main'
      if (ln.s < 0.9) report.lowConf.push({ book: short, page: p, printed: p - PDF_OFFSET, s: ln.s, text: ln.t.slice(0, 40) })
      if (ln.kind === 'title') {
        if (isTitle(ln.t, full)) started = true
        else if (nextStart === p1 && isTitle(ln.t, BOOKS[idx + 1][1])) {
          ended = true // 共页：下一书书名行起不属本书
          break
        }
        continue
      }
      if (false) {
        ended = true // 共页：下一书书名行起不属本书
        break
      }
      // 共页：本书书名标题之前的行属前一书；下一书书名之后的行属后一书
      if (!started) continue
      if (ln.kind === 'chapter') {
        flushPara()
        // 单章书可能没有章标题；“第一章”重复时不新建
        if (ch && ch.n === ln.n && !ch.verses.length) {
          ch.title = ln.title || ch.title
        } else pushCh(ln.n, ln.title)
        continue
      }
      if (ln.kind === 'main' || ln.kind === 'note') {
        // 章末注释区：一章的注释一旦开始，直到下一章标题都是注释。
        // 注释里偶有很短的尾行（高度≥44）被误判成正文，按所在位置改回注释。
        // 注释开始之前出现的整行小字（字宽≈41，不以节号起头）是正文里的夹排释义，不是注释
        if (ln.kind === 'note' && !inNotes && ln.nw >= 40 && !/^\d/.test(ln.t)) ln.kind = 'main'
        if (ln.kind === 'note' && ln.indent && ln.nw <= 39 && /^\d/.test(ln.t) && !inNotes) {
          // 注释区从末节之后才开始：用拉丁本的章节数作依据（萧译偶有并节/分节，容差 2），避免把章中间的小字行当成注释起点
          flushPara()
          const lastV = ch?.verses[ch.verses.length - 1]?.v ?? 0
          const expect = LA_VERSES[idx]?.[(ch?.n ?? 1) - 1] ?? 0
          if (lastV >= expect - 2) inNotes = true
        } // 注释：缩进、以节号起头、字宽≈35–38；正文里整行小字释义字宽≈41，不算
        else if (inNotes && ln.kind === 'main' && ln.t.length <= 16) ln.kind = 'note' // 只收短尾行，长行仍按正文
        const newPara = ln.indent
        const kind = ln.kind
        if (para && (para.kind !== kind || newPara)) flushPara()
        if (!para) para = { kind, chars: [], mainW: pg.mainW, page: p - PDF_OFFSET, newPara: newPara || false }
        para.chars.push(...ln.chars)
      }
    }
  }
  flushPara()
  for (const c of book.chapters) for (const v of c.verses) delete v._cand
  return book
}

if (process.argv[1] && process.argv[1].endsWith('parse-1981.mjs')) {
  const [ocrDir, outDir, a, b] = process.argv.slice(2)
  const range = a ? [+a, +b] : [0, BOOKS.length - 1]
  fs.mkdirSync(path.join(outDir, 'books'), { recursive: true })
  const report = { lowConf: [], verseGaps: [], repaired: [], guessed: [], noteNoRef: [], odd: [] }
  for (let i = range[0]; i <= range[1]; i++) {
    const book = parseBook(ocrDir, i, report)
    fs.writeFileSync(path.join(outDir, 'books', `${String(i + 1).padStart(2, '0')}.json`), JSON.stringify(book, null, 1))
    const nv = book.chapters.reduce((s, c) => s + c.verses.length, 0)
    const nn = book.chapters.reduce((s, c) => s + c.notes.length, 0)
    console.log(book.name, 'ch', book.chapters.length, 'verses', nv, 'notes', nn)
  }
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1))
  console.log('verseGaps', report.verseGaps.length, 'lowConf', report.lowConf.length, 'noteNoRef', report.noteNoRef.length, 'odd', report.odd.length)
}
