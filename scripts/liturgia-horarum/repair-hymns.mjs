// Make the Chinese of every hymn row correspond to the Latin hymn printed beside it.
//
//   node scripts/liturgia-horarum/repair-zh-pairing.mjs   (writes zh/fixes.json)
//   node scripts/liturgia-horarum/repair-hymns.mjs        (reads and rewrites it; run second, idempotent)
//
// The two Chinese sources print, for a hymn, the text of the particular day they were transcribed from. Three
// kinds of damage follow when the Latin (the typical edition) prints another hymn or the hymn alone:
//   1. the Chinese runs on past the hymn: the next section (the Benedictus, or "--cd start--") is appended;
//   2. two hymns joined by "或：" / "赞美诗" (the book's alternative hymns): one text for two Latin hymns;
//   3. one Chinese hymn paired with several different Latin hymns of a common (the Chinese book has fewer
//      hymns than the Latin): at most one of them is its translation.
// Repair: (1) cut after the hymn's Amen; (2) take the segment that belongs to this Latin hymn (SEGMENT);
// (3) of the Latin hymns sharing one Chinese text, those in KEEP (checked by hand against the Latin: see
// progress.md) keep it as a translation (kind 't'); for the rest it is the Chinese book's own hymn at that place,
// so it is marked kind 's' and the page shows it with the note 文本不对应 (DECISIONS.md 2026-11-04 of the zh
// project: Latin and Chinese each keep their own text; nothing is hidden).
//
// Rows with a hand fix (zh-hand-fixes.json) are left alone. Writes artifacts/scratch/hymn-nulled.tsv (the rows
// that lost their Chinese) for review.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'public/data/liturgia-horarum'
const VERSIONS = ['hkdlc', 'wanyou']
const load = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'))

/** the Latin hymns (first three words, no accents) whose Chinese is a translation of them */
const KEEP = new Set([
  'te lucis ante', 'nunc sancte nobis', 'rector potens verax', 'rerum deus tenax', 'a solis ortus',
  'christe pastorum caput', 'o sator rerum', 'fulgentis auctor aetheris', 'sol ecce lentus',
  'iesu corona virginum', 'doctor aeternus coleris', 'rex gloriose martyrum', 'urbs ierusalem beata',
  'ave maris stella', 'quem terra pontus', 'o gloriosa domina', 'o sancta mundi', 'agnoscat omne saeculum',
  'ad cenam agni', 'aurora lucis rutilat', 'o nata lux', 'exsultet caelum laudibus',
  'te saeculorum principem', 'antra deserti teneris', 'hic est dies',
])
/** which of the Chinese segments (alternative hymns) is the translation of this Latin hymn; default 0 */
const SEGMENT = { 'laetare caelum desuper': 1, 'o sempiternae curiae': 1 }

const words = la => la.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[æǽ]/g, 'ae').replace(/œ/g, 'oe').replace(/[^a-z ]+/g, ' ').trim().split(/\s+/)
const incipit = la => words(la).slice(0, 3).join(' ')

const AMEN = /(?:阿们|亚孟|阿門|亞孟)[。.]?$/
const SECTION = /^--[a-z]{2} start--$/
const ALT = /^(?:或[：:]?|赞美诗$|讚美詩$|讚美诗$)/

/** the hymn's own lines: cut at a section tag, split into alternative hymns at "或："/"赞美诗", cut after the Amen */
function segments(text) {
  let lines = text.split('\n').map(s => s.trim())
  const tag = lines.findIndex(l => SECTION.test(l))
  if (tag >= 0)
    lines = lines.slice(0, tag)
  const segs = [[]]
  for (const line of lines) {
    if (ALT.test(line)) {
      const rest = line.replace(/^或[：:]?/, '').trim()
      if (segs.at(-1).length)
        segs.push([])
      if (rest && !/^(?:赞美诗|讚美詩|讚美诗)$/.test(rest))
        segs.at(-1).push(rest)
    }
    else {
      segs.at(-1).push(line)
    }
  }
  return segs.map((lines) => {
    lines = lines.filter(Boolean)
    const amen = lines.findIndex((l, i) => i >= 7 && AMEN.test(l))
    return amen >= 0 ? lines.slice(0, amen + 1) : lines
  }).filter(lines => lines.length)
}

const fixes = load('zh/fixes.json')
const hand = JSON.parse(readFileSync('scripts/liturgia-horarum/zh-hand-fixes.json', 'utf8'))
const stats = { cut: 0, picked: 0, nulled: 0, kept: 0 }
const report = []

for (const ver of VERSIONS) {
  // every hymn row with its text after steps 1 and 2
  const items = []
  for (const dir of ['titles', 'common']) {
    for (const file of readdirSync(join(ROOT, 'zh/rows', dir))) {
      if (file === 'index.json')
        continue
      const rows = load(`zh/rows/${dir}/${file}`)
      const zhAll = load(`zh/${ver}/${dir}/${file}`)
      const zhBlocks = zhAll.blocks ?? zhAll
      const title = dir === 'titles' ? load(`titles/${file}`).title : ''
      for (const [id, list] of Object.entries(rows)) {
        list.forEach(([la], i) => {
          if (!/<div class="hymn"/.test(la) || hand[id]?.[i])
            return
          const own = fixes[id]?.[i]
          const z = own && ver in own ? own[ver] : zhBlocks[id]?.[i]
          if (!z || !['t', 's', 'o'].includes(z[0]))
            return
          const segs = segments(z[1])
          if (!segs.length)
            return
          const inc = incipit(la)
          const pick = segs[SEGMENT[inc] ?? 0] ?? segs[0]
          const text = pick.join('\n')
          const changed = text !== z[1]
          if (changed)
            stats[segs.length > 1 ? 'picked' : 'cut']++
          items.push({ id, i, inc, z, text, changed, title })
        })
      }
    }
  }
  // one Chinese text under several Latin hymns
  const groups = new Map()
  const keyOf = item => item.text.split('\n').slice(0, 4).join('').replace(/[^\u3400-\u9fff]/g, '')
  for (const item of items) {
    if (!groups.has(keyOf(item)))
      groups.set(keyOf(item), new Set())
    groups.get(keyOf(item)).add(item.inc)
  }
  for (const item of items) {
    const shared = groups.get(keyOf(item)).size > 1
    if (shared && !KEEP.has(item.inc)) {
      // the Chinese book's own hymn at this place: shown beside the Latin with the note 文本不对应 (kind 's')
      ;((fixes[item.id] ??= {})[item.i] ??= {})[ver] = [item.z[0] === 't' ? 's' : item.z[0], item.text, ...item.z.slice(2)]
      stats.nulled++
      report.push(`${ver}\t${item.id.slice(0, 8)}:${item.i}\t${item.inc}\t${item.title}\t${item.text.split('\n').slice(0, 2).join('')}`)
      continue
    }
    if (shared)
      stats.kept++
    if (item.changed)
      ((fixes[item.id] ??= {})[item.i] ??= {})[ver] = [item.z[0], item.text, ...item.z.slice(2)]
  }
}

writeFileSync(join(ROOT, 'zh/fixes.json'), JSON.stringify(fixes))
writeFileSync('artifacts/scratch/hymn-nulled.tsv', `${report.join('\n')}\n`)
console.log(stats)
