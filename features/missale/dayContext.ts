// What the day decides in the Ordo Missae: the flags that switch variable texts on and off
// (`%if` blocks of resources/missale/ordo-missae.txt), the saint's name that fills the “N.” of
// prefaces and of the Eucharistic Prayers, and the cautions for the Eucharistic Prayers III and IV.

import type { InjectionKey, Ref } from 'vue'
import { saintNameZh } from '../liturgiaHorarum/titleZh'
import type { Celebration, SeasonDay } from './calendar'
import type { PrefaceChoice } from './praefatio'

export interface MissaleVars { N?: { la?: string, zh?: string } }

export interface MissaleCtx {
  /** named conditions of `%if` blocks */
  flags: Record<string, boolean>
  /** show every branch of the conditional blocks instead of choosing by the day */
  showAll: boolean
  vars: MissaleVars
  /** a caution shown at the head of an option (by option id) */
  warnings: Record<string, string>
  /** the option shown when none was chosen (by group id) */
  defaults: Record<string, string>
  /** groups whose option the day decides (by group id): shown without the choice buttons (the gospel's evangelist) */
  auto?: Record<string, boolean>
}

export const MISSALE_CTX: InjectionKey<Ref<MissaleCtx>> = Symbol('missale-ctx')

export const EMPTY_CTX: MissaleCtx = { flags: {}, showAll: false, vars: {}, warnings: {}, defaults: {} }

/** `a&!b|c`: OR of ANDs of (possibly negated) flags; an unknown flag is false */
export function evalWhen(expr: string, flags: Record<string, boolean>): boolean {
  return expr.split('|').some(term => term.split('&').every((atom) => {
    const name = atom.trim()
    return name.startsWith('!') ? !flags[name.slice(1)] : Boolean(flags[name])
  }))
}

const RANK_WORD = /^(.*?),?\s+(sollemnitas|festum|memoria(?: ad libitum)?|pro commemoratione|Hebdomada \d+ Psalterii)$/

/** the Latin title without its rank word */
export function titleMain(title: string): string {
  return RANK_WORD.exec(title)?.[1] ?? title
}

export interface DayFlagOptions {
  /** a deacon serves */
  deacon: boolean
  /** the chosen form of the penitential act (id) */
  paenitentia?: string
  /** 当日有第二篇读经、继抒咏、礼成前的祝福祷词（页面依数据给出；没有则隐藏相应模块） */
  lectio2?: boolean
  sequentia?: boolean
  superpop?: boolean
}

export function dayFlags(day: SeasonDay, cel: Celebration, options: DayFlagOptions): Record<string, boolean> {
  const title = cel.title_la
  const md = day.date.slice(5)
  const nativitas = md >= '12-25' || md === '01-01'
  const epiphania = /^IN EPIPHANIA DOMINI/.test(title)
  // from the Easter Vigil to the Second Sunday of Easter
  const pascha = day.easterOctave || (day.season === 'triduum' && day.weekday === 6)
  const ascensio = /^IN ASCENSIONE DOMINI/.test(title)
  const pentecostes = /^DOMINICA PENTECOSTES/.test(title)
  // 光荣颂（IGMR 53）：主日（将临期、四旬期及圣周的主日除外）、庆日、节日，以及复活八日庆期、圣周四（主的晚餐与圣油弥撒）和复活前夕；纪念日与平日不唱
  const sunday = day.weekday === 0 || cel.rank === 'sunday'
  // 追思已亡（11/2，即使落在主日）不唱光荣颂
  const allSouls = cel.rank === 'commemoration_of_all_souls' || /COMMEMORATIONE OMNIUM FIDELIUM/i.test(title)
  const gloria = !allSouls && (cel.rank === 'solemnity' || cel.rank === 'feast'
    || (sunday && !['adventus', 'quadragesima', 'hebdomada-sancta'].includes(day.season))
    || day.easterOctave
    || (day.season === 'triduum' && (day.weekday === 4 || day.weekday === 6)))
  // 信经（IGMR 68）：主日和庆日；圣周四、复活前夕（以重发圣洗誓愿代替）不念
  const credo = (sunday || cel.rank === 'solemnity') && !(day.season === 'triduum')
  return {
    gloria,
    credo,
    nativitas,
    epiphania,
    pascha,
    ascensio,
    pentecostes,
    propria: nativitas || epiphania || pascha || ascensio || pentecostes,
    defuncti: cel.rank === 'commemoration_of_all_souls',
    deacon: options.deacon,
    paenitentia3: options.paenitentia === 'paenitentia-3',
    lectio2: Boolean(options.lectio2),
    sequentia: Boolean(options.sequentia),
    superpop: Boolean(options.superpop),
  }
}

/** the saint of the day, for “N.”: Latin in the genitive as the title gives it, Chinese from the General Calendar names */
export function saintVars(cel: Celebration | undefined): MissaleVars {
  if (!cel)
    return {}
  const main = titleMain(cel.title_la)
  const zh = saintNameZh(main)
  if (!zh)
    return {}
  const la = /^(?:ss?|b|bb)\.\s+([^,]+)/i.exec(main)?.[1]?.trim()
  return { N: { la, zh } }
}

/** cautions for the Eucharistic Prayers III and IV (Institutio Generalis, n. 365) */
export function eucharisticWarnings(day: SeasonDay, cel: Celebration, preface?: PrefaceChoice): Record<string, string> {
  const warnings: Record<string, string> = {}
  const major = ['solemnity', 'feast'].includes(cel.rank)
  if (day.weekday !== 0 && !major)
    warnings['prex-3'] = '礼规提示：感恩经第三式宜用于主日和节日（节日、庆日）；本日为平日或纪念日，通常改用第二式或第一式。'
  const properPreface = Boolean(preface?.proper) || day.season !== 'per-annum' || major || cel.rank === 'commemoration_of_all_souls'
  if (properPreface)
    warnings['prex-4'] = '礼规提示：感恩经第四式有固定、不可更换的颂谢词，遇有专用颂谢词的弥撒（将临期、圣诞期、四旬期、复活期，以及有专用颂谢词的节日、庆日）不宜使用；多用于没有专用颂谢词的常年期弥撒。'
  return warnings
}
