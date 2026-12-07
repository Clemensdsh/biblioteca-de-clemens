// 每日专有经文（进堂咏、集祷经、献礼经、领主咏、领圣体后经）：读取 public/data/missale/proper/（scripts/missale/build-proper.mjs 生成）。
// 普世礼历；拉丁取 2002 年第三版；中文为台湾主教团与万有真原两家并列。

export const PROPER_SECTIONS = ['introit', 'collect', 'offertory', 'communion', 'postcommunion'] as const
export type ProperSection = typeof PROPER_SECTIONS[number]
/** 只有拉丁的一节：礼成前的 Oratio super populum（四旬期平日可用，弥撒经书 n. 3；两家中文都没有这一祷词） */
export type LatinOnlySection = 'over-people'
export const SUPER_POPULUM_SLOT = 'super-populum'

/** slot id（ordo-missae.txt） → 节 */
export const SLOT_SECTION: Record<string, ProperSection> = {
  'introitus': 'introit',
  'collecta': 'collect',
  'super-oblata': 'offertory',
  'communio': 'communion',
  'post-communionem': 'postcommunion',
}

export interface LatinBlock { ref?: string, lines: string[], concl?: string, conclFull?: string, alts?: Array<{ ref?: string, lines: string[], concl?: string, conclFull?: string }> }
export type ZhLine = string | { r: string, t: string }
export interface ZhBlock { ref?: string, lines: ZhLine[], n: number, variants?: number }
export interface ProperForm {
  la: Partial<Record<ProperSection | LatinOnlySection | 'preface', LatinBlock | { ref: string }>>
  zh: { taiwan?: Partial<Record<ProperSection, ZhBlock>>, wanyou?: Partial<Record<ProperSection, ZhBlock>> }
  title?: string
  name?: { name: string, n: number }
  note?: { source?: { url?: string, decree?: string, status?: string }, common?: string, title?: string, own?: string[] }
}

export interface DayOption { i: string, b?: string, l: string, c?: string }
export interface DayCelebration { t: string, k: string, s: string, o: DayOption[], pending?: string }
export interface ProperDay { s: [string, number, number, string], t: string[], d: number, c: DayCelebration[] }

const ROOT = '/data/missale/proper/'

export class ProperLoader {
  private cache = new Map<string, Promise<any>>()
  constructor(private fetcher: typeof fetch = (...args) => fetch(...args)) {}

  private json<T>(path: string): Promise<T> {
    if (!this.cache.has(path)) {
      const request = this.fetcher(ROOT + path).then((response) => {
        if (!response.ok || !response.headers.get('content-type')?.includes('json'))
          throw new Error(`${path}: HTTP ${response.status}`)
        return response.json()
      })
      request.catch(() => this.cache.delete(path))
      this.cache.set(path, request)
    }
    return this.cache.get(path)!
  }

  async day(date: string): Promise<ProperDay | undefined> {
    const year = await this.json<Record<string, ProperDay>>(`days/${date.slice(0, 4)}.json`)
    return year[date]
  }

  /** 取若干格式（按 id 找到所在文件） */
  async forms(ids: string[]): Promise<Map<string, ProperForm>> {
    const index = await this.json<Record<string, string>>('index.json')
    const groups = [...new Set(ids.map(id => index[id]).filter(Boolean))]
    const loaded = await Promise.all(groups.map(g => this.json<Record<string, ProperForm>>(`forms/${g}.json`)))
    const out = new Map<string, ProperForm>()
    for (const file of loaded) for (const id of ids) if (file[id]) out.set(id, file[id])
    return out
  }
}

export interface ProperChoice {
  key: string
  /** 选项名称（拉丁），如“Proprium”“Commune: …” */
  label: string
  /** 选项的格式 id（共同篇/时期/圣人） */
  id: string
  base?: string
  common?: string
}

/** 当日所选庆典可用的格式选项：庆典在礼历里有对应的圣人/节日格式则用其选项，否则用当日时期格式。 */
export function choicesFor(day: ProperDay, titleLa: string): ProperChoice[] {
  const cel = day.c.find(c => c.t === titleLa)
  if (cel && !cel.o.length)
    return [] // 拉丁文待补（pending）：不退回时期格式，以免错配
  if (cel)
    return cel.o.map((o, k) => ({ key: `${o.i}|${o.b ?? ''}|${k}`, label: o.l, id: o.i, base: o.b, common: o.c }))
  return day.t.map((id, k) => ({ key: `${id}||${k}`, label: k ? 'alt' : 'main', id }))
}

export function resolveSection(choice: ProperChoice, forms: Map<string, ProperForm>, section: ProperSection | LatinOnlySection) {
  const base = choice.base ? forms.get(choice.base) : undefined
  const main = forms.get(choice.id)
  const pick = base?.la[section] ? { id: choice.base!, form: base } : main?.la[section] ? { id: choice.id, form: main } : undefined
  if (!pick)
    return undefined
  return {
    id: pick.id,
    la: pick.form.la[section] as LatinBlock,
    taiwan: pick.form.zh.taiwan?.[section as ProperSection],
    wanyou: pick.form.zh.wanyou?.[section as ProperSection],
    note: pick.form.note,
  }
}
