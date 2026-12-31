// Tag every hour version in public/data/liturgia-horarum/cels/*.json with `tag`, by its label, so the page can
// tell "the memorial's own parts + the common" from "+ the weekday" and the unrelated alternatives apart.
//
//   node scripts/liturgia-horarum/version-tags.mjs           write the tags (idempotent) and print a report
//   node scripts/liturgia-horarum/version-tags.mjs --check   only report; exit 1 if a label has no tag
//
// tag: 'default'
//      'feria:all'                 memorial: every optional part from the weekday, none from the common
//      'feria:<part>'              memorial: that one part from the weekday (hymn, reading = short reading + responsory,
//                                  preces, gospel-ant, inv-ant); the other parts stay as in 'default'
//      'alt:<kind>'                an unrelated alternative (inv-psalm, inv-ant, hymn, pater, litany-short, litany-alt,
//                                  closing, daytime-psalter, sunday-compline, psalter, responsory)
// This file is the single source of the label → tag table; build-data.mjs tags the cels it writes (the file name,\n// a hash of the untagged celebration, does not change by tagging).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RULES = [
  [/^默认$/, 'default'],
  [/^纪念日：全部可选部分取自平日/, 'feria:all'],
  [/^纪念日：赞美诗取自平日/, 'feria:hymn'],
  [/^纪念日：短读经和答唱咏取自平日/, 'feria:reading'],
  [/^纪念日：祷文取自平日/, 'feria:preces'],
  [/^纪念日：福音颂对经取自平日/, 'feria:gospel-ant'],
  [/^纪念日：序经对经取自平日/, 'feria:inv-ant'],
  [/^序经改用/, 'alt:inv-psalm'],
  [/^序经的另一条对经/, 'alt:inv-ant'],
  [/^另一首赞美诗/, 'alt:hymn'],
  [/^赞美诗改用/, 'alt:hymn'],
  [/^ostende hymni/, 'alt:hymn'],
  [/^天主经的另一种引言/, 'alt:pater'],
  [/^改用附录中的简短祷文/, 'alt:litany-short'],
  [/^另一组祷文/, 'alt:litany-alt'],
  [/^结束式：/, 'alt:closing'],
  [/^日间祷圣咏：/, 'alt:daytime-psalter'],
  [/^改用主日夜祷/, 'alt:sunday-compline'],
  [/^loco psalmi/, 'alt:psalter'],
  [/^圣咏及对经改用/, 'alt:psalter'],
  [/^另一首短答唱咏/, 'alt:responsory'],
  [/^延长守夜/, 'alt:vigil'],         // 诵读日课的延长守夜：二读之后加圣歌与福音（《总则》73，附录「圣歌与福音」）
]

export function versionTag(label) {
  return RULES.find(([re]) => re.test(label))?.[1] ?? null
}

/** the celebration with a 	ag on each version; throws on a label that has none */
export function tagCelebration(cel) {
  return {
    ...cel,
    hours: cel.hours.map(hour => ({
      ...hour,
      versions: hour.versions.map(({ label, parts, ...rest }) => {
        const tag = versionTag(label)
        if (!tag)
          throw new Error(`no tag for the version label: ${label}`)
        return { label, parts, ...rest, tag }
      }),
    })),
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  const dir = 'public/data/liturgia-horarum/cels'
  const unknown = new Map()
  const count = {}
  let written = 0
  for (const file of readdirSync(dir)) {
    const path = join(dir, file)
    const cel = JSON.parse(readFileSync(path, 'utf8'))
    let changed = false
    for (const hour of cel.hours) {
      for (const version of hour.versions) {
        const tag = versionTag(version.label)
        if (!tag) {
          unknown.set(version.label, (unknown.get(version.label) ?? 0) + 1)
          continue
        }
        count[tag] = (count[tag] ?? 0) + 1
        if (version.tag !== tag) {
          version.tag = tag
          changed = true
        }
      }
    }
    if (changed && !check) {
      writeFileSync(path, JSON.stringify(cel))
      written++
    }
  }
  console.log(count)
  console.log(check ? 'check only' : `files rewritten: ${written}`)
  if (unknown.size) {
    console.log('labels without a tag:', [...unknown])
    process.exitCode = 1
  }
}
