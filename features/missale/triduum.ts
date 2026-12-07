// 圣周五、圣周六、复活前夕守夜礼：这三天不是普通的“弥撒常规 + 当日专有经文”，页面改用专门的礼仪结构（ordoTriduum.json，源文件
// resources/missale/triduum-{fer6,sabbato,vigilia}.txt）。本模块只管“哪一天用哪套结构”。
import type { SeasonDay } from './calendar'
import type { OrdoData, OrdoSection } from './ordo'

export type TriduumKind = 'feria-vi' | 'sabbato'
/** 圣周六页面的两个标签：夜间的复活前夕守夜礼 / 日间（无弥撒）的说明 */
export type SabbatoTab = 'vigilia' | 'dies'

/** 圣周五（逾越节三日庆典的星期五）→ 'feria-vi'；圣周六 → 'sabbato'；其他日子 undefined（圣周四主的晚餐弥撒用普通弥撒结构） */
export function triduumKind(day: Pick<SeasonDay, 'season' | 'weekday'> | undefined): TriduumKind | undefined {
  if (!day || day.season !== 'triduum')
    return undefined
  if (day.weekday === 5)
    return 'feria-vi'
  if (day.weekday === 6)
    return 'sabbato'
  return undefined
}

/** 复活前夕第四部分“圣祭礼仪”沿用普通弥撒常规的这几节（页面把它们接在专门部分之后，并照常填入当日专有经文） */
export const VIGIL_EUCHARISTIC_SECTIONS = ['liturgia-eucharistica', 'prex-eucharistica', 'ritus-communionis', 'ritus-conclusionis'] as const

/** 圣周四（主的晚餐弥撒）：仍用普通弥撒结构，只在相应位置嵌入本日特有的段落（ct-*，源文件 triduum-fer5.txt） */
export function isCenaDomini(day: Pick<SeasonDay, 'season' | 'weekday'> | undefined): boolean {
  return !!day && day.season === 'triduum' && day.weekday === 4
}

/** 圣周四上午“圣油弥撒”的专有经文格式 id（弥撒经书 Ad Missam chrismatis；出处见 select-la.mjs 的 hs:chrism）；其余格式即晚间的主的晚餐弥撒 */
export const CHRISM_FORM = 'tempore:97'

/** 圣周四读经：中文各家当日表里同时列了两台弥撒（台湾版：“聖油彌撒”与“聖周四主的晚餐”；万有真原只有晚餐弥撒）。按名称含“油”区分；该家没有这一台则返回 undefined，不要退回别的一台。 */
export function pickThursdayMass<T extends { n?: string }>(masses: T[], chrism: boolean): T | undefined {
  return masses.find(m => (m.n ?? '').includes('油') === chrism) ?? (masses.length === 1 && !chrism ? masses[0] : undefined)
}

/** 圣油弥撒的各大段：礼规 → 进堂式 → 圣道礼仪 → 重发司铎誓愿 → 圣油的呈献 → 圣祭礼仪 → 感恩经（颂谢词专用）→ 降福病人油 → 领圣体礼 → 领圣体后祝福圣洗油与祝圣坚振油 → 结束式 → 圣油游行 */
export function chrismSections(triduum: OrdoData, ordo: OrdoData): OrdoSection[] {
  const pick = (id: string) => [...triduum.sections, ...ordo.sections].filter(s => s.id === id)
  // 本日不念信经，也不念信友祷词（誓愿之后直接献礼）
  return dropParts(['cm-initium', 'cm-propria', 'ritus-initiales', 'liturgia-verbi', 'cm-promissiones', 'cm-oblatio', 'liturgia-eucharistica', 'prex-eucharistica', 'cm-infirmorum', 'ritus-communionis', 'cm-post-communionem', 'ritus-conclusionis', 'cm-processio'].flatMap(pick), ['oratio-universalis'])
}

/** 去掉指定的小节（“本日不念信经”等） */
function dropParts(sections: OrdoSection[], partIds: string[]): OrdoSection[] {
  return sections.map(s => ({ ...s, parts: s.parts.filter(p => !partIds.includes(p.id)) }))
}

/** 主的晚餐弥撒的各大段：礼规 → 进堂式 → 圣道礼仪 → 灌足礼（含信友祷词）→ 献礼时的仁爱之歌 → 圣祭礼仪 → 感恩经 → 罗马法典专用语 → 领圣体礼 → 迁供圣体（无礼成式） */
export function cenaSections(triduum: OrdoData, ordo: OrdoData): OrdoSection[] {
  const pick = (id: string) => [...triduum.sections, ...ordo.sections].filter(s => s.id === id)
  // 本日不念信经；信友祷词放在灌足礼之后（ct-lotio 段里），所以也去掉圣道礼仪里普通的那一节
  return dropParts(['ct-initium', 'ritus-initiales', 'liturgia-verbi', 'ct-lotio', 'ct-oblatio', 'liturgia-eucharistica', 'prex-eucharistica', 'ct-canon', 'ritus-communionis', 'ct-translatio'].flatMap(pick), ['oratio-universalis'])
}

export function triduumTitle(kind: TriduumKind, tab: SabbatoTab): { la: string, zh: string } {
  if (kind === 'feria-vi')
    return { la: 'Feria VI in Passione Domini', zh: '圣周五：主受难日礼仪' }
  return tab === 'vigilia'
    ? { la: 'Vigilia Paschalis in nocte sancta', zh: '复活前夕守夜礼' }
    : { la: 'Sabbato Sancto', zh: '圣周六' }
}

/** 这一天页面显示的各大段：圣周五、圣周六日间只用专门结构；复活前夕＝专门结构 + 普通弥撒的圣祭礼仪部分 */
export function triduumSections(kind: TriduumKind, tab: SabbatoTab, triduum: OrdoData, ordo: OrdoData): OrdoSection[] {
  const own = (prefix: string) => triduum.sections.filter(s => s.id.startsWith(prefix))
  if (kind === 'feria-vi')
    return own('gf-')
  if (tab === 'dies')
    return own('ss-')
  const eucharistic = VIGIL_EUCHARISTIC_SECTIONS.flatMap(id => ordo.sections.filter(s => s.id === id))
  return [...own('vp-'), ...eucharistic]
}
