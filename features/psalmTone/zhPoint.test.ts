import { describe, expect, it } from 'vitest'
import { groupVerses, lineHtml, parseLine, pointVerses } from './zhPoint'
import { ZH_TONES } from './zhTones'

const VIII = ZH_TONES[7] // start 2 字, flex 1, mediant 2, termination 4

const ok = (r: ReturnType<typeof pointVerses>[number]) => {
  if (!r.ok)
    throw new Error(`not pointed: ${r.issues.join('; ')}`)
  return r.placed
}

describe('Chinese pointing: marks and characters', () => {
  it('reads the marks at both ends of a line; punctuation and quotation marks take no place', () => {
    expect(parseLine('†人许愿，理当还愿。')).toMatchObject({ leading: '†', text: '人许愿，理当还愿。', trailing: '' })
    expect(parseLine('你就俯允了我，※')).toMatchObject({ text: '你就俯允了我，', trailing: '※' })
    expect(parseLine('居住在至高者的护佑下，*')).toMatchObject({ trailing: '*' })
    expect(parseLine('天主，傲慢的人起来攻击我，＋')).toMatchObject({ trailing: '＋' })
  })

  it('an ordinary verse: start on the first two characters, mediant on the two before ※, termination on the last four', () => {
    const [verse] = pointVerses(['天主啊，请你垂听我的祈祷，※', '求你俯允我的呼号。'], VIII)
    const placed = ok(verse)
    expect(placed).toMatchObject({ start: '天主', mediant: '祈祷', term: '我的呼号', flex: '' })
    expect(placed.roles[0].join(' ')).toBe('start start tenor tenor tenor tenor tenor tenor tenor mediant mediant')
    expect(placed.roles[1].join(' ')).toBe('tenor tenor tenor tenor term term term term')
  })

  it('start is only on the first verse unless "every verse" is on', () => {
    const lines = ['天主啊，请你垂听我的祈祷，※', '求你俯允我的呼号。', '你曾使我欢喜快乐，※', '求你俯允我的呼号。']
    const [, second] = pointVerses(lines, VIII)
    expect(ok(second).start).toBe('')
    expect(ok(second).roles[0]).not.toContain('start')
    const [, every] = pointVerses(lines, VIII, { startEveryVerse: true })
    expect(ok(every).start).toBe('你曾')
  })

  it('a half exactly as long as its parts is allowed: first verse 2 + 2, second half 4', () => {
    const [verse] = pointVerses(['愿主与你，※', '天主聆听。'], VIII)
    expect(ok(verse)).toMatchObject({ start: '愿主', mediant: '与你', term: '天主聆听' })
  })

  it('a half too short is reported with its numbers and not squeezed', () => {
    const [short1] = pointVerses(['愿主你，※', '天主聆听。'], VIII)
    expect(short1.ok).toBe(false)
    expect(!short1.ok && short1.issues[0]).toBe('上半句 3 字，起始 2 + 中止 2 需要 4 字')
    const [short2] = pointVerses(['愿主与你，※', '天主听。'], VIII)
    expect(!short2.ok && short2.issues).toEqual(['下半句 3 字，终止需要 4 字'])
    // the second verse has no start, so 2 characters before the mediant are enough
    const [, second] = pointVerses(['愿主与你，※', '天主聆听。', '与你，※', '天主聆听。'], VIII)
    expect(ok(second).mediant).toBe('与你')
  })

  it('counts characters inside quotation marks and brackets, not the marks themselves', () => {
    const [verse] = pointVerses(['许多人说：“谁能使我们幸福？”※', '上主！愿你向我们显示慈颜。'], VIII)
    const placed = ok(verse)
    expect(placed.start).toBe('许多')
    expect(placed.mediant).toBe('幸福')
    expect(placed.term).toBe('们显示慈颜'.slice(-4)) // 示慈颜 = last four: 显示慈颜
    expect(lineHtml(placed, 0, parseLine('许多人说：“谁能使我们幸福？”※'))).toBe(
      '<span class="zt zt-start">许</span><span class="zt zt-start">多</span><span class="zt zt-tenor">人</span><span class="zt zt-tenor">说</span>：“<span class="zt zt-tenor">谁</span><span class="zt zt-tenor">能</span><span class="zt zt-tenor">使</span><span class="zt zt-tenor">我</span><span class="zt zt-tenor">们</span><span class="zt zt-mediant">幸</span><span class="zt zt-mediant">福</span>？”※',
    )
  })

  it('a verse with a † has three parts: flex on the one character before †, mediant before ※, termination at the end', () => {
    const [verse] = pointVerses(['普世大地，请向上主欢呼，†', '兴高采烈地事奉上主，※', '到他面前时，载歌载舞。'], VIII)
    expect(ok(verse)).toMatchObject({ start: '普世', flex: '呼', mediant: '上主', term: '载歌载舞' })
    // start (2) + flex (1) must fit before †: a part of 2 is too short
    const [tooShort] = pointVerses(['欢呼，†', '兴高采烈地事奉上主，※', '到他面前时，载歌载舞。'], VIII)
    const [exact] = pointVerses(['请欢呼，†', '兴高采烈地事奉上主，※', '到他面前时，载歌载舞。'], VIII)
    expect(ok(exact)).toMatchObject({ start: '请欢', flex: '呼' }) // 2 + 1 fits exactly
    expect(!tooShort.ok && tooShort.issues[0]).toBe('折转前的半句 2 字，起始 2 + 折转 1 需要 3 字')
  })

  it('a † at the start of a line joins it to the line before and cuts nothing', () => {
    const verses = pointVerses(['天主啊，请你垂听我的祈祷，※', '求你俯允我的呼号。', '†人许愿，理当还愿，※', '原来你有求必应。'], VIII)
    expect(verses).toHaveLength(2)
    expect(ok(verses[1])).toMatchObject({ mediant: '还愿', term: '你有求必应'.slice(-4) })
  })

  it('warns, without changing anything, when 的 了 之 falls on the last two characters of the termination', () => {
    const [verse] = pointVerses(['天主啊，请你垂听我的祈祷，※', '这是我们的。'], VIII)
    expect(ok(verse).warnings).toEqual(['「的」落在终止式末两字'])
    expect(ok(verse).term).toBe('是我们的')
  })
})

describe('Chinese pointing: verses the marks do not make clear are listed, not pointed', () => {
  it('a verse without a mediant (a line ending in 。 closes it)', () => {
    const verses = groupVerses(['上主，我一躺下，就安然入睡，', '因为你使我平安顺遂。', '愿光荣归于父、及子、及圣神，※', '起初如何，今日亦然，直到永远。阿们。'])
    expect(verses).toHaveLength(2)
    expect(verses[0].issues).toEqual(['没有中止（* ※）'])
    expect(verses[1].issues).toEqual([])
  })

  it('a verse with two mediants', () => {
    const verses = groupVerses(['甲乙丙丁，※', '戊己庚辛，※', '壬癸子丑。'])
    expect(verses[0].issues).toEqual(['一节有 2 个中止'])
  })

  it('a mediant with nothing after it', () => {
    const verses = groupVerses(['甲乙丙丁戊己，※'])
    expect(verses[0].issues).toEqual(['中止之后没有下半句'])
  })

  it('a verse with two flexes', () => {
    const verses = groupVerses(['甲乙丙丁，†', '戊己庚辛，†', '壬癸子丑，※', '寅卯辰巳。'])
    expect(verses[0].issues).toEqual(['一节有 2 个折转'])
  })

  it('two-note characters are marked, for tones that have them', () => {
    const I = ZH_TONES[0] // start "f gh": the second character has two notes
    const [verse] = pointVerses(['天主啊，请你垂听我的祈祷，※', '求你俯允我的呼号。'], I)
    const placed = ok(verse)
    expect(placed.two[0].slice(0, 3)).toEqual([false, true, false])
    expect(placed.two[1].slice(-4)).toEqual([false, false, true, false]) // termination "g f gh g"
    expect(lineHtml(placed, 0, parseLine('天主啊，请你垂听我的祈祷，※')).startsWith('<span class="zt zt-start">天</span><span class="zt zt-start zt-two">主</span>')).toBe(true)
  })
})

describe('Chinese pointing: where a verse really ends (the data marks no verse boundary)', () => {
  it('reads the second half to the line that ends a sentence, so it can be more than one line', () => {
    const verses = groupVerses(['我的仇敌辱骂我，使我心碎，※', '他们终日对我说：', '“你的天主在哪里？”', '我的灵魂，你为何悲伤，为何忧愁？†', '要仰望天主，赞颂天主，※', '我还要赞颂他。'])
    expect(verses.map(v => [v.first.length, v.second.length])).toEqual([[1, 2], [2, 1]])
    expect(verses.every(v => !v.issues.length)).toBe(true)
  })

  it('counts the termination back from the last line of a two-line second half', () => {
    const [verse] = pointVerses(['罪人们！你们应该悔改，你们都要回头，※', '谁知道，他也许会宽待你们，', '怜悯你们。'], VIII)
    const placed = ok(verse)
    expect(placed.term).toBe('宽待你们怜悯你们'.slice(-4)) // 怜悯你们: the last four characters, across the line break
    expect(placed.roles[2].join(' ')).toBe('term term term term')
  })

  it('a quotation mark after the full stop does not hide the end of the second half', () => {
    const verses = groupVerses(['顺遂时我曾说过：※', '“我永远不会动摇。”', '上主，赖你的恩佑，', '你使我坚固如山；※', '你一掩面，我就惊惶。'])
    expect(verses.map(v => [v.first.length, v.second.length])).toEqual([[1, 1], [2, 1]])
  })

  it('stops the second half before a line that carries a mark (that line begins the next verse)', () => {
    const verses = groupVerses(['甲乙丙丁戊己，※', '庚辛壬癸子丑，', '寅卯辰巳午未，※', '申酉戌亥天地。'])
    expect(verses.map(v => [v.first.length, v.second.length])).toEqual([[1, 1], [1, 1]])
  })

  it('a mediant line straight after a mediant line is a second mediant of the same verse', () => {
    const verses = groupVerses(['甲乙丙丁戊己，※', '庚辛壬癸子丑，※', '寅卯辰巳午未。'])
    expect(verses).toHaveLength(1)
    expect(verses[0].issues).toEqual(['一节有 2 个中止'])
  })
})