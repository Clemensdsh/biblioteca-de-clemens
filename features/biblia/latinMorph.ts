// 拉丁文逐词数据（LatinCy 输出，UD 词性与词形）的中文解码与加载。
// 数据：public/data/biblia/interlinear/la/<卷id>/<章>.json（scripts/bible/latin-tokenize.py 生成）
//       public/data/biblia/interlinear/la/dict.json（词元 → 中文简义，机器生成，待校）

export interface LaToken {
  /** 原文表面形（克肋孟原拼写） */
  t: string
  /** 词元（LatinCy 写法，u/v、i/j 不分） */
  l: string
  /** 词性 UPOS */
  p: string
  /** 词形，如 Case=Nom|Number=Sing */
  m?: string
  /** 词后有空格 */
  sp?: boolean
  /** 1＝两个标注模型（LatinCy lg 与 md）对词性/词元/词形意见不一致 */
  u?: number
}

export interface LaVerse {
  v: number
  /** 按诗体换行分成多行 */
  lines: LaToken[][]
}

export interface LaChapter {
  verses: LaVerse[]
}

export interface LaGloss {
  g: string
  n?: string
}

const POS: Record<string, string> = {
  NOUN: '名词', PROPN: '专名', VERB: '动词', AUX: '助动词（sum 等）', ADJ: '形容词', ADV: '副词', PRON: '代词', DET: '限定词（指示/物主等）',
  ADP: '介词', CCONJ: '并列连词', SCONJ: '从属连词', NUM: '数词', PART: '小品词', INTJ: '感叹词', X: '其他',
}
const CASE: Record<string, string> = { Nom: '主格', Gen: '属格', Dat: '与格', Acc: '宾格', Abl: '夺格', Voc: '呼格', Loc: '位格' }
const NUMBER: Record<string, string> = { Sing: '单数', Plur: '复数' }
const GENDER: Record<string, string> = { Masc: '阳性', Fem: '阴性', Neut: '中性' }
const TENSE: Record<string, string> = { Pres: '现在时', Past: '过去时', Fut: '将来时', Imp: '未完成时', Pqp: '过去完成时' }
const ASPECT: Record<string, string> = { Imp: '未完成', Perf: '完成', Prosp: '将然' }
const MOOD: Record<string, string> = { Ind: '陈述式', Sub: '虚拟式', Imp: '命令式' }
const VOICE: Record<string, string> = { Act: '主动', Pass: '被动' }
const VERBFORM: Record<string, string> = { Fin: '限定形', Inf: '不定式', Part: '分词', Ger: '动名词', Gdv: '动形词', Sup: '目的分词' }
const DEGREE: Record<string, string> = { Cmp: '比较级', Sup: '最高级', Pos: '原级' }
const PRONTYPE: Record<string, string> = { Prs: '人称', Dem: '指示', Rel: '关系', Int: '疑问', Ind: '不定', Ref: '反身', Rcp: '相互', Tot: '全称', Neg: '否定', Art: '冠' }
const PERSON: Record<string, string> = { 1: '第一人称', 2: '第二人称', 3: '第三人称' }

export function parseMorph(m?: string): Record<string, string> {
  const o: Record<string, string> = {}
  if (!m)
    return o
  for (const kv of m.split('|')) {
    const [k, v] = kv.split('=')
    if (k && v)
      o[k] = v
  }
  return o
}

/** 词性＋词形 → 中文短语，如 “名词 · 主格 · 单数 · 阳性” */
export function morphZh(pos: string, m?: string): string {
  const f = parseMorph(m)
  const parts: string[] = [POS[pos] ?? pos]
  const push = (map: Record<string, string>, key: string) => {
    const v = f[key]
    if (v && map[v])
      parts.push(map[v])
  }
  if (pos === 'VERB' || pos === 'AUX') {
    push(VERBFORM, 'VerbForm')
    // LatinCy 把拉丁文的未完成过去时与完成时都标作 Tense=Past，靠 Aspect 区分
    if (f.Tense === 'Past' && (f.Aspect === 'Imp' || f.Aspect === 'Perf'))
      parts.push(f.Aspect === 'Imp' ? '未完成过去时' : '完成时')
    else
      push(TENSE, 'Tense')
    if (f.Aspect && !f.Tense)
      push(ASPECT, 'Aspect')
    push(VOICE, 'Voice')
    push(MOOD, 'Mood')
    push(PERSON, 'Person')
    push(NUMBER, 'Number')
    push(CASE, 'Case')
    push(GENDER, 'Gender')
  }
  else {
    push(PRONTYPE, 'PronType')
    push(PERSON, 'Person')
    push(CASE, 'Case')
    push(NUMBER, 'Number')
    push(GENDER, 'Gender')
    push(DEGREE, 'Degree')
  }
  return parts.join(' · ')
}

const BASE = '/data/biblia/interlinear/la'
const cache = new Map<string, Promise<unknown>>()
async function getJson<T>(url: string): Promise<T | null> {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => (r.ok ? r.json() : r.status === 404 ? null : Promise.reject(new Error(`${url} → ${r.status}`)))))
  }
  return (await cache.get(url)) as T | null
}

/** 某章的拉丁逐词数据；还没做的章返回 null */
export function loadLaChapter(book: string, c: number): Promise<LaChapter | null> {
  return getJson<LaChapter>(`${BASE}/${book}/${c}.json`)
}

export function loadLaDict(): Promise<Record<string, LaGloss> | null> {
  return getJson<Record<string, LaGloss>>(`${BASE}/dict.json`)
}

/** 标点与“空”不做释义 */
export const isWord = (t: LaToken) => t.p !== 'PUNCT' && t.p !== 'SPACE' && /[A-Za-zÀ-ÿ]/.test(t.t)
