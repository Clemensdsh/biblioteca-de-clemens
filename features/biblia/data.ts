// 圣经页的数据层：拉丁（西斯笃克肋孟武加大）与中文（萧静山译本）各存一套分片，按“卷 id + 章 + 节号”对齐。
// 拉丁：public/data/biblia/vulgata/<id>.json，由 scripts/bible/build-vulgata.mjs 生成。
// 中文：public/data/biblia/xiao/<id>.json（文件缺失就只显示拉丁）；格式见 docs/status/bible-xiao.md。

export interface BookInfo {
  id: string
  la: string
  zh: string
  /** 卷名简称（按钮用），如 玛、格前 */
  abbr: string
  /** 分组（福音/宗徒行实/保禄书信/公函/默示录） */
  group: string
  chapters: number
  /** 各章节数 */
  verses: number[]
}

export interface LatinBook {
  id: string
  la: string
  zh: string
  /** chapters[c-1][v-1] */
  chapters: string[][]
}

export interface ZhVerse {
  v: number
  text: string
  /** 小标题（印在该节之前） */
  h?: string
  /** 段首（该节另起一段） */
  pb?: boolean
  /** 夹排小字（原书小号字的释义），[起, 止) 区间，相对 text */
  g?: Array<[number, number]>
}

export interface ZhNote {
  /** 注释针对的节号范围；a 为空＝全章总注 */
  a: number | null
  b: number | null
  text: string
}

export interface ZhChapter {
  n: number
  title?: string
  /** 章首说明（原书小字，如“此章大意……”） */
  intro?: string
  verses: ZhVerse[]
  notes: ZhNote[]
}

export interface ZhBook {
  id: string
  name: string
  chapters: ZhChapter[]
}

const BASE = '/data/biblia'
const cache = new Map<string, Promise<unknown>>()

async function getJson<T>(url: string, optional = false): Promise<T | null> {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => {
      if (r.ok)
        return r.json()
      if (optional && r.status === 404)
        return null
      throw new Error(`${url} → ${r.status}`)
    }))
  }
  return (await cache.get(url)) as T | null
}

export async function loadBooks(): Promise<BookInfo[]> {
  const d = await getJson<{ books: BookInfo[] }>(`${BASE}/vulgata/books.json`)
  return d?.books ?? []
}

export async function loadLatin(id: string): Promise<LatinBook> {
  return (await getJson<LatinBook>(`${BASE}/vulgata/${id}.json`))!
}

/** 中文分片可能还没有，返回 null */
export async function loadZh(id: string): Promise<ZhBook | null> {
  return getJson<ZhBook>(`${BASE}/xiao/${id}.json`, true)
}

/** 文本按夹排小字区间切段：[{t, small}] */
export function glossSegments(text: string, g?: Array<[number, number]>): Array<{ t: string, small: boolean }> {
  if (!g?.length)
    return [{ t: text, small: false }]
  const out: Array<{ t: string, small: boolean }> = []
  let at = 0
  for (const [s, e] of [...g].sort((x, y) => x[0] - y[0])) {
    if (s > at)
      out.push({ t: text.slice(at, s), small: false })
    out.push({ t: text.slice(Math.max(s, at), e), small: true })
    at = Math.max(at, e)
  }
  if (at < text.length)
    out.push({ t: text.slice(at), small: false })
  return out
}

/** 一章的对照行：按节号合并拉丁与中文；中文没有的节只显示拉丁 */
export interface Row {
  v: number
  la?: string
  zh?: ZhVerse
}

export function chapterRows(latin: LatinBook, zh: ZhBook | null, c: number): Row[] {
  const la = latin.chapters[c - 1] ?? []
  const zc = zh?.chapters.find((x) => x.n === c)
  const byV = new Map<number, ZhVerse>((zc?.verses ?? []).map((v) => [v.v, v]))
  const max = Math.max(la.length, ...byV.keys(), 0)
  const rows: Row[] = []
  for (let v = 1; v <= max; v++) rows.push({ v, la: la[v - 1], zh: byV.get(v) })
  return rows
}
