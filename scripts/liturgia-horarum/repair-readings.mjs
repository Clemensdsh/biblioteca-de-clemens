// Cut the responsory (and an alternative reading) off the Chinese of a reading.
//
//   node scripts/liturgia-horarum/repair-zh-pairing.mjs
//   node scripts/liturgia-horarum/repair-hymns.mjs
//   node scripts/liturgia-horarum/repair-readings.mjs     (reads and rewrites zh/fixes.json; idempotent)
//
// In the 香港本 (HKDLC web pages) the Chinese chunk of a reading of the Office of Readings runs on: the reading,
// then "對答詠…" with the responsory, sometimes then "或" and the alternative reading. The Latin has these as
// separate rows (… _CIT1 and … _CIT1#R), and the responsory row has its own Chinese, so the page showed the
// responsory twice and the alternative reading under the wrong Latin. Repair, for a row whose Chinese has a
// responsory heading (not at its start) and which has a "#R" row in the same block:
//   - the reading row keeps only the lines before the heading;
//   - the responsory row is given the embedded responsory when its own Chinese is another responsory
//     (their reference numbers share less than half; see ref()) — as in 1 Cor 15 of the Easter Vigil's readings;
//   - the alternative reading after "或" is dropped (the Latin has it in another version of the hour).
// Rows with a hand fix (zh-hand-fixes.json) are left alone; the rows changed are listed in
// artifacts/scratch/readings-fixed.tsv.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'public/data/liturgia-horarum'
const VERSIONS = ['hkdlc', 'wanyou']
const load = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'))

const HEAD = /^(?:對答詠|对答咏|答唱詠|答唱咏)/
const ALT = /^或(?:[：:]|$)/
/** the scripture reference digits of a responsory ("格前15:25-26；參閱默20:13,14" → "1525262013 14"): the same in both scripts */
const ref = lines => lines.slice(0, 3).join(' ').replace(/[^\d]+/g, ' ').trim()

/** share of the reference numbers two responsories have in common (the references are written differently: "Ps 71, 1-2" or "70:1-2") */
const similarity = (a, b) => {
  const x = new Set(a.split(' ').filter(Boolean))
  const y = new Set(b.split(' ').filter(Boolean))
  return [...x].filter(n => y.has(n)).length / Math.max(1, new Set([...x, ...y]).size)
}

const fixes = load('zh/fixes.json')
const hand = JSON.parse(readFileSync('scripts/liturgia-horarum/zh-hand-fixes.json', 'utf8'))
const stats = { truncated: 0, responsoryReplaced: 0, altDropped: 0, noResponsoryRow: 0 }
const report = []

for (const ver of VERSIONS) {
  for (const dir of ['titles', 'common']) {
    for (const file of readdirSync(join(ROOT, 'zh/rows', dir))) {
      if (file === 'index.json')
        continue
      const rows = load(`zh/rows/${dir}/${file}`)
      const zhAll = load(`zh/${ver}/${dir}/${file}`)
      const zhBlocks = zhAll.blocks ?? zhAll
      for (const [id, list] of Object.entries(rows)) {
        const effective = (i) => {
          const own = fixes[id]?.[i]
          const z = own && ver in own ? own[ver] : zhBlocks[id]?.[i]
          return z && z[0] !== 'm' ? z : null
        }
        list.forEach(([, key], i) => {
          if (!key || key.endsWith('#R') || hand[id]?.[i])
            return
          const z = effective(i)
          if (!z)
            return
          const lines = z[1].split('\n').map(s => s.trim())
          const k = lines.findIndex((l, n) => n > 1 && HEAD.test(l))
          if (k < 0)
            return
          const j = list.findIndex(([, kk]) => kk === `${key}#R`)
          if (j < 0 || hand[id]?.[j]) {
            stats.noResponsoryRow++
            return
          }
          const orAt = lines.findIndex((l, n) => n > k && ALT.test(l))
          const embedded = lines.slice(k, orAt >= 0 ? orAt : undefined).filter(Boolean)
          const set = (index, kind, text, rest = []) => {
            ;((fixes[id] ??= {})[index] ??= {})[ver] = [kind, text, ...rest]
          }
          set(i, z[0], lines.slice(0, k).join('\n').trimEnd(), z.slice(2))
          stats.truncated++
          if (orAt >= 0)
            stats.altDropped++
          const own = effective(j)
          const ownRef = own ? ref(own[1].split('\n')) : ''
          const embRef = ref(embedded)
          let note = ''
          if (!own || (embRef && similarity(ownRef, embRef) < 0.5)) {
            set(j, z[0], embedded.join('\n'), z.slice(2))
            stats.responsoryReplaced++
            note = own ? `replaced (${ownRef} → ${embRef})` : 'filled'
          }
          report.push(`${ver}\t${id.slice(0, 8)}:${i}\t${key}\t${note}`)
        })
      }
    }
  }
}

writeFileSync(join(ROOT, 'zh/fixes.json'), JSON.stringify(fixes))
writeFileSync('artifacts/scratch/readings-fixed.tsv', `${report.join('\n')}\n`)
console.log(stats)
