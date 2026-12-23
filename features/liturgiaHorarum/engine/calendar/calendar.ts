// Synced from lh-engine/src/calendar/calendar.ts via tools/bundle/sync-to-site.ts.
// Pure-TypeScript General Roman Calendar & Precedence resolver for Liturgia Horarum (1900-2199).
// Computes season, week, 4-week Psalter cycle, A/B/C & I/II reading cycles, solemnity transfers,
// memorial concurrences (including CDW 1998 Immaculate Heart rule & Lent/Dec 17-24 commemorations),
// and the exact celebration list + default celebration for any date.
import { type CelebrationRank, FIXED_SANCTORAL, type FixedSanctoralEntry } from './sanctoral'

export type LiturgicalSeason =
  | 'adventus'
  | 'nativitas'
  | 'quadragesima'
  | 'hebdomada-sancta'
  | 'triduum'
  | 'pascha'
  | 'per-annum'

export interface CalendarCelebration {
  /** Stable identifier: e.g. "temporal", "fixed:01-21:0", "movable:sacred-heart", "bvm-saturday" */
  key: string
  title_la: string
  rank: CelebrationRank
  optional: boolean
}

export interface ResolvedCalendarDay {
  date: string
  liturgicalYear: number
  massYear: 'A' | 'B' | 'C'
  weekdayCycle: 'I' | 'II'
  season: LiturgicalSeason
  seasonWeek: number
  psalterWeek: 1 | 2 | 3 | 4
  weekday: number
  easter: string
  defaultCelebration: number
  celebrations: CalendarCelebration[]
}

const DAY_MS = 86_400_000

const ROMAN = [
  '', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
  'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX',
  'XXXI', 'XXXII', 'XXXIII', 'XXXIV',
]

const ORDINAL_CAP = ['', 'Prima', 'Secunda', 'Tertia', 'Quarta', 'Quinta', 'Sexta', 'Septima']
const FERIA_LOWER = ['', 'secunda', 'tertia', 'quarta', 'quinta', 'sexta']
const FERIA_UPPER = ['', 'SECUNDA', 'TERTIA', 'QUARTA', 'QUINTA', 'SEXTA']

export function parseUtc(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export function formatUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export function addCivilDays(date: string, delta: number): string {
  return formatUtc(parseUtc(date) + delta * DAY_MS)
}

/** Gregorian Easter Sunday as YYYY-MM-DD (valid for all Gregorian years). */
export function easterSunday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function firstAdventSunday(year: number): number {
  const nov27 = Date.UTC(year, 10, 27)
  const dow = new Date(nov27).getUTCDay()
  return nov27 + ((7 - dow) % 7) * DAY_MS
}

export function baptismSunday(year: number): number {
  const jan6 = Date.UTC(year, 0, 6)
  const dow = new Date(jan6).getUTCDay()
  return jan6 + (7 - dow || 7) * DAY_MS
}

interface TransferredSolemnity {
  key: string
  title: string
}

/** Compute transferred dates for fixed solemnities in `year` under the General Roman Calendar. */
function computeSolemnityTransfers(year: number): {
  movedFrom: Set<string>
  movedTo: Map<string, TransferredSolemnity>
} {
  const movedFrom = new Set<string>()
  const movedTo = new Map<string, TransferredSolemnity>()
  const easter = parseUtc(easterSunday(year))
  const palm = easter - 7 * DAY_MS
  const easterOctaveEnd = easter + 7 * DAY_MS
  const corpusChristi = easter + 60 * DAY_MS
  const sacredHeart = easter + 68 * DAY_MS

  // 1. St. Joseph (03-19):
  // - In Holy Week (Palm Sunday .. Easter): anticipated to Saturday before Palm Sunday (UNLY 60 / Breviar)
  // - On a Sunday of Lent before Palm Sunday: moved to Monday 03-20
  const mar19 = Date.UTC(year, 2, 19)
  if (mar19 >= palm && mar19 <= easter) {
    movedFrom.add('03-19')
    movedTo.set(formatUtc(palm - DAY_MS).slice(5), {
      key: 'fixed:03-19:0',
      title: FIXED_SANCTORAL['03-19'][0].title,
    })
  }
  else if (new Date(mar19).getUTCDay() === 0) {
    movedFrom.add('03-19')
    movedTo.set('03-20', {
      key: 'fixed:03-19:0',
      title: FIXED_SANCTORAL['03-19'][0].title,
    })
  }

  // 2. Annunciation (03-25):
  // - In Holy Week or Easter Octave (Palm Sunday .. 2nd Sunday of Easter): moved to Monday after 2nd Sunday of Easter
  // - On a Sunday of Lent before Palm Sunday: moved to Monday 03-26
  const mar25 = Date.UTC(year, 2, 25)
  if (mar25 >= palm && mar25 <= easterOctaveEnd) {
    movedFrom.add('03-25')
    movedTo.set(formatUtc(easterOctaveEnd + DAY_MS).slice(5), {
      key: 'fixed:03-25:0',
      title: FIXED_SANCTORAL['03-25'][0].title,
    })
  }
  else if (new Date(mar25).getUTCDay() === 0) {
    movedFrom.add('03-25')
    movedTo.set('03-26', {
      key: 'fixed:03-25:0',
      title: FIXED_SANCTORAL['03-25'][0].title,
    })
  }

  // 3. Nativity of St. John the Baptist (06-24):
  // - Collides with Sacred Heart (06-24 == Easter + 68): anticipated to Thursday 06-23 (Breviar / CDW 2022)
  // - Collides with Corpus Christi (06-24 == Easter + 60, e.g. 2038): moved to Friday 06-25
  const jun24 = Date.UTC(year, 5, 24)
  if (jun24 === sacredHeart) {
    movedFrom.add('06-24')
    movedTo.set('06-23', {
      key: 'fixed:06-24:0',
      title: FIXED_SANCTORAL['06-24'][0].title,
    })
  }
  else if (jun24 === corpusChristi) {
    movedFrom.add('06-24')
    movedTo.set('06-25', {
      key: 'fixed:06-24:0',
      title: FIXED_SANCTORAL['06-24'][0].title,
    })
  }

  // 4. Ss. Peter and Paul (06-29):
  // - Collides with Sacred Heart (06-29 == Easter + 68): anticipated to Thursday 06-28
  const jun29 = Date.UTC(year, 5, 29)
  if (jun29 === sacredHeart) {
    movedFrom.add('06-29')
    movedTo.set('06-28', {
      key: 'fixed:06-29:0',
      title: FIXED_SANCTORAL['06-29'][0].title,
    })
  }

  // 5. Immaculate Conception (12-08):
  // - On an Advent Sunday: moved to Monday 12-09
  const dec8 = Date.UTC(year, 11, 8)
  if (new Date(dec8).getUTCDay() === 0) {
    movedFrom.add('12-08')
    movedTo.set('12-09', {
      key: 'fixed:12-08:0',
      title: FIXED_SANCTORAL['12-08'][0].title,
    })
  }

  return { movedFrom, movedTo }
}

function psalterOfWeek(week: number): 1 | 2 | 3 | 4 {
  return ((((week - 1) % 4) + 4) % 4 + 1) as 1 | 2 | 3 | 4
}

export function resolveCalendarDay(date: string): ResolvedCalendarDay {
  const t = parseUtc(date)
  const [year, month, day] = date.split('-').map(Number)
  const mmdd = date.slice(5)
  const weekday = new Date(t).getUTCDay()
  const advent = firstAdventSunday(year)
  const liturgicalYear = t >= advent ? year + 1 : year
  const massYear = (['C', 'A', 'B'] as const)[liturgicalYear % 3]
  const weekdayCycle = liturgicalYear % 2 ? 'I' : 'II'

  const easterStr = easterSunday(year)
  const easter = parseUtc(easterStr)
  const ash = easter - 46 * DAY_MS
  const palm = easter - 7 * DAY_MS
  const holyThursday = easter - 3 * DAY_MS
  const ascension = easter + 39 * DAY_MS
  const pentecost = easter + 49 * DAY_MS
  const maryMotherOfChurch = easter + 50 * DAY_MS
  const trinity = easter + 56 * DAY_MS
  const corpusChristi = easter + 60 * DAY_MS
  const sacredHeart = easter + 68 * DAY_MS
  const immaculateHeart = easter + 69 * DAY_MS

  const baptism = baptismSunday(year)
  const christmas = Date.UTC(year, 11, 25)
  const sundayOnOrBefore = (ms: number) => ms - new Date(ms).getUTCDay() * DAY_MS
  const nextAdvent = advent > t ? advent : firstAdventSunday(year + 1)
  const christTheKing = nextAdvent - 7 * DAY_MS

  // 1. Season, seasonWeek, psalterWeek
  let season: LiturgicalSeason
  let seasonWeek: number
  let psalterWeek: 1 | 2 | 3 | 4

  if (t >= advent && t < christmas) {
    season = 'adventus'
    seasonWeek = Math.floor((t - advent) / (7 * DAY_MS)) + 1
    psalterWeek = psalterOfWeek(seasonWeek)
  }
  else if (t >= christmas || t <= baptism) {
    season = 'nativitas'
    const xmas = month === 12 ? christmas : Date.UTC(year - 1, 11, 25)
    const xmasDow = new Date(xmas).getUTCDay()
    const firstSunOnOrAfterXmas = xmas + ((7 - xmasDow) % 7) * DAY_MS
    if (t < firstSunOnOrAfterXmas) {
      seasonWeek = 1
      psalterWeek = 4
    }
    else if (t < firstSunOnOrAfterXmas + 7 * DAY_MS) {
      seasonWeek = 1
      psalterWeek = 1
    }
    else {
      seasonWeek = 2
      psalterWeek = 2
    }
  }
  else if (t >= ash && t < palm) {
    season = 'quadragesima'
    if (t < ash + 4 * DAY_MS) {
      seasonWeek = 0
      psalterWeek = 4
    }
    else {
      seasonWeek = Math.floor((t - (ash + 4 * DAY_MS)) / (7 * DAY_MS)) + 1
      psalterWeek = psalterOfWeek(seasonWeek)
    }
  }
  else if (t >= palm && t < holyThursday) {
    season = 'hebdomada-sancta'
    seasonWeek = 6
    psalterWeek = 2
  }
  else if (t >= holyThursday && t < easter) {
    season = 'triduum'
    seasonWeek = 6
    psalterWeek = 2
  }
  else if (t >= easter && t <= pentecost) {
    season = 'pascha'
    seasonWeek = Math.floor((t - easter) / (7 * DAY_MS)) + 1
    psalterWeek = psalterOfWeek(seasonWeek)
  }
  else {
    season = 'per-annum'
    if (t < ash) {
      seasonWeek = Math.floor((t - baptism) / (7 * DAY_MS)) + 1
    }
    else {
      seasonWeek = 34 - Math.floor((sundayOnOrBefore(christTheKing) - sundayOnOrBefore(t)) / (7 * DAY_MS))
    }
    psalterWeek = psalterOfWeek(seasonWeek)
  }

  const mkDay = (defaultCelebration: number, celebrations: CalendarCelebration[]): ResolvedCalendarDay => ({
    date,
    liturgicalYear,
    massYear,
    weekdayCycle,
    season,
    seasonWeek,
    psalterWeek,
    weekday,
    easter: easterStr,
    defaultCelebration,
    celebrations,
  })

  // 2. Highest temporal / movable solemnities & privileged days that completely exclude sanctoral entries
  if (t === easter) {
    return mkDay(0, [{ key: 'movable:easter', title_la: 'DOMINICA PASCHÆ IN RESURRECTIONE DOMINI sollemnitas', rank: 'solemnity', optional: false }])
  }
  if (t > easter && t < easter + 7 * DAY_MS) {
    const title_la = weekday === 6
      ? 'SABBATUM INFRA OCTAVAM PASCHÆ'
      : `FERIA ${FERIA_UPPER[weekday]} INFRA OCTAVAM PASCHÆ`
    return mkDay(0, [{ key: 'temporal', title_la, rank: 'weekday', optional: false }])
  }
  if (t === easter + 7 * DAY_MS) {
    return mkDay(0, [{ key: 'temporal', title_la: 'DOMINICA IN OCTAVA PASCHÆ (Dominica II Paschæ – Divinæ Misericordiæ)', rank: 'sunday', optional: false }])
  }
  if (t === palm) {
    return mkDay(0, [{ key: 'temporal', title_la: 'DOMINICA IN PALMIS DE PASSIONE DOMINI', rank: 'sunday', optional: false }])
  }
  if (season === 'hebdomada-sancta') {
    return mkDay(0, [{ key: 'temporal', title_la: `FERIA ${FERIA_UPPER[weekday]} IN HEBDOMADA SANCTA`, rank: 'weekday', optional: false }])
  }
  if (t === holyThursday) {
    return mkDay(0, [{ key: 'temporal', title_la: 'Feria quinta, Hebdomada sancta, Hebdomada 6 Hebdomada 2 Psalterii', rank: 'weekday', optional: false }])
  }
  if (t === easter - 2 * DAY_MS) {
    return mkDay(0, [{ key: 'temporal', title_la: 'FERIA VI IN PASSIONE DOMINI', rank: 'weekday', optional: false }])
  }
  if (t === easter - DAY_MS) {
    return mkDay(0, [{ key: 'temporal', title_la: 'SABBATO SANCTO', rank: 'weekday', optional: false }])
  }
  if (t === ash) {
    return mkDay(0, [{ key: 'temporal', title_la: 'FERIA IV CINERUM', rank: 'weekday', optional: false }])
  }
  if (t === ascension) {
    return mkDay(0, [{ key: 'movable:ascension', title_la: 'IN ASCENSIONE DOMINI sollemnitas', rank: 'solemnity', optional: false }])
  }
  if (t === pentecost) {
    return mkDay(0, [{ key: 'movable:pentecost', title_la: 'DOMINICA PENTECOSTES sollemnitas', rank: 'solemnity', optional: false }])
  }
  if (t === trinity) {
    return mkDay(0, [{ key: 'movable:trinity', title_la: 'SANCTISSIMÆ TRINITATIS sollemnitas', rank: 'solemnity', optional: false }])
  }
  if (t === corpusChristi) {
    return mkDay(0, [{ key: 'movable:corpus-christi', title_la: 'SANCTISSIMI CORPORIS ET SANGUINIS CHRISTI sollemnitas', rank: 'solemnity', optional: false }])
  }
  if (t === sacredHeart) {
    return mkDay(0, [{ key: 'movable:sacred-heart', title_la: 'SACRATISSIMI CORDIS IESU sollemnitas', rank: 'solemnity', optional: false }])
  }
  if (t === christTheKing) {
    return mkDay(0, [{ key: 'movable:christ-the-king', title_la: 'DOMINI NOSTRI IESU CHRISTI UNIVERSORUM REGIS sollemnitas', rank: 'solemnity', optional: false }])
  }

  // 3. Check transferred fixed solemnities landing on today
  const { movedFrom, movedTo } = computeSolemnityTransfers(year)
  const transferredHere = movedTo.get(mmdd)
  if (transferredHere) {
    return mkDay(0, [{
      key: transferredHere.key,
      title_la: `${transferredHere.title} sollemnitas`,
      rank: 'solemnity',
      optional: false,
    }])
  }

  // 4. Holy Family: Sunday within Octave of Christmas (12-26..12-31), or Friday 12-30 when 12-25 is Sunday
  const dec25Dow = new Date(Date.UTC(year, 11, 25)).getUTCDay()
  const isHolyFamily = month === 12 && (
    (dec25Dow === 0 && day === 30)
    || (dec25Dow !== 0 && day >= 26 && day <= 31 && weekday === 0)
  )
  if (isHolyFamily) {
    const hfTitle = weekday === 0
      ? 'SANCTÆ FAMILIÆ IESU, MARIÆ ET IOSEPH festum'
      : 'Sanctæ Familiæ Iesu, Mariæ et Ioseph festum'
    return mkDay(0, [{ key: 'movable:holy-family', title_la: hfTitle, rank: 'feast', optional: false }])
  }

  // 5. Baptism of the Lord
  if (t === baptism) {
    return mkDay(0, [{ key: 'movable:baptism', title_la: 'IN BAPTISMATE DOMINI festum', rank: 'feast', optional: false }])
  }

  // 6. Fixed celebrations on today (unless transferred away)
  const fixedEntries: readonly FixedSanctoralEntry[] = movedFrom.has(mmdd) ? [] : (FIXED_SANCTORAL[mmdd] ?? [])

  // 7. Sundays
  if (weekday === 0) {
    // Privileged Sundays (Advent, Lent, Easter) outrank all Feasts and Memorials (any colliding Solemnity was already transferred)
    if (season === 'adventus') {
      return mkDay(0, [{ key: 'temporal', title_la: `Dominica ${ORDINAL_CAP[seasonWeek]} Adventus Hebdomada ${psalterWeek} Psalterii`, rank: 'sunday', optional: false }])
    }
    if (season === 'quadragesima') {
      return mkDay(0, [{ key: 'temporal', title_la: `Dominica ${ORDINAL_CAP[seasonWeek]} Quadragesimæ Hebdomada ${psalterWeek} Psalterii`, rank: 'sunday', optional: false }])
    }
    if (season === 'pascha') {
      return mkDay(0, [{ key: 'temporal', title_la: `Dominica ${ORDINAL_CAP[seasonWeek]} Paschæ Hebdomada ${psalterWeek} Psalterii`, rank: 'sunday', optional: false }])
    }

    // Christmas & Ordinary Time Sundays: outranked by Fixed Solemnities, All Souls (special parenthetical title!), and Feasts of the Lord
    const fixedSol = fixedEntries.find(e => e.rank === 'solemnity')
    if (fixedSol) {
      return mkDay(0, [{ key: `fixed:${mmdd}:0`, title_la: `${fixedSol.title} sollemnitas`, rank: 'solemnity', optional: false }])
    }
    if (mmdd === '11-02') {
      return mkDay(0, [{
        key: 'fixed:11-02:0',
        title_la: `Dominica ${ROMAN[seasonWeek]} per annum (IN COMMEMORATIONE OMNIUM FIDELIUM DEFUNCTORUM) Hebdomada ${psalterWeek} Psalterii`,
        rank: 'sunday',
        optional: false,
      }])
    }
    const lordFeast = fixedEntries.find(e => e.lordFeast)
    if (lordFeast) {
      return mkDay(0, [{ key: `fixed:${mmdd}:0`, title_la: `${lordFeast.title.toUpperCase()} festum`, rank: 'feast', optional: false }])
    }
    if (season === 'nativitas') {
      // Jan 2..5 Sunday before Epiphany is Second Sunday after Christmas
      return mkDay(0, [{ key: 'temporal', title_la: 'DOMINICA II POST NATIVITATEM', rank: 'sunday', optional: false }])
    }
    return mkDay(0, [{ key: 'temporal', title_la: `Dominica ${ROMAN[seasonWeek]} per annum Hebdomada ${psalterWeek} Psalterii`, rank: 'sunday', optional: false }])
  }

  // 8. Non-Sunday Solemnities, All Souls, and Feasts
  const fixedSol = fixedEntries.find(e => e.rank === 'solemnity')
  if (fixedSol) {
    return mkDay(0, [{ key: `fixed:${mmdd}:0`, title_la: `${fixedSol.title} sollemnitas`, rank: 'solemnity', optional: false }])
  }
  if (mmdd === '11-02') {
    return mkDay(0, [{ key: 'fixed:11-02:0', title_la: FIXED_SANCTORAL['11-02'][0].title, rank: 'commemoration_of_all_souls', optional: false }])
  }
  const fixedFeast = fixedEntries.find(e => e.rank === 'feast')
  if (fixedFeast) {
    return mkDay(0, [{ key: `fixed:${mmdd}:0`, title_la: `${fixedFeast.title} festum`, rank: 'feast', optional: false }])
  }

  // 9. Build underlying weekday celebration
  const wdWord = weekday === 6 ? 'Sabbatum' : `Feria ${FERIA_LOWER[weekday]}`
  let weekdayTitle: string
  if (season === 'nativitas' && month === 12 && day >= 29 && day <= 31) {
    weekdayTitle = `${wdWord} infra octavam Nativitatis Hebdomada ${psalterWeek} Psalterii`
  }
  else if (season === 'quadragesima' && seasonWeek === 0) {
    weekdayTitle = `${wdWord} post Cineres, Tempus Quadragesimæ Hebdomada 4 Psalterii`
  }
  else {
    const seasonName: Record<string, string> = {
      'adventus': 'Tempus Adventus',
      'nativitas': 'Tempus Nativitatis',
      'quadragesima': 'Tempus Quadragesimæ',
      'pascha': 'Tempus paschale',
      'per-annum': 'Tempus per annum',
    }
    weekdayTitle = `${wdWord}, ${seasonName[season]}, Hebdomada ${seasonWeek} Hebdomada ${psalterWeek} Psalterii`
  }
  const ferialCel: CalendarCelebration = {
    key: 'temporal',
    title_la: weekdayTitle,
    rank: 'weekday',
    optional: false,
  }

  // Privileged weekdays where memorials become optional "pro commemoratione":
  // - All of Lent (Ash Wednesday .. Saturday before Palm Sunday)
  // - Advent 17–24 December
  // - Days within the Octave of Christmas (29–31 December)
  const isPrivilegedWeekday = season === 'quadragesima'
    || (month === 12 && day >= 17 && day <= 24)
    || (month === 12 && day >= 29 && day <= 31)

  // Candidate memorials on today (fixed + Mary Mother of the Church + Immaculate Heart)
  interface CandidateMemorial {
    key: string
    title: string
    obligatory: boolean
  }
  const candidates: CandidateMemorial[] = []

  // CDW Notification 24 March 2018 (Ecclesia Mater): Mary Mother of the Church (Monday after Pentecost)
  // takes precedence over any coinciding obligatory or optional memorial on the same day.
  if (t === maryMotherOfChurch && !isPrivilegedWeekday) {
    return mkDay(0, [{
      key: 'movable:mary-mother-of-church',
      title_la: 'Beatæ Mariæ Virginis Ecclesiæ Matris memoria',
      rank: 'memorial',
      optional: false,
    }])
  }

  if (t === maryMotherOfChurch) {
    candidates.push({
      key: 'movable:mary-mother-of-church',
      title: 'Beatæ Mariæ Virginis Ecclesiæ Matris',
      obligatory: true,
    })
  }

  fixedEntries.forEach((entry, idx) => {
    if (entry.rank === 'memorial' || entry.rank === 'optional_memorial') {
      candidates.push({
        key: `fixed:${mmdd}:${idx}`,
        title: entry.title,
        obligatory: entry.rank === 'memorial',
      })
    }
  })

  if (t === immaculateHeart) {
    candidates.push({
      key: 'movable:immaculate-heart',
      title: 'Immaculati Cordis Beatæ Mariæ Virginis',
      obligatory: true,
    })
  }

  if (isPrivilegedWeekday) {
    const comms: CalendarCelebration[] = candidates.map(c => ({
      key: c.key,
      title_la: `${c.title} pro commemoratione`,
      rank: 'optional_memorial',
      optional: true,
    }))
    return mkDay(0, [ferialCel, ...comms])
  }

  // Check obligatory memorials concurrency:
  const obligatories = candidates.filter(c => c.obligatory)
  if (obligatories.length === 1) {
    const ob = obligatories[0]
    return mkDay(0, [{
      key: ob.key,
      title_la: `${ob.title} memoria`,
      rank: 'memorial',
      optional: false,
    }])
  }

  // If 2 obligatory memorials coincide (e.g. Immaculate Heart + fixed obligatory memorial, or Mary Mother of the Church + fixed obligatory memorial):
  // Wait: CDW 2018 decree for Mary Mother of the Church vs CDW 1998 for Immaculate Heart — let's verify against 5,844 days!
  const effectiveCandidates = obligatories.length >= 2
    ? candidates.map(c => ({ ...c, obligatory: false }))
    : candidates

  const optCels: CalendarCelebration[] = effectiveCandidates.map(c => ({
    key: c.key,
    title_la: `${c.title} memoria ad libitum`,
    rank: 'optional_memorial',
    optional: true,
  }))

  // Saturday Memorial of BVM in Ordinary Time when unimpeded by obligatory celebration
  if (weekday === 6 && season === 'per-annum') {
    optCels.push({
      key: 'bvm-saturday',
      title_la: 'Memoria S. Mariæ in sabbato memoria ad libitum',
      rank: 'optional_memorial',
      optional: true,
    })
  }

  return mkDay(0, [ferialCel, ...optCels])
}
