// 找出“混入别页文字”的读经块：把块的词序列与 NV 同书片段对齐，取“对齐稠密区”的末端；其后连续≥6 个词对不上＝混入/截断。
// 输出 out/parsed/rml-nvcut.json：{ "vol/chunk:line": {pi, at, tokens, tail} }，pi＝段号、at＝该段内保留到的字符位置。
// 供 rml-complete.py 用（先接续页再补全）。读 out/parsed/rml-blocks.json（须是不含续文的原始解析：parse-rml.mjs --nocont）。
// 用法：node scripts/missale/rml-nvcut.mjs [--list 60]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const P = path.join(here, 'out', 'parsed')
const NVDIR = path.join(here, 'out', 'nova')
const src = fs.readFileSync(path.join(here, 'rml-nvfix.mjs'), 'utf8')
const BOOK = JSON.parse(/const BOOK = (\{[^\n]*\})/.exec(src)[1].replace(/([{,]\s*)([A-Za-z0-9]+):/g, '$1"$2":').replace(/'/g, '"'))
const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
const key = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ae|oe/g, 'e').replace(/j/g, 'i').replace(/v/g, 'u').replace(/[^a-z]/g, '')
const WRE = /[\p{L}]+/gu
const cache = new Map()
function nvBook(code) {
  if (cache.has(code)) return cache.get(code)
  const f = path.join(NVDIR, (BOOK[code] ?? '') + '.html')
  if (!BOOK[code] || !fs.existsSync(f)) { cache.set(code, null); return null }
  const h = fs.readFileSync(f, 'utf8')
  const txt = dec(h.slice(h.indexOf('<body')).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\b\d{1,3}\b/g, ' ')
  const raw = txt.match(WRE) || [], toks = raw.map(key), g3 = new Map()
  for (let i = 0; i + 2 < toks.length; i++) { const k = toks[i] + ' ' + toks[i + 1] + ' ' + toks[i + 2]; (g3.get(k) ?? g3.set(k, []).get(k)).push(i) }
  const o = { toks, g3 }
  cache.set(code, o)
  return o
}
const CHECK = process.argv.includes('--check') // 校验模式：读最终的 rml-blocks-fixed.json，输出到 rml-nvcut-check.json（不覆盖 rml-nvcut.json）
const blocks = JSON.parse(fs.readFileSync(path.join(P, CHECK ? 'rml-blocks-fixed.json' : 'rml-blocks.json'), 'utf8')).filter(b => (b.kind === 'reading' || b.kind === 'gospel') && b.book && b.paras?.length)
const out = {}
const list = []
for (const b of blocks) {
  const nv = nvBook(b.book)
  if (!nv) continue
  const spans = []
  b.paras.forEach((p, pi) => { for (const m of p.matchAll(WRE)) spans.push({ pi, at: m.index, end: m.index + m[0].length, w: m[0] }) })
  const T = spans.map(s => key(s.w))
  const n = T.length
  if (n < 10) continue
  const votes = new Map()
  for (let i = 0; i + 2 < Math.min(n, 60); i++) for (const p of nv.g3.get(T[i] + ' ' + T[i + 1] + ' ' + T[i + 2]) ?? []) votes.set(p - i, (votes.get(p - i) || 0) + 1)
  let off = null, bv = 0
  for (const [o, v] of votes) if (v > bv) { bv = v; off = o }
  if (bv < 2) continue
  const start = Math.max(0, off - 3)
  const W = nv.toks.slice(start, start + Math.ceil(n * 4) + 150)
  const m = W.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = T[i] === W[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const aligned = new Uint8Array(n)
  let i = 0, j = 0
  while (i < n && j < m) { if (T[i] === W[j]) { aligned[i] = 1; i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++ }
  // 稠密区末端 L：从头扫，遇到“后面连续 ≥8 个词里对齐不足 2 个”且此前已有 ≥8 个对齐词，就在此前最后一个对齐处截
  let L = -1, seenAligned = 0
  for (let k = 0; k < n; k++) {
    if (aligned[k]) { L = k; seenAligned++ ; continue }
    // 向后看 8 个词
    let a = 0
    for (let q = k; q < Math.min(n, k + 12); q++) a += aligned[q]
    if (seenAligned >= 8 && a <= 1 && Math.min(n, k + 12) - k >= 12) {
      // 局部乱码（OCR 毁了几行）≠ 混入：后面若又能对上 NV（对齐率≥0.4），就不在此截断
      let rest = 0
      for (let q = k + 12; q < n; q++) rest += aligned[q]
      if (n - k - 12 >= 10 && rest / (n - k - 12) >= 0.4) continue
      break
    }
  }
  if (L < 0 || seenAligned < 8) continue
  const tailN = n - 1 - L
  if (tailN < 12) continue
  const s = spans[L]
  out[`${b.vol}/${b.chunk}:${b.line}`] = { pi: s.pi, at: s.end, tokens: L + 1, of: n, tail: spans.slice(L + 1, L + 9).map(x => x.w).join(' '), book: b.book, ref: b.ref }
  list.push(`${b.vol}/${b.chunk}:${b.line} ${b.book} ${b.ref} 保留${L + 1}/${n}词 …${spans.slice(Math.max(0, L - 3), L + 1).map(x => x.w).join(' ')} ‖ ${spans.slice(L + 1, L + 7).map(x => x.w).join(' ')}`)
}
fs.writeFileSync(path.join(P, CHECK ? 'rml-nvcut-check.json' : 'rml-nvcut.json'), JSON.stringify(out, null, 1))
console.log('块', blocks.length, '；需截断', Object.keys(out).length)
const ln = Number(process.argv[process.argv.indexOf('--list') + 1]) || 0
if (ln) console.log(list.slice(0, ln).join('\n'))

// ---- --apply-final：对最终文本（rml-blocks-fixed.json）里仍被标出的块，只在“尾部确是别书/别篇的文字”时截去并标 truncated ----
if (process.argv.includes('--apply-final')) {
  const G = 6
  const tk = b => (b.paras.join(' ').match(WRE) || []).map(key)
  const idx = new Map()
  const all = JSON.parse(fs.readFileSync(path.join(P, 'rml-blocks-fixed.json'), 'utf8'))
  for (const b of all) { if (!b.paras?.length || b.kind === 'psalm' || b.kind === 'alleluia') continue; const T = tk(b); const id = `${b.book}|${b.ref}`; for (let i = 0; i + G <= T.length; i++) { const k = T.slice(i, i + G).join(' '); (idx.get(k) ?? idx.set(k, new Set()).get(k)).add(id) } }
  const JUNK = /(Alleluia|Allel[uú]ia|Verbum D[oó]mini|Collecta|[Ss]uper oblata|Post communionem|De Communi|Per Christum|Per D[oó]minum|Lectio prim|Lectio prior|Psalmus|Die (?:ianuarii|februarii|martii|aprilis|maii|iunii|iulii|augusti|septembris|octobris|novembris|decembris)|Versus ante)/
  let done = 0
  const byKey = new Map(all.map(b => [`${b.vol}/${b.chunk}:${b.line}`, b]))
  for (const [k, c] of Object.entries(out)) {
    const b = byKey.get(k)
    if (!b) continue
    const T = tk(b)
    const tail = T.slice(c.tokens, c.tokens + 40)
    let foreign = false
    for (let i = 0; i + G <= tail.length && !foreign; i++) { const s = idx.get(tail.slice(i, i + G).join(' ')); if (s) for (const id of s) if (id.split('|')[0] !== b.book) { foreign = true; break } }
    const tailTxt = (b.paras.join(' ').match(WRE) || []).slice(c.tokens, c.tokens + 40).join(' ')
    if (!foreign && !JUNK.test(tailTxt)) continue
    b.paras = b.paras.slice(0, c.pi + 1)
    b.paras[c.pi] = b.paras[c.pi].slice(0, c.at).replace(/[\s,;:]+$/, '')
    b.truncated = true
    ;(b.fixes ??= []).push(['(尾部混入)', tailTxt.slice(0, 30), 'NV-cut'])
    done++
  }
  fs.writeFileSync(path.join(P, 'rml-blocks-fixed.json'), JSON.stringify(all))
  console.log(`最终文本：截去混入尾部并标 truncated ${done} 篇`)
}