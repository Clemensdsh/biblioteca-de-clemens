// 解析台湾主教团“每日弥撒经文”PDF 文字（scripts/missale/out/taiwan/text/<id>.txt，由 pdf-text-dump.py 生成）
// → scripts/missale/out/parsed/taiwan.json：{ 日期: { masses: [{ name, id, title, items: [...] }] } }，item 同 parse-wanyou 的结构（繁体原文）。
// 用法：node scripts/missale/parse-taiwan.mjs [--stats]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = join(dirname(fileURLToPath(import.meta.url)), 'out')
const KEYS = [
  [/^進堂詠/, 'introit'], [/^光榮頌/, 'gloria'], [/^集禱經/, 'collect'], [/^讀經[一二三四五六七八九十]+/, 'reading'],
  [/^答唱詠/, 'psalm'], [/^(福音前歡呼|阿肋路亞|福音前歡呼詞)/, 'alleluia'], [/^繼抒詠|^繼叙詠|^繼敘詠/, 'sequence'],
  [/^福音(?!前)/, 'gospel'], [/^信經/, 'creed'], [/^獻禮經/, 'offertory'], [/頌謝詞/, 'preface'], [/^領主詠/, 'communion'],
  [/^領聖體後經/, 'postcommunion'], [/^隆重降福|^隆重祝福/, 'blessing'], [/^為民祈禱/, 'over-people'], [/^信友禱詞|^信友禱文/, 'prayer-faithful'],
]
const keyOf = l => KEYS.find(([re]) => re.test(l))?.[1] ?? null

// 标签行：行首无缩进，且以关键词开头（长度限制避免把正文当标签）
function labelOf(line) {
  if (/^\s/.test(line)) return null
  const l = line.trimEnd()
  if (l.length > 60 && !/^(讀經|福音|答唱詠)/.test(l)) return null
  const k = keyOf(l)
  if (!k) return null
  if (k === 'preface' && !/^[^\s。，、]{2,30}頌謝詞/.test(l)) return null
  return k
}

function splitLabel(line, key) {
  // 标签 + （摘要）+ 出处：“讀經一（摘要。）”“答唱詠  詠二二1-3, 5-6”“進堂詠  哈二3, 格前四5”
  let rest = line.trim()
  let label = rest, ref = '', summary = ''
  let m = /^(讀經[一二三四五六七八九十]+|福音前歡呼詞?|阿肋路亞|進堂詠|答唱詠|領主詠|福音|領聖體後經|集禱經|獻禮經|信經|光榮頌|繼抒詠|隆重降福)\s*(?:[（(]([^）)]*)[）)])?\s*(.*)$/.exec(rest)
  if (m) { label = m[1]; summary = (m[2] || '').trim(); ref = m[3].trim() }
  else if (key === 'preface') { const pm = /^(.*?頌謝詞(?:[（(][一二三四五六七八九十]+[）)])?)\s*(?:[（(]([^）)]*)[）)])?\s*(.*)$/.exec(rest); if (pm) { label = pm[1]; summary = (pm[2] || '').trim(); ref = pm[3].trim() } }
  return { label, ref, summary }
}

function bodyLines(key, raw) {
  const out = []
  const push = (r, t) => { t = t.replace(/\s+/g, ' ').trim(); if (t) out.push(r ? { r, t } : { t }) }
  let cur = null // {r,t}
  const flush = () => { if (cur) { push(cur.r, cur.t); cur = null } }
  const isPsalm = key === 'psalm' || key === 'alleluia'
  for (const line of raw) {
    if (!line.trim()) { if (isPsalm) flush(); continue }
    const roleM = /^\s*(答|領|领)[：:]\s*(.*)$/.exec(line)
    const numM = /^\s*([一二三四五六七八九十]+)、\s*(.*)$/.exec(line)
    if (isPsalm && roleM) { flush(); cur = { r: roleM[1] === '领' ? '領' : roleM[1], t: roleM[2] }; continue }
    if (isPsalm && numM) { flush(); cur = { r: numM[1], t: numM[2] }; continue }
    if (isPsalm) { if (cur) cur.t += (/[一-鿿，。；：！？」』）]$/.test(cur.t) ? '' : ' ') + line.trim(); else cur = { t: line.trim() }; continue }
    // 其他：缩进 = 新段；“恭讀…”行独立；“──上主的聖言。”并入上一段末
    if (/^\s*恭讀/.test(line) || /^\s*[（(]?\s*恭讀/.test(line)) { flush(); cur = { r: 'ref', t: line.trim() }; flush(); continue }
    if (/^\s/.test(line) || !cur) { flush(); cur = { t: line.trim() } } else cur.t += line.trim()
  }
  flush()
  // 末尾的“──上主的聖言。/──基督的福音。”接回上一段
  return out.map(x => x)
}

export function parseText(text) {
  const lines = text.split(/\r?\n/)
  const title = (lines.find(l => l.trim()) || '').trim()
  const items = []
  let cur = null
  const start = lines.findIndex(l => l.trim())
  for (const line of lines.slice(start + 1)) {
    const key = labelOf(line)
    if (key) {
      cur = { key, ...splitLabel(line, key), raw: [] }
      items.push(cur)
      continue
    }
    if (cur) cur.raw.push(line)
  }
  return {
    title,
    items: items.map(i => ({ key: i.key, label: i.label, ref: i.ref, summary: i.summary, lines: bodyLines(i.key, i.raw) })),
  }
}

if (process.argv[1] && process.argv[1].endsWith('parse-taiwan.mjs')) {
  const idx = JSON.parse(readFileSync(join(base, 'taiwan', 'index.json'), 'utf8'))
  const all = {}
  let missing = 0
  for (const [date, files] of Object.entries(idx)) {
    const masses = []
    for (const f of files) {
      const p = join(base, 'taiwan', 'text', f.id + '.txt')
      if (!existsSync(p)) { missing++; continue }
      const r = parseText(readFileSync(p, 'utf8'))
      masses.push({ name: f.name, id: f.id, title: r.title, items: r.items })
    }
    if (masses.length) all[date] = { masses }
  }
  mkdirSync(join(base, 'parsed'), { recursive: true })
  writeFileSync(join(base, 'parsed', 'taiwan.json'), JSON.stringify(all))
  console.log(`解析 ${Object.keys(all).length} 天，缺文本 ${missing}`)
  if (process.argv.includes('--stats')) {
    const c = {}
    for (const d of Object.values(all)) for (const m of d.masses) for (const i of m.items) c[i.key] = (c[i.key] || 0) + 1
    console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v}\t${k}`).join('\n'))
  }
}
