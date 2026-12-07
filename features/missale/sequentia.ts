// 继抒咏（Sequentia）：复活节本日和五旬节本日必须诵念，复活八日庆期、圣体圣血节、圣母忧苦（9/15）可随意；
// 在“阿肋路亚”之前（2002 年弥撒经书 n. 64）。数据 public/data/missale/proper/sequences.json 由 scripts/missale/build-sequences.mjs 生成：
// 拉丁取 1977 年《Missale Romanum cum lectionibus》，中文取万有真原与台湾主教团（两家各自的当日页面里的“继抒咏”条目）。
import type { Celebration, SeasonDay } from './calendar'

export type SequenceId = 'victimae' | 'veni' | 'lauda' | 'stabat'

export interface SequenceLa {
  name: string
  /** 1977 年读经集印在该篇前的礼规 */
  rubric: string
  source: string
  /** 一节一条 */
  lines: string[]
  /** 简短式从第几节（1 起）开始（Lauda Sion 第 21 节 Ecce panis；Stabat Mater 第 11 节 Sancta mater） */
  short?: number
}

export type SequenceZhLine = string | { r?: string, t: string }
export interface SequenceZh {
  lines: SequenceZhLine[]
  /** 括注里的说明（可省略、从第 21 节念起） */
  note?: string
  /** 该家对这一篇的使用说明（必须诵念/可随意念） */
  summary?: string
}

export interface SequenceData {
  la: SequenceLa
  zh: { taiwan?: SequenceZh, wanyou?: SequenceZh }
}

export interface DaySequence {
  id: SequenceId
  /** 必须诵念（复活节本日、五旬节本日），否则随意 */
  required: boolean
}

/** 这一天的弥撒有没有继抒咏（按礼仪日，不依赖两家中国地方历的日期） */
export function sequenceFor(day: SeasonDay, cel: Celebration): DaySequence | undefined {
  const title = cel.title_la
  if (/^DOMINICA PASCHÆ/i.test(title))
    return { id: 'victimae', required: true }
  if (day.easterOctave && day.season !== 'triduum')
    return { id: 'victimae', required: false }
  if (/^DOMINICA PENTECOSTES/i.test(title))
    return { id: 'veni', required: true }
  if (/^SANCTISSIMI CORPORIS ET SANGUINIS CHRISTI/i.test(title))
    return { id: 'lauda', required: false }
  if (/^Beatæ Mariæ Virginis Perdolentis/i.test(title))
    return { id: 'stabat', required: false }
  return undefined
}

export class SequenceLoader {
  private cache?: Promise<Record<string, SequenceData>>
  constructor(private fetcher: typeof fetch = (...args) => fetch(...args)) {}

  all(): Promise<Record<string, SequenceData>> {
    this.cache ||= this.fetcher('/data/missale/proper/sequences.json').then((response) => {
      if (!response.ok)
        throw new Error(`sequences.json: HTTP ${response.status}`)
      return response.json().then((j: { seqs: Record<string, SequenceData> }) => j.seqs)
    })
    this.cache.catch(() => { this.cache = undefined })
    return this.cache
  }
}
