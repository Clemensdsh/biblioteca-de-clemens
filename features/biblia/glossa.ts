// Glossa Ordinaria（中世纪标准注释）的章分片加载。数据 public/data/biblia/glossa/<卷id>/<章>.json，由 scripts/bible/build-glossa.mjs 生成。
// 拉丁原文取自 eBible.org latVUC（Migne 1880 版，公有领域）；中文为机器试译，待校。

export interface GlossaNote {
  /** 被注解的经文起首词或标题（如“Prologus”） */
  lemma: string
  /** 注释拉丁原文 */
  la: string
  /** 起首词的中文 */
  lz?: string
  /** 注释的中文译文（未翻译的条目没有） */
  zh?: string
}

export interface GlossaVerse {
  v: number
  notes: GlossaNote[]
}

export interface GlossaChapter {
  src: string
  verses: GlossaVerse[]
}

const cache = new Map<string, Promise<GlossaChapter | null>>()

/** 某章的 Glossa；还没做的章返回 null */
export function loadGlossaChapter(book: string, c: number): Promise<GlossaChapter | null> {
  const url = `/data/biblia/glossa/${book}/${c}.json`
  if (!cache.has(url))
    cache.set(url, fetch(url).then((r) => (r.ok ? (r.json() as Promise<GlossaChapter>) : null)).catch(() => null))
  return cache.get(url)!
}
