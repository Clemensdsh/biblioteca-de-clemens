// 《罗马弥撒经书》2002 拉丁文字层（scripts/missale/out/latin/missal2002.txt，由 artifacts/scratch/pdf-dump.py 导出）
// → scripts/missale/out/parsed/missal-la.json：按“弥撒格式（formulary）”切出进堂咏、集祷经、献礼经、领主咏、领圣体后经等块，保留页码与标题行。
// 用法：node scripts/missale/parse-missal-la.mjs [--stats]
// 只做忠实切分，不改拉丁字；“Per Dóminum.”等简写结语原样保留在 conclusion 字段，展开在 expand 里单独做（见 CONCL）。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = join(dirname(fileURLToPath(import.meta.url)), 'out')
const text = readFileSync(join(base, 'latin', 'missal2002.txt'), 'utf8')
const parts = text.split(/\r?\n<<<PAGE (\d+)>>>\r?\n/)
const pages = []
for (let i = 1; i < parts.length; i += 2) pages.push({ n: +parts[i], lines: parts[i + 1].split(/\r?\n/) })

// 各部分的页范围（PDF 页）。
export const SECTIONS = [
  { id: 'tempore', from: 82, to: 306 },
  { id: 'sanctis', from: 414, to: 535 },
  { id: 'commune', from: 536, to: 592 },
  { id: 'rituales', from: 593, to: 666 },
  { id: 'necessitates', from: 667, to: 723 },
  { id: 'votivae', from: 724, to: 749 },
  { id: 'defunctorum', from: 750, to: 776 },
]

const LABELS = [
  ['introit', /^(?:\d+\.\s+)?Ant\.\s*ad\s*introitum\b\s*(.*)$/],
  ['collect', /^(?:\d+\.\s+)?Collecta\s*$/],
  ['offertory', /^(?:\d+\.\s+)?Super oblata\s*$/],
  ['communion', /^(?:\d+\.\s+)?Ant\.\s*ad\s*communionem\b\s*(.*)$/],
  ['postcommunion', /^(?:\d+\.\s+)?Post communionem\s*$/],
  ['over-people', /^(?:Oratio )?[Ss]uper populum\s*$/],
  ['preface', /^(?:\d+\.\s+)?(Præfatio|Præfationes|Praefatio)\b.*$/],
  ['vel', /^Vel:\s*(.*)$/],
]
const ORDER = { introit: 0, collect: 1, offertory: 2, preface: 3, communion: 4, postcommunion: 5, 'over-people': 6 }
// 结语行：块文本到此结束（简写形式，后面常带“, p. NNN”之类参照）
const CONCL_RE = /^(Per (Dóminum|Christum)|Qui (tecum|vivit|vivis|tecum vivit)|Per Dóminum nostrum|Qui vivis et regnas|Qui vivit et regnat)\b/

export function parseSection(sec) {
  const forms = []
  let cur = null, blk = null, pending = [], lastPage = 0
  const closeBlock = () => { blk = null }
  const startForm = () => {
    cur = { heading: pending.filter(l => l.trim()).map(l => l.trim()), page: lastPage, blocks: [] }
    pending = []
    forms.push(cur)
  }
  for (const pg of pages.filter(p => p.n >= sec.from && p.n <= sec.to)) {
    for (const raw of pg.lines) {
      // 文字层的首字母大写装饰字与 ǽ 后的空格（“I esus”“I nvocábit”“sǽ cula”）：逐词核对过，只修这几个
      const line = raw.replace(/\s+$/, '').replace(/(^|[\s(])I (esus|nvocábit|údica|sti)(?![\p{L}])/gu, '$1I$2').replace(/sǽ cula/g, 'sǽcula')
      const s = line.trim()
      if (!s) continue
      if (/^(TEMPUS|PROPRIUM|MISSÆ|COMMUNE|ORDO)\b.*\b\d{3,4}\s*$/.test(s) || /^\d{3,4}\s+[A-ZÆ ]{6,}$/.test(s)) continue // 书眉
      lastPage = pg.n
      let hit = null
      for (const [k, re] of LABELS) { const m = re.exec(s); if (m) { hit = [k, m]; break } }
      if (hit) {
        const [k, m] = hit
        if (k === 'vel') {
          if (blk) { blk.alts = blk.alts || []; blk.alt = { lines: [], concl: null, ref: (m[1] || '').trim() }; blk.alts.push(blk.alt) }
          continue
        }
        if (!cur || ORDER[k] <= Math.max(...cur.blocks.map(b => ORDER[b.key]))) startForm()
        blk = { key: k, ref: (m[1] || '').trim(), lines: [], concl: null, closed: false, page: pg.n }
        if (k === 'preface') { blk.lines.push(s); blk.closed = true; cur.blocks.push(blk); blk = null; continue }
        cur.blocks.push(blk)
        continue
      }
      if (blk && !blk.closed) {
        const tgt = blk.alt || blk
        // 结语接在正文行末（“……devícit. Per Dóminum.”）：拆开，否则块不闭合，后面的标题行会并入上一块
        const inl = !CONCL_RE.test(s) && !tgt.concl ? /^(.*\S)\s+((?:Per Dóminum|Per Christum|Qui tecum|Qui vivit|Qui vivis)\b[^.]*\.?)$/.exec(s) : null
        if (inl) {
          tgt.lines.push(inl[1]); tgt.concl = inl[2]
          if (!blk.alt) blk.closed = true; else blk.alt.closed = true
          continue
        }
        if (CONCL_RE.test(s) && !tgt.concl) { tgt.concl = s; if (!blk.alt) blk.closed = true; else blk.alt.closed = true; if (!blk.alt) { /* 主块结束 */ } continue }
        if (blk.alt && blk.alt.closed) { blk.closed = true; pending.push(line); continue }
        // 进堂咏/领主咏之后的编号礼规（“7. Dicitur Glória in excélsis. Dum cantatur…”，圣周四）不是咏词：块到此为止
        // 同理，咏词后单行的礼规（“Non dicitur Glória in excélsis.”“Dicitur Credo.”）也不是咏词
        if ((blk.key === 'introit' || blk.key === 'communion') && (/^\d{1,3}\.\s+\p{Lu}/u.test(s) || /^[A-ZÆŒ ]{6,}$/.test(s) || /^(?:Non )?[Dd]ic(?:itur|untur)\b/.test(s))) { blk.closed = true; continue }
        tgt.lines.push(s)
        continue
      }
      // 块外的行：标题/礼规，或下一格式的标题
      if (blk && blk.closed && blk.alt && !blk.alt.closed) {
        // “Vel:”备选段在主块已闭合后读入：同样要认结语，否则后面的标题行会被吞进备选
        const inl = !CONCL_RE.test(s) ? /^(.*\S)\s+((?:Per Dóminum|Per Christum|Qui tecum|Qui vivit|Qui vivis)\b[^.]*\.?)$/.exec(s) : null
        if (CONCL_RE.test(s)) { blk.alt.concl = s; blk.alt.closed = true; continue }
        if (inl) { blk.alt.lines.push(inl[1]); blk.alt.concl = inl[2]; blk.alt.closed = true; continue }
        blk.alt.lines.push(s); continue
      }
      pending.push(line)
    }
  }
  return forms
}

export const CONCL = {
  // 简写 → 全文（据《罗马弥撒经书》“结语”表；仅用于展示，原简写保留在 concl）
  'Per Dóminum.': 'Per Dóminum nostrum Iesum Christum, Fílium tuum, qui tecum vivit et regnat in unitáte Spíritus Sancti, Deus, per ómnia sǽcula sæculórum.',
  'Per Christum.': 'Per Christum Dóminum nostrum.',
  'Qui tecum.': 'Qui tecum vivit et regnat in unitáte Spíritus Sancti, Deus, per ómnia sǽcula sæculórum.',
  'Qui vivit.': 'Qui vivit et regnat in sǽcula sæculórum.',
  'Qui vivis.': 'Qui vivis et regnas cum Deo Patre in unitáte Spíritus Sancti, Deus, per ómnia sǽcula sæculórum.',
}

if (process.argv[1] && process.argv[1].endsWith('parse-missal-la.mjs')) {
  const out = {}
  for (const sec of SECTIONS) {
    const forms = parseSection(sec)
    out[sec.id] = forms.map(f => ({ page: f.page, heading: f.heading, blocks: f.blocks.map(({ closed, ...b }) => b) }))
  }
  mkdirSync(join(base, 'parsed'), { recursive: true })
  writeFileSync(join(base, 'parsed', 'missal-la.json'), JSON.stringify(out))
  for (const [id, f] of Object.entries(out)) console.log(id, f.length, '格式')
  if (process.argv.includes('--stats')) {
    const c = {}
    for (const f of Object.values(out).flat()) for (const b of f.blocks) if (b.concl) c[b.concl.replace(/,? ?p+\.? .*$/, '')] = (c[b.concl.replace(/,? ?p+\.? .*$/, '')] || 0) + 1
    console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => `${v}\t${k}`).join('\n'))
    const noPost = Object.values(out).flat().filter(f => !f.blocks.some(b => b.key === 'postcommunion')).length
    console.log('无领圣体后经的格式:', noPost)
  }
}
