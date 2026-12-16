#!/usr/bin/env node
// 每日祷文（完整祷文页）数据：平日三次祈祷（阶段一）。构建前手动运行，生成的 JSON 提交进仓库；网页运行时只读这些 JSON。
//
//   node scripts/siddur/build-prayers.mjs [--from=YYYY-MM-DD] [--to=YYYY-MM-DD] [--download-export]
//
// 文本：Sefaria-Export（用户决定 D3）里《Siddur Ashkenaz》的 Metsudah 希伯来文与英文两个版本（CC-BY，D1），
//   读自 scripts/siddur/.cache/export/{he,en}-metsudah.json（不提交）。--download-export 时先从 Export 的
//   Google Cloud Storage 下载这两个文件（两次请求，间隔 2 秒），不向 Sefaria API 发请求。
//   脚本记下两个文件的 sha256，写进输出，便于核对用的是哪一份。
// 规则：scripts/siddur/weekday-rules.mjs（逐叶，来源写在每条规则旁）。
// 日历：@hebcal/core（只在本脚本里用，不进前端）。
//
// 输出：
//   public/data/siddur/text/weekday-{shacharit,minchah,maariv}.json   全文（逐叶逐段，希伯来文、英文、脚注）
//   public/data/siddur/prayers/YYYY/MM.json                            每天三次祈祷各显示哪些叶节点与段落
//   public/data/siddur/prayers/manifest.json
// 日期范围默认与每日读经数据相同（public/data/siddur/manifest.json 的 from / to）。
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { flags, HDate, HebrewCalendar, months, tachanun } from '@hebcal/core'
import { getLeyningOnDate } from '@hebcal/leyning'
import { HIDDEN, RULES, SOURCES } from './weekday-rules.mjs'

const EXPORT_BASE = 'https://storage.googleapis.com/sefaria-export/json/Liturgy/Siddur/Siddur%20Ashkenaz'
const EXPORT_FILES = {
  he: `${EXPORT_BASE}/Hebrew/The%20Metsudah%20siddur%2C%201981.json`,
  en: `${EXPORT_BASE}/English/Translation%20based%20on%20the%20Metsudah%20linear%20siddur%2C%20by%20Avrohom%20Davis%2C%201981.json`,
}
const CACHE = path.resolve('scripts/siddur/.cache/export')
const DATA = path.resolve('public/data/siddur')
const SERVICES = [
  { key: 'shacharit', part: 'Shacharit', prefix: 'wsh', zh: '早祷' },
  { key: 'minchah', part: 'Minchah', prefix: 'wmi', zh: '午祷' },
  { key: 'maariv', part: 'Maariv', prefix: 'wma', zh: '晚祷' },
]

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')))
const readingsManifest = JSON.parse(fs.readFileSync(path.join(DATA, 'manifest.json'), 'utf8'))
const FROM = args.from || readingsManifest.from
const TO = args.to || readingsManifest.to

const pkg = name => JSON.parse(fs.readFileSync(path.resolve('node_modules', name, 'package.json'), 'utf8')).version
const CALENDAR_SOURCE = `@hebcal/core ${pkg('@hebcal/core')}, @hebcal/leyning ${pkg('@hebcal/leyning')} (diaspora)`

// ---------------------------------------------------------------- 文本

async function download() {
  fs.mkdirSync(CACHE, { recursive: true })
  let first = true
  for (const [lang, url] of Object.entries(EXPORT_FILES)) {
    if (!first)
      await new Promise(r => setTimeout(r, 2000))
    first = false
    const res = await fetch(url)
    if (!res.ok)
      throw new Error(`Export ${res.status}: ${url}`)
    fs.writeFileSync(path.join(CACHE, `${lang}-metsudah.json`), Buffer.from(await res.arrayBuffer()))
    console.log(`下载 ${lang}：${url}`)
  }
}

function readExport(lang) {
  const file = path.join(CACHE, `${lang}-metsudah.json`)
  if (!fs.existsSync(file))
    throw new Error(`没有 ${path.relative(process.cwd(), file)}；用 --download-export 下载`)
  const buf = fs.readFileSync(file)
  return { json: JSON.parse(buf.toString('utf8')), sha256: crypto.createHash('sha256').update(buf).digest('hex') }
}

const ALLOWED = new Set(['b', 'i', 'small', 'big', 'br', 'sup'])
const TAG = /<(\/?)([a-z0-9]+)\b[^>]*>/gi
const escapeText = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 只保留 b、i、small、big、br、sup，去掉所有属性；其他标签去掉、保留文字。标签不配对时整段去标签。 */
export function sanitize(html) {
  let out = ''
  let last = 0
  const depth = {}
  for (const m of html.matchAll(TAG)) {
    out += escapeText(html.slice(last, m.index))
    last = m.index + m[0].length
    const tag = m[2].toLowerCase()
    if (!ALLOWED.has(tag))
      continue
    if (tag === 'br') {
      out += '<br>'
      continue
    }
    depth[tag] = (depth[tag] || 0) + (m[1] ? -1 : 1)
    if (depth[tag] < 0)
      return escapeText(html.replace(TAG, ''))
    out += `<${m[1]}${tag}>`
  }
  out += escapeText(html.slice(last))
  if (Object.values(depth).some(d => d !== 0))
    return escapeText(html.replace(TAG, ''))
  return out
}

/**
 * 脚注：Export 的英文写成 <sup class="footnote-marker">N</sup><i class="footnote">…</i>，脚注里还可能嵌套 <i>，
 * 所以按 <i> 的层数找结束标签。正文里换成 <sup>N</sup>，脚注内容另存。
 */
export function extractFootnotes(html) {
  const fn = []
  let out = ''
  let pos = 0
  const MARK = /<sup class="footnote-marker">([^<]*)<\/sup>\s*<i class="footnote">/g
  for (;;) {
    MARK.lastIndex = pos
    const m = MARK.exec(html)
    if (!m)
      break
    out += html.slice(pos, m.index)
    let i = m.index + m[0].length
    let depth = 1
    const tag = /<(\/?)i\b[^>]*>/g
    tag.lastIndex = i
    let t
    while (depth > 0 && (t = tag.exec(html))) {
      depth += t[1] ? -1 : 1
      if (depth === 0) {
        fn.push([m[1].trim(), sanitize(html.slice(i, t.index)).trim()])
        i = t.index + t[0].length
      }
    }
    if (depth > 0)
      throw new Error(`脚注没有结束标签：${html.slice(m.index, m.index + 80)}`)
    out += `<sup>${m[1].trim()}</sup>`
    pos = i
  }
  out += html.slice(pos)
  return { html: out, fn }
}

const plain = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

/** 英文礼规说明：去掉脚注后，斜体文字占全部文字的 60% 以上（礼规整段斜体，只有个别词如 Tachanun 用正体）。 */
export function isEnglishRubric(html) {
  const text = plain(html.replace(/<sup>[^<]*<\/sup>/g, ''))
  if (!text)
    return false
  let italic = 0
  let depth = 0
  for (const part of html.replace(/<sup>[^<]*<\/sup>/g, '').split(/(<\/?i>)/)) {
    if (part === '<i>')
      depth++
    else if (part === '</i>')
      depth--
    else if (depth > 0)
      italic += plain(part).length
  }
  return italic / text.length >= 0.6
}

// 元音点、诵读符号（不含 maqaf、paseq、sof pasuq 等标点）
const NIQQUD = /[֑-ׇֽֿׁׂׅׄ]/
/** 希伯来文礼规说明：有希伯来字母但完全不带元音点（书中礼规不加点，祷文都加点）。 */
export function isHebrewRubric(html) {
  const text = plain(html)
  return /[א-ת]/.test(text) && !NIQQUD.test(text)
}

function schemaLeaves(node, trail) {
  if (!node.nodes)
    return [trail]
  return node.nodes.flatMap(c => schemaLeaves(c, [...trail, c]))
}

const get = (obj, keys) => keys.reduce((o, k) => (o == null ? o : o[k]), obj)

function buildTexts(en, he) {
  const weekday = en.json.schema.nodes.find(n => n.enTitle === 'Weekday')
  const result = {}
  const stats = { footnotes: 0, enRubric: 0, heRubric: 0, emptyLeaves: [] }
  for (const svc of SERVICES) {
    const part = weekday.nodes.find(n => n.enTitle === svc.part)
    const leaves = schemaLeaves(part, [])
    const out = { order: [], leaves: {} }
    leaves.forEach((trail, idx) => {
      const no = idx + 1
      if (HIDDEN[svc.part][no])
        return
      const keys = ['Weekday', svc.part, ...trail.map(n => n.enTitle)]
      const enSegs = get(en.json.text, keys)
      const heSegs = get(he.json.text, keys)
      if (!Array.isArray(enSegs) || !Array.isArray(heSegs))
        throw new Error(`叶节点不是段落数组：${keys.join(' / ')}`)
      const n = Math.max(enSegs.length, heSegs.length)
      const segs = []
      for (let i = 0; i < n; i++) {
        const rawEn = enSegs[i] || ''
        const rawHe = heSegs[i] || ''
        const { html: enHtml, fn } = extractFootnotes(rawEn)
        const seg = { en: sanitize(enHtml).trim(), he: sanitize(rawHe).trim() }
        if (seg.en && isEnglishRubric(seg.en)) {
          seg.er = 1
          stats.enRubric++
        }
        if (seg.he && isHebrewRubric(seg.he)) {
          seg.hr = 1
          stats.heRubric++
        }
        if (fn.length) {
          seg.fn = fn
          stats.footnotes += fn.length
        }
        segs.push(seg)
      }
      const id = `${svc.prefix}.${String(no).padStart(3, '0')}`
      if (!segs.some(s => s.en || s.he))
        stats.emptyLeaves.push(id)
      out.order.push(id)
      out.leaves[id] = {
        no,
        ref: `Siddur Ashkenaz, ${keys.join(', ')}`,
        // 标题层级：第一层是该次祈祷下的大段（如 Amidah），其余是叶节点
        group: { en: trail[0].enTitle, he: trail[0].heTitle },
        title: { en: trail.slice(1).map(t => t.enTitle).join(' / ') || trail[0].enTitle, he: trail.slice(1).map(t => t.heTitle).join(' / ') || trail[0].heTitle },
        segs,
      }
    })
    result[svc.key] = out
  }
  return { result, stats }
}

// ---------------------------------------------------------------- 日历

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function parseIso(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const isLeapCivil = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

const holidaysOn = hd => HebrewCalendar.getHolidaysOnDate(hd, false) || []

/** 阶段一只做“普通平日”：返回不支持的原因，支持则返回 null。 */
export function unsupportedReason(date) {
  const hd = new HDate(date)
  if (date.getDay() === 6)
    return '安息日'
  const fl = holidaysOn(hd).reduce((a, e) => a | e.getFlags(), 0)
  if (fl & flags.CHAG)
    return '节日'
  if (fl & flags.CHOL_HAMOED)
    return '中间节日'
  if (fl & flags.ROSH_CHODESH)
    return '月朔'
  if (fl & (flags.MAJOR_FAST | flags.MINOR_FAST))
    return '斋日'
  const chanukah = hd.abs() - new HDate(25, months.KISLEV, hd.getFullYear()).abs()
  if (chanukah >= 0 && chanukah <= 7)
    return '光明节'
  const adar = hd.isLeapYear() ? months.ADAR_II : months.ADAR_I
  if (hd.getMonth() === adar && (hd.getDate() === 14 || hd.getDate() === 15))
    return '普珥节'
  if (hd.getMonth() === months.TISHREI && hd.getDate() <= 10)
    return '悔罪十日'
  return null
}

const isPesachSheini = hd => hd.getMonth() === months.IYYAR && hd.getDate() === 14
const isShushanPurimKatan = hd => hd.isLeapYear() && hd.getMonth() === months.ADAR_I && hd.getDate() === 15
/**
 * 书中礼规（Shacharit, Amidah, Concluding Passage 5）明列为不念 Tachanun、而 @hebcal/core 记为照念或“有些会众不念”的日子：
 * Pesach Sheini（以珥月 14 日）、闰年第一亚达月 15 日。照书（D13），页面上注明两者不同。
 */
function bookNoTachanun(hd) {
  if (isPesachSheini(hd))
    return '书中礼规把 Pesach Sheini（以珥月 14 日）列为不念 Tachanun 的日子，本页照书；@hebcal/core 的规则表记为“有些会众不念”。'
  if (isShushanPurimKatan(hd))
    return '书中礼规把闰年第一亚达月 14、15 日列为不念 Tachanun 的日子，本页照书；@hebcal/core 的规则表只列 14 日。'
  return null
}
const isErevRH = hd => hd.getMonth() === months.ELUL && hd.getDate() === 29

const PENDING_SOME = { rule: 'S1-18', zh: '今天念不念 Tachanun，各会众做法不同；书中列出不念 Tachanun 之日的那段礼规，在 Sefaria 的文本里缺了开头，无法确认本书的做法，这里暂不显示 Tachanun 各段。' }
const PENDING_PREV = { rule: 'S2-03', zh: '明天不念 Tachanun。书中礼规说“前一天的午祷也不念”，而 @hebcal/core 的规则表记这一天的午祷照念，两者不一致，尚未确认，这里暂不显示 Tachanun 各段。' }

/** 早祷念不念 Tachanun：true / false / { rule, zh }（待确认） */
function tachanunShacharit(hd) {
  if (bookNoTachanun(hd))
    return false
  const t = tachanun(hd, false)
  if (t.shacharit && !t.allCongs)
    return PENDING_SOME
  return t.shacharit
}

function tachanunMinchah(hd) {
  if (bookNoTachanun(hd))
    return false
  const next = hd.next()
  if (isPesachSheini(next) || isErevRH(next))
    return PENDING_PREV
  const t = tachanun(hd, false)
  if (!t.mincha)
    return false
  const today = tachanunShacharit(hd)
  const tomorrow = tachanunShacharit(next)
  if (typeof today === 'object' || typeof tomorrow === 'object')
    return PENDING_SOME
  return true
}

/** 夏季（露水句）：逾越节第一天附加祷到住棚节第八日附加祷之间。hd 是该次祈祷所属的希伯来日。 */
function season(hd) {
  const m = hd.getMonth()
  const d = hd.getDate()
  if (m === months.NISAN)
    return d >= 16 ? 'dew' : 'rain'
  if (m >= months.IYYAR && m <= months.ELUL)
    return 'dew'
  if (m === months.TISHREI)
    return d <= 21 ? 'dew' : 'rain'
  return 'rain'
}

/**
 * v'ten tal umatar（海外）：从 12 月 4 日（或 5 日）晚祷起，到逾越节第一天止。书中写“or, on a civil leap year, December 5”，
 * 两种读法：A = 当年（12 月所在年）是闰年；B = 次年 2 月有 29 天。两种结果不同时返回 'pending'（规则 S1-16）。
 */
export function talUmatar(date, evening, hdOfService) {
  const startsBy = (leap) => {
    const y = date.getMonth() === 11 ? date.getFullYear() : date.getFullYear() - 1
    const startDay = leap(y) ? 5 : 4
    const started = date.getFullYear() === y + 1 || date.getDate() > startDay || (date.getDate() === startDay && evening)
    if (!started)
      return 'bracha'
    // 逾越节第一天（该年 12 月之后的那个尼散月 15 日）之前
    const pesach = new HDate(15, months.NISAN, new HDate(new Date(y, 11, 31)).getFullYear())
    return hdOfService.abs() < pesach.abs() ? 'tal' : 'bracha'
  }
  const a = startsBy(y => isLeapCivil(y))
  const b = startsBy(y => isLeapCivil(y + 1))
  return a === b ? a : 'pending'
}

function omerDay(hd) {
  const start = new HDate(16, months.NISAN, hd.getFullYear()).abs()
  const n = hd.abs() - start + 1
  return n >= 1 && n <= 49 ? n : 0
}

const elulSeason = hd => hd.getMonth() === months.ELUL || (hd.getMonth() === months.TISHREI && hd.getDate() <= 22)

function festivalInWeek(saturday) {
  for (let i = 1; i <= 6; i++) {
    const hd = new HDate(addDays(saturday, i))
    if (holidaysOn(hd).some(e => e.getFlags() & flags.CHAG))
      return true
  }
  return false
}

/** 某天某次祈祷的上下文；晚祷属于当晚开始的希伯来日（D8）。不支持时返回 { unsupported }。 */
export function context(date, service) {
  const evening = service === 'maariv'
  const civil = evening ? addDays(date, 1) : date
  const reason = unsupportedReason(civil)
  if (reason)
    return { unsupported: evening ? `今晚开始的希伯来日是${reason}` : reason }
  const hd = new HDate(civil)
  const dow = civil.getDay()
  const ctx = {
    hd,
    dow,
    monThu: dow === 1 || dow === 4,
    season: season(hd),
    tal: talUmatar(date, evening, hd),
    elulSeason: elulSeason(hd),
    erevPesach: hd.getMonth() === months.NISAN && hd.getDate() === 14,
    purimKatan: hd.isLeapYear() && hd.getMonth() === months.ADAR_I && (hd.getDate() === 14 || hd.getDate() === 15),
    omer: evening ? omerDay(hd) : 0,
    motzeiShabbat: evening && date.getDay() === 6,
    festivalWeek: evening && date.getDay() === 6 && festivalInWeek(date),
    notes: [],
  }
  if (service === 'shacharit') {
    ctx.tachanun = tachanunShacharit(hd)
    const leyning = getLeyningOnDate(hd, false)
    ctx.torah = ctx.monThu && !!leyning
    if (ctx.monThu && !leyning)
      throw new Error(`星期一、四没有读经：${iso(date)}`)
  }
  if (service === 'minchah')
    ctx.tachanun = tachanunMinchah(hd)
  if (service !== 'maariv' && bookNoTachanun(hd))
    ctx.notes.push({ zh: bookNoTachanun(hd), src: SOURCES.noTachanunSh })
  return ctx
}

// ---------------------------------------------------------------- 每日计划

/** 把规则表套到一次祈祷上：返回页面要显示的条目列表。 */
export function plan(service, ctx, texts) {
  const svc = SERVICES.find(s => s.key === service)
  const rules = RULES[svc.part]
  const items = []
  let skipRun = null
  for (const id of texts[service].order) {
    const leaf = texts[service].leaves[id]
    const rule = rules[leaf.no]
    const r = rule ? rule(ctx) : null
    if (r?.skip) {
      // 连续、原因相同的省略合成一行
      if (skipRun && skipRun.why === r.skip)
        skipRun.skip.push(id)
      else
        items.push(skipRun = { skip: [id], why: r.skip })
      continue
    }
    skipRun = null
    const item = { id }
    if (r?.segs) {
      const omitted = leaf.segs.length - r.segs.length
      item.segs = r.segs
      if (omitted > 0 && r.why)
        item.omit = { n: omitted, why: r.why }
    }
    if (r?.ph)
      item.ph = r.ph
    if (r?.minyan)
      item.minyan = r.minyan
    if (r?.notes)
      item.notes = r.notes
    if (r?.reading)
      item.reading = true
    items.push(item)
  }
  const out = { items }
  if (ctx.notes.length)
    out.notes = ctx.notes
  return out
}

/** 规则表里条件的检查：每条规则选出的段号都在叶节点范围内 */
function checkPlan(service, p, texts) {
  for (const it of p.items) {
    if (!it.id)
      continue
    const n = texts[service].leaves[it.id].segs.length
    for (const s of [...(it.segs || []), ...(Array.isArray(it.minyan) ? it.minyan : [])]) {
      if (s < 0 || s >= n)
        throw new Error(`${it.id} 没有第 ${s} 段（共 ${n} 段）`)
    }
  }
}

// ---------------------------------------------------------------- main

async function main() {
  if ('download-export' in args)
    await download()
  const en = readExport('en')
  const he = readExport('he')
  for (const [lang, d] of [['en', en], ['he', he]]) {
    if (d.json.license !== 'CC-BY')
      throw new Error(`${lang} 版本的许可证不是 CC-BY：${d.json.license}`)
  }
  const { result: texts, stats } = buildTexts(en, he)

  const version = lang => ({
    title: (lang === 'en' ? en : he).json.versionTitle,
    license: (lang === 'en' ? en : he).json.license,
    source: (lang === 'en' ? en : he).json.versionSource,
    export: EXPORT_FILES[lang],
    sha256: (lang === 'en' ? en : he).sha256,
  })
  const meta = {
    work: 'Siddur Ashkenaz',
    via: 'Sefaria-Export (https://github.com/Sefaria/Sefaria-Export)',
    sefaria: 'https://www.sefaria.org/Siddur_Ashkenaz',
    he: version('he'),
    en: version('en'),
    hidden: HIDDEN,
  }

  fs.mkdirSync(path.join(DATA, 'text'), { recursive: true })
  for (const svc of SERVICES) {
    const file = path.join(DATA, 'text', `weekday-${svc.key}.json`)
    fs.writeFileSync(file, `${JSON.stringify({ meta: { ...meta, service: svc.part }, ...texts[svc.key] })}\n`)
    console.log(`${path.relative(process.cwd(), file)}：${texts[svc.key].order.length} 个叶节点，${fs.statSync(file).size} 字节`)
  }
  console.log(`英文脚注 ${stats.footnotes} 条；英文礼规段 ${stats.enRubric}，希伯来文礼规段 ${stats.heRubric}；无文字的叶节点：${stats.emptyLeaves.join('、')}`)

  // 每日计划，按月分文件；同一个月里相同的计划只存一次
  const monthsOut = new Map()
  const outDir = path.join(DATA, 'prayers')
  fs.rmSync(outDir, { recursive: true, force: true })
  const counts = { shacharit: 0, minchah: 0, maariv: 0 }
  for (let d = parseIso(FROM); d <= parseIso(TO); d = addDays(d, 1)) {
    const key = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`
    if (!monthsOut.has(key))
      monthsOut.set(key, { days: {}, plans: {}, index: new Map() })
    const month = monthsOut.get(key)
    const day = {}
    for (const svc of SERVICES) {
      const ctx = context(d, svc.key)
      if (ctx.unsupported) {
        day[svc.key] = { unsupported: ctx.unsupported }
        continue
      }
      const p = plan(svc.key, ctx, texts)
      checkPlan(svc.key, p, texts)
      const sig = JSON.stringify(p)
      if (!month.index.has(sig)) {
        const pid = `${svc.prefix}${month.index.size + 1}`
        month.index.set(sig, pid)
        month.plans[pid] = p
      }
      day[svc.key] = { plan: month.index.get(sig), hebrewDate: { en: ctx.hd.render('en'), he: ctx.hd.renderGematriya() } }
      if (svc.key === 'shacharit' && ctx.torah)
        day[svc.key].torah = true
      counts[svc.key]++
    }
    month.days[iso(d).slice(5)] = day
  }
  for (const [key, month] of monthsOut) {
    const file = path.join(outDir, `${key}.json`)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, `${JSON.stringify({ calendar: CALENDAR_SOURCE, days: month.days, plans: month.plans })}\n`)
  }
  const manifest = {
    from: FROM,
    to: TO,
    generated: new Date().toISOString(),
    calendar: CALENDAR_SOURCE,
    phase: '阶段一：平日三次祈祷',
    texts: Object.fromEntries(SERVICES.map(s => [s.key, `text/weekday-${s.key}.json`])),
    versions: { he: meta.he, en: meta.en },
    months: [...monthsOut.keys()],
  }
  fs.writeFileSync(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`每日计划：${monthsOut.size} 个月份文件；有内容的早祷 ${counts.shacharit} 天、午祷 ${counts.minchah} 天、晚祷 ${counts.maariv} 天`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename ?? new URL(import.meta.url).pathname))
  main().catch((e) => {
    console.error(e)
    process.exit(1)
  })
