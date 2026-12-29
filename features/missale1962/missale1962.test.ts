// 数据来自 scripts/missale1962/build-ordo.mjs 生成的 public/data/missale1962/ordo.json；先 `node scripts/missale1962/build-ordo.mjs`。
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { AnchorBlock, LatinEntry, MassForm, Ordo1962Data } from './schema'
import { defaultState, flagsFor, isPrayerExpanded, postureBadges, setAllPrayers, togglePrayer, visibleAnchors, visibleLatin, visibleSections, whenMatches, zhPick, zhSegments } from './state'

const data = JSON.parse(readFileSync('public/data/missale1962/ordo.json', 'utf8')) as Ordo1962Data
const zhSource = JSON.parse(readFileSync('resources/missale1962/ordo-zh-1948.json', 'utf8')) as { steps: Record<string, { blocks: { type: string, prayerId?: string }[] }> }
const commonSource = JSON.parse(readFileSync('resources/missale1962/common-prayers-zh.json', 'utf8')) as { prayers: Record<string, unknown> }

const anchor = (id: string): AnchorBlock => {
  const found = data.anchors.find(a => a.id === id)
  if (!found)
    throw new Error(`missing anchor ${id}`)
  return found
}
const flags = (form: MassForm, extra: Partial<ReturnType<typeof defaultState>> = {}) => flagsFor({ ...defaultState(), form, ...extra })
const spoken = (entries: LatinEntry[]) => entries.filter(e => e.kind !== 'rubric' && e.kind !== 'sep').map(e => e.text ?? '').join('\n')
const idsFor = (form: MassForm, extra = {}) => visibleAnchors(data, flags(form, extra)).map(a => a.id)
const latinOf = (id: string, form: MassForm, extra = {}) => visibleLatin(anchor(id).la, flags(form, extra))

function* allLatinText(entries: LatinEntry[]): Generator<string> {
  for (const e of entries) {
    if (e.text)
      yield e.text
    if (e.label)
      yield e.label
    for (const p of e.parts ?? [])
      yield p.text
    if (e.fallback)
      yield* allLatinText(e.fallback)
  }
}

describe('ordo.json 完整性', () => {
  it('5 个段、48 个节点，与中文数据一一对应', () => {
    expect(data.sections.map(s => s.id)).toEqual(['before', 'jiangji', 'zhengji', 'cheji', 'post'])
    expect(data.anchors).toHaveLength(48)
    expect(data.meta.counts).toEqual({ sections: 5, anchors: 48, commonPrayers: 11 })
    expect(data.anchors.map(a => a.id).sort()).toEqual(Object.keys(zhSource.steps).sort())
    expect(new Set(data.anchors.map(a => a.id)).size).toBe(48)
    const listed = data.sections.flatMap(s => s.anchorIds)
    expect(listed).toEqual(data.anchors.map(a => a.id))
    for (const a of data.anchors)
      expect(data.sections.find(s => s.id === a.section)?.anchorIds).toContain(a.id)
  })

  it('公经引用完整：每个 ref 都能在公经库找到，11 篇都有出处与简体', () => {
    expect(Object.keys(data.commonPrayers).sort()).toEqual(Object.keys(commonSource.prayers).sort())
    const refs = data.anchors.flatMap(a => a.zh.blocks.filter(b => b.type === 'ref').map(b => b.prayerId))
    expect(refs.length).toBeGreaterThan(20)
    for (const id of refs)
      expect(data.commonPrayers[id!], `ref ${id}`).toBeTruthy()
    for (const prayer of Object.values(data.commonPrayers)) {
      expect(prayer.source).toBeTruthy()
      expect(prayer.text).toBeTruthy()
      expect(prayer.textS).toBeTruthy()
    }
  })

  it('每个有拉丁的节点都有 DO 来源；z10–z12 来自 Communio.txt', () => {
    expect(anchor('z10').doRef).toBe('Communio.txt')
    expect(spoken(anchor('z10').la)).toContain('Confíteor Deo omnipoténti')
    expect(spoken(anchor('z11').la)).toContain('Ecce Agnus Dei')
    expect(spoken(anchor('z12').la)).toContain('Corpus Dómini nostri Jesu Christi custódiat')
    expect(anchor('z10').rubricDiff1962).toContain('1960/1962')
    expect(anchor('z10').rubricDiff1962S).toBeTruthy()
  })

  it('节点边界核对：祝圣、画十字、纪念各在应在的节点', () => {
    expect(spoken(anchor('j18').la)).toContain('Quam oblatiónem')
    expect(spoken(anchor('z01a').la)).toContain('HOC EST ENIM CORPUS MEUM')
    expect(spoken(anchor('z01b').la)).toContain('HIC EST ENIM CALIX SANGUINIS MEI')
    expect(spoken(anchor('j17b').la)).toContain('Meménto, Dómine')
    expect(spoken(anchor('j14a').la)).toContain('Lavábo inter innocéntes')
    expect(spoken(anchor('j14b').la)).toContain('Oráte, fratres')
    expect(spoken(anchor('inc-03').la)).not.toContain('Lavábo')
  })

  it('j16 先附常用颂谢词，亡者弥撒换亡者颂谢词；专有经文位齐全', () => {
    const slot = anchor('j16').la.find(e => e.kind === 'properSlot')
    expect(slot?.slot).toBe('Prefatio')
    expect(spoken(visibleLatin(slot!.fallback!, flags('low')))).toContain('Vere dignum et justum est')
    expect(spoken(visibleLatin(slot!.fallback!, flags('low')))).toContain('Per quem majestátem tuam laudant Angeli')
    expect(spoken(visibleLatin(slot!.fallback!, flags('requiem')))).not.toContain('Per quem majestátem tuam laudant Angeli')
    for (const a of data.anchors) {
      for (const slotName of (a.properSlot ?? '').split(',').filter(Boolean))
        expect(a.la.some(e => e.kind === 'properSlot' && e.slot === slotName), `${a.id} ${slotName}`).toBe(true)
    }
  })

  it('洒圣水：Asperges me 与复活期 Vidi aquam 来自 Prayers.txt', () => {
    const asperges = anchor('pre-asperges')
    expect(asperges.when).toEqual({ asperges: true })
    expect(spoken(visibleLatin(asperges.la, flags('low', { asperges: true, paschal: false })))).toContain('Aspérges me, Dómine')
    expect(spoken(visibleLatin(asperges.la, flags('low', { asperges: true, paschal: false })))).not.toContain('Vidi aquam')
    expect(spoken(visibleLatin(asperges.la, flags('low', { asperges: true, paschal: true })))).toContain('Vidi aquam egrediéntem')
  })

  it('简体副本由 opencc 生成，繁体原文不变', () => {
    const j06 = anchor('j06').zh
    expect(j06.blocks[0].title).toBe('榮福經')
    expect(zhPick(j06.blocks[0], 'title', false)).toBe('榮福經')
    expect(zhPick(j06.blocks[0], 'title', true)).toBe('荣福经')
    expect(zhPick(anchor('c04').zh.blocks[0], 'note', true)).toContain('炼狱')
    expect(zhPick(anchor('c04').zh.blocks[0], 'note', false)).toContain('煉獄')
    // 没有简繁差异的字段回退繁体（无 S 副本）
    expect(zhPick({ text: 'abc' }, 'text', true)).toBe('abc')
  })
})

describe('弥撒形式条件过滤', () => {
  it('low（默认）：显示彌撒後誦，隐藏奉香', () => {
    const ids = idsFor('low')
    expect(ids).toContain('post-leonine')
    for (const id of ['inc-01', 'inc-02', 'inc-03'])
      expect(ids).not.toContain(id)
    expect(ids).toContain('j06')
    expect(ids).toContain('c04')
    const evangelium = spoken(latinOf('j10', 'low'))
    expect(evangelium).toContain('Jube, Dómine, benedícere')
    expect(evangelium).not.toContain('Jube, domne')
  })

  it('high：在 inc-01/02/03 插入奉香，隐藏低礼彌撒後誦', () => {
    const ids = idsFor('high')
    for (const id of ['inc-01', 'inc-02', 'inc-03'])
      expect(ids).toContain(id)
    expect(ids).not.toContain('post-leonine')
    // 大礼的福音前礼仪（副祭 Jube, domne）在 inc-02
    expect(spoken(latinOf('inc-02', 'high'))).toContain('Jube, domne')
    expect(latinOf('inc-02', 'low')).toHaveLength(0)
    // 福音礼仪本身（致候、福音位、司铎受奉香）留在 j10，大礼下拉丁栏不空
    const gospelHigh = latinOf('j10', 'high')
    expect(spoken(gospelHigh)).toContain('Dóminus vobíscum')
    expect(gospelHigh.some(e => e.kind === 'properSlot' && e.slot === 'Evangelium')).toBe(true)
    expect(spoken(gospelHigh)).not.toContain('Jube, Dómine')
    expect(spoken(latinOf('inc-03', 'high'))).toContain('Incénsum istud a te benedíctum')
    // 奉香的中文插入点
    expect(anchor('inc-03').zh.blocks.filter(b => b.type === 'prayer')).toHaveLength(4)
  })

  it('requiem：隐藏榮福經与降福祝文，左栏换亡者 Agnus Dei 与 Requiescant in pace', () => {
    const ids = idsFor('requiem')
    expect(ids).not.toContain('j06')
    expect(ids).not.toContain('c04')
    expect(ids).not.toContain('j11')
    expect(ids).not.toContain('inc-01')
    expect(ids).toContain('post-leonine')

    const agnus = spoken(latinOf('z09', 'requiem'))
    expect(agnus).toContain('dona eis réquiem sempitérnam')
    expect(agnus).not.toContain('miserére nobis')
    expect(spoken(latinOf('z09', 'low'))).toContain('miserére nobis')
    expect(spoken(latinOf('z09', 'low'))).not.toContain('dona eis réquiem')

    const dismissal = spoken(latinOf('c03', 'requiem'))
    expect(dismissal).toContain('Requiéscant in pace')
    expect(dismissal).not.toContain('Ite, Missa est')
    expect(spoken(latinOf('c03', 'low'))).toContain('Ite, Missa est')
    expect(spoken(latinOf('c03', 'low'))).not.toContain('Requiéscant in pace')

    // 亡者弥撒略去圣咏 42
    expect(spoken(latinOf('j01', 'requiem'))).not.toContain('Júdica me, Deus')
    expect(spoken(latinOf('j01', 'low'))).toContain('Júdica me, Deus')
    // 不念“Domine Jesu Christe, qui dixisti”与 Pax
    expect(spoken(latinOf('z09', 'requiem'))).not.toContain('Pax tecum')
    expect(spoken(latinOf('z09', 'low'))).toContain('Pax tecum')
    // 亡者颂谢词
    expect(spoken(visibleLatin(anchor('j16').la.find(e => e.kind === 'properSlot')!.fallback!, flags('requiem')))).toContain('Vere dignum')
  })

  it('光荣颂 / 信经开关与形式叠加', () => {
    expect(idsFor('low', { gloria: false })).not.toContain('j06')
    expect(idsFor('low', { credo: false })).not.toContain('j11')
    expect(idsFor('low', { asperges: true })).toContain('pre-asperges')
    expect(idsFor('low', { asperges: false })).not.toContain('pre-asperges')
    expect(spoken(latinOf('c03', 'low', { gloria: false }))).toContain('Benedicámus Dómino')
    expect(whenMatches({ requiem: false, gloria: true }, flags('requiem'))).toBe(false)
    expect(whenMatches(undefined, flags('low'))).toBe(true)
  })

  it('显示/隐藏礼规只影响礼规条目', () => {
    const withRubrics = visibleLatin(anchor('j03').la, flags('low'), true)
    const without = visibleLatin(anchor('j03').la, flags('low'), false)
    expect(withRubrics.some(e => e.kind === 'rubric')).toBe(true)
    expect(without.some(e => e.kind === 'rubric')).toBe(false)
    expect(spoken(without)).toBe(spoken(withRubrics))
  })
})

describe('DO 标记清洗无残留', () => {
  const RESIDUE: [string, RegExp][] = [
    ['钩子 &', /&/],
    ['条件标记 !*', /!\*/],
    ['行首 !', /^\s*!/],
    ['wait', /\bwait\d+\b/],
    ['/:…:/ 礼规', /\/:|:\//],
    ['$ 引用', /\$/],
    ['% 标记', /%/],
    ['DO 十字加号', /\+/],
    ['N.p / N.b', /\bN\.[pb]\b/],
    ['孤立下划线', /(^|\s)_+(\s|$)/],
    ['v. / r. / V. / R. 前缀', /^(?:[vrVR])\.\s/],
    ['制表符', /\t/],
    ['行内括号礼规未拆出', /\([^)]*(?:Jungit|Extendit|Signat)[^)]*\)/],
  ]

  it('所有拉丁文本字段都干净', () => {
    let count = 0
    for (const a of data.anchors) {
      for (const text of allLatinText(a.la)) {
        count++
        for (const [name, re] of RESIDUE)
          expect(re.test(text), `${a.id}「${name}」: ${text.slice(0, 80)}`).toBe(false)
      }
    }
    expect(count).toBeGreaterThan(400)
  })

  it('条件块全部结构化：when 只含已知键', () => {
    const known = new Set(['incense', 'lowMass', 'requiem', 'gloria', 'credo', 'asperges', 'paschal'])
    const walk = (entries: LatinEntry[], where: string) => {
      for (const e of entries) {
        for (const key of Object.keys(e.when ?? {}))
          expect(known.has(key), `${where}: ${key}`).toBe(true)
        if (e.fallback)
          walk(e.fallback, where)
      }
    }
    for (const a of data.anchors) {
      walk(a.la, a.id)
      for (const key of Object.keys(a.when ?? {}))
        expect(known.has(key), a.id).toBe(true)
    }
    // *D / *S / *R 分支确实被解析
    const used = new Set(data.anchors.flatMap(a => a.la.flatMap(e => Object.keys(e.when ?? {}))))
    expect(used.has('requiem') && used.has('incense') && used.has('lowMass')).toBe(true)
  })

  it('+ 被换成 ✠，行内礼规拆成 parts', () => {
    expect(spoken(anchor('j01').la)).toContain('✠')
    const confiteor = anchor('j03').la.find(e => e.parts?.some(p => p.rubric && p.text.includes('Percutit')))
    expect(confiteor).toBeTruthy()
    expect(confiteor!.text).not.toContain('Percutit')
  })
})

describe('状态', () => {
  it('公经一键展开 / 收起，单个可独立覆盖', () => {
    const s = defaultState()
    // 默认全部展开
    expect(isPrayerExpanded(s, 'j03', 0)).toBe(true)
    setAllPrayers(s, false)
    expect(isPrayerExpanded(s, 'j03', 0)).toBe(false)
    togglePrayer(s, 'j03', 0)
    expect(isPrayerExpanded(s, 'j03', 0)).toBe(true)
    expect(isPrayerExpanded(s, 'j06', 0)).toBe(false)
    setAllPrayers(s, true)
    expect(isPrayerExpanded(s, 'j06', 0)).toBe(true)
    togglePrayer(s, 'j06', 0)
    expect(isPrayerExpanded(s, 'j06', 0)).toBe(false)
    expect(isPrayerExpanded(s, 'z06', 0)).toBe(true)
    setAllPrayers(s, false)
    expect(isPrayerExpanded(s, 'z06', 0)).toBe(false)
    expect(isPrayerExpanded(s, 'j03', 0)).toBe(false)
  })

  it('默认低礼、双栏、繁体；形式切换改变可见节点与分段', () => {
    const s = defaultState()
    expect(s.form).toBe('low')
    expect(s.view).toBe('both')
    expect(s.hans).toBe(false)
    expect(s.showRubrics).toBe(true)
    expect(s.asperges).toBe(true)
    expect(s.expandAll).toBe(true)
    const low = visibleAnchors(data, flagsFor(s))
    expect(visibleSections(data, low).map(x => x.id)).toEqual(['before', 'jiangji', 'zhengji', 'cheji', 'post'])
    expect(low.some(a => a.id === 'post-leonine')).toBe(true)
    const high = visibleAnchors(data, flagsFor({ ...s, form: 'high' }))
    expect(high.some(a => a.id === 'inc-01')).toBe(true)
    expect(high.some(a => a.id === 'post-leonine')).toBe(false)
  })
  it('身体礼节徽章', () => {
    expect(postureBadges(['stand', 'cross']).map(b => b.label)).toEqual(['立起', '畫十字'])
    expect(postureBadges(['cross'], true)[0].label).toBe('画十字')
    expect(postureBadges(anchor('z09').zh.postures)[0].label).toBe('三拊心')
    expect(postureBadges(anchor('c04').zh.postures).map(b => b.label)).toEqual(['俯首', '畫十字', '立起'])
    expect(postureBadges(anchor('post-leonine').zh.postures)[0].label).toBe('跪下')
  })
})

describe('版面修订', () => {
  const zhTexts = () => data.anchors.flatMap(a => a.zh.blocks.flatMap(b => [b.text, b.title, b.note, b.v, b.r].filter((x): x is string => !!x)))

  it('遍数明文展开，不留“（三遍）”类括注', () => {
    expect(anchor('j05').zh.blocks[0].text).toBe(Array(3).fill('吾主矜憐我等罪人。').join('\n'))
    expect(anchor('j13b').zh.blocks[0].text!.split('\n')).toHaveLength(2)
    expect(anchor('j18').zh.blocks[0].text!.split('\n')).toHaveLength(2)
    const z04 = anchor('z04').zh.blocks[0].text!.split('\n')
    expect(z04).toEqual(Array(3).fill('吾主矜憐我等。（拊心）'))
    expect(anchor('post-leonine').zh.blocks[0].times).toBe(3)
    expect(anchor('post-leonine').zh.blocks[1].times).toBeUndefined()
    for (const a of data.anchors)
      for (const b of a.zh.blocks)
        expect((b as { repeat?: string }).repeat, a.id).toBeUndefined()
  })

  it('信经：跪下处写进正文，不再另注；大信經', () => {
    expect(anchor('j11').zh.postures).toBeUndefined()
    expect(anchor('j11').zh.blocks[0].note).toBeUndefined()
    const credo = data.commonPrayers.credo
    expect(credo.text).toContain('（跪下）*生於童貞瑪利亞。*（起來）')
    expect(credo.note).toContain('大信經')
    expect(credo.note).not.toContain('跪下')
    expect(zhSegments(credo.text).map(s => s.kind)).toContain('em')
    expect(zhSegments('我罪，（拊心）我罪')).toEqual([{ kind: 'plain', text: '我罪，' }, { kind: 'rubric', text: '（拊心）' }, { kind: 'plain', text: '我罪' }])
  })

  it('标题衍字、印刷错误说明已去掉', () => {
    expect(anchor('j01').zh.blocks[0].title).toBe('定心祝文')
    expect(zhTexts().filter(t => /原書第|印作|據文義/.test(t))).toEqual([])
  })

  it('谢圣体经补全：耶穌聖體禱文与領大赦誦有正文', () => {
    const blocks = anchor('thanksgiving').zh.blocks
    expect(blocks.some(b => b.title === '耶穌聖體禱文')).toBe(true)
    expect(blocks.filter(b => b.type === 'versicle').length).toBeGreaterThan(60)
    const indulgence = blocks.find(b => b.title === '領大赦誦')
    expect(indulgence?.text).toContain('護佑當今教宗某')
    expect(blocks.some(b => b.type === 'note' && /見後|僅列經名|未載正文/.test(b.text ?? ''))).toBe(false)
  })

  it('界面文字不提 DO；谢恩诵拉丁默认展开且无括注', () => {
    const shown = data.anchors.flatMap(a => [a.laNote, a.laSummary, a.labelZh, a.rubricDiff1962, ...a.la.flatMap(e => [e.fallbackLabel])].filter((x): x is string => !!x))
    expect(shown.filter(t => /\bDO\b|Divinum|\.txt/.test(t))).toEqual([])
    expect(anchor('pre-intentions').laNote).toBe('无对应拉丁。')
    expect(anchor('thanksgiving').laOptional).toBe(true)
    expect(anchor('thanksgiving').laSummary).toBe('司铎弥撒后谢恩诵')
  })
})