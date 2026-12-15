#!/usr/bin/env node
// 每日读经卡片数据（public/data/siddur/）。构建前手动运行，生成的 JSON 提交进仓库；网页运行时只读这些 JSON。
//
//   node scripts/siddur/build-readings.mjs [--from=YYYY-MM-DD] [--days=400]
//
// 日期范围：从 --from 所在月的 1 日起，到 from+days 所在月的月末止（整月成文件）。默认 from = 今天。
// 规则与来源：
//  - 希伯来日期、节日、每天的读经段落：@hebcal/core、@hebcal/leyning（只在本脚本里用，不进前端）；海外（diaspora）。
//  - 当日诗篇：Sefaria《Siddur Ashkenaz》Song of the Day（平日）与 Mizmor Shir L'Yom HaShabbat（安息日）两个节点
//    链接到的诗篇（/api/links），不手写诗篇编号。
//  - 经文：Sefaria /api/v3/texts，希伯来 Tanach with Ta'amei Hamikra（公有领域）、英文 JPS 1917（公有领域）。
//    请求串行、间隔 1.5 秒；结果缓存在 scripts/siddur/.cache/（不提交），重跑不再请求。
// 每项读经分 torah / haftara / megillah（普珥节前夕的以斯帖记、阿布月九日前夕的耶利米哀歌）三组引用。
// 当天有读经（安息日、节日、月朔、斋日、周一/四等）就用当天的；没有就用本周安息日的段落（kind = 'week'）。
import fs from 'node:fs'
import path from 'node:path'
import { HDate, HebrewCalendar } from '@hebcal/core'
import { getLeyningOnDate } from '@hebcal/leyning'

const SEFARIA = 'https://www.sefaria.org'
const HE_VERSION = 'Tanach with Ta\'amei Hamikra'
const EN_VERSION = 'The Holy Scriptures: A New Translation (JPS 1917)'
const SIDDUR_WEEKDAY = 'Siddur Ashkenaz, Weekday, Shacharit, Concluding Prayers, Song of the Day'
const SIDDUR_SHABBAT = 'Siddur Ashkenaz, Shabbat, Musaf LeShabbat, Mizmor Shir L\'Yom HaShabbat'
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const IL = false
const OUT = path.resolve('public/data/siddur')
const CACHE = path.resolve('scripts/siddur/.cache')
const DELAY_MS = 1500

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')))
const from = args.from ? parseIso(args.from) : new Date()
const days = Number(args.days || 400)

const pkg = name => JSON.parse(fs.readFileSync(path.resolve('node_modules', name, 'package.json'), 'utf8')).version
const CALENDAR_SOURCE = `@hebcal/core ${pkg('@hebcal/core')}, @hebcal/leyning ${pkg('@hebcal/leyning')} (diaspora)`

// ---- Sefaria ----
let lastRequest = 0
async function sefaria(apiPath) {
  fs.mkdirSync(CACHE, { recursive: true })
  const file = path.join(CACHE, `${encodeURIComponent(apiPath).slice(0, 200)}.json`)
  if (fs.existsSync(file))
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  const wait = lastRequest + DELAY_MS - Date.now()
  if (wait > 0)
    await new Promise(r => setTimeout(r, wait))
  lastRequest = Date.now()
  const res = await fetch(SEFARIA + apiPath)
  if (!res.ok)
    throw new Error(`Sefaria ${res.status}: ${apiPath}`)
  const json = await res.json()
  fs.writeFileSync(file, JSON.stringify(json))
  return json
}

const linksOf = ref => sefaria(`/api/links/${encodeURIComponent(ref)}?with_text=0`)

async function fetchText(ref) {
  const q = `version=${encodeURIComponent(`hebrew|${HE_VERSION}`)}&version=${encodeURIComponent(`english|${EN_VERSION}`)}&return_format=text_only`
  const d = await sefaria(`/api/v3/texts/${encodeURIComponent(ref)}?${q}`)
  if (d.warnings?.length)
    throw new Error(`Sefaria 警告 ${ref}: ${JSON.stringify(d.warnings)}`)
  const lang = l => {
    const v = d.versions.find(x => x.language === l)
    if (!v)
      throw new Error(`Sefaria 没有返回 ${l} 文本：${ref}`)
    return {
      version: v.versionTitle,
      license: v.license,
      source: v.versionSource,
      verses: label(d.sections, v.text),
    }
  }
  return {
    ref: d.ref,
    source: 'Sefaria',
    url: `${SEFARIA}/${encodeURIComponent(d.ref.replace(/ /g, '_'))}`,
    he: lang('he'),
    en: lang('en'),
  }
}

// 文本 → [["44:18", "…"], …]；单节时 Sefaria 返回字符串，跨章时返回二维数组（首章从起始节开始，其后各章从 1 开始）
function label(sections, text) {
  if (typeof text === 'string')
    text = [text]
  const ch0 = Number(sections[0])
  const v0 = sections[1] ? Number(sections[1]) : 1
  const chapters = Array.isArray(text[0]) ? text : [text]
  return chapters.flatMap((verses, i) =>
    verses.map((t, j) => [`${ch0 + i}:${(i === 0 ? v0 : 1) + j}`, t]))
}

// ---- 当日诗篇（来自 siddur 节点的诗篇链接） ----
const isPsalm = l => l.ref.startsWith('Psalms ')
const segOf = l => Number(l.anchorRef.split(' ').pop())

async function songOfTheDay() {
  const weekday = await linksOf(SIDDUR_WEEKDAY)
  // 节点结构（实测）：1 = 说明；之后每天 3 段：标签、“今天是…”、诗篇。周日诗篇在第 4 段。
  const result = {}
  WEEKDAYS.forEach((name, i) => {
    const seg = 4 + 3 * i
    const ls = weekday.filter(l => isPsalm(l) && segOf(l) === seg)
    const pick = ls.find(l => /:\d+-/.test(l.ref)) || ls[0]
    if (!pick)
      throw new Error(`${SIDDUR_WEEKDAY} 第 ${seg} 段没有诗篇链接`)
    result[i] = { ref: pick.ref, siddur: `${SIDDUR_WEEKDAY} ${seg}` }
  })
  const shabbat = (await linksOf(SIDDUR_SHABBAT)).filter(isPsalm)
  // 安息日：各段链接到同一篇诗篇的不同节，取首节到末节
  const chapter = new Set(shabbat.map(l => l.ref.match(/^Psalms (\d+)/)[1]))
  if (chapter.size !== 1)
    throw new Error(`${SIDDUR_SHABBAT} 链接到不止一篇诗篇：${[...chapter]}`)
  const spans = shabbat.map((l) => {
    const m = l.ref.match(/^Psalms \d+:(\d+)(?:-(?:\d+:)?(\d+))?$/) // "Psalms 92:1"、"Psalms 92:2-16"
    if (!m)
      throw new Error(`无法解析诗篇引用：${l.ref}`)
    return [Number(m[1]), Number(m[2] || m[1])]
  })
  const first = Math.min(...spans.map(s => s[0]))
  const last = Math.max(...spans.map(s => s[1]))
  result[6] = { ref: `Psalms ${[...chapter][0]}:${first}-${last}`, siddur: SIDDUR_SHABBAT }
  return result
}

// ---- 读经 ----
const partRef = p => `${p.k} ${p.b}-${p.e}`

function rangeOf(aliyot) {
  const keys = Object.keys(aliyot).filter(k => k !== 'M')
  const first = aliyot[keys[0]]
  const last = aliyot[keys[keys.length - 1]]
  return [partRef({ k: first.k, b: first.b, e: last.e })]
}

function torahParts(l) {
  if (l.summaryParts)
    return l.summaryParts.map(partRef)
  const aliyot = l.fullkriyah || l.weekday
  return aliyot ? rangeOf(aliyot) : []
}

function haftaraParts(l) {
  if (!l.haft)
    return []
  return [l.haft].flat().map(partRef)
}

function readingsOn(hd) {
  return (getLeyningOnDate(hd, IL, true) || []).map(l => ({
    name: { en: l.name.en, he: l.name.he },
    type: l.type,
    torah: torahParts(l),
    haftara: haftaraParts(l),
    megillah: l.megillah ? rangeOf(l.megillah) : [],
  }))
}

// ---- 日期 ----
function parseIso(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const pad = n => String(n).padStart(2, '0')
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

async function main() {
  const start = new Date(from.getFullYear(), from.getMonth(), 1)
  const until = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days)
  const end = new Date(until.getFullYear(), until.getMonth() + 1, 0)

  const psalms = await songOfTheDay()
  const months = new Map()
  const refs = new Set(Object.values(psalms).map(p => p.ref))

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const hd = new HDate(d)
    let readings = readingsOn(hd)
    let kind = 'today'
    if (!readings.length) {
      const shabbat = new Date(d)
      shabbat.setDate(d.getDate() + (6 - d.getDay()))
      readings = readingsOn(new HDate(shabbat)).map(r => ({ ...r, date: iso(shabbat) }))
      kind = 'week'
    }
    for (const r of readings)
      [...r.torah, ...r.haftara, ...r.megillah].forEach(ref => refs.add(ref))

    const monthKey = `${d.getFullYear()}/${pad(d.getMonth() + 1)}`
    if (!months.has(monthKey))
      months.set(monthKey, { days: {}, refs: new Set() })
    const month = months.get(monthKey)
    const psalm = psalms[d.getDay()]
    month.days[`${pad(d.getMonth() + 1)}-${pad(d.getDate())}`] = {
      hebrewDate: { en: hd.render('en'), he: hd.renderGematriya() },
      holidays: (HebrewCalendar.getHolidaysOnDate(hd, IL) || []).map(e => ({ en: e.render('en'), he: e.render('he') })),
      kind,
      readings,
      psalm,
    }
    for (const r of readings)
      [...r.torah, ...r.haftara, ...r.megillah].forEach(ref => month.refs.add(ref))
    month.refs.add(psalm.ref)
  }

  console.log(`${iso(start)} – ${iso(end)}：${refs.size} 段文本`)
  const texts = {}
  let n = 0
  for (const ref of refs) {
    texts[ref] = await fetchText(ref)
    if (++n % 20 === 0)
      console.log(`  已取 ${n}/${refs.size}`)
  }

  fs.mkdirSync(OUT, { recursive: true })
  for (const [key, month] of months) {
    const file = path.join(OUT, `${key}.json`)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const monthTexts = Object.fromEntries([...month.refs].sort().map(r => [r, texts[r]]))
    fs.writeFileSync(file, `${JSON.stringify({ calendar: CALENDAR_SOURCE, days: month.days, texts: monthTexts })}\n`)
  }
  const manifest = {
    from: iso(start),
    to: iso(end),
    generated: new Date().toISOString(),
    calendar: CALENDAR_SOURCE,
    psalms: { weekdaySource: SIDDUR_WEEKDAY, shabbatSource: SIDDUR_SHABBAT },
    versions: { he: HE_VERSION, en: EN_VERSION },
    months: [...months.keys()],
  }
  fs.writeFileSync(path.join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`写出 ${months.size} 个月份文件到 ${path.relative(process.cwd(), OUT)}/`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
