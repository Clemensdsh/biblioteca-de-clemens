// 诵读日课、晨祷与弥撒的连接规则（《时辰礼仪总则》IGLH 34–35、41、60、93–99）。
// 纯数据与纯函数：时辰页与弥撒页共用；各页自己决定怎么显示，这里只说“取哪几块、省略哪几块”。
// 一个时辰的块（part）按 title 区分：晨祷、诵读日课的第一块没有 title，是“引言”（Deus in adiutórium…，LEAD）。
// 依据（拉丁原文就印在诵读日课“结束祷词”块的末尾，可对照 public/data/liturgia-horarum 的数据）：
//   “Si Officium lectionis dicitur immediate ante aliam Horam, tunc initio prædicti Officii præponi potest hymnus huic Horæ congruus;
//    in fine vero omittuntur oratio et acclamatio, atque initio sequentis Horæ omittitur versus introductorius cum Gloria Patri etc.”（IGLH 99）
import type { SeasonDay } from '../missale/calendar'

export const LEAD = '@lead'

export interface HoursSelection {
  /** 诵读日课 */
  ol: boolean
  /** 晨祷 */
  laudes: boolean
  /** 弥撒 */
  missa: boolean
}

export type HourFilter = { only?: string[], omit?: string[] }

/** 诵读日课之后紧接另一时辰（IGLH 99）：结尾省略结束祷词与“Benedicamus Domino”（都在 ORATIO 块里） */
export const OL_BEFORE_ANOTHER: HourFilter = { omit: ['ORATIO'] }
/**
 * 序经先于当天第一个祈祷（IGLH 35）：前面有序经时，该祈祷的引言省略（IGLH 41、60；数据里引言块末尾也印着
 * “Quæ omnia omittuntur, quando Invitatorium immediate præcedit”）。
 * 诵读日课在后面还接别的时辰时（OL_BEFORE_ANOTHER），另省结束祷词。
 */
export const olFilter = (opts: { inv: boolean, followed: boolean }): HourFilter => ({
  omit: [...(opts.inv ? [LEAD] : []), ...(opts.followed ? ['ORATIO'] : [])],
})
/** 单独一个时辰（诵读日课、晨祷）：有序经就省略引言 */
export const leadFilter = (inv: boolean): HourFilter => (inv ? { omit: [LEAD] } : {})

/** 紧接诵读日课之后的晨祷（IGLH 99、35、41）：省略引言与“光荣颂” */
export const LAUDES_AFTER_OL: HourFilter = { omit: [LEAD] }

/** 晨祷接弥撒（IGLH 94）：各段取哪几块 */
export const LAUDES_IN_MASS = {
  /** 开始方式 a：晨祷的引言、赞美诗（平日为宜）；若前面有诵读日课则不重念引言 */
  hymn: (afterOl: boolean): HourFilter => ({ only: afterOl ? ['HYMNUS'] : [LEAD, 'HYMNUS'] }),
  /** 咏经：到短读经之前（不含） */
  psalmodia: { only: ['PSALMODIA'] } as HourFilter,
  /** 晨祷祷词：平日可代替弥撒的信友祷词 */
  preces: { only: ['PRECES'] } as HourFilter,
  /** 撒加利亚赞歌与对经：领圣体后，领圣体后经之前 */
  benedictus: { only: ['CANTICUM EVANGELICUM'] } as HourFilter,
}

export type OpeningMode = 'hymn' | 'introitus'

/** 晨祷接弥撒时的默认开始方式：平日（纪念日、平日）用引言与赞美诗，主日、庆日、节日用进堂咏与问候（IGLH 94） */
export function defaultOpening(day: SeasonDay, rank: string): OpeningMode {
  const sunday = day.weekday === 0 || rank === 'sunday'
  return sunday || rank === 'solemnity' || rank === 'feast' ? 'introitus' : 'hymn'
}

/** 这一天不提供合并的原因（没有则可合并）。圣三日、圣诞子夜等另有各自的礼规（IGLH 98 的例外也不在此列）。 */
export function unavailableReason(day: SeasonDay | undefined): string | undefined {
  if (!day)
    return undefined
  if (day.season === 'triduum')
    return '圣三日（圣周四晚餐弥撒、圣周五、圣周六与复活前夕）的时辰与弥撒各有专门礼规，本页不提供合并。'
  return undefined
}

/** 说明文字（中文），按所选组合列出依据；页面原样显示 */
export function combinationNotes(sel: HoursSelection, inv = false): string[] {
  const out: string[] = []
  if (inv)
    out.push('序经放在当天第一个祈祷之前（《时辰礼仪总则》35 号）；有序经时，其后第一个祈祷的引言“天主，求你快来救我”省略（41 号）。')
  if (sel.ol && sel.laudes && !sel.missa)
    out.push('诵读日课之后紧接晨祷（《时辰礼仪总则》99 号）：诵读日课结尾省略结束祷词与“Benedicamus Domino”；晨祷省略引言与“光荣颂”。序经先于第一个祈祷（35 号），请在“序经”分页念。')
  if (sel.laudes && sel.missa) {
    out.push('晨祷接弥撒（总则 94 号）：两种开始方式择一——（甲）晨祷的引言与赞美诗，（乙）弥撒的进堂咏、问候；然后念晨祷的咏经（到短读经之前，不含）；省略悔罪礼，“求主垂怜”视情形，需要时念光荣颂，然后集祷经；圣道礼仪照常，平日可用晨祷的祷词代替信友祷词；领圣体后念“撒加利亚赞歌”及其对经，再念领圣体后经。晨祷的短读经、短答唱、结束祷词、降福都省略。')
    if (sel.ol)
      out.push('诵读日课＋晨祷＋弥撒：总则没有单列这一式，这里是 99 号（诵读日课接晨祷）与 94 号（晨祷接弥撒）的串接；诵读日课与弥撒不直接相连（98 号）。')
  }
  return out
}
