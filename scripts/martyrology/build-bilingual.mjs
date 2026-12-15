#!/usr/bin/env node
// 把殉道圣人录的拉丁文（OCR）与中文译本按“日期”配对，输出按月拆分的 JSON。
// 只按日期配对，不做条目级对齐（中文译本参考了西班牙语版，条目数与拉丁文不一定一致）。
//
// 用法：
//   node scripts/martyrology/build-bilingual.mjs --la <latin_ocr.md> --zh <index.md> --out <输出目录>
// 输出：<out>/MM.json（每月一个）、<out>/manifest.json（清单与告警汇总）
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { attachFootnotes, cleanLatin, koreanBreve } from './latin-cleanup.mjs'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, item, i, all) => item.startsWith('--') ? [...acc, [item.slice(2), all[i + 1]]] : acc, []))
if (!args.la || !args.zh || !args.out) {
  console.error('用法：node build-bilingual.mjs --la <latin_ocr.md> --zh <index.md> --out <dir>')
  process.exit(2)
}

const MONTHS = ['ianuarii', 'februarii', 'martii', 'aprilis', 'maii', 'iunii', 'iulii', 'augusti', 'septembris', 'octobris', 'novembris', 'decembris']
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const warnings = []
const warn = (key, kind, detail = '') => warnings.push({ key, kind, detail })
const pad = n => String(n).padStart(2, '0')
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function monthDayFromDie(text) {
  const match = /Die\s+(\d{1,2})\s+([A-Za-zÀ-ž]+)/.exec(text)
  if (!match)
    return null
  const month = MONTHS.indexOf(fold(match[2]))
  return month < 0 ? null : { month: month + 1, day: Number(match[1]) }
}

// ---------------------------------------------------------------- 拉丁文 OCR
function parseLatin(markdown) {
  const lines = markdown.split(/\r?\n/)
  const start = lines.findIndex(line => /^#\s+IANUARIUS\s*$/.test(line))
  if (start < 0)
    throw new Error('拉丁文：找不到 "# IANUARIUS"')
  const blocks = []
  let current = null
  for (let i = start; i < lines.length; i++) {
    const line = lines[i]
    if (/^#\s+/.test(line) && !/^#\s+[A-ZÆ ]+$/.test(line.trim()) && blocks.length > 0)
      break
    const heading = /^(?:##\s+)?(Die\s+\d{1,2}\s+[A-Za-zÀ-ž]+)\s*$/.exec(line.trim())
    const date = heading && monthDayFromDie(heading[1])
    if (date) {
      current = { ...date, lines: [], line: i + 1 }
      blocks.push(current)
      continue
    }
    if (/^#\s+[A-ZÆ ]+$/.test(line.trim()) && /^#\s+(IANUARIUS|FEBRUARIUS|MARTIUS|APRILIS|MAIUS|IUNIUS|IULIUS|AUGUSTUS|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)\s*$/.test(line.trim()))
      continue
    // 年末之后若又出现别的一级标题，则结束
    if (current && /^#\s+/.test(line))
      break
    // 12 月 31 日之后是《圣人名录索引》（页眉 "NOMINUM SANCTORUM ET BEATORUM" 或 INDEX），不属于当日条目
    if (current && /^(?:#+\s*)?(?:INDEX\b|NOMINUM SANCTORUM ET BEATORUM)/.test(line.trim()))
      break
    current?.lines.push(line)
  }

  const days = new Map()
  for (const block of blocks) {
    const key = `${pad(block.month)}-${pad(block.day)}`
    if (days.has(key))
      warn(key, 'la-duplicate-day', `行 ${block.line} 重复出现`)
    days.set(key, parseLatinDay(key, block))
  }
  return days
}

function parseLatinDay(key, block) {
  const body = block.lines
    .map(line => line.trim())
    .filter(line => !/^!\[\]\(.*\)$/.test(line) && line !== 'MARTYROLOGIUM ROMANUM')
  let roman = ''
  const entries = []
  let entry = null
  let afterBlank = false
  for (const raw of body) {
    if (!raw) {
      afterBlank = true
      continue
    }
    const startsParagraph = afterBlank
    afterBlank = false
    // OCR 有时把条目编号识别成标题："## 2. Antínoe …"
    const line = raw.replace(/^#{1,6}\s+(?=\d+\\?\*?\\?\.\s)/, '')
    if (!roman && /Luna:?\s*$/.test(line)) {
      roman = line.replace(/\.?\s*Luna:?\s*$/, '').trim()
      continue
    }
    const match = /^(\d+)\s?(\\?\*)?\\?\.\s*(.*)$/.exec(line)
    const pre = entries.every(item => item.ocr)
    const num = match ? Number(match[1]) : 0
    let last = entries.length ? entries.at(-1).n : 0
    // 编号须递增且跳号不超过 3（OCR 偶尔丢条，如 7 月 12 日第 1 条整条缺失）；否则当作上一条的续行
    // 首条编号丢失时，前面按空行切出的无编号段落可能比实际条数多（首条本身有多段）：编号一出现就把多出的段落并回前一条
    if (match && (pre ? num >= 1 && num <= entries.length + 3 : num > last && num <= last + 3)) {
      if (pre && entries.length >= num) {
        const keep = entries.slice(0, num - 1)
        const extra = entries.slice(num - 1)
        if (keep.length)
          keep.at(-1).text += ` ${extra.map(item => item.text).join(' ')}`
        else
          warn(key, 'la-stray-text', extra.map(item => item.text).join(' ').slice(0, 60))
        entries.length = 0
        entries.push(...keep)
        last = entries.length ? entries.at(-1).n : 0
      }
      if (num !== last + 1)
        warn(key, 'la-entry-gap', `第 ${last} 条之后直接是第 ${match[1]} 条`)
      entry = { n: Number(match[1]), ...(match[2] ? { star: true } : {}), text: match[3] }
      entries.push(entry)
      continue
    }
    // 还没出现带编号的条目时（首条的编号和装饰首字母被 OCR 丢掉），每个无编号段落依次算一条
    const beforeNumbered = roman && entries.every(item => item.ocr)
    if (beforeNumbered && (!entry || startsParagraph)) {
      entry = { n: entries.length + 1, text: line, ocr: 'initial-missing' }
      entries.push(entry)
      warn(key, 'la-first-entry-initial', line.slice(0, 40))
      continue
    }
    if (entry)
      entry.text += ` ${line}`
  }
  let hyphenFixes = 0
  // OCR 行末断词："epí- scopus" → "epíscopus"（只处理连字符后接小写字母的情形）
  for (const item of entries) {
    item.text = item.text.replace(/(\p{L})-\s+(\p{Ll})/gu, (_, a, b) => { hyphenFixes++; return a + b })
  }
  return { roman, entries, hyphenFixes }
}

// ---------------------------------------------------------------- 中文
function stripMd(text) {
  return text
    .replace(/\\([.*])/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseChinese(markdown) {
  const lines = markdown.split(/\r?\n/)
  const heads = []
  lines.forEach((line, i) => {
    if (/^##\s+.+月.+日\s*$/.test(line))
      heads.push(i)
  })
  const days = new Map()
  heads.forEach((from, index) => {
    const to = heads[index + 1] ?? lines.length
    const block = lines.slice(from, to)
    const heading = block[0].replace(/^##\s+/, '').trim()
    const dieLine = block.find(line => /\*\*Die\s+/.test(line)) ?? ''
    const date = monthDayFromDie(dieLine)
    if (!date) {
      warn(heading, 'zh-no-die-line', '找不到 **Die … ** 行')
      return
    }
    const key = `${pad(date.month)}-${pad(date.day)}`
    const dieMatch = /\*\*([^*]+)\*\*\s*·\s*(.+)$/.exec(dieLine)
    const notesAt = block.findIndex(line => /^###\s+.*校注/.test(line))
    const mainLines = notesAt >= 0 ? block.slice(0, notesAt) : block
    const lunaAt = mainLines.findIndex(line => /^月龄表/.test(line.trim()))
    const luna = []
    const entries = []
    let entry = null
    mainLines.forEach((line, n) => {
      const match = /^\*\*(\d+)(\\?\*)?\\?\.\*\*\s*(.*)$/.exec(line)
      if (match) {
        entry = { n: Number(match[1]), ...(match[2] ? { star: true } : {}), text: stripMd(match[3]) }
        entries.push(entry)
        return
      }
      if (entry) {
        const t = line.trim()
        if (t && t !== '---')
          entry.text = stripMd(`${entry.text} ${t}`)
        return
      }
      if (lunaAt >= 0 && n > lunaAt && /^>/.test(line.trim()))
        luna.push(line.trim().replace(/^>\s*/, ''))
    })
    const notes = notesAt >= 0
      ? block.slice(notesAt + 1).join('\n').replace(/\n---\s*$/g, '').trim()
      : ''
    if (days.has(key))
      warn(key, 'zh-duplicate-day', heading)
    days.set(key, {
      heading,
      roman: dieMatch ? stripMd(`${dieMatch[1]} · ${dieMatch[2]}`) : '',
      luna,
      entries,
      ...(notes ? { notes } : {}),
    })
  })
  return days
}

// ---------------------------------------------------------------- 合并输出
const latin = parseLatin(readFileSync(args.la, 'utf8'))
const chinese = parseChinese(readFileSync(args.zh, 'utf8'))

// 可选：用 PaddleOCR 重新识别的结果（compare-ocr.mjs --out 的输出）补缺：
//  1) 现有 OCR 丢掉的条目（编号在 paddle 里有、现有里没有）按编号插入，标 src:'paddle'；
//  2) 首条的装饰首字母（现有 OCR 缺，paddle 常能识别），用前 14 个字符核对一致后补回。
const stats = { inserted: 0, initialRestored: 0, initialUnverified: 0 }
// --paddle 可传多个文件（逗号分隔），依次套用：后面的文件只处理前面没解决的天（如 300dpi 复识别的页）
for (const file of args.paddle ? args.paddle.split(',') : []) {
  const fresh = new Map(JSON.parse(readFileSync(file, 'utf8')).map(d => [d.key, d]))
  for (const [key, day] of latin) {
    const other = fresh.get(key)
    if (!other)
      continue
    const first = day.entries[0]
    const b1 = other.entries[0]
    if (first?.ocr === 'initial-missing' && b1 && (b1.noNumber || b1.n === 1)) {
      // paddle 首条有时前面带着月龄表数字残留："13 14 … 23 S ancti"
      const bText = b1.text.replace(/^[\d\s.]+(?=[A-Za-zÆŒ])/, '')
      const bFold = fold(bText)
      // 现有 OCR 的首条常丢掉装饰首字母，甚至开头的一两行（装饰字母旁的缩进行），或把首字母认成 0–3 个乱字符
      // （"remória" 其实是 "Memória"）。在 paddle 文本里找现有文本的开头（前 14 个字符），把它前面多出来的部分补上。
      let hit
      for (const skip of [0, 1, 2, 3]) {
        const at = bFold.indexOf(fold(first.text.slice(skip)).slice(0, 14))
        if (at >= 0 && at <= 400) {
          hit = { skip, at }
          break
        }
      }
      const head = hit ? bText.slice(0, hit.at).replace(/^([A-ZÆŒ])\s+(?=\p{Ll})/u, '$1').trim() : ''
      if (hit && /^[A-ZÆŒ]/.test(head)) {
        // 补回的只是一个装饰首字母时直接相连（"M" + "emória"），否则是整行文字，中间加空格
        first.text = `${head}${head.length === 1 ? '' : ' '}${first.text.slice(hit.skip)}`
        first.ocr = 'initial-restored'
        stats.initialRestored++
      }
      else if (/^[A-ZÆŒ]\s+\p{Ll}/u.test(bText) && b1.score >= 0.9 && bText.length >= 0.7 * first.text.length) {
        // 现有 OCR 的首条已是残缺乱码，没法当锚点；paddle 认出了装饰首字母且置信度高，整条改用 paddle
        first.text = bText.replace(/^([A-ZÆŒ])\s+(?=\p{Ll})/u, '$1')
        first.ocr = 'replaced-by-paddle'
        stats.initialReplaced = (stats.initialReplaced ?? 0) + 1
      }
    }
    const have = new Set(day.entries.map(e => e.n))
    for (const entry of other.entries) {
      if (entry.noNumber || have.has(entry.n))
        continue
      day.entries.push({ n: entry.n, ...(entry.star ? { star: true } : {}), text: entry.text, src: 'paddle' })
      stats.inserted++
    }
    day.entries.sort((a, b) => a.n - b.n)
  }
}
// 可选：--fixes manual-fixes.json，对照 PDF 页图人工校对的开头修正（条目现有文字以 from 开头才替换）
const fixFile = args.fixes ? JSON.parse(readFileSync(args.fixes, 'utf8')) : { fixes: [], absent: [] }
// 拉丁版本身没有、只有西语版（中文据此译出）的条目：不算 OCR 缺口，数据里单独标注
const absent = new Map()
for (const item of fixFile.absent ?? [])
  absent.set(item.key, [...(absent.get(item.key) ?? []), item])
for (const fix of fixFile.fixes) {
  const entry = latin.get(fix.key)?.entries.find(item => item.n === fix.n)
  if (entry?.text.startsWith(fix.from)) {
    entry.text = fix.to + entry.text.slice(fix.from.length)
    entry.ocr = 'manual'
    stats.manual = (stats.manual ?? 0) + 1
  }
  else {
    warn(fix.key, 'manual-fix-not-applied', `第 ${fix.n} 条现有开头与 from 不符`)
  }
}

// 整条替换（manual-fixes.json 的 entries，对 PDF 页图重抄的条目）
for (const fix of (fixFile.entries ?? []).filter(item => item.key)) {
  const entry = latin.get(fix.key)?.entries.find(item => item.n === fix.n)
  if (entry) {
    entry.text = fix.text
    entry.ocr = 'manual'
    stats.manual = (stats.manual ?? 0) + 1
  }
  else {
    warn(fix.key, 'entry-fix-not-applied', `没有第 ${fix.n} 条`)
  }
}

if (args.paddle) {
  // paddle 常把 æ 认成 x（"Romx"、"Maríx"）。用现有 OCR 条目里出现过的词表来修：
  // 带 x 的词若不在词表里、而把某个 x 换成 æ/œ 后在词表里，就改过来。只处理来自 paddle 的内容。
  const vocabulary = new Set()
  for (const day of latin.values()) {
    for (const entry of day.entries) {
      if (entry.src || entry.ocr === 'replaced-by-paddle' || entry.ocr === 'initial-restored')
        continue
      for (const word of entry.text.match(/\p{L}+/gu) ?? [])
        vocabulary.add(word)
    }
  }
  stats.xFixed = 0
  const fixX = text => text.replace(/\p{L}*x\p{L}*/gu, (word) => {
    if (vocabulary.has(word))
      return word
    const positions = [...word].flatMap((c, i) => c === 'x' ? [i] : [])
    for (const i of positions) {
      for (const letter of ['æ', 'œ']) {
        const candidate = word.slice(0, i) + letter + word.slice(i + 1)
        if (vocabulary.has(candidate)) {
          stats.xFixed++
          return candidate
        }
      }
    }
    return word
  })
  for (const day of latin.values()) {
    for (const entry of day.entries) {
      if (entry.src || entry.ocr === 'replaced-by-paddle' || entry.ocr === 'initial-restored')
        entry.text = fixX(entry.text)
    }
  }
  // 合并后重新判断：旧的跳号/首条告警作废，按最终条目重算
  for (let i = warnings.length - 1; i >= 0; i--) {
    if (['la-entry-gap', 'la-first-entry-initial'].includes(warnings[i].kind))
      warnings.splice(i, 1)
  }
  for (const [key, day] of latin) {
    const known = new Set((absent.get(key) ?? []).map(item => item.n))
    day.entries.forEach((entry, index) => {
      const previous = day.entries[index - 1]?.n ?? 0
      let expected = previous + 1
      while (known.has(expected))
        expected++
      if (entry.n !== expected)
        warn(key, 'la-entry-gap', `第 ${previous} 条之后直接是第 ${entry.n} 条`)
    })
    if (day.entries[0]?.ocr === 'initial-missing')
      warn(key, 'la-first-entry-initial', day.entries[0].text.slice(0, 40))
  }
}

// 已知的 OCR 坏法的确定性清理（见 latin-cleanup.mjs；对 PDF 确认过）
cleanLatin(latin, warn, stats)
// 词级修正（manual-fixes.json 的 words，对 PDF 核对的结果）：from 必须在该条里恰好出现一次。放在清理之后，面对的是最终文字
for (const fix of (fixFile.words ?? []).filter(item => item.key)) {
  const entry = latin.get(fix.key)?.entries.find(item => item.n === fix.n)
  const parts = entry?.text.split(fix.from)
  if (parts?.length === 2) {
    entry.text = parts.join(fix.to)
    stats.wordFixes = (stats.wordFixes ?? 0) + 1
  }
  else {
    warn(fix.key, 'word-fix-not-applied', `第 ${fix.n} 条里“${fix.from}”出现 ${parts ? parts.length - 1 : 0} 次`)
  }
}

// 页脚脚注（--footnotes scripts/martyrology/footnotes.json，extract-footnotes.mjs 提取并人工核对）挂到条目上；
// 编号在 OCR 里丢了的脚注用 manual-fixes.json 的 footnotes 手工指定位置
attachFootnotes(latin, args.footnotes ? JSON.parse(readFileSync(args.footnotes, 'utf8')).map(f => ({ ...f, text: koreanBreve(f.text) })) : [], fixFile.footnotes ?? [], warn, stats)

mkdirSync(args.out, { recursive: true })
const manifest = { generated: new Date().toISOString().slice(0, 10), months: {}, totals: { la: 0, zh: 0, both: 0 } }

for (let month = 1; month <= 12; month++) {
  const out = { month, days: {} }
  for (let day = 1; day <= DAYS_IN_MONTH[month - 1]; day++) {
    const key = `${pad(month)}-${pad(day)}`
    const la = latin.get(key) ?? null
    const zh = chinese.get(key) ?? null
    if (!la)
      warn(key, 'la-missing', '拉丁文缺这一天')
    if (la) {
      if (la.entries.length === 0)
        warn(key, 'la-empty', '没有解析出条目')
      if (!la.roman)
        warn(key, 'la-no-roman-date')
      for (const item of la.entries) {
        if (item.text.length > 2500)
          warn(key, 'la-long-entry', `第 ${item.n} 条 ${item.text.length} 字符`)
      }
      if (la.hyphenFixes)
        warn(key, 'la-hyphen-joined', String(la.hyphenFixes))
      manifest.totals.la++
    }
    const missing = absent.get(key) ?? []
    if (zh) {
      manifest.totals.zh++
      if (la && la.entries.length + missing.length !== zh.entries.length)
        warn(key, 'count-differs', `拉丁 ${la.entries.length} 条 / 中文 ${zh.entries.length} 条`)
      for (const item of missing) {
        const entry = zh.entries.find(e => e.n === item.n)
        if (entry)
          entry.esOnly = true
      }
    }
    if (la && zh)
      manifest.totals.both++
    out.days[key] = {
      ...(la ? { la: { roman: la.roman, entries: la.entries, ...(missing.length ? { absent: missing.map(({ n, note }) => ({ n, note })) } : {}) } } : {}),
      ...(zh ? { zh } : {}),
    }
  }
  const file = `${pad(month)}.json`
  const text = JSON.stringify(out)
  writeFileSync(join(args.out, file), text)
  manifest.months[pad(month)] = {
    file,
    bytes: Buffer.byteLength(text),
    la: Object.values(out.days).filter(d => d.la).length,
    zh: Object.values(out.days).filter(d => d.zh).length,
  }
}
for (const key of chinese.keys()) {
  const [m, d] = key.split('-').map(Number)
  if (d > DAYS_IN_MONTH[m - 1])
    warn(key, 'zh-invalid-date')
}
manifest.warnings = warnings.filter(w => !['count-differs', 'la-hyphen-joined'].includes(w.kind))
manifest.countDiffers = warnings.filter(w => w.kind === 'count-differs').map(w => `${w.key} ${w.detail}`)
manifest.paddle = args.paddle ? stats : null
manifest.hyphenDays = warnings.filter(w => w.kind === 'la-hyphen-joined').length
writeFileSync(join(args.out, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(JSON.stringify({ totals: manifest.totals, months: manifest.months, warnings: manifest.warnings.length, countDiffers: manifest.countDiffers.length, hyphenDays: manifest.hyphenDays }, null, 2))
