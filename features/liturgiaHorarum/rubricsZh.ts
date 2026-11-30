// Chinese for the rubrics (the italic red directions) the Latin text of the Liturgia Horarum prints.
//
// The two Chinese sources leave most of them out, so the page shows this translation, in the same
// italic red, beside the Latin rubric. A rubric is looked up by its Latin text (markup removed,
// spaces squeezed, see `rubricKey`); one that is not listed here is left without a translation.
// scripts/liturgia-horarum/list-rubric-rows.mjs lists the rubrics the data holds.

const ZH: Record<string, string> = {
  // end of the Hours
  'Deinde, saltem in celebratione communi, additur acclamatio:': '随后，至少在集体举行时，加上欢呼词：',
  'Deinde, si præest sacerdos vel diaconus, populum dimittit, dicens:': '随后，若有司铎或执事主持，则遣散会众，说：',
  'Vel alia formula benedictionis, sicut in Missa.': '或如弥撒中那样，用其他祝福程式。',
  'Et, si fit dimissio, sequitur invitatio:': '若有遣散礼，则接着邀请：',
  'Absente sacerdote vel diacono, et in recitatione a solo, sic concluditur:': '若无司铎或执事在场，以及独自诵念时，则如此结束：',
  'Deinde dicitur, etiam a solo, benedictio:': '随后，即使独自诵念，也念祝福词：',
  'Deinde dicitur una ex sequentibus antiphonis finalibus ad B. Mariam Virginem.': '随后念下列圣母终祷对经之一。',
  // Office of Readings
  'In celebratione protracta vigiliæ dominicalis et sollemnitatum, ante hymnum Te Deum dicuntur cantica et legitur Evangelium, sicut in Appendice indicatur.': '在延长举行的主日及节日守夜祷中，于《赞主诗》之前，按附录所示，念诵圣歌并宣读福音。',
  'Si Officium lectionis dicitur immediate ante aliam Horam, tunc initio prædicti Officii præponi potest hymnus huic Horæ congruus; in fine vero omittuntur oratio et acclamatio, atque initio sequentis Horæ omittitur versus introductorius cum Gloria Patri etc.': '若诵读日课紧接在另一时辰之前举行，可在该日课开始时先唱与那一时辰相合的赞美诗；结尾则省略祷词和欢呼词，而下一时辰开始时省略起首句及圣三光荣颂等。',
  'Hoc Officium absolute incipit a lectionibus.': '此日课径直从读经开始。',
  'Hæc ultima pars hymni ad libitum omitti potest.': '这篇赞美诗的最后部分可随意省略。',
  // Invitatory
  'Ante Officium quod a solo persolvitur, dici potest sequens oratio:': '独自诵念日课之前，可念下列祷词：',
  'Ad Invitatorium dici possunt psalmi 95, 100, 67 vel 24. Si autem aliquid ex psalmis 100, 67, vel 24 occurit in Officio illius diei, eius loco dicitur psalmus 95.': '序经可念圣咏95、100、67或24。但若圣咏100、67或24在当日日课中出现，则改念圣咏95。',
  'Psalmus cum sua antiphona, pro opportunitate, omitti potest quando Invitatorium Laudibus matutinis præponendum est.': '序经置于晨祷之前时，可视情形省略圣咏及其对经。',
  'Omnia supra dicta omittuntur, quando Invitatorium immediate præcedit.': '若序经紧接在前，以上所述一律省略。',
  'Quæ omnia omittuntur, quando Invitatorium immediate præcedit.': '若序经紧接在前，这一切都省略。',
  'Quando sequens psalmus adhibitus est ad Invitatorium, loco eius dicitur psalmus 94 (95).': '若下面的圣咏已用于序经，则改念圣咏94（95）。',
  'Psalmum de psalterio uti (psalmum 23 [24], 66 [67], vel 99 [100]).': '用圣咏集中的圣咏（圣咏23〔24〕、66〔67〕或99〔100〕）。',
  // psalmody and canticles
  'In fine huius cantici non dicitur Glória Patri.': '此圣歌结尾不念圣三光荣颂。',
  'Sequens canticum dicitur cum Allelúia, prouti hic notatur, quando cum cantu profertur; in recitatione vero sufficit ut Allelúia dicatur in initio et fine uniuscuiusque strophæ.': '下面的圣歌若配乐歌唱，则按此处所示加唱「阿肋路亚」；若是诵念，则只需在每一节的开头和结尾念「阿肋路亚」。',
  '¶ Hæc ultima pars psalmi ad libitum dici potest.': '¶ 这篇圣咏的最后部分可随意念诵。',
  'Loco responsorii dicitur:': '代替答唱，念：',
  // intercessions
  'Pro precibus laudabiliter adhibetur oratio universalis, quæ invenitur in Missali pro hac die. Tamen ad libitum sumi possunt preces quæ hic proponuntur, vel tacita oratio fieri potest secundum intentiones ibi enuntiatas.': '祷词部分，宜用弥撒经书中为当日所载的信友祷词（普遍祈祷）；但也可任择此处所载的祷词，或依其中所述的意向默祷。',
  // introductory rites, penitential act
  'Postea laudabiliter fit conscientiæ discussio, quæ in celebratione communi inseri potest in actum pænitentialem, iuxta formulas in Missa adhibitas.': '随后宜作省察良心；集体举行时，可依弥撒所用的程式，将省察纳入忏悔礼。',
  'Post brevem pausam silentii omnes simul faciunt confessionem:': '静默片刻后，众人一同作忏悔：',
  'et, percutientes sibi pectus, dicunt:': '并捶胸念：',
  'Deinde prosequuntur:': '然后继续念：',
  'Sequitur absolutio præsidis:': '接着由主礼者宣告赦罪：',
  'Vel ille qui præest dicit:': '或由主礼者念：',
  'Vel: ille qui præest, vel alius idoneus, sequentes, vel alias invocationes cum Kýrie, eléison profert:': '或：由主礼者或另一位适当的人，念以下或其他带「上主，求你垂怜」的呼求：',
  'Ille qui præest:': '主礼者：',
  'Populus:': '会众：',
  'Populus respondet:': '会众回答：',
  // alternatives, years, places
  'Vel:': '或：',
  'Alebo:': '或：',
  'Anno A:': '甲年：',
  'Anno B:': '乙年：',
  'Anno C:': '丙年：',
  'In ipsa ecclesia dedicata:': '在已祝圣的教堂内：',
  'Extra ipsam ecclesiam dedicatam:': '在已祝圣的教堂之外：',
  'Hymnus, ut in Proprio de Sanctis.': '赞美诗：同圣人本日专用部分。',
  // special days
  'Quando dies 2 novembris in dominica occurrit, etsi Missa fit de Commemoratione omnium fidelium defunctorum, celebratur Officium de dominica; Officium autem defunctorum omittitur. Attamen hac die fieri potest celebratio cum populi participatione Laudum matutinarum et Vesperarum de defunctis.': '若11月2日逢主日，虽然弥撒用「追思已亡」的经文，日课仍按主日举行，省略亡者日课；但当日可有会众参与，举行亡者的晨祷与晚祷。',
  'Completorium dicitur tantum ab iis qui Vigiliæ paschali non intersunt.': '夜祷只由未参加逾越节守夜礼的人念诵。',
  'Vesperæ dicuntur tantum ab iis qui Missæ vespertinæ in Cena Domini non intersunt.': '晚祷只由未参加主的晚餐夜间弥撒的人念诵。',
  'Vigilia paschalis locum tenet Officii lectionis: qui ergo sollemni Vigiliæ paschali non interfuerunt, ex ea legant saltem quattuor lectiones, cum cantibus et orationibus. Expedit eligere eas quæ hic signantur signo #.': '逾越节守夜礼取代诵读日课：未参加隆重守夜礼的人，至少应从中读四篇读经，连同其歌咏与祷词；宜选此处标有记号 # 的读经。',
  'Completorium dicitur tantum ab iis qui Officio lectionis et Missæ in nocte non intersunt.': '夜祷只由未参加诵读日课和夜间弥撒的人念诵。',
  'Vesperæ dicuntur tantum ab iis qui Actioni liturgicæ postmeridianæ non intersunt.': '晚祷只由未参加下午礼仪的人念诵。',
  // Easter Vigil readings
  '(De creatione):': '（论创造）：',
  'Vel, De creatione hominis:': '或，论人的受造：',
  '(De sacrificio Abrahæ):': '（论亚巴郎的献祭）：',
  '(De transitu Maris Rubri):': '（论过红海）：',
  '(De nova Ierusalem):': '（论新耶路撒冷）：',
  '(De salute omnibus gratuito oblata):': '（论白白赐给众人的救恩）：',
  '(De fonte sapientiæ):': '（论智慧的泉源）：',
  '(De corde novo et spiritu novo):': '（论新心与新灵）：',
  'Vel alia ex orationibus, quæ sequuntur lectiones forte omissas.': '或念另一篇祷词，即在可能省略的读经之后所附的祷词之一。',
}

/** The key a rubric is looked up by: its text without markup, with spaces squeezed. */
export function rubricKey(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&para;/g, '¶')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,:;])/g, '$1')
    .trim()
}

/** The Chinese of a rubric given as its Latin text (as `rubricKey` makes it), or undefined. */
export function rubricText(key: string): string | undefined {
  return ZH[key]
}

const RUBRIC = /<(span|p|div)\b[^>]*class="[^"]*\b(?:redsmall|rubric|rubric-always-display)\b[^"]*"[^>]*>[\s\S]*?<\/\1>/g

export interface RowRubrics {
  /** the row holds nothing but rubrics */
  alone: boolean
  /** lines to put before the row's Chinese (all of them, if alone) */
  before: string[]
  /** lines to put after it */
  after: string[]
}

const cache = new Map<string, RowRubrics | null>()

/**
 * The Chinese for the rubrics in a row of Latin. A row of rubrics only gives all of them; a row
 * with text besides gives its one rubric, before or after the text as in the Latin (rows with
 * several rubrics between their text, like the hymn's "Pro uno defuncto:", are left alone).
 */
export function rubricsZh(la: string): RowRubrics | null {
  if (!la.includes('class="'))
    return null
  if (cache.has(la))
    return cache.get(la)!
  let result: RowRubrics | null = null
  const found = [...la.matchAll(RUBRIC)]
  if (found.length) {
    const zh = found.map(m => rubricText(rubricKey(m[0])))
    const rest = rubricKey(la.replace(RUBRIC, ''))
    if (!rest) {
      const lines = zh.filter((s): s is string => !!s)
      if (lines.length)
        result = { alone: true, before: lines, after: [] }
    }
    else if (found.length === 1 && zh[0]) {
      const first = found[0].index!
      const textBefore = !!rubricKey(la.slice(0, first))
      result = { alone: false, before: textBefore ? [] : [zh[0]], after: textBefore ? [zh[0]] : [] }
    }
  }
  cache.set(la, result)
  return result
}
