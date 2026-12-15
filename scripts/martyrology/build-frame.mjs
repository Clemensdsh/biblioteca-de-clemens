#!/usr/bin/env node
// 殉道圣人录的“框架经文”（非每日变化部分）：拉丁文与中文按编号配对，输出 frame.json。
//   luna    月龄宣报说明（段落）
//   ordo    诵读程序：intra（时辰礼仪内，1–12）、extra（时辰礼仪外，13–17）
//   movable 移动庆节赞辞（1–15）
//   readings 短读经（1–58，含“或”的多个版本）
//   prayers 祷词（开场程式 + 1–36）
// 用法：node build-frame.mjs --la <latin_ocr.md> --zh <index.md> --out <frame.json>
import { readFileSync, writeFileSync } from 'node:fs'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, item, i, all) => item.startsWith('--') ? [...acc, [item.slice(2), all[i + 1]]] : acc, []))
if (!args.la || !args.zh || !args.out) {
  console.error('用法：node build-frame.mjs --la <latin_ocr.md> --zh <index.md> --out <frame.json>')
  process.exit(2)
}
const la = readFileSync(args.la, 'utf8').split(/\r?\n/)
const zh = readFileSync(args.zh, 'utf8').split(/\r?\n/)
const warnings = []
const warn = (where, detail) => warnings.push(`${where}: ${detail}`)

const MONTHS = ['ianuarii', 'februarii', 'martii', 'aprilis', 'maii', 'iunii', 'iulii', 'augusti', 'septembris', 'octobris', 'novembris', 'decembris']
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const pad = n => String(n).padStart(2, '0')
const clean = s => s.replace(/\\([.*])/g, '$1').replace(/<\/?sup>/g, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/\s+/g, ' ').trim()
const dehyphen = s => s.replace(/(\p{L})-\s+(\p{Ll})/gu, '$1$2').replace(/\s+/g, ' ').trim()
const isImage = line => /^!\[\]\(.*\)$/.test(line.trim())
const find = (lines, pattern, from = 0) => lines.findIndex((line, i) => i >= from && pattern.test(line))

// ---------------------------------------------------------------- 区段边界
const L = {
  luna: find(la, /^#\s+DE PRONUNTIATIONE LUNE/),
  lunaTable: find(la, /^##\s+TABELLA LITTERARUM MARTYROLOGII/),
  intra: find(la, /^#\s+ORDO LECTIONIS MARTYROLOGII INTRA/),
  extra: find(la, /^#\s+ORDO LECTIONIS MARTYROLOGII EXTRA/),
  movable: find(la, /^#\s+ELOGIA PRO CELEBRATIONIBUS MOBILIBUS/),
  readings: find(la, /^#\s+LECTIONES BREVES/),
  prayers: find(la, /^##\s+ORATIONES/),
  cantus: find(la, /^#\s+CANTUS MARTYROLOGII/),
}
const Z = {
  luna: find(zh, /^##\s+月龄宣报/),
  intra: find(zh, /^##\s+一、时辰颂祷礼仪内/),
  extra: find(zh, /^##\s+二、时辰颂祷礼仪外/),
  movable: find(zh, /^##\s+移动庆节赞辞/),
  readings: find(zh, /^##\s+短读经/),
  prayers: find(zh, /^##\s+祷词/),
  cantus: find(zh, /^##\s+殉道圣人录咏唱调式/),
}
for (const [name, index] of [...Object.entries(L).map(([k, v]) => [`la.${k}`, v]), ...Object.entries(Z).map(([k, v]) => [`zh.${k}`, v])]) {
  if (index < 0)
    throw new Error(`找不到区段 ${name}`)
}

// ---------------------------------------------------------------- 月龄宣报说明（段落，表格与图不收）
// 拉丁一侧到 "# ORDO LECTIONIS MARTYROLOGII"（紧挨着“程序”的总标题）之前；表格是图，不收。
// 注意：月龄说明两边的段落并不一一对应（中文多了举例和表题），所以按各自顺序存，不配对。
const lunaLaEnd = find(la, /^#\s+ORDO LECTIONIS MARTYROLOGII\s*$/, L.lunaTable)
const lunaLa = la.slice(L.luna + 1, lunaLaEnd < 0 ? L.intra : lunaLaEnd).filter(line => line.trim() && !isImage(line) && line.trim() !== 'ORDO LECTIONIS MARTYROLOGII').map(line => dehyphen(clean(line.replace(/^#+\s+/, ''))))
const lunaZhRaw = zh.slice(Z.luna + 1, Z.intra)
const lunaZh = []
let fenced = false
for (const line of lunaZhRaw) {
  if (line.trim().startsWith('```')) {
    fenced = !fenced
    continue
  }
  if (fenced || !line.trim() || /^\|/.test(line) || /^---+$/.test(line.trim()))
    continue
  lunaZh.push(clean(line))
}

// ---------------------------------------------------------------- 诵读程序
function laOrdo(from, to) {
  const items = []
  for (const raw of la.slice(from + 1, to)) {
    const line = raw.trim()
    if (!line || isImage(line))
      continue
    const m = /^(\d+)\.\s+(.*)$/.exec(line)
    if (m && Number(m[1]) === (items.at(-1)?.n ?? 0) + 1 + (items.length === 0 ? Number(m[1]) - 1 : 0)) {
      items.push({ n: Number(m[1]), blocks: [dehyphen(m[2])] })
    }
    else if (items.length) {
      items.at(-1).blocks.push(dehyphen(line))
    }
  }
  return items
}
function zhOrdo(from, to) {
  const items = []
  for (const raw of zh.slice(from + 1, to)) {
    const line = raw.trim()
    if (!line || line === '---')
      continue
    const m = /^\*\*(\d+)\.\*\*\s*(.*)$/.exec(line)
    if (m) {
      items.push({ n: Number(m[1]), blocks: [clean(m[2])] })
    }
    else if (items.length) {
      items.at(-1).blocks.push(clean(line.replace(/^>\s*/, '')))
    }
  }
  return items
}
const pairByNumber = (a, b, where) => {
  const out = []
  const ns = [...new Set([...a.map(i => i.n), ...b.map(i => i.n)])].sort((x, y) => x - y)
  for (const n of ns) {
    const x = a.find(i => i.n === n)
    const y = b.find(i => i.n === n)
    if (!x)
      warn(where, `拉丁缺第 ${n} 条`)
    if (!y)
      warn(where, `中文缺第 ${n} 条`)
    out.push({ n, la: x?.blocks ?? [], zh: y?.blocks ?? [] })
  }
  return out
}
const ordo = {
  intra: pairByNumber(laOrdo(L.intra, L.extra), zhOrdo(Z.intra, Z.extra), 'ordo.intra'),
  // 拉丁“程序二”的末尾紧接着 "## ELOGIA" 和 "PRO CELEBRATIONIBUS MOBILIBUS" 两行标题，不属于第 17 条
  extra: pairByNumber(laOrdo(L.extra, find(la, /^##\s+ELOGIA\s*$/, L.extra)), zhOrdo(Z.extra, Z.movable), 'ordo.extra'),
}
for (const item of [...ordo.intra, ...ordo.extra]) {
  item.la = item.la.filter(Boolean)
  item.zh = item.zh.filter(Boolean)
}
// 两边每条的块数（段落、领答句）应一致；不一致的记警告，供人工看
for (const item of [...ordo.intra, ...ordo.extra]) {
  if (item.la.length !== item.zh.length)
    warn(`ordo ${item.n}`, `块数 拉丁 ${item.la.length} / 中文 ${item.zh.length}`)
}

// ---------------------------------------------------------------- 移动庆节赞辞
function laMovable() {
  const items = []
  for (const raw of la.slice(L.movable + 1, L.readings)) {
    const line = raw.trim()
    if (!line || isImage(line) || /^#\s/.test(line))
      continue
    const m = /^(?:##\s+)?(\d+)\.\s+(.*)$/.exec(line)
    if (m && Number(m[1]) === (items.at(-1)?.n ?? 0) + 1) {
      items.push({ n: Number(m[1]), title: dehyphen(m[2]).replace(/(?<=\p{L})\d+$/u, ''), text: [] })
    }
    else if (items.length) {
      items.at(-1).text.push(dehyphen(line))
    }
  }
  return items
}
function zhMovable() {
  const items = []
  for (const raw of zh.slice(Z.movable + 1, Z.readings)) {
    const line = raw.trim()
    if (!line)
      continue
    const m = /^\*\*(\d+)\.\*\*\s*(.*)$/.exec(line)
    if (m) {
      // 标题末尾的脚注号（<sup>46</sup> 清理后变成 "…节46"）去掉；脚注正文在该条最后一块以同一编号开头
      const title = clean(m[2])
      const mark = /(?<=\D)(\d+)$/.exec(title)
      items.push({ n: Number(m[1]), title: mark ? title.slice(0, mark.index) : title, mark: mark?.[1], text: [] })
    }
    else if (items.length) {
      const item = items.at(-1)
      const text = clean(line)
      if (item.mark && text.startsWith(`${item.mark} `))
        item.note = text.slice(item.mark.length + 1)
      else
        item.text.push(text)
    }
  }
  return items
}
const movableLa = laMovable()
const movableZh = zhMovable()
const movable = []
for (let n = 1; n <= Math.max(movableLa.length, movableZh.length); n++) {
  const x = movableLa.find(i => i.n === n)
  const y = movableZh.find(i => i.n === n)
  if (!x || !y)
    warn('movable', `第 ${n} 条缺 ${x ? '中文' : '拉丁'}`)
  movable.push({
    n,
    title: { la: x?.title ?? '', zh: y?.title ?? '' },
    la: x?.text ?? [],
    zh: y?.text ?? [],
    ...(y?.note ? { note: { la: '', zh: y.note } } : {}),
  })
}

// ---------------------------------------------------------------- 短读经
const CIT = /((?:[1-3]\s)?[A-Z][a-z]{1,5}\s\d+,\s?\d(?:[\d\-.;,\s]*\d)?)\s*$/
const CIT_LINE = new RegExp(`^${CIT.source}`)
const VERBUM = /^Verbum D[óo]mini\.?$/
const RESP = /^R\.\s*Deo gr[áa]tias\.?$/

function laReadings() {
  const items = []
  let date = null
  let group = 'tempus'
  let variant = null
  let item = null
  const newVariant = () => {
    variant = { cit: '', text: [] }
    item.variants.push(variant)
  }
  for (const raw of la.slice(L.readings + 1, L.prayers)) {
    const line = raw.trim().replace(/^##\s+(?=Vel)/, '')
    if (!line || isImage(line))
      continue
    if (/^#\s+PROPRIUM SANCTORUM/.test(line)) {
      group = 'sanctorum'
      continue
    }
    if (/^#+\s*COMMUNIA/.test(line)) {
      group = 'communia'
      continue
    }
    if (/^#+\s*(?:I{1,3}|PROPRIUM DE TEMPORE)\s*$/.test(line) || /^#\s/.test(line))
      continue
    const die = /^(?:##\s+)?Die\s+(\d{1,2})\s+([A-Za-zÀ-ž]+):?$/.exec(line)
    if (die) {
      const month = MONTHS.indexOf(fold(die[2])) + 1
      date = month ? `${pad(month)}-${pad(Number(die[1]))}` : null
      continue
    }
    const head = /^(?:##\s+)?(\d+)\.\s+(.*)$/.exec(line)
    if (head && Number(head[1]) === (items.at(-1)?.n ?? 0) + 1) {
      let title = dehyphen(head[2])
      let cit = ''
      const m = CIT.exec(title)
      if (m) {
        cit = m[1].replace(/-\s+/g, '-')
        title = title.slice(0, m.index).trim()
      }
      item = { n: Number(head[1]), group, ...(date ? { date } : {}), title, variants: [] }
      date = null
      items.push(item)
      newVariant()
      variant.cit = cit
      continue
    }
    if (!item)
      continue
    if (/^Vel:?$/i.test(line)) {
      newVariant()
      continue
    }
    if (VERBUM.test(line) || RESP.test(line))
      continue
    if (CIT_LINE.test(line) && !variant.text.length && !variant.cit) {
      variant.cit = line.replace(/-\s+/g, '-')
      continue
    }
    // 第 16 条（圣神降临节）的标题被 OCR 丢了：它的正文紧跟在第 15 条的第一段后面，没有 Vel、标题或引文
    if (item.n === 15 && variant.text.length === 1) {
      item = { n: 16, group, title: '', variants: [] }
      items.push(item)
      newVariant()
      variant.cit = ''
    }
    variant.text.push(dehyphen(line))
  }
  return items
}

function zhReadings() {
  const items = []
  let date = null
  let group = 'tempus'
  let item = null
  let variant = null
  const newVariant = (cit = '') => {
    variant = { cit, text: [] }
    item.variants.push(variant)
  }
  for (const raw of zh.slice(Z.readings + 1, Z.prayers)) {
    const line = raw.trim()
    if (!line || line === '---')
      continue
    if (/^###\s+二、圣人专用/.test(line)) {
      group = 'sanctorum'
      continue
    }
    if (/^###\s+三、通用/.test(line)) {
      group = 'communia'
      continue
    }
    if (/^#{2,3}\s/.test(line))
      continue
    const dateLine = /^([一二三四五六七八九十]+)月([一二三四五六七八九十]+)日：$/.exec(line)
    if (dateLine) {
      date = `${line}`
      continue
    }
    const head = /^\*\*(\d+)\.\*\*\s*(.*)$/.exec(line)
    if (head) {
      let title = clean(head[2])
      let cit = ''
      const m = /[（(]([^）)]+)[）)]\s*$/.exec(title)
      if (m) {
        cit = m[1]
        title = title.slice(0, m.index).trim()
      }
      item = { n: Number(head[1]), group, ...(date ? { dateZh: date } : {}), title, variants: [] }
      date = null
      items.push(item)
      newVariant(cit)
      continue
    }
    if (!item)
      continue
    const alt = /^或：(?:[（(]([^）)]+)[）)])?\s*$/.exec(line)
    if (alt) {
      newVariant(alt[1] ?? '')
      continue
    }
    if (/^>?\s*上主的圣言。?$/.test(line) || /^>?\s*(?:℟\.\s*)?感谢天主。?$/.test(line))
      continue
    variant.text.push(clean(line.replace(/^>\s*/, '')))
  }
  return items
}

const readingsLa = laReadings()
const readingsZh = zhReadings()
const readings = []
for (let n = 1; n <= Math.max(readingsLa.at(-1)?.n ?? 0, readingsZh.at(-1)?.n ?? 0); n++) {
  const x = readingsLa.find(i => i.n === n)
  const y = readingsZh.find(i => i.n === n)
  if (!x || !y) {
    warn('readings', `第 ${n} 条缺 ${x ? '中文' : '拉丁'}`)
    continue
  }
  if (x.variants.length !== y.variants.length)
    warn(`readings ${n}`, `版本数 拉丁 ${x.variants.length} / 中文 ${y.variants.length}`)
  const count = Math.max(x.variants.length, y.variants.length)
  const variants = []
  for (let k = 0; k < count; k++) {
    const a = x.variants[k]
    const b = y.variants[k]
    variants.push({ cit: { la: a?.cit ?? '', zh: b?.cit ?? '' }, la: (a?.text ?? []).join('\n'), zh: (b?.text ?? []).join('\n') })
  }
  readings.push({
    n,
    group: x.group,
    ...(x.date ? { date: x.date } : {}),
    title: { la: x.title, zh: y.title },
    variants,
  })
}

// ---------------------------------------------------------------- 祷词
function laPrayers() {
  // 第 36 条之后是唱谱页 "CANTUS MARTYROLOGII"（这里没有 # 号）连同圣诞宣报的音节文字，不属于祷词
  const lines = la.slice(L.prayers + 1, L.cantus).map(line => line.trim()).filter(line => line && !isImage(line) && !/^#+\s*ORATIONES$/.test(line))
  const cut = lines.findIndex(line => /^#*\s*CANTUS MARTYROLOGII/.test(line))
  if (cut >= 0)
    lines.length = cut
  const firstNumbered = lines.findIndex(line => /^1\.\s/.test(line))
  const head = lines.slice(0, firstNumbered)
  const items = []
  for (const line of lines.slice(firstNumbered)) {
    const m = /^(\d+)\.\s+(.*)$/.exec(line)
    if (m && Number(m[1]) === (items.at(-1)?.n ?? 0) + 1)
      items.push({ n: Number(m[1]), text: [dehyphen(m[2])] })
    else if (items.length && !/^#/.test(line))
      items.at(-1).text.push(dehyphen(line))
  }
  return { head: head.map(dehyphen), items }
}
function zhPrayers() {
  const lines = zh.slice(Z.prayers + 1, Z.cantus).map(line => line.trim()).filter(line => line && line !== '---')
  const firstNumbered = lines.findIndex(line => /^\*\*1\.\*\*/.test(line))
  const head = lines.slice(0, firstNumbered)
  const items = []
  for (const line of lines.slice(firstNumbered)) {
    const m = /^\*\*(\d+)\.\*\*\s*(.*)$/.exec(line)
    if (m && Number(m[1]) === (items.at(-1)?.n ?? 0) + 1)
      items.push({ n: Number(m[1]), text: [clean(m[2])] })
    else if (items.length && !/^#/.test(line) && !/^>\s*\[\^/.test(line))
      items.at(-1).text.push(clean(line))
  }
  return { head: head.map(clean), items }
}
const prayersLa = laPrayers()
const prayersZh = zhPrayers()
const prayers = {
  head: { la: prayersLa.head, zh: prayersZh.head },
  items: pairByNumber(prayersLa.items.map(i => ({ n: i.n, blocks: i.text })), prayersZh.items.map(i => ({ n: i.n, blocks: i.text })), 'prayers'),
}

// 可选 --fixes frame-fixes.json：补 OCR 丢失的标题、引文和被页尾切掉的开头（现有值要与 expectStart 相符才改）
if (args.fixes) {
  const get = (reading, variant, path) => {
    const [a, b] = path.split('.')
    return (variant === undefined ? reading : reading.variants[variant])[a]?.[b] ?? ''
  }
  // 移动庆节赞辞的脚注：拉丁文脚注整段被 OCR 丢了，从 PDF 重识别结果补
  for (const note of JSON.parse(readFileSync(args.fixes, 'utf8')).movableNotes ?? []) {
    const item = movable.find(m => m.n === note.n)
    if (item?.note && item.note.la === '')
      item.note.la = note.la
    else
      warn('frame-fixes', `移动庆节 ${note.n} 没有可补拉丁脚注的位置`)
  }
  for (const fix of JSON.parse(readFileSync(args.fixes, 'utf8')).readings) {
    const reading = readings.find(r => r.n === fix.n)
    const variant = fix.variant
    const target = reading && (variant === undefined || reading.variants[variant]) ? reading : null
    if (!target) {
      warn('frame-fixes', `找不到短读经 ${fix.n}${variant === undefined ? '' : `.${variant}`}`)
      continue
    }
    const holder = variant === undefined ? reading : reading.variants[variant]
    for (const [path, expected] of Object.entries(fix.expectStart ?? {})) {
      const current = path === 'la' ? holder.la : get(reading, variant, path)
      if (!current.startsWith(expected) || (expected === '' && current !== '')) {
        warn('frame-fixes', `短读经 ${fix.n} ${path} 现有值与 expectStart 不符，未修改`)
        fix.skip = true
      }
    }
    if (fix.skip)
      continue
    for (const [path, value] of Object.entries(fix.set ?? {})) {
      const [a, b] = path.split('.')
      holder[a][b] = value
    }
    if (fix.prefixLa)
      holder.la = fix.prefixLa + holder.la
  }
}

// 修正之后仍为空的拉丁标题/引文/正文：告警（第 12 条“从略”没有引文属正常）
for (const reading of readings) {
  if (!reading.title.la)
    warn(`readings ${reading.n}`, '拉丁标题为空')
  reading.variants.forEach((variant, k) => {
    if (!variant.la)
      warn(`readings ${reading.n}.${k}`, '拉丁正文为空')
    if (!variant.cit.la && variant.cit.zh)
      warn(`readings ${reading.n}.${k}`, `拉丁引文为空（中文引文 ${variant.cit.zh}）`)
  })
}

const frame = {
  luna: { la: lunaLa, zh: lunaZh },
  ordo,
  movable,
  readings,
  prayers,
}
writeFileSync(args.out, JSON.stringify(frame))
console.log(JSON.stringify({
  luna: { la: lunaLa.length, zh: lunaZh.length },
  ordo: { intra: ordo.intra.length, extra: ordo.extra.length },
  movable: movable.length,
  readings: readings.length,
  readingVariants: readings.reduce((sum, r) => sum + r.variants.length, 0),
  prayers: prayers.items.length,
  warnings,
}, null, 2))
