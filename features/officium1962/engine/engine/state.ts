// Synced from officium-engine/src/engine/state.ts via tools/bundle/sync-to-site.ts.
// The package globals of Divinum Officium that precedence() and its helpers read and set,
// kept under the same names so the port can be compared variable by variable with Perl.
import type { Sections } from '../do/setupstring'

/** Perl scalar: undef, string or number. */
export type PV = string | number | undefined

/**
 * `%h = {}` in Perl does not empty the hash: it stores a hash reference as a key
 * ("HASH(0x55d...)") with an undef value, so the hash is still true in boolean context.
 */
export const HASHREF_KEY = 'HASH(0x)'
export const hashFromRef = (): Sections => ({ [HASHREF_KEY]: undefined as unknown as string })

export interface OfficeState {
  // read-only inputs
  version: string
  hora: string
  missa: number
  dioecesis: string
  votive: string
  lang1: string
  caller: string
  testmode: string

  // set by precedence / occurrence / concurrence
  date1: string
  month: number
  day: number
  year: number
  dayofweek: PV
  dayname: PV[]
  tomorrowname: PV[]
  winner: PV
  commemoratio: PV
  commemoratio1: PV
  commune: PV
  communetype: PV
  scriptura: PV
  rank: PV
  comrank: PV
  vespera: PV
  cvespera: PV
  tvesp: PV
  svesp: PV
  rule: PV
  communerule: PV
  laudes: PV
  transfervigil: PV
  C10: PV
  duplex: PV
  antecapitulum: PV
  antecapitulum2: PV
  tname: PV
  sname: PV
  sanctoraloffice: PV
  ctname: PV
  csname: PV
  csanctoraloffice: PV
  cwinner: PV
  crank: PV
  octvespera: PV
  /** the package scalars $cwrank and $ctrank (concurrence() sets them to '', distinct from its @cwrank) */
  cwrankS: PV
  ctrankS: PV
  initia: PV
  laudesonly: PV
  commemorated: PV
  monthday: PV
  tsrank: PV
  error: string
  trank: PV[]
  srank: PV[]
  ctrank: PV[]
  csrank: PV[]
  commemoentries: PV[]
  ccommemoentries: PV[]
  winnerH: Sections
  commemoratioH: Sections
  commemoratio1H: Sections
  communeH: Sections
  scripturaH: Sections
  tempora: Sections
  saint: Sections
  ctempora: Sections
  csaint: Sections
  tscrip: Sections
}

export function newState(version: string, hora: string): OfficeState {
  return {
    version, hora, missa: 0, dioecesis: 'Generale', votive: 'Hodie', lang1: 'Latin', caller: '', testmode: '',
    date1: '', month: 0, day: 0, year: 0, dayofweek: undefined, dayname: [], tomorrowname: [],
    winner: '', commemoratio: '', commemoratio1: '', commune: '', communetype: '', scriptura: '', rank: undefined,
    comrank: undefined, vespera: undefined, cvespera: undefined, tvesp: undefined, svesp: undefined,
    rule: '', communerule: '', laudes: '', transfervigil: '', C10: '', duplex: '', antecapitulum: '', antecapitulum2: '',
    tname: '', sname: '', sanctoraloffice: '', ctname: '', csname: '', csanctoraloffice: '', cwinner: undefined, crank: undefined, octvespera: undefined, cwrankS: undefined, ctrankS: undefined,
    initia: undefined, laudesonly: undefined, commemorated: undefined, monthday: undefined, tsrank: undefined, error: '',
    trank: [], srank: [], ctrank: [], csrank: [], commemoentries: [], ccommemoentries: [],
    winnerH: {}, commemoratioH: {}, commemoratio1H: {}, communeH: {}, scripturaH: {}, tempora: {}, saint: {}, ctempora: {}, csaint: {}, tscrip: {},
  }
}
