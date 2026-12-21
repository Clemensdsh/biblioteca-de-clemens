// Synced from officium-engine/src/zh/headings.ts via tools/bundle/sync-to-site.ts.
// Year-independent 1960 Chinese liturgical day heading & commemoration resolver.
// Produces `{ r, t, c? }` matching `psalms-zh.json` (`Office1962Viewer.vue` & `/dies/`),
// for any year without external calendar scraping.
import { FILE_TITLE_ZH, LATIN_TITLE_ZH } from './headings-dict'

export interface HeadingZh {
  /** 等级：一等、二等、三等、四等 */
  r: string
  /** 当日中文礼仪名 */
  t: string
  /** 当日晨祷纪念（去重保序） */
  c?: string[]
}

const CN_NUM = [
  '', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四',
]

const ROMAN: Record<string, number> = {
  I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10,
  XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16, XVII: 17, XVIII: 18, XIX: 19, XX: 20,
  XXI: 21, XXII: 22, XXIII: 23, XXIV: 24,
}

const CLASS_ZH: Record<string, string> = { I: '一等', II: '二等', III: '三等', IV: '四等' }

const FERIA_NUM: Record<string, string> = {
  II: '二', secunda: '二',
  III: '三', tertia: '三',
  IV: '四', quarta: '四',
  V: '五', quinta: '五',
  VI: '六', sexta: '六',
  sabbato: '七',
}

function feriaDow(la: string): string {
  if (/^Sabbato\b/iu.test(la)) return '七'
  const m = /^(?:Feria|Die)\s+(II|III|IV|V|VI|Secunda|Tertia|Quarta|Quinta|Sexta)\b/iu.exec(la)
  return m ? (FERIA_NUM[m[1]] ?? FERIA_NUM[m[1].toLowerCase()] ?? '') : ''
}

/** Extract Chinese class label ("一等".."四等") from DO's `setheadline()` string (e.g. "... ~ II. classis"). */
export function resolveRankClassZh(headline: string, numericRank?: number): string {
  const m = /~\s*(?:.*?\b)?(I{1,3}|IV)\.\s*classis\b/u.exec(headline)
  if (m) return CLASS_ZH[m[1]]
  if (numericRank !== undefined) {
    if (numericRank >= 6) return '一等'
    if (numericRank >= 5) return '二等'
    if (numericRank >= 2) return '三等'
    return '四等'
  }
  return ''
}

/** Resolve a Latin temporal or common liturgical title (without `~ rank`) into Chinese. */
export function resolveTemporalOrLatinZh(laIn: string, month = 0, day = 0, date = ''): string | undefined {
  const la = laIn.replace(/^!?(?:Commemoratio:?)\s*/iu, '').replace(/\s*~\s*.*$/u, '').trim()
  if (!la) return undefined
  let m: RegExpExecArray | null

  // Advent
  if ((m = /^Dominica\s+(I{1,3}|IV)\s+Adventus$/iu.exec(la))) return `将临第${CN_NUM[ROMAN[m[1].toUpperCase()]]}主日`
  if (/Quattuor Temporum Adventus/iu.test(la)) return `将临期内冬季斋期瞻礼${feriaDow(la)}`
  if ((m = /infra Hebdomadam\s+(I{1,3}|IV)\s+Adventus/iu.exec(la))) return `平日：将临第${CN_NUM[ROMAN[m[1].toUpperCase()]]}主日`

  // Nativity & Epiphany
  if (/^In Nativitate Domini$/iu.test(la)) return '耶稣圣诞'
  if (/^In Vigilia Nativitatis Domini$/iu.test(la)) return '耶稣圣诞望日'
  if (/^Dominica Infra Octavam Nativitatis$/iu.test(la)) return '圣诞八日庆期内主日'
  if (/^In Octava Nativitatis/iu.test(la)) return '耶稣圣诞后第八日'
  if (/^Sanctissimi Nominis Jesu$/iu.test(la)) return '耶稣圣名'
  if (/^Sanct[æae] Famili[æae]/iu.test(la)) return '圣家'
  if (/infra Octavam Nativitatis/iu.test(la) || /^De\s+.*Octavam Nativitatis/iu.test(la) || /^Octava Nativitatis/iu.test(la))
    return '耶稣圣诞后平日'
  if (/^Die\s+(?:Secunda|Tertia|Quarta|Quinta)\s+Januarii$/iu.test(la)) return '平日：耶稣圣诞后第八日'
  if (/^Die\s+\w+\s+Januarii$/iu.test(la)) {
    // Jan 7-12 ferias: before Sunday after Epiphany => "平日：主显", after => "平日：主显后第一主日"
    if (date && day >= 7) {
      const dow = new Date(`${date}T12:00:00Z`).getUTCDay()
      if (day - dow >= 7) return '平日：主显后第一主日'
    }
    return '平日：主显'
  }
  if (/^In Epiphania Domini$/iu.test(la)) return '主显'
  if (/^In Commemoratione Baptismatis/iu.test(la)) return '耶稣基督受洗'
  if ((m = /^Dominica\s+(I{1,3}|IV|V|VI)\s+post Epiphaniam/iu.exec(la))) {
    const num = ROMAN[m[1].toUpperCase()]
    const resumed = month >= 10 || /\b(Octobris|Novembris)\b/iu.test(la)
    return `${resumed ? '补行' : ''}主显后第${CN_NUM[num]}主日`
  }
  if ((m = /infra Hebdomadam\s+(I{1,3}|IV|V|VI)\s+post Epiphaniam/iu.exec(la))) {
    const num = ROMAN[m[1].toUpperCase()]
    return `平日：主显后第${CN_NUM[num]}主日`
  }
  if (/infra Octavam Epiphani[æae]/iu.test(la)) return '平日：主显'

  // Pre-Lent
  if (/^Dominica in Septuagesima$/iu.test(la)) return '七旬主日'
  if (/infra Hebdomadam Septuagesim[æae]/iu.test(la)) return '平日：七旬主日'
  if (/^Dominica in Sexagesima$/iu.test(la)) return '六旬主日'
  if (/infra Hebdomadam Sexagesim[æae]/iu.test(la)) return '平日：六旬主日'
  if (/^Dominica in Quinquagesima$/iu.test(la)) return '五旬主日'
  if (/infra Hebdomadam Quinquagesim[æae]/iu.test(la)) return '平日：五旬主日'
  if (/in Cineribus|Feria IV Cinerum/iu.test(la)) return '圣灰礼仪瞻礼四'
  if (/post Cineres/iu.test(la)) return `圣灰礼仪后瞻礼${feriaDow(la)}`

  // Lent, Passiontide, Holy Week
  if ((m = /^Dominica\s+(I{1,3}|IV)\s+in Quadragesima$/iu.exec(la))) {
    const num = ROMAN[m[1].toUpperCase()]
    return num === 1 ? '封斋后首主日' : `封斋后第${CN_NUM[num]}主日`
  }
  if (/Quattuor Temporum Quadragesim[æae]/iu.test(la)) return `封斋后第一周瞻礼${feriaDow(la)}春季斋期`
  if ((m = /infra Hebdomadam\s+(I{1,3}|IV)\s+in Quadragesima/iu.exec(la))) {
    const num = ROMAN[m[1].toUpperCase()]
    return `封斋后第${CN_NUM[num]}周瞻礼${feriaDow(la)}`
  }
  if (/^Dominica (?:de Passione|I Passionis)$/iu.test(la)) return '苦难主日'
  if (/infra Hebdomadam Passionis/iu.test(la)) return `苦难周瞻礼${feriaDow(la)}`
  if (/^Dominica II Passionis/iu.test(la)) return '圣枝主日'
  if (/in Cena Domini/iu.test(la)) return '圣瞻礼五建立圣体'
  if (/in Parasceve|in Passione et Morte Domini/iu.test(la)) return '圣瞻礼六耶稣受难'
  if (/^Sabbato Sancto$/iu.test(la)) return '巴斯卦前夕'
  if (/Hebdomad[æae] Sanct[æae]/iu.test(la)) return `圣瞻礼${feriaDow(la)}`

  // Eastertide
  if (/^Dominica Resurrectionis$/iu.test(la)) return '耶稣复活主日'
  if ((m = /^Die\s+(II|III|IV|V|VI)\s+infra octavam Pasch[æae]/iu.exec(la))) return `复活周瞻礼${FERIA_NUM[m[1].toUpperCase()]}`
  if (/^Sabbato in Albis$/iu.test(la)) return '复活周瞻礼七'
  if (/^Dominica in Albis/iu.test(la)) return '卸白衣主日'
  if ((m = /^Dominica\s+(II|III|IV|V)\s+Post Pascha$/iu.exec(la))) return `复活后第${CN_NUM[ROMAN[m[1].toUpperCase()]]}主日`
  if ((m = /infra Hebdomadam\s+(I{1,3}|IV|V)\s+post Octavam Pasch[æae]/iu.exec(la))) {
    const num = ROMAN[m[1].toUpperCase()]
    return num === 1 ? '平日：卸白衣主日' : `平日：复活后第${CN_NUM[num]}主日`
  }
  if (/in Rogationibus/iu.test(la)) return '平日：复活后第五主日'
  if (/in Vigilia Ascensionis/iu.test(la)) return '耶稣升天望日'
  if (/^In Ascensione Domini$/iu.test(la)) return '耶稣升天'
  if (/^Feria\s+(?:II|III|IV|V)\s+post Ascensionem$/iu.test(la)) return '平日：升天后主日'
  if (/post Ascensionem/iu.test(la) && !/^Dominica/iu.test(la) && !/infra Hebdomadam/iu.test(la)) return '平日：耶稣升天'
  if (/^Dominica post Ascensionem$/iu.test(la)) return '升天后主日'
  if (/infra Hebdomadam post Ascensionem/iu.test(la)) return '平日：升天后主日'
  if (/Vigilia Pentecostes/iu.test(la)) return '圣神降临望日'
  if (/^Dominica Pentecostes$/iu.test(la)) return '圣神降临主日'
  if (/Quattuor Temporum Pentecostes/iu.test(la)) return `五旬节周内瞻礼${feriaDow(la)}夏季斋期`
  if (/infra Octavam Pentecostes/iu.test(la)) return `五旬节周内瞻礼${feriaDow(la)}`

  // Time after Pentecost & All Souls / BVM Saturday
  if (/^Dominica Sanctissim[æae] Trinitatis$/iu.test(la)) return '天主圣三'
  if (/Corporis Christi/iu.test(la)) return '耶稣圣体'
  if (/Sacratissimi Cordis/iu.test(la)) return '耶稣圣心'
  if (/Quattuor Temporum Septembris/iu.test(la)) return `秋季斋期瞻礼${feriaDow(la)}`
  if ((m = /^Dominica\s+([IVX]+)(?:\s+et Ultima)?\s+Post Pentecosten/iu.exec(la)))
    return `降临后第${CN_NUM[ROMAN[m[1].toUpperCase()]]}主日`
  if ((m = /infra Hebdomadam\s+([IVX]+)\s+post Octavam Pentecostes/iu.exec(la)))
    return `平日：降临后第${CN_NUM[ROMAN[m[1].toUpperCase()]]}主日`
  if (/^Sanct[æae] Mari[æae] Sabbato$/iu.test(la)) return '特敬圣母'
  if (/Omnium Fidelium Defunctorum/iu.test(la)) return '追思已亡'

  return LATIN_TITLE_ZH[la.toLowerCase()]
}

export interface ResolveHeadingInput {
  /** YYYY-MM-DD */
  date: string
  /** DO setheadline() output ("... ~ II. classis") */
  headline: string
  /** Optional winner path (e.g. "Sancti/03-25.txt"); improves disambiguation when available */
  winner?: string
  /** Optional numeric rank fallback */
  numericRank?: number
  /**
   * Optional Lauds commemoration titles (either raw `!Commemoratio ...` script lines
   * or parsed block titles `Commemoratio ...`).
   */
  commemorationLines?: readonly string[]
}

/** Resolve full Chinese day heading `{ r, t, c? }` for any date. */
export function resolveHeadingZh(input: ResolveHeadingInput): HeadingZh {
  const month = Number(input.date.slice(5, 7))
  const day = Number(input.date.slice(8, 10))
  const r = resolveRankClassZh(input.headline, input.numericRank)
  const pureTitle = input.headline.replace(/\s*~\s*.*$/u, '').trim()

  let wFile = (input.winner ?? '').trim()
  if (wFile && !wFile.endsWith('.txt')) wFile += '.txt'

  const t = resolveTemporalOrLatinZh(pureTitle, month, day, input.date)
    ?? (wFile ? FILE_TITLE_ZH[wFile] : undefined)
    ?? pureTitle

  const commZh: string[] = []
  for (const line of input.commemorationLines ?? []) {
    const clean = line.replace(/^!?(?:Commemoratio:?)\s*/iu, '').trim()
    if (!clean) continue
    const cz = resolveTemporalOrLatinZh(clean, month, day, input.date) ?? clean
    if (cz && cz !== t && !commZh.includes(cz)) commZh.push(cz)
  }

  return commZh.length ? { r, t, c: commZh } : { r, t }
}

/** Extract `!Commemoratio ...` header lines from a Lauds `script` array (returned by `runHour`). */
export function extractLaudesCommemorations(laudesScript: readonly string[]): string[] {
  const out: string[] = []
  for (const chunk of laudesScript) {
    for (const line of String(chunk ?? '').split('\n')) {
      const trimmed = line.trim()
      if (/^!Commemoratio\b/iu.test(trimmed)) out.push(trimmed)
    }
  }
  return out
}
