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
  { md: '09-23', title_la: 'S. Pii de Pietrelcina, presbyteri', common: 'pastorum: pro uno pastore, vel sanctorum: pro religiosis', need: '官方文本未取到；仅有博客转录', candidates: 'textosparalaliturgia.blogspot.com/2015/06/missale-romanum-s-pii-de-pietrelcina.html' },
  { md: '09-12', title_la: 'Ss. Nominis Beatæ Mariæ Virginis', need: '官方文本未取到；仅有博客转录', candidates: 'textosparalaliturgia.blogspot.com/2014/09/missale-romanum-sanctissimi-nominis-mari.html' },
  { md: '12-09', title_la: 'S. Ioannis Didaci Cuauhtlatoatzin', common: 'sanctorum: pro laicis', need: '官方文本未取到；仅有博客转录', candidates: 'textosparalaliturgia.blogspot.com/2015/06/missale-romanum-s-ioannis-didaci.html' },
  { md: '12-12', title_la: 'Beatæ Mariæ Virginis de Guadalupe', need: '官方文本未取到；仅有二手站点', candidates: 'breviarium.info' },
]
// ---- 扫描件官方附件（2026-12-08 本机 PaddleOCR，`post2002-ocr.py`；OCR 误读 quésumus/sáculi 按拉丁正字改为 quǽsumus/sǽculi）----
const D = V + 'adnexus-decreto-dottori.pdf'
const dec = '25 ianuarii 2021, Prot. N. 40/21（Adnexus decreto，memoria ad libitum）'
items.push(
  { md: '02-27', title_la: 'S. Gregorii Narecensis, abbatis et Ecclesiæ doctoris', rank: 'optional_memorial', common: 'doctorum Ecclesiæ, vel sanctorum: pro abbate',
    collect: { la: 'Omnípotens sempitérne Deus,\nqui sanctum Gregórium, magístrum et decus Arméni pópuli,\nmýstica doctrína imbúere dignátus es,\nconcéde nobis, ipso docénte,\nartem tecum loquéndi apprehéndere\nvitámque nostram Ecclésiæ sacraméntis constánter fulcíre.', concl: 'Per Dóminum.' },
    source: { url: D, decree: dec, status: 'official' } },
  { md: '05-10', title_la: 'S. Ioannis De Avila, presbyteri et Ecclesiæ doctoris', rank: 'optional_memorial', common: 'pastorum: pro uno pastore, vel doctorum Ecclesiæ',
    collect: { la: 'Deus, qui sanctum Ioánnem De Avila\nclero populóque tuo magístrum præstantíssimum dedísti\nob sanctitátem et sedulitátem vitæ,\npræsta, quǽsumus, ut nostris étiam tempóribus\nEcclésia sanctitáte augéscat\npropter óptimam tuórum ministrórum sedulitátem.', concl: 'Per Dóminum.' },
    source: { url: D, decree: dec, status: 'official' } },
  { md: '09-17', title_la: 'S. Hildegardis Bingensis, virginis et Ecclesiæ doctoris', rank: 'optional_memorial', common: 'virginum: pro una virgine, vel sanctorum: pro religiosis',
    collect: { la: 'Deus, fons vitæ,\nqui sanctam Hildegárdem, vírginem,\nprophético spíritu imbuísti,\nfac nos, quǽsumus, eius exémplo et intercessióne,\nvias tuas scire et in huius sǽculi calígine\nlucis tuæ claritátem cognóscere.', concl: 'Per Dóminum.' },
    source: { url: D, decree: dec, status: 'official' } },
  { md: '07-29', title_la: 'Ss. Marthæ, Mariæ et Lazari', rank: 'memorial', common: 'sanctorum mulierum',
    collect: { la: 'Deus, cuius Fílius\nde sepúlcro ad vitam Lázarum revocávit,\net in domo Marthæ dignátus est hospitári,\nda nobis, quǽsumus,\nut ipsi in frátribus nostris fidéliter ministrántes,\ncum María verbi eius meditatióne pasci mereámur.', concl: 'Qui tecum.' },
    blocks: [
      { key: 'introit', ref: 'Cf. Lc 10, 38-39', lines: ['Intrávit Iesus in quoddam castéllum,', 'et múlier quædam Martha nómine excépit illum in domum suam.'] },
      { key: 'offertory', ref: '', lines: ['In beátis tuis te, Dómine, mirábilem prædicántes,', 'maiestátem tuam supplíciter exorámus', 'ut, sicut eórum tibi gratum éxstitit caritátis obséquium,', 'sic nostræ servitútis accépta reddántur offícia.'], concl: 'Per Christum.' },
      { key: 'communion', ref: 'Cf. Io 11, 27', lines: ['Dixit Martha ad Iesum:', 'Tu es Christus, Fílius Dei vivi, qui in hunc mundum venísti.'] },
      { key: 'postcommunion', ref: '', lines: ['Córporis et Sánguinis Unigéniti tui sacra percéptio, Dómine,', 'ab ómnibus nos cadúcis rebus avértat,', 'ut exémplo beatórum Marthæ, Maríæ et Lázari,', 'valeámus et sincéra in terris caritáte profícere,', 'et tui perpétua in cælis visióne gaudére.'], concl: 'Per Christum.' },
    ],
    source: { url: 'https://www.liturgie.cz/ke-stazeni/dodatky-k-misalu-a-breviari/a/pamatka-sv-marty-marie-a-lazara', decree: 'Prot. N. 35/21, 26 ianuarii 2021（梵蒂冈官网只有法令正文，附件未取到）', status: 'secondary' },
    note: '拉丁文取自捷克主教团礼仪委员会（liturgie.cz）“Latinské texty”，是官方附件的转录，非梵蒂冈原件；用户 2026-12-08 同意先用并注明来源。' },
)
// 圣玛利亚玛达肋纳（07-22，2016 年升为节日）：弥撒其他经文不变，只新增专用颂谢词（2002 年版缺），存此备用。
const magdalenaPreface = { md: '07-22', title_la: 'S. Mariæ Magdalenæ（节日，新增专用颂谢词）', name: 'De apostolorum apostola',
  la: ['Vere dignum et iustum est,', 'æquum et salutáre,', 'nos te, Pater omnípotens,', 'cuius non minor est misericórdia quam potéstas,', 'in ómnibus prædicáre per Christum Dóminum nostrum.', 'Qui in horto maniféstus appáruit Maríæ Magdalénæ,', 'quippe quae eum diléxerat vivéntem,', 'in cruce víderat moriéntem,', 'quæsíerat in sepúlcro iacéntem,', 'ac prima adoráverat a mórtuis resurgéntem,', 'et eam apostolátus offício coram apóstolis honorávit', 'ut bonum novæ vitæ núntium', 'ad mundi fines perveníret.', 'Unde et nos, Dómine, cum Angelis et Sanctis univérsis', 'tibi confitémur, in exsultatióne dicéntes:'],
  source: { url: V + 'sanctae-m-magdalenae-decretum_la.pdf', decree: 'Prot. N. 257/16, 3 iunii 2016（Adnexum）', status: 'official' }, note: 'PaddleOCR 扫描件；“quippe quae” 原件如此（无 æ），照录。' }
mkdirSync(join(here, '..', '..', 'resources', 'missale'), { recursive: true })
writeFileSync(join(here, '..', '..', 'resources', 'missale', 'post2002.json'), JSON.stringify({ preface: [magdalenaPreface], about: '2002 年第三版拉丁 PDF 之后新增的纪念日拉丁文（官方页面）；pending 为尚未取得官方文本者，页面留空。', items, pending }, null, 1))
console.log('官方', items.length, '待补', pending.length)
