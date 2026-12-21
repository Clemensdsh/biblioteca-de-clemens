// Synced from officium-engine/src/engine/office.ts via tools/bundle/sync-to-site.ts.
// One hour of the Office, as do-export.pl / trace-hour.pl produce it:
//   load_languages_data(); precedence($date1); setsecondcol(); setheadline();
//   @script = specials([getordinarium($lang1, $hora)], $lang1);
//   units = getunit() / resolve_refs() over @script
import { Directorium, type FlatTabulae } from '../do/directorium'
import { Loader, type Sections } from '../do/setupstring'
import { type FlatFile, selectSections } from '../flatten/flatten'
import { Specmatins } from './hours/specmatins'
import { newState } from './state'

export const VERSION = 'Rubrics 1960 - 1960'
export const HOURS: Record<string, string> = { matutinum: 'Matutinum', laudes: 'Laudes', prima: 'Prima', tertia: 'Tertia', sexta: 'Sexta', nona: 'Nona', vesperae: 'Vespera', completorium: 'Completorium' }

/** the class chain: horas.ts <- specials.ts <- orationes.ts <- specprima.ts <- specmatins.ts */
export class Office extends Specmatins {}

export interface OfficeData {
  flat: Map<string, FlatFile>
  tabulae: FlatTabulae
  directorium?: Directorium
  /** web/www/horas/horas.dialog */
  dialog: string
  /** does web/www/horas/<path> exist (upstream -e tests) */
  exists: (path: string) => boolean
}

export interface HourResult {
  headline: string
  rank: string
  winner: string
  error: string
  script: string[]
  units: [string, string][]
}

export function runHour(data: OfficeData, date: string, hour: string): HourResult {
  const [y, m, d] = date.split('-').map(Number)
  const st = newState(VERSION, HOURS[hour])
  const loader = new Loader({ read: p => (data.flat.has(p) ? '' : undefined) }, () => ({ values: { rubrica: VERSION }, dayname0: '' }), () => undefined)
  const o = new Office(st, {
    loader,
    directorium: data.directorium ?? new Directorium(data.tabulae),
    exists: data.exists,
    dialog: data.dialog,
    flat: p => data.flat.get(p),
  })
  // the loader's context follows the engine state (vero subjects, Paschal C->Cp)
  ;(loader as any).context = () => ({ values: o.veroValues(), dayname0: String(st.dayname[0] ?? '') })
  ;(loader as any).parse = (path: string): Sections | undefined => {
    const f = data.flat.get(path)
    return f ? selectSections(f, (loader as any).context().values) : undefined
  }
  o.loadLanguagesData()
  o.precedence(m, d, y)
  o.setsecondcol()
  const headline = o.setheadline()
  const rank = String(st.winnerH.Rank ?? '')
  const winner = String(st.winner ?? '')
  const script = o.specials(o.getordinarium(st.hora))
  const units: [string, string][] = []
  let index = 0
  while (index < script.length) {
    const [raw, next] = o.getunit(script, index)
    index = next
    if (!/\S/u.test(raw)) continue
    units.push([raw, o.resolveRefs(raw)])
  }
  return { headline, rank, winner, error: st.error, script, units }
}
