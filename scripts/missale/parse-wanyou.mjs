// 解析万有真原“弥撒及读经”原始 HTML（scripts/missale/out/wanyou/*.html）→ scripts/missale/out/parsed/wanyou.json
// 用法：node scripts/missale/parse-wanyou.mjs [--stats]
// 每天：{ title, masses: [{ name, items: [{ key, label, ref, summary, lines: [{ r?, t }] }] }] }
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = join(dirname(fileURLToPath(import.meta.url)), 'out')
const ENT = { nbsp: ' ', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', mdash: '—', ndash: '–', hellip: '…', middot: '·', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const dec = s => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
  return ENT[e.toLowerCase()] ?? m
})
const clean = s => dec(s.replace(/<[^>]+>/g, '')).replace(/　/g, ' ').replace(/[ \t]+/g, ' ').trim()

export const KEYS = [
  [/^导言/, 'intro'], [/^进堂咏/, 'introit'], [/^光荣颂/, 'gloria'], [/^集祷经/, 'collect'],
  [/^或[:：]\s*读经|^读经/, 'reading'], [/^答唱咏/, 'psalm'], [/^(阿肋路亚|福音前欢呼词|福音前欢呼|圣言欢呼)/, 'alleluia'],
  [/^(继抒咏|继叙咏|继续咏)/, 'sequence'], [/^福音/, 'gospel'], [/^信经/, 'creed'], [/^信友祷文/, 'prayer-faithful'],
  [/^献[礼经]经/, 'offertory'], [/[颂颁]谢词/, 'preface'], [/^领主咏/, 'communion'], [/^领(圣体后|主后)经/, 'postcommunion'],
  [/^隆重(降福|降幅|祝福)/, 'blessing'], [/^为民祈祷/, 'over-people'], [/^或[:：]?$/, 'alt'],
]
export const keyOf = label => { const l = label.replace(/^[*＊\s]+/, ''); return KEYS.find(([re]) => re.test(l))?.[1] ?? 'other' }

function parseP(inner) {
  // 以 <br> 分行；首个 <strong>…</strong> 为标签
  const rawLines = inner.split(/<br\s*\/?>/i)
  const first = rawLines[0]
  const m = /^\s*<strong>([\s\S]*?)<\/strong>([\s\S]*)$/.exec(first)
  const lines = []
  let label = null, ref = '', summary = ''
  let start = 0
  if (m && !/^(答|领|主祭|众|信友|执事|主礼|执事\/主祭|读经员|领经员|读者|会众)\s*[:：]?$/.test(clean(m[1]).replace(/[:：]$/, '')) && !/[:：]\s*$/.test(clean(m[1])) || (m && /^或[:：]$/.test(clean(m[1])))) {
    label = clean(m[1])
    const rest = clean(m[2])
    const sm = /^[（(]([\s\S]*?)[）)]\s*(.*)$/.exec(rest)
    if (sm) { summary = sm[1].trim(); ref = sm[2].trim() } else ref = rest
    start = 1
  }
  for (const rl of rawLines.slice(start)) {
    const rm = /^\s*<strong>([^<]{1,12}?)[:：]\s*<\/strong>([\s\S]*)$/.exec(rl) || /^\s*<strong>([^<]{1,12}?)<\/strong>[:：]([\s\S]*)$/.exec(rl)
    if (rm) lines.push({ r: clean(rm[1]), t: clean(rm[2]) })
    else { const t = clean(rl); if (t) lines.push({ t }) }
  }
  return { label, ref, summary, lines }
}

export function parseDay(html) {
  const h3 = /<h3[^>]*>([\s\S]*?)<\/h3>/.exec(html)
  const title = h3 ? clean(h3[1]) : ''
  const masses = []
  let cur = { name: '', items: [] }
  const push = () => { if (cur.items.length || cur.name) masses.push(cur) }
  const body = h3 ? html.slice(h3.index + h3[0].length) : html
  for (const pm of body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const inner = pm[1]
    const txt = clean(inner)
    if (!txt) continue
    if (/^\*{3,}$/.test(txt)) { push(); cur = { name: '', items: [] }; continue }
    // 仅有一个 <strong> 的单行段落 = 小标题（弥撒名、第×部分等）
    if (/^\s*<strong>[\s\S]*<\/strong>\s*$/.test(inner) && !/<br/i.test(inner)) {
      const label = txt
      const key = keyOf(label)
      if (key === 'other') {
        if (!cur.name && !cur.items.length) cur.name = label
        else cur.items.push({ key: 'heading', label, ref: '', summary: '', lines: [] })
        continue
      }
      cur.items.push({ key, label, ref: '', summary: '', lines: [] })
      continue
    }
    const p = parseP(inner)
    if (p.label == null) {
      // 无标签：并入上一项（延续段落）
      const last = cur.items[cur.items.length - 1]
      if (last) last.lines.push(...p.lines)
      else cur.items.push({ key: 'other', label: '', ref: '', summary: '', lines: p.lines })
      continue
    }
    cur.items.push({ key: keyOf(p.label), label: p.label, ref: p.ref, summary: p.summary, lines: p.lines })
  }
  push()
  return { title, masses }
}

if (process.argv[1] && process.argv[1].endsWith('parse-wanyou.mjs')) {
  const dir = join(base, 'wanyou')
  const all = {}
  for (const f of readdirSync(dir).filter(f => f.endsWith('.html')).sort()) {
    const html = readFileSync(join(dir, f), 'utf8')
    if (html.startsWith('<!--')) continue
    all[f.slice(0, 10)] = parseDay(html)
  }
  mkdirSync(join(base, 'parsed'), { recursive: true })
  writeFileSync(join(base, 'parsed', 'wanyou.json'), JSON.stringify(all))
  console.log(`解析 ${Object.keys(all).length} 天`)
  if (process.argv.includes('--stats')) {
    const c = {}
    for (const d of Object.values(all)) for (const m of d.masses) for (const i of m.items) { const k = i.key + (i.key === 'other' ? ':' + i.label : ''); c[k] = (c[k] || 0) + 1 }
    console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, v]) => `${v}\t${k}`).join('\n'))
  }
}
