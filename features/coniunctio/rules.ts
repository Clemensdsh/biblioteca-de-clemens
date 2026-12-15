// 诵读日课、晨祷与弥撒的连接规则（《时辰礼仪总论》IGLH 34–35、41、60、93–99）。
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
  /** 圣人录：接在晨祷结束祷词之后（《殉道圣人录》程序第 1、5、6 条）；不与弥撒连接 */
  ms?: boolean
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
    out.push('序经放在当天第一个祈祷之前（《时辰礼仪总论》35 号）；有序经时，其后第一个祈祷的引言“天主，求你快来救我”省略（41 号）。')
  if (sel.ol && sel.laudes && !sel.missa)
    out.push('诵读日课之后紧接晨祷（《时辰礼仪总论》99 号）：诵读日课结尾省略结束祷词与“Benedicamus Domino”；晨祷省略引言与“光荣颂”。序经先于第一个祈祷（35 号），请在“序经”分页念。')
  if (sel.ms && sel.laudes && !sel.missa) {
    out.push(sel.ol
      ? '诵读日课、晨祷与圣人录相连：诵读日课接晨祷依 99 号；晨祷念完结束祷词，不念“Benedicamus Domino”与降福，紧接着诵读圣人录（《殉道圣人录》程序第 1、5、6 条）。'
      : '晨祷之后接圣人录（《殉道圣人录》程序第 1、5、6 条）：晨祷念完结束祷词，不念“Benedicamus Domino”与降福，紧接着诵读圣人录。')
  }
  if (sel.laudes && sel.missa) {
    out.push('晨祷接弥撒（《时辰礼仪总论》94 号）：开始时可择其一。（甲）念晨祷的开端词与赞美诗；（乙）依弥撒的方式，唱进堂咏并致候。其后念晨祷的圣咏吟唱，到短读经之前为止。接着省略悔罪礼，“垂怜经”视情形而定，需要时唱或念光荣颂，然后念集祷经。圣道礼仪照常进行，平日可用晨祷的祷词代替信友祷词。领圣体后先念撒加利亚赞歌及其对经，再邀请大家祈祷，念领圣体后经。晨祷的短读经、短答唱、结束祷词与降福都省略。')
    if (sel.ol)
      out.push('诵读日课、晨祷与弥撒相连：总论没有单列这一式，本页把 99 号（诵读日课接晨祷）与 94 号（晨祷接弥撒）串接起来。诵读日课不直接接弥撒（98 号）。')
  }
  return out
}
