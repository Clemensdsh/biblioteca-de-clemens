// 统一选取接口：某日某庆典 → 拉丁弥撒格式选项（Tempore / Sanctis / Commune）。
// 用法：node --experimental-transform-types --no-warnings scripts/missale/select-mass.mjs [起 止]
//   输出 2021–2036（或给定范围）每个“庆典×日期”能否找到格式，列出找不到的庆典名称。
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadTempore, pickAll } from './select-la.mjs'
import { findSanctis, optionsOf, commune, communeFromText } from './select-sanctis.mjs'
import { norm } from './match-sanctis.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const lhRoot = join(here, '..', '..', 'public', 'data', 'liturgia-horarum')
const tempore = loadTempore()

// 节日/庆日若在 Tempore 里：按标题认
const TEMPORE_TITLE = /GENETRICIS|EPIPHANIA|BAPTISMATE|RESURRECTIONE|ASCENSIONE|PENTECOSTES|TRINITATIS|CORPORIS ET SANGUINIS|CORDIS IESU|UNIVERSORUM REGIS|IN NATIVITATE DOMINI|FAMILIÆ IESU|Sanctissimi Nominis/i

/**
 * @returns {{ source: string, options: Array<{ label: string, form: object, kind: string }> }}
 * source：tempore | sanctis | bmv-sabbato | none
 */
export function massOptions(date, cel, opts = {}) {
  if (TEMPORE_TITLE.test(cel.title_la) && !/Nominis B\. Mariæ/.test(cel.title_la) && cel.rank !== 'memorial' || /^SANCTÆ DEI GENETRICIS/.test(cel.title_la)) {
    const { main, alts } = pickAll(tempore, date, opts)
    if (main != null) return { source: 'tempore', options: [main, ...alts].map((i, k) => ({ label: k ? 'alt' : 'main', form: tempore.forms[i], kind: 'tempore', id: `tempore:${i}` })) }
  }
  if (/^Memoria S\. Mariæ in sabbato/.test(cel.title_la))
    return { source: 'bmv-sabbato', options: commune.slice(2, 12).map((f, k) => ({ label: `bmv#${k + 2}`, form: f, kind: 'commune', index: k + 2, id: `commune:${k + 2}`, common: 'beatæ Mariæ Virginis' })) }
  // 2021 年新增“Ss. Marthæ, Mariæ et Lazari”会按名称词重叠错配到 2002 年的“S. Marthæ”，须先查 post2002
  if (/Lazari/.test(cel.title_la)) { const p = post2002(date, cel.title_la); if (p) return p }
  // 日历名称与 post2002 条目完全一致（Loreto、Guadalupe 等）：先查 post2002，否则 findSanctis 会按“Beatæ Mariæ Virginis”词重叠错配到 5 月 31 日的圣母访亲等格式
  const exact = post2002(date, cel.title_la, true)
  if (exact) return exact
  // 圣母教会之母（移动纪念日，2018 年增补；经文在弥撒经书“圣母votive弥撒”B 项，尚未接入）：回退圣母共同篇并标明
  if (/Ecclesiæ Matris/.test(cel.title_la))
    return { source: 'post2002-pending', options: fallbackBmv(), pending: { title_la: cel.title_la } }
  const s = findSanctis(date, cel.title_la)
  if (s) return { source: 'sanctis', options: s.forms.flatMap(x => optionsOf(x.form, x.i).map(o => ({ label: x.label, form: o.form, kind: o.kind, index: o.index, id: o.id, base: o.base, common: o.kind === 'commune' ? o.label : undefined }))) }
  const p = post2002(date, cel.title_la)
  if (p) return p
  return { source: 'none', options: [] }
}

// ---- 2002 年版之后新增的纪念日（resources/missale/post2002.json）----
const POST = JSON.parse(readFileSync(join(here, '..', '..', 'resources', 'missale', 'post2002.json'), 'utf8'))
const key = s => norm(s).replace(/\bj/g, 'i').split(' ').filter(w => w.length >= 4 || /^[xvi]+$/.test(w))
const commonOptions = text => communeFromText(text).flatMap(r => r.candidates.map(c => ({ label: r.label, form: commune[c], kind: 'commune', index: c, id: `commune:${c}`, common: r.label })))
const fallbackBmv = () => commonOptions('beatæ Mariæ Virginis')
function post2002(date, titleLa, strict = false) {
  const md = date.slice(5)
  const t = key(titleLa)
  const hit = list => list.find(x => x.md === md && (strict
    ? norm(x.title_la) === norm(titleLa)
    : key(x.title_la).some(w => t.includes(w) && !['papae', 'virginis', 'presbyteri'].includes(w))))
  const it = hit(POST.items)
  if (it) {
    // 只有集祷经是官方文本；其余祷词与对经取自共同篇/平日（见 status）。formulary 形状与 missal-la.json 的块一致。
    const form = { page: 0, heading: [it.title_la, it.rank], _post2002: it,
      blocks: [{ key: 'collect', ref: '', lines: it.collect.la.split('\n'), concl: it.collect.concl }, ...(it.blocks ?? [])] }
    const base = `post2002:${it.md}`; const opts = [{ label: 'proper-collect', form, kind: 'post2002', id: base }]
    for (const r of communeFromText(it.common)) for (const c of r.candidates) opts.push({ label: r.label, form: commune[c], kind: 'commune', index: c, id: `commune:${c}`, base, common: r.label })
    return { source: 'post2002', options: opts }
  }
  const pe = hit(POST.pending)
  // 官方文本未取得：整台回退各自的共同篇（页面上方注明，见 MissaleMass 的 fallbackNotice）；不用二手转录
  if (pe) return { source: 'post2002-pending', options: commonOptions(pe.common ?? 'beatæ Mariæ Virginis'), pending: pe }
  return null
}

if (process.argv[1] && process.argv[1].endsWith('select-mass.mjs')) {
  const [y0 = '2021', y1 = '2036'] = process.argv.slice(2).filter(a => !a.startsWith('--'))
  const st = {}
  const miss = {}
  const seen = new Set()
  for (let y = +y0; y <= +y1; y++) {
    const yr = JSON.parse(readFileSync(join(lhRoot, 'years', y + '.json'), 'utf8'))
    for (const [date, e] of Object.entries(yr)) {
      for (const [, cid] of e.c) {
        const c = JSON.parse(readFileSync(join(lhRoot, 'cels', cid + '.json'), 'utf8'))
        if (!['solemnity', 'feast', 'memorial', 'optional_memorial'].includes(c.rank)) continue
        const key = cid + date.slice(5)
        if (seen.has(key)) continue
        seen.add(key)
        const r = massOptions(date, c)
        st[r.source] = (st[r.source] || 0) + 1
        if (r.source === 'none') miss[`${date.slice(5)} ${c.title_la}`] = 1
      }
    }
  }
  console.log(st)
  console.log([...new Set(Object.keys(miss).map(k => k.slice(6)))].join('\n'))
}
