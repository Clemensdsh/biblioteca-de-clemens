// 1962 弥撒规程（弥撒常规）双栏对照（/missale-1962/）数据结构。
// 数据由 scripts/missale1962/build-ordo.mjs 生成到 public/data/missale1962/ordo.json。

/** 弥撒形式：低礼（默认）、大礼 / 奉香、炼狱（亡者）弥撒 */
export type MassForm = 'low' | 'high' | 'requiem'

/** 条件标记：条目仅当所有键与当前开关一致时显示 */
export interface WhenCond {
  /** 大礼弥撒奉香 */
  incense?: boolean
  /** 低礼弥撒后诵 */
  lowMass?: boolean
  /** 亡者弥撒 */
  requiem?: boolean
  /** 当日念光荣颂 */
  gloria?: boolean
  /** 当日念信经 */
  credo?: boolean
  /** 弥撒前洒圣水礼 */
  asperges?: boolean
  /** 复活期（洒圣水改唱 Vidi aquam） */
  paschal?: boolean
}

export type WhenKey = keyof WhenCond

export type LatinKind = 'rubric' | 'verse' | 'response' | 'text' | 'properSlot' | 'sep'

/** 行内片段：rubric 为括号内的 DO 礼规 */
export interface LatinPart {
  text: string
  rubric?: boolean
}

export interface LatinEntry {
  kind: LatinKind
  /** 启应标签：℣. ℟. S. M. D. O. Ant. Ps. */
  label?: string
  /** 念诵文字（已去掉行内礼规）；rubric 条目为礼规本身 */
  text?: string
  /** 含行内礼规时的有序片段 */
  parts?: LatinPart[]
  /** 祝圣语等加粗 */
  emphasis?: boolean
  when?: WhenCond
  /** properSlot：第二阶段接入的专有经文插槽名 */
  slot?: string
  /** properSlot：无当日专有经文时先显示的通用文本 */
  fallback?: LatinEntry[]
  fallbackLabel?: string
}

export type ZhBlockType = 'prayer' | 'ref' | 'versicle' | 'note'

export interface ZhBlock {
  type: ZhBlockType
  title?: string
  titleS?: string
  text?: string
  textS?: string
  /** ref：公经库 id */
  prayerId?: string
  label?: string
  labelS?: string
  /** ref：展开时重复的遍数 */
  times?: number
  note?: string
  noteS?: string
  /** versicle：启 / 应 */
  v?: string
  vS?: string
  r?: string
  rS?: string
}

export type Posture = 'cross' | 'stand' | 'kneel' | 'kneel-incarnatus' | 'kneel-after' | 'strike-breast-3' | 'bow' | 'stand-after'

export interface AnchorZh {
  num?: string
  bookPages: number[]
  title?: string
  titleS?: string
  rubric?: string
  rubricS?: string
  postures?: Posture[]
  blocks: ZhBlock[]
}

export interface AnchorBlock {
  id: string
  section: SectionId
  labelZh: string
  labelZhS?: string
  labelLa: string
  /** 节点级显示条件（整块显示 / 隐藏） */
  when?: WhenCond
  /** 第二阶段专有经文插槽，逗号分隔 */
  properSlot?: string
  /** 1948 与 1960/1962 礼规差异说明 */
  rubricDiff1962?: string
  rubricDiff1962S?: string
  /** DO 来源，如 Ordo.txt:60-68 */
  doRef?: string
  la: LatinEntry[]
  /** 拉丁折叠为“选读” */
  laOptional?: boolean
  laSummary?: string
  laNote?: string
  laNoteS?: string
  zh: AnchorZh
}

export type SectionId = 'before' | 'jiangji' | 'zhengji' | 'cheji' | 'post'

export interface OrdoSection {
  id: SectionId
  titleZh: string
  titleZhS?: string
  titleLa: string
  anchorIds: string[]
}

export interface CommonPrayer {
  title: string
  titleS?: string
  altTitle?: string
  altTitleS?: string
  latinTitle?: string
  source: string
  sourceS?: string
  note?: string
  noteS?: string
  text: string
  textS?: string
}

export interface Ordo1962Meta {
  schemaVersion: number
  title: string
  latinSource: string
  zhSource: Record<string, unknown>
  forms: MassForm[]
  extensionSlots: { properSlots: string, rightColumnSources: string[] }
  counts: { sections: number, anchors: number, commonPrayers: number }
}

export interface Ordo1962Data {
  meta: Ordo1962Meta
  sections: OrdoSection[]
  anchors: AnchorBlock[]
  commonPrayers: Record<string, CommonPrayer>
}
