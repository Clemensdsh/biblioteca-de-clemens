// 把 2002 年第三版 PDF 之后新增的纪念日拉丁文（取自梵蒂冈官方页面）整理成 resources/missale/post2002.json。
// 先运行 extract-post2002.mjs（读 out/latin-extra/ 下已抓取的官方页面），再运行本脚本。
// 只收官方页面的文字（status: official）；二手转录（博客等）只记在 candidates 里，核对前不显示、不使用。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const ex = JSON.parse(readFileSync(join(here, 'out', 'parsed', 'post2002.json'), 'utf8'))
const V = 'https://www.vatican.va/roman_curia/congregations/ccdds/documents/'
const META = [
  { file: 'gxxiii.html', md: '10-11', title_la: 'S. Ioannis XXIII, papæ', rank: 'optional_memorial', common: 'pastorum: pro papa', url: V + 'rc_con_ccdds_doc_20140912_testi-liturgici-gxxiii_lt.html', decree: 'Pastor aeternus, 29 maii 2014' },
  { file: 'gpii-2011.html', pick: 1, md: '10-22', title_la: 'S. Ioannis Pauli II, papæ', rank: 'optional_memorial', common: 'pastorum: pro papa', url: V + 'rc_con_ccdds_doc_20110402_colletta_lt.html', decree: 'Decretum 2 aprilis 2011（beatificatio）；2014 inscriptio in Calendarium: Prot. N. 309/14', note: '本页为 2011 年（宣福时）颁布，写 beátum；2014 年封圣后官方“denuo reproducuntur”版本页面未取到，是否改作 sanctum 待核。' },
  { file: 'paulvi.html', md: '05-29', title_la: 'S. Pauli VI, papæ', rank: 'optional_memorial', common: 'pastorum: pro papa', url: V + 'rc_con_ccdds_doc_20190125_adnexusdecreto-celebrazione-paolovi_la.html', decree: 'Prot. N. 29/19, 25 ianuarii 2019' },
  { file: 'faustina.html', md: '10-05', title_la: 'S. Faustinæ Kowalska, virginis', rank: 'optional_memorial', common: 'virginum: pro una virgine vel sanctarum: pro religiosis', url: V + 'rc_con_ccdds_doc_20200518_decreto-celebrazione-santafaustina-adnexus_la.html', decree: 'Prot. N. 229/20, 18 maii 2020' },
  { file: 'loreto.html', md: '12-10', title_la: 'Beatæ Mariæ Virginis de Loreto', rank: 'optional_memorial', common: 'beatæ Mariæ Virginis', url: V + 'rc_con_ccdds_doc_20191007_decreto-celebrazione-verginediloreto-adnexus_la.html', decree: 'Prot. N. 404/19, 7 octobris 2019' },
  { file: 'newman-it.html', md: '10-09', title_la: 'S. Ioannis Henrici Newman, presbyteri et Ecclesiæ doctoris', rank: 'optional_memorial', common: 'pastorum: pro uno pastore, vel doctorum Ecclesiæ', url: 'https://press.vatican.va/content/salastampa/it/bollettino/pubblico/2026/02/03/0095/00182.html', decree: 'Decretum 9 novembris 2025（公布于 2026-02-03）', note: '取自教廷新闻室公报所附拉丁附件；结语写作 Per Dominum（无重音）。' },
  { file: 'teresa-it.html', md: '09-05', title_la: 'S. Teresiæ de Calcutta, virginis', rank: 'optional_memorial', common: 'virginum: pro una virgine, vel sanctorum: pro iis qui opera misericordiæ exercuerunt', url: 'https://press.vatican.va/content/salastampa/it/bollettino/pubblico/2025/02/11/0125/00250.html', decree: 'Prot. N. 703/24, 24 decembris 2024' },
]
const items = []
for (const m of META) {
  const hits = ex.filter(e => e.file === m.file)
  const h = m.pick != null ? hits[m.pick] : hits[0]
  if (!h) { console.log('缺', m.file); continue }
  let body = h.collect.map(l => l.replace(/\s+/g, ' ')).filter(Boolean)
  const joined = body.join('\n')
  const cut = /(Per D[óo]minum\.|Per Christum\.|Qui tecum vivit et regnat in unitáte Spíritus Sancti, Deus,\s*per ómnia sǽcula sæculórum\.|Qui tecum\.)/.exec(joined)
  if (cut) body = joined.slice(0, cut.index + cut[0].length).split('\n')
  // 结语行：最后一行若以 Per/Qui 开头则拆出
  const ci = body.findIndex(l => /^(Per |Qui )/.test(l))
  const concl = ci >= 0 ? body.splice(ci).join(' ') : null
  items.push({ md: m.md, title_la: m.title_la, rank: m.rank, common: m.common, collect: { la: body.join('\n'), concl }, source: { url: m.url, decree: m.decree, status: 'official' }, ...(m.note ? { note: m.note } : {}) })
}
// 尚未取得官方文本的条目（按用户定：找不到就留空，不自拟）
const pending = [
  { md: '02-27', title_la: 'S. Gregorii Narecensis, abbatis et Ecclesiæ doctoris', need: '官方附件 adnexus-decreto-dottori.pdf 是扫描件，待 Marker OCR（含约翰·阿维拉 05-10、希尔德加德 09-17）', url: V + 'adnexus-decreto-dottori.pdf' },
  { md: '05-10', title_la: 'S. Ioannis de Avila, presbyteri et Ecclesiæ doctoris', need: '同上', url: V + 'adnexus-decreto-dottori.pdf' },
  { md: '09-17', title_la: 'S. Hildegardis Bingensis, virginis et Ecclesiæ doctoris', need: '同上', url: V + 'adnexus-decreto-dottori.pdf' },
  { md: '07-29', title_la: 'Ss. Marthæ, Mariæ et Lazari', need: '官方附件（Prot. N. 35/21）未取到；仅有博客转录（含错字，如 qáesumus），不使用', candidates: 'textosparalaliturgia.blogspot.com/2021/03/missale-romanum-ss-marth-mari-et-lazari.html' },
  { md: '09-23', title_la: 'S. Pii de Pietrelcina, presbyteri', need: '官方文本未取到；仅有博客转录', candidates: 'textosparalaliturgia.blogspot.com/2015/06/missale-romanum-s-pii-de-pietrelcina.html' },
  { md: '09-12', title_la: 'Ss. Nominis Beatæ Mariæ Virginis', need: '官方文本未取到；仅有博客转录', candidates: 'textosparalaliturgia.blogspot.com/2014/09/missale-romanum-sanctissimi-nominis-mari.html' },
  { md: '12-09', title_la: 'S. Ioannis Didaci Cuauhtlatoatzin', need: '官方文本未取到；仅有博客转录', candidates: 'textosparalaliturgia.blogspot.com/2015/06/missale-romanum-s-ioannis-didaci.html' },
  { md: '12-12', title_la: 'Beatæ Mariæ Virginis de Guadalupe', need: '官方文本未取到；仅有二手站点', candidates: 'breviarium.info' },
  { md: '07-22', title_la: 'S. Mariæ Magdalenæ（节日，新增专用颂谢词）', need: '官方拉丁决议 sanctae-m-magdalenae-decretum_la.pdf 是扫描件，待 Marker OCR', url: V + 'sanctae-m-magdalenae-decretum_la.pdf' },
]
mkdirSync(join(here, '..', '..', 'resources', 'missale'), { recursive: true })
writeFileSync(join(here, '..', '..', 'resources', 'missale', 'post2002.json'), JSON.stringify({ about: '2002 年第三版拉丁 PDF 之后新增的纪念日拉丁文（官方页面）；pending 为尚未取得官方文本者，页面留空。', items, pending }, null, 1))
console.log('官方', items.length, '待补', pending.length)
