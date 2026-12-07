import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadHourBlocks } from '../../scripts/officium1962/li-leisi/do-data.mjs'
import { LI_LEISI_SCHEMA, liDoxology, lookupLiLeisi, type LiLeisiData } from './liLeisi'

const data = JSON.parse(readFileSync(join(__dirname, '../../public/data/officium1962/li-leisi.json'), 'utf8')) as LiLeisiData

function block(date: string, hour: string, order: number) {
  const found = loadHourBlocks(date, hour).find(b => b.order === order)
  if (!found)
    throw new Error(`no block ${date} ${hour} #${order}`)
  return found
}

const lookup = (date: string, hour: string, order: number, context?: { date: string, hour: string }) =>
  lookupLiLeisi(data, block(date, hour, order), context)

describe('利类思译本（司铎课典）', () => {
  it('数据版本正确，键是整块键、值是译文列表', () => {
    expect(data.schemaVersion).toBe(LI_LEISI_SCHEMA)
    for (const [key, list] of Object.entries(data.blocks)) {
      expect(/^(b:|iv:|iv-psalm)/.test(key)).toBe(true)
      expect(list.length).toBeGreaterThan(0)
    }
  })

  it('圣诞赞美经第一对经取到「牧童奚見」（完整版，不是晨经里只载首句的那条），重复对经不取', () => {
    expect(lookup('2026-12-25', 'laudes', 2)?.[0].p[0].t).toContain('牧童奚見')
    expect(lookup('2026-12-25', 'laudes', 2)?.[0].p[0].e).toBeUndefined()
    expect(lookup('2026-12-25', 'laudes', 4)).toBeUndefined()
  })

  it('同一篇圣咏 109 不分日期，译文相同；译文不带缩略荣福经，页面按拉丁块补全文', () => {
    const asFirst = lookup('2026-12-24', 'vesperae', 3, { date: '2026-12-24', hour: 'vesperae' })
    expect(asFirst).toHaveLength(1)
    expect(asFirst?.[0].p[0].t.startsWith('主語吾主曰')).toBe(true)
    expect(asFirst?.[0].p[0].t).not.toContain('及無窮世亞孟')
    expect(liDoxology(block('2026-12-24', 'vesperae', 3))).toContain('若今茲')
    expect(liDoxology(block('2026-11-02', 'laudes', 3))).toContain('永安')
  })

  it('请经：圣咏 94 每天相同，不随对经变；圣诞专用的对经不出现在别的日子', () => {
    const plain = lookup('2026-11-22', 'matutinum', 2)
    expect(plain?.[0].p.some(p => p.k === 'psalm' && p.t.includes('請向主舞蹈歌呼'))).toBe(true)
    expect(plain?.[0].p.some(p => p.k === 'invit')).toBe(false)
    expect(plain?.[0].p.map(p => p.t).join('')).not.toContain('基利斯督為吾降誕')
    const jan1 = lookup('2026-01-01', 'matutinum', 2, { date: '2026-01-01', hour: 'matutinum' })
    expect(jan1?.[0].p.some(p => p.k === 'invit' && p.t.includes('基利斯督為吾降誕'))).toBe(true)
    expect(jan1?.[0].p.filter(p => p.k === 'psalm').every(p => !p.t.includes('('))).toBe(true)
  })

  it('夜课第三节圣咏 88 带有「只用 88:2–37」的说明', () => {
    expect(lookup('2026-12-25', 'matutinum', 48)?.[0].p[0].n).toContain('88:2')
  })

  it('夜课经解与答唱共用一个块；福音书只引首句、全书无全文的不显示半成品', () => {
    expect(lookup('2026-12-25', 'matutinum', 60)?.[0].p.map(part => part.k)).toEqual(['homily', 'mresp'])
    expect(lookup('2026-12-25', 'matutinum', 59)).toBeUndefined()
  })

  it('译文里不留「云云」，按书中他处补全的段落带 c 标记', () => {
    // 圣诞晨经节目「永王永活云云」按晨经全文（1 Tim 1:17）补全
    const cap = lookup('2026-12-25', 'prima', 8) ?? lookup('2026-12-25', 'prima', 9)
    expect(cap?.[0].p[0].t).not.toContain('云云')
    expect(cap?.[0].p[0].c).toBe(1)
  })

  it('译本没有的块不显示，也不用别的文字补', () => {
    // 平日夜课降福（Ille nos benedícat）在《司鐸課典》中无对应译文，保持留空
    expect(lookup('2026-01-07', 'matutinum', 33)).toBeUndefined()
    expect(lookupLiLeisi(undefined, block('2026-12-25', 'laudes', 2))).toBeUndefined()
  })

  it('每日常用框架经文（开场/结束启应、解罪经、晨经/晚经固定祝文与降福、夜课毕经与降福）均准确命中且区分常年与四旬变体', () => {
    // 常年与四旬期 Deus in adjutórium 两变体
    const incipitNormal = lookup('2026-01-01', 'laudes', 1)
    expect(incipitNormal?.[0].p[0].t).toContain('天主惟專於我扶祐')
    expect(incipitNormal?.[0].p[0].t).toContain('亞勒路亞')
    const incipitLent = lookup('2026-02-01', 'laudes', 1)
    expect(incipitLent?.[0].p[0].t).toContain('讚美永福之王')
    expect(incipitLent?.[0].p[0].t).not.toContain('亞勒路亞')

    // 夜课开场 Dómine, lábia mea apéries（常年与四旬两变体）
    expect(lookup('2026-01-01', 'matutinum', 1)?.[0].p[0].t).toContain('主啟我唇')
    expect(lookup('2026-02-01', 'matutinum', 1)?.[0].p[0].t).toContain('譽歸榮福之主')

    // 晚经开场降福、解罪经与 Converte nos、结尾降福、天主扶祐
    expect(lookup('2026-12-25', 'completorium', 1)?.[0].p[0].t).toContain('全能天主今夜賜我等始終平靜')
    const conf = lookup('2026-01-01', 'completorium', 3)?.[0].p[0].t
    expect(conf).toContain('解罪經：籲告吾主全能天主')
    expect(conf).toContain('望救世者吾天主盼視我等')
    expect(lookup('2026-01-01', 'completorium', 19)?.[0].p[0].t).toContain('全能仁慈天主，降福庇蔭我等')
    expect(lookup('2026-01-01', 'completorium', 21)?.[0].p[0].t).toContain('天主扶祐永與我等偕')

    // 晨经固定祝文、Pretiosa、会堂日课与结语
    expect(lookup('2026-01-01', 'prima', 11)?.[0].p[0].t).toContain('全能天主，賜我等已至於今日')
    expect(lookup('2026-01-01', 'prima', 14)?.[0].p[0].t).toContain('望聖母瑪利亞及諸聖為我等代求天主')
    expect(lookup('2026-01-01', 'prima', 15)?.[0].p[0].t).toContain('望主吾天主、天地之王')
    expect(lookup('2026-01-01', 'prima', 17)?.[0].p[0].t).toContain('凡諸信者靈魂，賴天主仁慈息止安所')

    // 通用结束启应、夜课毕经与降福、复活期晨经附经
    expect(lookup('2026-01-01', 'laudes', 25)?.[0].p[0].t).toContain('凡諸信者靈魂，賴天主仁慈息止安所')
    expect(lookup('2026-01-01', 'matutinum', 15)?.[0].p[0].t).toContain('俯聽吾僕輩祈禱')
    expect(lookup('2026-01-01', 'matutinum', 64)?.[0].p[0].t).toContain('乞天神之王賜我等與諸聖為侣')
    expect(lookup('2026-04-12', 'prima', 10)?.[0].p[0].t).toContain('基利斯督起扶祐我等，亞勒路亞')

    // 全库 0 个「云云」半成品
    for (const list of Object.values(data.blocks)) {
      for (const entry of list) {
        for (const part of entry.p)
          expect(part.t).not.toContain('云云')
      }
    }
  })

  it('从 1670《彌撒經典》补入的祝文：将临、常年期主日与圣人瞻礼准确命中，已补全结句且标明出处', () => {
    const adv1 = lookup('2026-11-29', 'laudes', 24)
    expect(adv1?.[0].s).toContain('《彌撒經典》（1670）')
    expect(adv1?.[0].p[0].t).toContain('懇祈天主，迅奮爾能而來')
    expect(adv1?.[0].p[0].t).toContain('爾偕天主罷德肋')
    expect(adv1?.[0].p[0].t).not.toContain('云云')

    const pent21 = lookup('2026-10-18', 'vesperae', 24)
    expect(pent21?.[0].s).toContain('聖神降臨後第二十一主日')
    expect(pent21?.[0].p[0].t).toContain('居爾帡幪之下')
    expect(pent21?.[0].p[0].t).toContain('為我等主耶穌契利斯督爾子者')
    expect(pent21?.[0].p[0].c).toBe(1)

    const xavier = lookup('2026-12-03', 'laudes', 24)
    expect(xavier?.[0].s).toContain('聖方濟各沙勿略')
    expect(xavier?.[0].p[0].t).toContain('使印度等國人歸爾聖教會')
    expect(xavier?.[0].p[0].t).not.toContain('云云')
  })

  it('利类思赞美诗按拉丁诗节分节（\\n\\n）、圣咏按句分行（\\n）', () => {
    const hymn = lookup('2026-12-24', 'vesperae', 18)
    const stanzas = hymn?.[0].p[0].t.split('\n\n') ?? []
    expect(stanzas.length).toBe(7)
    expect(stanzas[0]).toContain('救世耶穌')

    const ps110 = lookup('2026-12-24', 'vesperae', 6)
    const lines = ps110?.[0].p[0].t.split('\n') ?? []
    expect(lines.length).toBe(10)
    expect(lines[0]).toContain('主，予以全心將讚美主')
  })
})
