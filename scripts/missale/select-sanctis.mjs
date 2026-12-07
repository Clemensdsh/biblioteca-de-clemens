// 圣人格式（Sanctis）与共同篇（Commune）：按庆典选取，并校验。
// 用法：node --experimental-transform-types --no-warnings scripts/missale/select-sanctis.mjs [起 止] [--list]
//
// 2002 年版圣人纪念日多数只有集祷经，其余写“De Communi martyrum: pro uno martyre (p. 915), vel de Communi pastorum: …”。
// 页码是印刷页码，与 PDF 页不同且无固定差值，故一律按“共同篇家族＋小类关键词”解析到 commune 格式的序号列表（同一小类常有多篇可选，
// 选哪一篇由中文语料决定，见 progress.md 的架构定调）。
// 校验：对每一天，万有真原的进堂咏/领主咏出处是否出现在该日某庆典的某个候选（圣人专有或其共同篇各选项）里。
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { norm, sanctisIndex } from './match-sanctis.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const lhRoot = join(here, '..', '..', 'public', 'data', 'liturgia-horarum')
const PARSED = JSON.parse(readFileSync(join(here, 'out', 'parsed', 'missal-la.json'), 'utf8'))
export const commune = PARSED.commune
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

// commune 格式序号（p.commune 中的下标；见 artifacts/scratch/s4.mjs 的分类输出）
const FAM = {
  bmv: { all: range(2, 12), kw: [[/advent/, [10]], [/nativit/, [11]], [/pasch/, [12]], [/./, range(2, 9)]] },
  martyres: {
    all: range(13, 26),
    kw: [[/virgine martyre/, [25]], [/sancta muliere martyre|mulier/, [26]], [/pluribus missionariis/, [23]], [/missionari/, [24]],
      [/pluribus martyribus/, [...range(13, 17), 20, 21]], [/uno martyre|martyre/, [18, 19, 22]], [/./, range(13, 22)]],
  },
  pastores: {
    all: range(27, 38),
    kw: [[/papa/, [27, 28]], [/episcopo/, [27, 28, 29, 30]], [/missionari/, [36, 37, 38]], [/fundator/, [35]],
      [/pluribus pastoribus/, [31]], [/uno pastore|pastore/, [32, 33, 34]], [/./, [27, 28, 29, 30, 31, 32, 33, 34]]],
  },
  doctores: { all: [39, 40], kw: [[/./, [39, 40]]] },
  virgines: { all: range(41, 44), kw: [[/pluribus/, [41]], [/./, [42, 43, 44]]] },
  sancti: {
    all: range(45, 59),
    kw: [[/abbate/, [51]], [/monacho/, [52]], [/moniali/, [53]], [/religios/, [54, 55]], [/educator|iis qui opera|misericordi|caritat/, [56, 57]],
      [/mulier|matre|uxor|coniug/, [58, 59]], [/pluribus/, range(45, 48)], [/uno sancto|uno/, [49, 50]], [/./, range(45, 59)]],
  },
}
const FAMILY_BY_WORD = [[/beatæ mariæ virginis|beatae mariae virginis/, 'bmv'], [/martyrum/, 'martyres'], [/pastorum/, 'pastores'], [/doctorum/, 'doctores'], [/virginum/, 'virgines'], [/sanctorum|sanctarum/, 'sancti']]

/** 从圣人格式的标题里解析“De Communi …”参照，得到 [{ label, family, candidates }]。 */
export function communeRefs(form) {
  const h = form.heading.map(l => l.trim())
  const i = h.findIndex(l => /^De Communi/.test(l))
  if (i < 0) return []
  const text = h.slice(i).join(' ').replace(/\s+/g, ' ')
  const out = []
  // 以 “De Communi” / “vel de Communi” 分段
  for (const seg of text.split(/\b(?:vel )?de Communi\b/i).slice(1)) {
    const s = seg.trim()
    const fam = FAMILY_BY_WORD.find(([re]) => re.test(norm0(s)))?.[1]
    if (!fam) { out.push({ label: s, family: null, candidates: [] }); continue }
    const sub = norm0(s).replace(/^(beatæ mariæ virginis|beatae mariae virginis|martyrum|pastorum|doctorum ecclesiæ|doctorum ecclesiae|doctorum|virginum|sanctorum|sanctarum)\s*:?/, '').replace(/\(.*$/, '').trim()
    const hit = FAM[fam].kw.find(([re]) => re.test(sub))
    out.push({ label: s.replace(/[.,;]\s*$/, ''), family: fam, candidates: hit ? hit[1] : FAM[fam].all })
  }
  return out
}

/** “pastorum: pro uno pastore, vel doctorum Ecclesiæ”（post2002.json 的 common 字段）→ 同 communeRefs 的结构 */
export function communeFromText(text) {
  const forms = { heading: ['De Communi ' + text.replace(/,?\s+vel\s+/g, ', vel de Communi ')] }
  return communeRefs(forms)
}
const norm0 = s => s.toLowerCase()

const IDX = sanctisIndex()
const MONTH_DAY = {}
IDX.list.forEach(e => { if (e.md) (MONTH_DAY[e.md] ||= []).push(e) })

const GENERIC = new Set('ecclesiae doctoris doctorum episcopi episcoporum presbyteri presbyterorum martyris martyrum virginis virginum sociorum socii apostoli apostolorum abbatis papae religiosae religiosi evangelistae pro commemoratione sanctae sancti eremitae diaconi'.split(' '))
const words = s => s.split(' ').filter(w => w.length >= 4 && !GENERIC.has(w))
/** 同日按名称词重叠取最佳（处理拼写差异：Kim Taegǒn、Dũng-Lạc、Lwanga、Martini 等） */
function bestOverlap(cands, n) {
  const nw = words(n)
  let best = null, score = 0
  for (const x of cands) { const k = words(x.n).filter(w => nw.some(v => v === w || v.startsWith(w.slice(0, 5)) && w.startsWith(v.slice(0, 5)))).length; if (k > score) { score = k; best = x } }
  return best
}

/** 标题行里既无“Die N”也无名称行的格式（如圣母无玷圣心：Sabbato post dominicam II post Pentecosten）按标题全文找 */
function headingSearch(n) {
  const i = IDX.forms.findIndex(f => f.heading.some((l) => { const m = norm(l); return m.length > 12 && (m === n || n.startsWith(m)) }))
  return i >= 0 ? IDX.list[i] : null
}

/** 庆典 → Sanctis 格式（按日期 + 名称；日期无匹配则按名称）。返回 { entry, form } 或 null。 */
export function findSanctis(date, titleLa) {
  const n = norm(titleLa)
  const md = `${+date.slice(5, 7)}-${+date.slice(8)}`
  const cands = (MONTH_DAY[md] || []).filter(x => x.n)
  const e = cands.find(x => x.n === n || n.includes(x.n) || x.n.includes(n))
    ?? bestOverlap(cands, n)
    ?? IDX.list.find(x => x.n && x.n === n)
    ?? headingSearch(n)
  if (!e) return null
  // 同日无名称的后续格式（前夕/当日弥撒、同日另一台）归入同一庆典
  const forms = [{ label: 'main', form: IDX.forms[e.i], i: e.i }]
  for (let j = e.i + 1; j < IDX.list.length && !IDX.list[j].n && IDX.list[j].md === e.md; j++) {
    const h = IDX.forms[j].heading.map(l => l.trim()).filter(l => /^Ad Missam/.test(l))
    forms.push({ label: h.length ? h[h.length - 1].replace(/^Ad Missam in /, '') : 'alt', form: IDX.forms[j], i: j })
  }
  if (forms.length > 1 && IDX.forms[e.i].heading.some(l => /^Ad Missam in Vigilia/.test(l.trim()))) forms[0].label = 'Vigilia'
  if (forms[0].label === 'Vigilia') for (const x of forms.slice(1)) if (x.label === 'alt') x.label = 'die'
  return { entry: e, form: IDX.forms[e.i], forms }
}

/** 取某格式的选项：圣人专有（若有进堂咏等）＋各共同篇候选。 */
export function optionsOf(form, i) {
  const opts = []
  const refs = communeRefs(form)
  const id = i == null ? undefined : `sanctis:${i}`
  opts.push({ kind: 'proper', form, id })
  for (const r of refs) for (const c of r.candidates) opts.push({ kind: 'commune', label: r.label, index: c, form: commune[c], id: `commune:${c}`, base: id })
  return opts
}

if (process.argv[1] && process.argv[1].endsWith('select-sanctis.mjs')) {
  const wy = JSON.parse(readFileSync(join(here, 'out', 'parsed', 'wanyou.json'), 'utf8'))
  const nums = (s, latin) => {
    let t = s.replace(/^\s*(Cf\.|cf\.|参阅|参看)\s*/g, '')
    if (latin) t = t.replace(/\b([123]) (?=[A-Z])/g, '')
    else t = t.replace(/(格|伯|撒|列|编|加|若|宗|得|弟|铎)?(前|后|上|下|一|二|三)(?=\d)/g, '')
    return (t.match(/\d+/g) || []).map(Number)
  }
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i] || (i === 0 && Math.abs(x - b[i]) === 1))
  const [from = '2025-01-01', to = '2026-12-31'] = process.argv.slice(2).filter(a => !a.startsWith('--'))
  const st = { days: 0, noSanctis: 0, noRef: 0, ok: 0, okProper: 0, okCommune: 0, okOtherCommune: 0, bad: 0 }
  const bad = []
  const chosen = {}
  for (let d = new Date(from + 'T00:00:00Z'); d <= new Date(to + 'T00:00:00Z'); d = new Date(d.getTime() + 86400000)) {
    const date = d.toISOString().slice(0, 10)
    const day = wy[date]
    const yr = JSON.parse(readFileSync(join(lhRoot, 'years', date.slice(0, 4) + '.json'), 'utf8'))
    const ent = yr[date]
    if (!day || !ent) continue
    const cels = ent.c.map(([, cid]) => JSON.parse(readFileSync(join(lhRoot, 'cels', cid + '.json'), 'utf8'))).filter(c => ['feast', 'memorial', 'optional_memorial', 'solemnity'].includes(c.rank))
    if (!cels.length) continue
    st.days++
    const mass = day.masses[0]
    const zi = mass.items.find(x => x.key === 'introit'), zc = mass.items.find(x => x.key === 'communion')
    if (!zi?.ref && !zc?.ref) { st.noRef++; continue }
    let found = false, any = false
    for (const c of cels) {
      const s = findSanctis(date, c.title_la)
      if (!s) continue
      any = true
      for (const o of s.forms.flatMap(x => optionsOf(x.form).map(o => ({ ...o, variant: x.label })))) {
        const li = o.form.blocks.find(b => b.key === 'introit'), lc = o.form.blocks.find(b => b.key === 'communion')
        const tests = [[li, zi], [lc, zc]].filter(([l, z]) => l?.ref && z?.ref)
        if (tests.length && tests.every(([l, z]) => same(nums(l.ref, true), nums(z.ref, false)))) {
          found = true
          const k = o.kind === 'proper' ? 'proper' : `commune#${o.index}`
          chosen[`${date} ${c.title_la.slice(0, 40)}`] = k
          if (o.kind === 'proper') st.okProper++; else st.okCommune++
          break
        }
      }
      if (found) break
    }
    if (!found && any) {
      // 反选：中文用的不是拉丁格式列出的选项时，在全部共同篇里找出处吻合的
      const hit = commune.findIndex(f => { const li = f.blocks.find(b => b.key === 'introit'), lc = f.blocks.find(b => b.key === 'communion'); const tests = [[li, zi], [lc, zc]].filter(([l, z]) => l?.ref && z?.ref); return tests.length && tests.every(([l, z]) => same(nums(l.ref, true), nums(z.ref, false))) })
      if (hit >= 0) { found = true; st.okOtherCommune++ }
    }
    if (found) st.ok++
    else if (!any) { st.noSanctis++; for (const c of cels) (st.__no ||= {})[c.title_la.slice(0,60)] = 1 }
    else { st.bad++; bad.push(`${date} ${day.title} | ${cels.map(c => c.title_la).join(' ; ')} | ZH ${zi?.ref} / ${zc?.ref}`) }
  }
  console.log(st)
  if (process.argv.includes('--list')) console.log(bad.slice(0, 80).join('\n'))
}
