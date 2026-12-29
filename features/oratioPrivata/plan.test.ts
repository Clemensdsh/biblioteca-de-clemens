import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BrowserLhClient } from '../liturgiaHorarum/engine/browser/client'
import { ProperLoader } from '../missale/proper'
import { ReadingLoader } from '../missale/readings'
import { alignedGroups, buildEvening, buildMorning, FIXED, type Block, type Office, type Sources } from './plan'

/** 从 public/ 读文件的 fetch（只给测试用） */
const fileFetch = (async (input: RequestInfo | URL) => {
  const file = path.join('public', String(input).split('?')[0])
  try {
    const body = readFileSync(file, 'utf8')
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => JSON.parse(body) }
  }
  catch {
    return { ok: false, status: 404, headers: { get: () => 'text/plain' }, json: async () => ({}) }
  }
}) as unknown as typeof fetch

const sources = (): Sources => ({
  lh: new BrowserLhClient({ fetcher: fileFetch }),
  proper: new ProperLoader(fileFetch),
  readings: new ReadingLoader(fileFetch),
})

const ids = (o: Office) => o.sections.map(s => s.id)
const sec = (o: Office, id: string) => o.sections.find(s => s.id === id)!
const flat = (blocks: Block[]): Block[] => blocks.flatMap(b => b.kind === 'fold' ? flat(b.blocks) : [b])
const cell = (b: Block, k: 'la' | 'zh') => b.kind === 'text' ? b[k] ?? '' : b.kind === 'versicles' || b.kind === 'pairs' ? b.rows.map(r => r[k]).join('\n') : ''
const la = (o: Office, id: string) => flat(sec(o, id).blocks).map(b => cell(b, 'la')).join('\n')
const zh = (o: Office, id: string) => flat(sec(o, id).blocks).map(b => cell(b, 'zh')).join('\n')
const missing = (o: Office) => o.sections.flatMap(s => flat(s.blocks)).filter(b => b.kind === 'text' && b.missing).map(b => b.id)

describe('固定文本', () => {
  it('Preces 19 对，思高原文的条目不需确认，其余需要', () => {
    expect(FIXED.preces).toHaveLength(19)
    const flagged = FIXED.preces.filter(p => p.needsUserConfirmation).map(p => p.n)
    expect(flagged).toEqual([5, 6, 9, 11, 12, 13, 14, 15, 16, 18])
  })
  it('圣咏 94 取时辰礼仪序经的 5 段与光荣颂', () => {
    expect(FIXED.ps94.rows.map(r => r.key)).toEqual(['FIX:INV_PS95#1', 'FIX:INV_PS95#2', 'FIX:INV_PS95#3', 'FIX:INV_PS95#4', 'FIX:INV_PS95#5', 'FIX:INV_PS95#G'])
  })
  it('福音圣歌与序经圣咏拉丁、中文逐节对齐', () => {
    for (const item of [FIXED.items.benedictus, FIXED.items.magnificat, FIXED.items.nuncDimittis, ...FIXED.ps94.rows])
      expect(alignedGroups(item), item.key).not.toBeNull()
  })
  it('垂怜经三行、天主经按拉丁分行', () => {
    expect(FIXED.kyrieLines).toHaveLength(3)
    expect(FIXED.paterLines).toHaveLength(9)
    expect(FIXED.paterLines[3]).toEqual({ la: 'fiat volúntas tua, sicut in cælo et in terra.', zh: '愿你的旨意奉行在人间，如同在天上。' })
  })
  it('Preces 结尾句号', () => {
    expect(FIXED.preces[18].R.zh).toBe('愿我的呼声上达于你。')
  })
  it('Salve 与 Regina caeli 的拉丁补了应答句', () => {
    expect(FIXED.marian.salve.la).toContain('℣. Ora pro nobis, sancta Dei Génetrix.')
    expect(FIXED.marian.regina.la).toContain('℟. Quia surréxit Dóminus vere, allelúja.')
    expect(FIXED.marian.alma.la).not.toContain('℣')
  })
})

describe('晨祷', () => {
  it('常年期平日（纪念日）：无 Te Deum，阿肋路亚，集祷经取当日', async () => {
    const o = await buildMorning('2026-07-15', {}, sources())
    expect(ids(o)).toEqual(['credo', 'invitatorium', 'ps94', 'lectiones', 'evangelium', 'benedictus', 'preces', 'collect', 'benedictio'])
    expect(la(o, 'invitatorium')).toContain('Dómine, lábia')
    expect(zh(o, 'invitatorium')).toContain('上主，求你开启我的口')
    expect(la(o, 'collect')).toContain('Bonaventúræ')
    expect(zh(o, 'lectiones')).toContain('依撒意亚')
    expect(la(o, 'preces')).toContain('Ego dixi: Dómine, miserére mei.')
    expect(zh(o, 'preces')).toContain('请为我们的教宗（某）祈祷。')
    expect(la(o, 'preces')).toContain('Orémus pro beatíssimo Papa nostro N.')
    expect(missing(o)).toEqual([])
  })

  it('主日：有 Te Deum，在读经之后、福音之前', async () => {
    const o = await buildMorning('2026-07-12', {}, sources())
    expect(ids(o)).toEqual(['credo', 'invitatorium', 'ps94', 'lectiones', 'te-deum', 'evangelium', 'benedictus', 'preces', 'collect', 'benedictio'])
    expect(sec(o, 'lectiones').blocks.map(b => b.id)).toEqual(['lectio-1', 'lectio-1-verbum', 'psalmus', 'lectio-2', 'lectio-2-verbum'])
    expect(sec(o, 'evangelium').blocks.map(b => b.id)).toEqual(['alleluia', 'evangelium-head', 'evangelium-gloria', 'evangelium', 'evangelium-verbum'])
    // 读经后：上主的圣言 / 感谢天主；福音前：主，愿光荣归于你；福音后：基督的福音 / 基督，我们赞美你
    expect(zh(o, 'lectiones')).toContain('上主的圣言。\n感谢天主。')
    expect(zh(o, 'lectiones')).not.toContain('——上主的圣言')
    expect(la(o, 'lectiones')).toContain('Verbum Dómini.\nDeo grátias.')
    expect(zh(o, 'evangelium')).toContain('主，愿光荣归于你。')
    expect(zh(o, 'evangelium')).toContain('基督的福音。\n基督，我们赞美你。')
    expect(la(o, 'evangelium')).toContain('Laus tibi, Christe.')
    // 答唱咏每节后的 ℟ 都有拉丁叠句
    const ps = sec(o, 'lectiones').blocks.find(b => b.id === 'psalmus')!
    const refrains = ps.kind === 'text' ? [...(ps.laHtml ?? '').matchAll(/<p class="respR">([^<]*)<\/p>/g)].map(m => m[1]) : []
    expect(refrains.length).toBeGreaterThan(2)
    expect(refrains.every(x => x.length > 0)).toBe(true)
    // 答唱咏叠句、诗节逐段对照；圣咏 94 逐节对照，且不重复篇名
    expect(alignedGroups(ps as Extract<Block, { kind: 'text' }>)?.length).toBe(9) // 叠句 + 4 节 ×（诗节 + 叠句）
    const ps94 = sec(o, 'ps94').blocks as Array<Extract<Block, { kind: 'text' }>>
    expect(ps94.every(b => alignedGroups(b))).toBe(true)
    expect(ps94[0].zh).not.toMatch(/圣咏95/)
    expect(ps94[0].laHtml).not.toMatch(/psalm-name/)
  })

  it('四旬期主日：不念 Te Deum；晨祷用序经开端（无开端词）', async () => {
    const o = await buildMorning('2026-03-08', {}, sources())
    expect(ids(o)).not.toContain('te-deum')
    expect(ids(o)).not.toContain('opening')
  })

  it('复活八日内平日：念 Te Deum 与阿肋路亚', async () => {
    const o = await buildMorning('2026-04-08', {}, sources())
    expect(ids(o)).toContain('te-deum')
  })

  it('圣诞八日内 12/31 晨祷：念 Te Deum', async () => {
    const o = await buildMorning('2026-12-31', {}, sources())
    expect(ids(o)).toContain('te-deum')
  })

  it('圣周四用圣油弥撒集祷经；圣周五用主受难日礼仪祷词；圣周六跳过弥撒部分', async () => {
    const thu = await buildMorning('2026-04-02', {}, sources())
    expect(la(thu, 'collect')).toContain('Deus, qui Unigénitum Fílium tuum unxísti')
    expect(sec(thu, 'lectiones').blocks.some(b => b.kind === 'text' && b.la)).toBe(true)
    const fri = await buildMorning('2026-04-03', {}, sources())
    expect(la(fri, 'collect')).toContain('Reminíscere miseratiónum tuárum')
    const sat = await buildMorning('2026-04-04', {}, sources())
    expect(ids(sat)).not.toContain('collect')
    expect(ids(sat)).not.toContain('lectiones')
    expect(sat.notes.join('')).toContain('圣周六')
  })

  it('圣诞日取日间弥撒的集祷经', async () => {
    const o = await buildMorning('2026-12-25', {}, sources())
    expect(la(o, 'collect')).toContain('humánæ substántiæ dignitátem')
  })

  it('N. 配置：填了名字就替换并标出；未配置拉丁 N.、中文（某）', async () => {
    const o = await buildMorning('2026-07-15', { popeZh: '良十四世', popeLa: 'Leóne' }, sources())
    expect(la(o, 'preces')).toContain('Orémus pro beatíssimo Papa nostro Leóne')
    expect(zh(o, 'preces')).toContain('请为我们的教宗良十四世祈祷。')
    expect(la(o, 'preces')).toContain('Antístite nostro N.')
    expect(zh(o, 'preces')).toContain('请为我们的主教（某）祈祷。')
    const rows = flat(sec(o, 'preces').blocks).flatMap(b => b.kind === 'versicles' ? b.rows : [])
    expect(rows.filter(r => r.hl).map(r => r.hl)).toEqual([{ la: 'Leóne', zh: '良十四世' }, { la: 'N.', zh: '（某）' }])
    // 出处标记不在页面数据里出现
    expect(JSON.stringify(rows)).not.toMatch(/思高改|自译/)
  })

  it('晨祷最前是宗徒信经；晚祷最前是大信经', async () => {
    const m = await buildMorning('2026-07-15', {}, sources())
    expect(ids(m)[0]).toBe('credo')
    expect(la(m, 'credo')).toContain('Creatórem cæli et terræ')
    const e = await buildEvening('2026-07-15', {}, sources())
    expect(ids(e)[0]).toBe('credo')
    expect(la(e, 'credo')).toContain('consubstantiálem Patri')
  })

  it('弥撒数据范围之外：弥撒部分标明无数据，其余照常', async () => {
    const o = await buildMorning('2040-01-10', {}, sources())
    expect(missing(o)).toContain('missing-readings')
    expect(ids(o)).toContain('benedictus')
  })
})

describe('晚祷', () => {
  it('常年期平日：次日两篇诵读各带答唱咏；集祷经取当晚；圣母对经 Salve', async () => {
    const o = await buildEvening('2026-07-15', {}, sources())
    expect(ids(o)).toEqual(['credo', 'opening', 'examen', 'lectiones', 'magnificat', 'preces', 'nunc', 'collect', 'noctem', 'marian'])
    const titles = flat(sec(o, 'lectiones').blocks).map(b => b.kind === 'text' ? b.title?.la : undefined).filter(Boolean)
    expect(titles).toEqual(['Lectio prior', 'Responsorium', 'Lectio altera', 'Responsorium'])
    expect(la(o, 'lectiones')).toContain('De libro primo Regum')
    expect(la(o, 'collect')).toContain('Bonaventúræ')
    expect(la(o, 'marian')).toContain('Salve, Regína')
    expect(missing(o)).toEqual([])
  })

  it('节日前夕（8/14 晚＝圣母升天节第一晚祷）：集祷经取次日的', async () => {
    const o = await buildEvening('2026-08-14', {}, sources())
    expect(o.notes.join('')).toContain('2026-08-15')
    expect(la(o, 'collect')).toContain('humilitátem')
    expect(la(o, 'lectiones')).toContain('Ex ')
  })

  it('四旬期主日晚祷：无阿肋路亚；对经 Ave Regina', async () => {
    const o = await buildEvening('2026-03-08', {}, sources())
    expect(la(o, 'opening')).not.toContain('Allelúia')
    expect(la(o, 'marian')).toContain('Ave, Regína')
  })

  it('复活八日内：Regina caeli（带应答句）', async () => {
    const o = await buildEvening('2026-04-08', {}, sources())
    expect(la(o, 'opening')).toContain('Allelúia')
    expect(la(o, 'marian')).toContain('Regína cæli')
    expect(la(o, 'marian')).toContain('Gaude et lætáre')
  })

  it('12/31 晚：1/1 的第一晚祷；Alma Redemptoris；诵读取 1/1', async () => {
    const o = await buildEvening('2026-12-31', {}, sources())
    expect(o.notes.join('')).toContain('2027-01-01')
    expect(la(o, 'marian')).toContain('Alma Redemptóris')
    expect(missing(o)).toEqual([])
  })

  it('官方中文借用另一译本的行（如 1/1 诵读的答唱咏借用香港本繁体）要标注来源', async () => {
    const o = await buildEvening('2026-12-31', {}, sources())
    const tagged = flat(sec(o, 'lectiones').blocks).filter(b => b.kind === 'text' && b.tags?.length)
    expect(tagged.length).toBeGreaterThan(0)
    expect(tagged.every(b => b.kind === 'text' && /另一译本/.test(b.tags![0]))).toBe(true)
  })

  it('圣周四至周六晚祷不放圣母对经', async () => {
    for (const d of ['2026-04-02', '2026-04-03', '2026-04-04']) {
      const o = await buildEvening(d, {}, sources())
      expect(ids(o)).not.toContain('marian')
    }
  })

  it('省察：忏悔词三式做成可展开的选项', async () => {
    const o = await buildEvening('2026-07-15', {}, sources())
    const folds = sec(o, 'examen').blocks.filter((b): b is Extract<Block, { kind: 'fold' }> => b.kind === 'fold')
    expect(folds).toHaveLength(3)
    expect(folds.map(f => !!f.open)).toEqual([true, false, false]) // 默认展开 Confíteor
  })
})
