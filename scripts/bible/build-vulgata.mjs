// 西斯笃克肋孟武加大（Clementine Vulgate Project，公有领域）→ public/data/biblia/vulgata/<id>.json
// 源：https://github.com/BibleGet-I-O/Clementine-Vulgate（src/utf8/*.lat，每行 “章:节 正文”），本机在 Q:\Web-biblioteca\_sources\vulgate-clementina\
// 用法：node scripts/bible/build-vulgata.mjs <源目录> [输出目录]
import fs from 'node:fs'
import path from 'node:path'

const [src, out = 'public/data/biblia/vulgata'] = process.argv.slice(2)
// id 用网站内部小写缩写；file 是源文件名
export const BOOKS = [
  { id: 'mt', file: 'Mt', la: 'Evangelium secundum Matthæum', zh: '玛窦福音', abbr: '玛', group: '福音' },
  { id: 'mc', file: 'Mc', la: 'Evangelium secundum Marcum', zh: '马尔谷福音', abbr: '谷', group: '福音' },
  { id: 'lc', file: 'Lc', la: 'Evangelium secundum Lucam', zh: '路加福音', abbr: '路', group: '福音' },
  { id: 'jo', file: 'Jo', la: 'Evangelium secundum Joannem', zh: '若望福音', abbr: '若', group: '福音' },
  { id: 'act', file: 'Act', la: 'Actus Apostolorum', zh: '宗徒大事录', abbr: '宗', group: '宗徒大事录' },
  { id: 'rom', file: 'Rom', la: 'Epistola ad Romanos', zh: '罗马书', abbr: '罗', group: '保禄书信' },
  { id: '1cor', file: '1Cor', la: 'Epistola I ad Corinthios', zh: '格林多前书', abbr: '格前', group: '保禄书信' },
  { id: '2cor', file: '2Cor', la: 'Epistola II ad Corinthios', zh: '格林多后书', abbr: '格后', group: '保禄书信' },
  { id: 'gal', file: 'Gal', la: 'Epistola ad Galatas', zh: '迦拉达书', abbr: '迦', group: '保禄书信' },
  { id: 'eph', file: 'Eph', la: 'Epistola ad Ephesios', zh: '厄弗所书', abbr: '弗', group: '保禄书信' },
  { id: 'phil', file: 'Phlp', la: 'Epistola ad Philippenses', zh: '斐理伯书', abbr: '斐', group: '保禄书信' },
  { id: 'col', file: 'Col', la: 'Epistola ad Colossenses', zh: '哥罗森书', abbr: '哥', group: '保禄书信' },
  { id: '1thes', file: '1Thes', la: 'Epistola I ad Thessalonicenses', zh: '得撒洛尼前书', abbr: '得前', group: '保禄书信' },
  { id: '2thes', file: '2Thes', la: 'Epistola II ad Thessalonicenses', zh: '得撒洛尼后书', abbr: '得后', group: '保禄书信' },
  { id: '1tim', file: '1Tim', la: 'Epistola I ad Timotheum', zh: '弟茂德前书', abbr: '弟前', group: '保禄书信' },
  { id: '2tim', file: '2Tim', la: 'Epistola II ad Timotheum', zh: '弟茂德后书', abbr: '弟后', group: '保禄书信' },
  { id: 'tit', file: 'Tit', la: 'Epistola ad Titum', zh: '弟铎书', abbr: '铎', group: '保禄书信' },
  { id: 'phlm', file: 'Phlm', la: 'Epistola ad Philemonem', zh: '费肋孟书', abbr: '费', group: '保禄书信' },
  { id: 'heb', file: 'Hbr', la: 'Epistola ad Hebræos', zh: '希伯来书', abbr: '希', group: '保禄书信' },
  { id: 'jac', file: 'Jac', la: 'Epistola Jacobi', zh: '雅各伯书', abbr: '雅', group: '公函' },
  { id: '1pet', file: '1Ptr', la: 'Epistola I Petri', zh: '伯多禄前书', abbr: '伯前', group: '公函' },
  { id: '2pet', file: '2Ptr', la: 'Epistola II Petri', zh: '伯多禄后书', abbr: '伯后', group: '公函' },
  { id: '1jo', file: '1Jo', la: 'Epistola I Joannis', zh: '若望一书', abbr: '若一', group: '公函' },
  { id: '2jo', file: '2Jo', la: 'Epistola II Joannis', zh: '若望二书', abbr: '若二', group: '公函' },
  { id: '3jo', file: '3Jo', la: 'Epistola III Joannis', zh: '若望三书', abbr: '若三', group: '公函' },
  { id: 'jud', file: 'Jud', la: 'Epistola Judæ', zh: '犹达书', abbr: '犹', group: '公函' },
  { id: 'apc', file: 'Apc', la: 'Apocalypsis Beati Joannis Apostoli', zh: '若望默示录', abbr: '默', group: '默示录' },
]


// 和合本（新教）的卷名、简称与分组：选了和合本时，卷目按这套用语显示（见 pages/biblia/index.vue 的“卷名用语”）
export const CUV = {
  mt: ['马太福音', '太', '福音书'], mc: ['马可福音', '可', '福音书'], lc: ['路加福音', '路', '福音书'], jo: ['约翰福音', '约', '福音书'],
  act: ['使徒行传', '徒', '使徒行传'],
  rom: ['罗马书', '罗', '保罗书信'], '1cor': ['哥林多前书', '林前', '保罗书信'], '2cor': ['哥林多后书', '林后', '保罗书信'], gal: ['加拉太书', '加', '保罗书信'],
  eph: ['以弗所书', '弗', '保罗书信'], phil: ['腓立比书', '腓', '保罗书信'], col: ['歌罗西书', '西', '保罗书信'],
  '1thes': ['帖撒罗尼迦前书', '帖前', '保罗书信'], '2thes': ['帖撒罗尼迦后书', '帖后', '保罗书信'], '1tim': ['提摩太前书', '提前', '保罗书信'],
  '2tim': ['提摩太后书', '提后', '保罗书信'], tit: ['提多书', '多', '保罗书信'], phlm: ['腓利门书', '门', '保罗书信'],
  heb: ['希伯来书', '来', '普通书信'], jac: ['雅各书', '雅', '普通书信'], '1pet': ['彼得前书', '彼前', '普通书信'], '2pet': ['彼得后书', '彼后', '普通书信'],
  '1jo': ['约翰一书', '约一', '普通书信'], '2jo': ['约翰二书', '约二', '普通书信'], '3jo': ['约翰三书', '约三', '普通书信'], jud: ['犹大书', '犹', '普通书信'],
  apc: ['启示录', '启', '启示录'],
}

fs.mkdirSync(out, { recursive: true })
const index = []
for (const b of BOOKS) {
  const lines = fs.readFileSync(path.join(src, `${b.file}.lat`), 'utf8').split(/\r?\n/).filter(Boolean)
  const chapters = []
  for (const line of lines) {
    const m = line.match(/^(\d+):(\d+)\s+(.*)$/)
    if (!m) throw new Error(`${b.id}: 行格式不对：${line.slice(0, 40)}`)
    const [c, v] = [+m[1], +m[2]]
    const ch = (chapters[c - 1] ??= [])
    if (v !== ch.length + 1) throw new Error(`${b.id} ${c}:${v} 节号不连续（应为 ${ch.length + 1}）`)
    // 源文本的标记：“/”＝诗体换行，“\”＝段末记号，“[ ]”＝引用的诗体段落。换行留作 \n，其余去掉。
    const text = m[3]
      .replace(/\u009c/g, 'œ') // 源文件把 œ 错编成 CP1252 的 0x9C（全书 220 处，如 pœnitentiam）
      .replace(/\\/g, '')
      .replace(/[[\]]/g, '')
      .replace(/\s*\/\s*/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .trim()
    ch.push(text)
  }
  if (chapters.some((c) => !c)) throw new Error(`${b.id}: 章号不连续`)
  fs.writeFileSync(path.join(out, `${b.id}.json`), JSON.stringify({ id: b.id, la: b.la, zh: b.zh, chapters }))
  const nv = chapters.reduce((s, c) => s + c.length, 0)
  index.push({ id: b.id, la: b.la, zh: b.zh, abbr: b.abbr, group: b.group, cuv: { zh: CUV[b.id][0], abbr: CUV[b.id][1], group: CUV[b.id][2] }, chapters: chapters.length, verses: chapters.map((c) => c.length) })
  console.log(b.id, 'chapters', chapters.length, 'verses', nv)
}
fs.writeFileSync(path.join(out, 'books.json'), JSON.stringify({ source: 'Clementine Vulgate Project (public domain)', books: index }))
