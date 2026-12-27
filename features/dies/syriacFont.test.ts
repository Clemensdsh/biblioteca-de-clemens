import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import covered from './syriacFontChars.json'

// 网站自带的叙利亚文字体只含用到的字（scripts/dies/build-syriac-font.py 生成子集）。
// 源码里加了新的叙利亚字母而子集里没有，这里会失败：重跑那个脚本。
describe('瞻礼单自带的叙利亚文字体', () => {
  it('加色丁、东叙利亚传统两行用到的叙利亚字母都在字体子集里', () => {
    const used = new Set<string>()
    for (const file of ['features/dies/chaldean.ts', 'features/dies/eastSyriac.ts', 'features/dies/eastSyriacData.ts']) {
      for (const c of readFileSync(file, 'utf8')) {
        if (c >= '܀' && c <= 'ݏ')
          used.add(c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0'))
      }
    }
    const missing = [...used].filter(code => !covered.includes(code))
    expect(missing).toEqual([])
  })

  it('字体文件与许可证都在 public/fonts/syriac/', () => {
    expect(existsSync('public/fonts/syriac/noto-sans-syriac-eastern-dies.woff')).toBe(true)
    expect(readFileSync('public/fonts/syriac/OFL.txt', 'utf8')).toContain('SIL Open Font License')
  })
})
