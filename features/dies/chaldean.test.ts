import { describe, expect, it } from 'vitest'
import { chaldeanDay } from './chaldean'

const names = (date: string) => chaldeanDay(date).items.map(item => item.zh)

describe('瞻礼单 · 加色丁礼', () => {
  // 2026 年宗主教公署年历（澳洲教区英阿双语版）每个主日的名称，逐个核对
  const sundays2026: [string, string][] = [
    ['2025-12-28', '圣诞期第一主日'],
    ['2026-01-04', '圣诞期第二主日'],
    ['2026-01-11', '主显期第一主日'],
    ['2026-02-08', '主显期第五主日'],
    ['2026-02-15', '大斋期第一主日'],
    ['2026-03-29', '大斋期第七主日'],
    ['2026-04-05', '复活期第一主日'],
    ['2026-05-17', '复活期第七主日'],
    ['2026-05-24', '宗徒期第一主日'],
    ['2026-07-05', '宗徒期第七主日'],
    ['2026-07-12', '夏季期第一主日'],
    ['2026-08-23', '夏季期第七主日'],
    ['2026-08-30', '厄里亚期第一主日'],
    ['2026-09-13', '厄里亚期第三主日'],
    ['2026-09-20', '十架期第一主日（厄里亚期第四主日）'],
    ['2026-10-11', '十架期第四主日（厄里亚期第七主日）'],
    ['2026-10-18', '梅瑟期第一主日'],
    ['2026-10-25', '梅瑟期第二主日'],
    ['2026-11-01', '祝圣教会期第一主日'],
    ['2026-11-22', '祝圣教会期第四主日'],
    ['2026-11-29', '预报期第一主日'],
    ['2026-12-20', '预报期第四主日'],
    ['2026-12-27', '圣诞期第一主日'],
  ]
  it.each(sundays2026)('%s 是 %s', (date, name) => {
    expect(chaldeanDay(date).dayZh).toBe(name)
  })

  it('主节只有东叙利亚传统的十个（2026 年各落一天）', () => {
    const lord: string[] = []
    for (let day = new Date(Date.UTC(2026, 0, 1)); day.getUTCFullYear() === 2026; day.setUTCDate(day.getUTCDate() + 1)) {
      for (const item of chaldeanDay(day.toISOString().slice(0, 10)).items) {
        if (item.rank === '主节')
          lord.push(item.zh)
      }
    }
    expect(lord).toEqual(['主显（耶稣受洗）', '圣枝主日', '逾越节星期四（司铎节）', '受难星期五', '耶稣复活主日', '耶稣升天', '圣神降临', '耶稣显圣容', '光荣十字圣架', '耶稣圣诞'])
  })

  it('三语：主日的叙利亚语写“ܚܕܒܫܒܐ ＋序数＋ ܕ＋季期”，十架期与厄里亚期并列；后来引入的拉丁节日没有叙利亚语', () => {
    expect(chaldeanDay('2026-11-29').daySyr).toBe('ܚܕܒܫܒܐ ܩܕܡܝܐ ܕܣܘܒܪܐ')
    expect(chaldeanDay('2026-09-20').daySyr).toBe('ܚܕܒܫܒܐ ܩܕܡܝܐ ܕܨܠܝܒܐ · ܚܕܒܫܒܐ ܪܒܝܥܝܐ ܕܐܠܝܐ')
    expect(chaldeanDay('2026-04-05').items[0].syr).toBe('ܥܐܕܐ ܕܩܝܡܬܐ')
    expect(chaldeanDay('2026-06-04').items[0].syr).toBe('')
  })

  it('平日写季期第几周与星期；主显节到第一主日之间是第 0 周', () => {
    expect(chaldeanDay('2026-01-14').dayZh).toBe('主显期第一周 星期三')
    expect(chaldeanDay('2026-01-07').dayZh).toBe('主显期 星期三')
    expect(chaldeanDay('2026-09-22').dayZh).toBe('十架期第一周（厄里亚期第四周） 星期二')
  })

  it('2026 年历的移动日子', () => {
    expect(names('2026-01-26')).toContain('尼尼微祈求第一日（守斋）')
    expect(names('2026-02-16')).toContain('大斋首日')
    expect(names('2026-03-27')).toContain('拉匝禄星期五')
    expect(names('2026-04-10')).toContain('殉道者与宣信者星期五')
    expect(names('2026-05-14')).toContain('耶稣升天')
    expect(names('2026-05-25')).toContain('教会之母')
    expect(names('2026-05-29')).toContain('金星期五（宗徒首次行奇迹）')
    expect(names('2026-06-04')).toContain('基督圣体圣血')
    expect(names('2026-06-12')).toContain('耶稣圣心')
    expect(names('2026-07-12')).toContain('努萨尔德尔主日（十二宗徒纪念）')
    expect(names('2026-09-20')).toContain('痛苦圣母')
    expect(names('2026-10-04')).toContain('玫瑰圣母')
    expect(names('2026-11-22')).toContain('基督君王')
    expect(names('2026-12-06')).toContain('圣母领报')
    expect(names('2026-12-11')).toContain('圣母访亲')
    expect(names('2026-12-20')).toContain('圣若瑟（圣母净配）')
    expect(names('2026-12-27')).toContain('圣家')
  })

  it('2021 年历（Na’oum《Guide to the Liturgical Memorials》所附）的移动日子', () => {
    expect(names('2021-01-25')).toContain('尼尼微祈求第一日（守斋）')
    expect(names('2021-02-15')).toContain('大斋首日')
    expect(names('2021-03-26')).toContain('拉匝禄星期五')
    expect(names('2021-04-09')).toContain('殉道者与宣信者星期五')
    expect(names('2021-05-13')).toContain('耶稣升天')
    expect(names('2021-05-28')).toContain('金星期五（宗徒首次行奇迹）')
    expect(names('2021-05-30')).toContain('天主圣三')
    expect(names('2021-06-03')).toContain('基督圣体圣血')
    expect(names('2021-06-11')).toContain('耶稣圣心')
    expect(names('2021-07-11')).toContain('努萨尔德尔主日（十二宗徒纪念）')
    expect(names('2021-09-19')).toContain('痛苦圣母')
    expect(names('2021-10-03')).toContain('玫瑰圣母')
    expect(names('2021-11-21')).toContain('基督君王')
    expect(names('2021-12-05')).toContain('圣母领报')
    expect(names('2021-12-10')).toContain('圣母访亲')
    expect(names('2021-12-19')).toContain('圣若瑟（圣母净配）')
    // 圣诞是星期六，12 月 26 日是恭贺圣母，圣家在 12 月 30 日
    expect(names('2021-12-30')).toContain('圣家')
  })

  it('主显期的星期五依次纪念，大斋前最后一个星期五追思已亡（2026）', () => {
    expect(names('2026-01-09')).toContain('圣若翰洗者')
    expect(names('2026-01-16')).toContain('圣伯多禄及圣保禄（宗徒）')
    expect(names('2026-01-23')).toContain('四圣史')
    expect(names('2026-01-30')).toContain('圣斯德望（首位殉道、执事主保）')
    expect(names('2026-02-06')).toContain('东西方圣师')
    expect(names('2026-02-13')).toContain('追思已亡诸信者')
  })

  it('复活节早的年份，主显期星期五不够，追思已亡仍在大斋前最后一个星期五', () => {
    // 2285 年复活节 3 月 22 日：大斋第一主日 2 月 1 日
    expect(names('2285-01-30')).toContain('追思已亡诸信者')
    // 2008 年复活节 3 月 23 日：1 月 6 日是主日
    expect(chaldeanDay('2008-01-06').dayZh).toBe('主显期第一主日')
  })

  it('复活节晚的年份没有梅瑟期，厄里亚期被祝圣教会期截住', () => {
    // 2038 年复活节 4 月 25 日：厄里亚期第一主日 9 月 19 日 = 十架期第一主日；10 月 31 日已是祝圣教会期
    expect(chaldeanDay('2038-09-19').dayZh).toBe('十架期第一主日（厄里亚期第一主日）')
    expect(chaldeanDay('2038-10-31').dayZh).toBe('祝圣教会期第一主日')
    expect(chaldeanDay('2038-10-24').season).toBe('eliya')
  })

  it('预报期从 12 月 2–3 日开始时圣诞期只有一个主日', () => {
    // 2023：预报期第一主日 12 月 3 日；圣诞星期一；12 月 31 日圣诞期第一主日；2024-01-07 主显期第一主日
    expect(chaldeanDay('2023-12-03').dayZh).toBe('预报期第一主日')
    expect(chaldeanDay('2023-12-31').dayZh).toBe('圣诞期第一主日')
    expect(chaldeanDay('2024-01-07').dayZh).toBe('主显期第一主日')
  })
})
