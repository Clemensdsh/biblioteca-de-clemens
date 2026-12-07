// 新拉丁通行本（Nova Vulgata，scripts/missale/out/nova/ 缓存页）按章节取词：nvBook(code) → { 章: { 节: 文 } }；refVerses(ref, V) → [[章,节]…]。
// 供 rml-paddle-parse.mjs（出处修复）与 rml-paddle-check.mjs（逐块对齐）共用。BOOK（书卷码→页面名）取自 rml-nvfix.mjs。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const nvDir = path.join(here, 'out', 'nova')
const src = fs.readFileSync(path.join(here, 'rml-nvfix.mjs'), 'utf8')
const BOOK = JSON.parse(/const BOOK = (\{[^\n]*\})/.exec(src)[1].replace(/([{,]\s*)([A-Za-z0-9]+):/g, '$1"$2":').replace(/'/g, '"'))
const dec = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
const cache = {}
export function nvBook(code) {
  if (code in cache) return cache[code]
  const page = BOOK[code]
  const f = page && path.join(nvDir, page + '.html')
  if (!f || !fs.existsSync(f)) return (cache[code] = null)
  const t = fs.readFileSync(f, 'utf8')
  const body = t.slice(t.indexOf('<body'))
  const txt = dec(body.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, ''))
  const lines = txt.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const V = {}
  let ch = 0, last = 0
  for (const l of lines) {
    if (/^\d{1,3}$/.test(l)) { ch = Number(l); last = 0; V[ch] = {}; continue }
    let rest = l.replace(/^\(\d{1,3}\)\s*/, '')
    while (ch && rest) {
      if (last && rest.startsWith((last + 2) + ' ') && !rest.startsWith((last + 1) + ' ')) last += 1
      const n1 = last + 1
      const re = rest.startsWith(n1 + ' ') ? new RegExp('^' + n1 + '\\s+(?=\\S)') : new RegExp('\\s' + n1 + '\\s+(?=[A-Z“‘"«])')
      const m = re.exec(rest)
      if (!m) break
      const before = rest.slice(0, m.index).trim()
      if (before && last) V[ch][last] += ' ' + before
      last += 1
      rest = rest.slice(m.index + m[0].length)
      V[ch][last] = ''
    }
    if (ch && last && rest && !/^(Vatican|©|Copyright)/.test(rest)) V[ch][last] = (V[ch][last] + ' ' + rest).trim()
  }
  return (cache[code] = V)
}
/** 出处 → [[章,节]…]（含跨章 “3, 12 — 4, 2” 与混合 “9, 35 — 10, 1. 6-8”）；失败返回 null */
export function refVerses(ref, V) {
  const s = ref.replace(/[a-c](?![a-zæ])/g, '').replace(/\s+/g, ' ').trim()
  const out = []
  // 先处理“章,节 — 章,节”的跨章范围（可后接 “. 6-8” 之类的补充节）
  const m = /^(\d+)\s*,\s*(\d+)\s*[—–]\s*(\d+)\s*,\s*(\d+)(.*)$/.exec(s)
  let tail = s
  if (m) {
    const [c1, v1, c2, v2] = m.slice(1, 5).map(Number)
    for (let c = c1; c <= c2; c++) { const keys = Object.keys(V[c] ?? {}).map(Number).sort((a, b) => a - b); for (const v of keys) if ((c > c1 || v >= v1) && (c < c2 || v <= v2)) out.push([c, v]) }
    tail = m[5].trim().replace(/^[.;]\s*/, '')
    if (!tail) return out
    // 补充节属于 c2 章
    for (const it of tail.split(/\.|\bet\b/)) { const r = /^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/.exec(it); if (r) { const a = Number(r[1]), b = r[2] ? Number(r[2]) : a; for (let v = a; v <= Math.min(b, a + 90); v++) out.push([c2, v]) } }
    return out
  }
  let ch = null
  for (const part of s.split(';')) {
    const mm = /^\s*(\d+)\s*,\s*(.*)$/.exec(part)
    let rest = part
    if (mm) { ch = Number(mm[1]); rest = mm[2] }
    if (ch == null) return null
    for (const it of rest.split(/\.|\bet\b/)) {
      const r = /^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/.exec(it)
      if (!r) continue
      const a = Number(r[1]), b = r[2] ? Number(r[2]) : a
      for (let v = a; v <= Math.min(b, a + 90); v++) out.push([ch, v])
    }
  }
  return out.length ? out : null
}
