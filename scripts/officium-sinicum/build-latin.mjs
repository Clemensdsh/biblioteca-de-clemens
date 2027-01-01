// 圣教日课 /officium-sinicum/ 的拉丁对照数据：写出 public/data/officium-sinicum/latin.json。
// 只收“A 类”——有确定的拉丁原文的经文（通用经文、日课与弥撒的固定经文、教会通行祷文、圣咏）。
// 拉丁来源：Divinum Officium（同级 officium-data/1960/core.json 与 shards/psalms.json，取其文本并去掉重音与合字）；
// 其余为教会通行文本（Roman Breviary / Missale / Rituale / Raccolta），手录，出处写在各条 src。
// 用法：node scripts/officium-sinicum/build-latin.mjs
import fs from 'node:fs'
import path from 'node:path'
import { oratio as doOratio } from './do-missa.mjs'

const SITE = path.resolve(import.meta.dirname, '../..')
const DATA = path.resolve(SITE, '../officium-data/1960')
const core = JSON.parse(fs.readFileSync(path.join(DATA, 'core.json'), 'utf8')).files
const psalms = JSON.parse(fs.readFileSync(path.join(DATA, 'shards/psalms.json'), 'utf8')).files
const yaojing = JSON.parse(fs.readFileSync(path.join(SITE, 'public/data/officium-sinicum/yaojing.json'), 'utf8'))

/** 去重音与合字；J 保留（Jesus、Joseph） */
function plain(text) {
  return text
    .replace(/æ/g, 'ae').replace(/Æ/g, 'Ae').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe')
    .replace(/ǽ/g, 'ae').replace(/Ǽ/g, 'Ae')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC')
}
const oneLine = text => text.replace(/\s+/g, ' ').trim()

const PRAYERS = core['Latin/Psalterium/Common/Prayers.txt'].sections
/** DO Prayers.txt 一节，去掉前缀 v./V./r./R.、宏与标记 */
function doPrayer(name) {
  let text = PRAYERS[name]
  if (typeof text !== 'string') throw new Error(`no DO prayer ${name}`)
  text = text.split('\n').filter(l => l.trim() && !l.startsWith('$') && !l.startsWith('@') && !l.startsWith('&') && !l.startsWith('/:') && l.trim() !== '_').join(' ')
  return oneLine(plain(text.replace(/^[vVrR]\.\s*/, '').replace(/\s[vVrR]\.\s/g, ' ').replace(/\+/g, '')))
}
const MARIA = core['Latin/Psalterium/Mariaant.txt'].sections
function antiphonOf(name) {
  const raw = MARIA[name].replace(/\{:[^}]*:\}/g, '').split('\n_\n')[0].replace(/^[vV]\.\s*/, '')
  return raw.split('\n').map(l => plain(l.trim())).filter(Boolean)
}
function psalmLines(n) {
  return psalms[`Latin/Psalterium/Psalmorum/Psalm${n}.txt`].raw
    .map(l => plain(l.replace(/^\d+:\d+[ab]?\s+/, '').replace(/\s*\*\s*/g, ' ').replace(/\(\d+[ab]?\)\s*/g, '')).trim())
}

const prayers = {}
const add = (title, entry) => { (prayers[title] ??= []).push(entry) }

const PATER = doPrayer('Pater noster')
const AVE = doPrayer('Ave Maria')
const GLORIA = 'Gloria Patri, et Filio, et Spiritui Sancto. Sicut erat in principio, et nunc, et semper, et in saecula saeculorum. Amen.'
const PATER_HALF = PATER.indexOf('Panem nostrum')
const AVE_HALF = AVE.indexOf('Sancta Maria')

// ---- 通用经文 ----
add('圣号经', { title: 'Signum Crucis', la: ['Per signum Crucis de inimicis nostris libera nos, Deus noster. In nomine Patris, et Filii, et Spiritus Sancti. Amen.'], src: 'Rituale Romanum（圣号）' })
add('天主经', { title: 'Pater noster', la: [PATER], src: 'Divinum Officium, Prayers: Pater noster' })
add('圣母经', { title: 'Ave Maria', la: [AVE], src: 'Divinum Officium, Prayers: Ave Maria' })
add('又圣母经', { title: 'Salve Regina', la: [antiphonOf('Postpentecost').join('\n')], src: 'Divinum Officium, Mariaant: Postpentecost' })
add('信经', { title: 'Symbolum Apostolorum', la: [doPrayer('Credo')], src: 'Divinum Officium, Prayers: Credo（使徒信经）' })
add('圣三光荣颂', { title: 'Gloria Patri', la: [GLORIA], src: 'Roman Breviary' })

const CONFITEOR = 'Confiteor Deo omnipotenti, beatae Mariae semper Virgini, beato Michaeli Archangelo, beato Joanni Baptistae, sanctis Apostolis Petro et Paulo, omnibus Sanctis, et tibi, pater: quia peccavi nimis cogitatione, verbo et opere: mea culpa, mea culpa, mea maxima culpa. Ideo precor beatam Mariam semper Virginem, beatum Michaelem Archangelum, beatum Joannem Baptistam, sanctos Apostolos Petrum et Paulum, omnes Sanctos, et te, pater, orare pro me ad Dominum Deum nostrum.'
add('解罪经', { title: 'Confiteor', la: [CONFITEOR], note: '拉丁为弥撒经书中信友对司铎所念的《Confiteor》；中文多有增补（愿文、“今者昔者”等），不逐句对应。', src: 'Missale Romanum, Ordo Missae' })

// ---- 三钟经、圣母喜乐经 ----
const ANGELUS_ORATION = 'Oremus. Gratiam tuam, quaesumus, Domine, mentibus nostris infunde; ut qui, Angelo nuntiante, Christi Filii tui incarnationem cognovimus, per passionem ejus et crucem ad resurrectionis gloriam perducamur. Per eumdem Christum Dominum nostrum.'
add('三钟经', {
  title: 'Angelus Domini',
  when: '主之天神报玛利亚',
  la: [
    'V. Angelus Domini nuntiavit Mariae.', 'R. Et concepit de Spiritu Sancto.', AVE,
    'V. Ecce ancilla Domini. R. Fiat mihi secundum verbum tuum.', AVE,
    'V. Et Verbum caro factum est. R. Et habitavit in nobis.', AVE,
    'V. Ora pro nobis, sancta Dei Genetrix.', 'R. Ut digni efficiamur promissionibus Christi.',
    ANGELUS_ORATION, 'R. Amen.',
    'V. Fidelium animae per misericordiam Dei requiescant in pace. R. Amen.',
  ],
  src: 'Angelus Domini（Raccolta；Breviarium Romanum 附录）',
})
const regina = antiphonOf('Paschalis')
add('圣母喜乐经', {
  title: 'Regina caeli',
  when: '天上母皇欢乐',
  la: [
    regina[0], regina[1], regina[2], regina[3],
    'V. Gaude et laetare, Virgo Maria, alleluja.', 'R. Quia surrexit Dominus vere, alleluja.',
    'Oremus. Deus, qui per resurrectionem Filii tui, Domini nostri Jesu Christi, mundum laetificare dignatus es: praesta, quaesumus; ut, per ejus Genetricem Virginem Mariam, perpetuae capiamus gaudia vitae. Per eumdem Christum Dominum nostrum.',
    'R. Amen.',
  ],
  src: 'Divinum Officium, Mariaant: Paschalis',
})

// ---- 早晚课诸诵 ----
add('向耶稣圣灵诵', {
  title: 'Anima Christi',
  la: ['Anima Christi, sanctifica me.\nCorpus Christi, salva me.\nSanguis Christi, inebria me.\nAqua lateris Christi, lava me.\nPassio Christi, conforta me.\nO bone Jesu, exaudi me.\nIntra tua vulnera absconde me.\nNe permittas me separari a te.\nAb hoste maligno defende me.\nIn hora mortis meae voca me.\nEt jube me venire ad te,\nut cum Sanctis tuis laudem te\nin saecula saeculorum. Amen.'],
  src: 'Anima Christi（Raccolta）',
})
add('初行工夫', { title: 'Actiones nostras', la: ['Actiones nostras, quaesumus, Domine, aspirando praeveni et adjuvando prosequere: ut cuncta nostra oratio et operatio a te semper incipiat, et per te coepta finiatur. Per Christum Dominum nostrum. Amen.'], src: 'Divinum Officium, Preces: Litania（诸圣祷文后的祝文之一，Actiones nostras）；罗马礼通行祷文' })

const VENI = 'Veni, Sancte Spiritus,\net emitte caelitus\nlucis tuae radium.\nVeni, pater pauperum,\nveni, dator munerum,\nveni, lumen cordium.\nConsolator optime,\ndulcis hospes animae,\ndulce refrigerium.\nIn labore requies,\nin aestu temperies,\nin fletu solatium.'
const LAVA = 'Lava quod est sordidum,\nriga quod est aridum,\nsana quod est saucium.\nFlecte quod est rigidum,\nfove quod est frigidum,\nrege quod est devium.'
const VENI_ORATION = 'Oremus. Deus, qui corda fidelium Sancti Spiritus illustratione docuisti: da nobis in eodem Spiritu recta sapere, et de ejus semper consolatione gaudere. Per Christum Dominum nostrum. Amen.'
add('圣神降福诵', { title: 'Veni, Sancte Spiritus', la: [VENI, LAVA, VENI_ORATION], note: '中文为对续抒的意译，取其大意，与拉丁的诗节不逐句对应。', src: 'Missale Romanum, Sequentia Pentecostes；Oratio Deus, qui corda fidelium' })
add('圣神降临诵', { title: 'Veni, Sancte Spiritus', la: [`${VENI}\n${LAVA}`, VENI_ORATION], note: '中文为对续抒的意译，取其大意，与拉丁的诗节不逐句对应。', src: 'Missale Romanum, Sequentia Pentecostes；Oratio Deus, qui corda fidelium' })

const ANGELE = 'Angele Dei, qui custos es mei, me tibi commissum pietate superna hodie illumina, custodi, rege et guberna. Amen.'
const MISEREATUR = doPrayer('Misereatur')
add('求恩经', {
  title: 'Preces (Prima)',
  when: '吾主今日赐保我等',
  la: [
    MISEREATUR,
    'Dignare, Domine, die isto sine peccato nos custodire.',
    'Miserere nostri, Domine, miserere nostri.',
    'Fiat misericordia tua, Domine, super nos, quemadmodum speravimus in te.',
    'Domine, exaudi orationem meam. Et clamor meus ad te veniat.',
    `${doPrayer('oratio_Domine')} Per Christum Dominum nostrum. Amen.`,
    `${doPrayer('dirigere')} Amen.`,
    '',
    ANGELE,
    '',
    `${oneLine(plain(PRAYERS['benedictio Prima2'].replace(/^Benedictio\.\s*/, '').replace(/\+/g, '')))} Amen.`,
  ],
  note: '早课《求恩经》由“一时经”（Prima）的结束经文与通行短祷拼成；中文的“天主圣母、我等主保……”与“真福主保圣人”两条无对应拉丁，第六、七条中文有增补。',
  src: 'Breviarium Romanum, Prima（Misereatur; Dignare; Fiat misericordia; Domine Deus omnipotens; Dirigere et sanctificare; Benedictio）；Angele Dei',
})
const TE_LUCIS = plain(core['Latin/Psalterium/Special/Minor Special.txt'].sections['Hymnus Completorium'].replace(/^v\.\s*/, '').replace(/\n_\n/g, '\n\n').replace(/\*\s*/g, '').replace(/\n\n$/, '')).trim()
add('求恩经', {
  title: 'Preces (Completorium)',
  when: '昼光未尽',
  la: [
    MISEREATUR,
    TE_LUCIS,
    'Salva nos, Domine, vigilantes, custodi nos dormientes; ut vigilemus cum Christo, et requiescamus in pace.',
    'Custodi nos, Domine, ut pupillam oculi; sub umbra alarum tuarum protege nos.',
    'Dignare, Domine, nocte ista sine peccato nos custodire.',
    'Miserere nostri, Domine, miserere nostri.',
    `${doPrayer('Oratio Visita_')} Per Christum Dominum nostrum. Amen.`,
    '',
    ANGELE.replace(' hodie', ''),
    '',
    `${oneLine(plain(PRAYERS['Benedictio Completorium2'].replace(/^Benedictio\.\s*/, '').replace(/\+/g, '')))} Amen.`,
  ],
  note: '晚课《求恩经》由“睡前经”（Completorium）的经文与通行短祷拼成；中文多有增补，第六条后半、“仁慈圣母玛利亚”与“天主忠臣、我之主保”三处无对应拉丁。',
  src: 'Breviarium Romanum, Completorium（Misereatur; Te lucis ante terminum; Salva nos; Custodi nos; Visita quaesumus; Benedictio）；Angele Dei',
})
add('向圣母无原罪始胎诵', { title: 'O Maria sine labe concepta', la: ['O Maria, sine labe originali concepta, ora pro nobis, qui ad te confugimus.'], note: '中文末句“右经当念三遍”是礼规，拉丁无。', src: 'Raccolta' })
add('求圣若瑟垂佑诵', {
  title: 'Ad te, beate Joseph',
  la: ['Ad te, beate Joseph, in tribulatione nostra confugimus, atque, implorato Sponsae tuae sanctissimae auxilio, patrocinium quoque tuum fidenter exposcimus. Per eam, quaesumus, quae te cum immaculata Virgine Dei Genitrice conjunxit, caritatem, perque paternum, quo Puerum Jesum amplexus es, amorem, supplices deprecamur, ut ad hereditatem, quam Jesus Christus acquisivit Sanguine suo, benignus respicias, ac necessitatibus nostris tua virtute et ope succurras.\nTuere, o Custos providentissime divinae Familiae, Jesu Christi electam sobolem; prohibe a nobis, amantissime Pater, omnem errorum ac corruptelarum luem; propitius nobis, sospitator noster fortissime, in hoc cum potestate tenebrarum certamine e caelo adesto; et sicut olim Puerum Jesum e summo eripuisti vitae discrimine, ita nunc Ecclesiam sanctam Dei ab hostilibus insidiis atque ab omni adversitate defende; nosque singulos perpetuo tege patrocinio, ut ad tui exemplar et ope tua suffulti, sancte vivere, pie emori, sempiternamque in caelis beatitudinem assequi possimus. Amen.'],
  note: '中文为早期译本，文字略有出入。',
  src: 'Leo XIII, Ad te, beate Joseph（1889，Raccolta）',
})

// ---- 圣咏 ----
add('达味圣王痛悔经第四端', { title: 'Psalmus 50 (Miserere)', la: [psalmLines(50).join('\n')], note: '拉丁为通行本（Clementina）圣咏 50:3–21。', src: 'Divinum Officium, Psalm 50（Vulgata）' })
add('达味圣王痛悔经第六端', { title: 'Psalmus 129 (De profundis)', la: [`${psalmLines(129).join('\n')}\n${GLORIA}`], note: '拉丁为通行本（Clementina）圣咏 129，末附圣三光荣颂。', src: 'Divinum Officium, Psalm 129（Vulgata）' })

// ---- 为诸已亡祝文（Libera me 与结束经文） ----
add('为诸已亡祝文', {
  title: 'Libera me, Domine',
  la: [
    `Libera me, Domine, de morte aeterna, in die illa tremenda:\nQuando caeli movendi sunt et terra:\nDum veneris judicare saeculum per ignem.\nTremens factus sum ego, et timeo, dum discussio venerit, atque ventura ira.\nQuando caeli movendi sunt et terra.\nDies illa, dies irae, calamitatis et miseriae, dies magna et amara valde.\nDum veneris judicare saeculum per ignem.\nRequiem aeternam dona eis, Domine: et lux perpetua luceat eis.\nLibera me, Domine, de morte aeterna, in die illa tremenda:\nQuando caeli movendi sunt et terra:\nDum veneris judicare saeculum per ignem.\nKyrie, eleison. Christe, eleison. Kyrie, eleison.\n${PATER.slice(0, PATER.indexOf('et ne nos inducas')).trim().replace(/:$/, '.')}`,
    'V. Et ne nos inducas in tentationem.', 'R. Sed libera nos a malo.',
    'V. A porta inferi.', 'R. Erue, Domine, animas eorum.',
    'V. Requiescant in pace.', 'R. Amen.',
    'V. Domine, exaudi orationem meam.', 'R. Et clamor meus ad te veniat.',
    'Oremus. Fidelium Deus omnium Conditor et Redemptor, animabus famulorum famularumque tuarum remissionem cunctorum tribue peccatorum: ut indulgentiam, quam semper optaverunt, piis supplicationibus consequantur. Qui vivis et regnas in saecula saeculorum. Amen.',
    'V. Requiem aeternam dona eis, Domine.', 'R. Et lux perpetua luceat eis.',
    'V. Requiescant in pace.', 'R. Amen.',
  ],
  note: '《Libera me》及其后的启应，取自追思已亡日课。',
  src: 'Breviarium Romanum, Officium Defunctorum（Libera me, Domine）',
})

// ---- 祷文（整块对照） ----
const KYRIE = ['Kyrie, eleison.', 'Christe, eleison.', 'Kyrie, eleison.', 'Christe, audi nos.', 'Christe, exaudi nos.']
const AGNUS = (r1, r2, r3) => [`Agnus Dei, qui tollis peccata mundi, ${r1}.`, `Agnus Dei, qui tollis peccata mundi, ${r2}.`, `Agnus Dei, qui tollis peccata mundi, ${r3}.`]
const TRINITY = ['Pater de caelis, Deus, miserere nobis.', 'Fili, Redemptor mundi, Deus, miserere nobis.', 'Spiritus Sancte, Deus, miserere nobis.', 'Sancta Trinitas, unus Deus, miserere nobis.']
const orp = names => names.map(n => `${n}, ora pro nobis.`)

const LORETO_HEAD = ['Sancta Maria', 'Sancta Dei Genetrix', 'Sancta Virgo virginum', 'Mater Christi']
const LORETO_MID = ['Mater divinae gratiae', 'Mater purissima', 'Mater castissima', 'Mater inviolata', 'Mater intemerata', 'Mater amabilis', 'Mater admirabilis', 'Mater boni consilii', 'Mater Creatoris', 'Mater Salvatoris', 'Virgo prudentissima', 'Virgo veneranda', 'Virgo praedicanda', 'Virgo potens', 'Virgo clemens', 'Virgo fidelis', 'Speculum justitiae', 'Sedes sapientiae', 'Causa nostrae laetitiae', 'Vas spirituale', 'Vas honorabile', 'Vas insigne devotionis', 'Rosa mystica', 'Turris Davidica', 'Turris eburnea', 'Domus aurea', 'Foederis arca', 'Janua caeli', 'Stella matutina', 'Salus infirmorum', 'Refugium peccatorum']
const LORETO_QUEEN = ['Consolatrix afflictorum', 'Auxilium Christianorum', 'Regina Angelorum', 'Regina Patriarcharum', 'Regina Prophetarum', 'Regina Apostolorum', 'Regina Martyrum', 'Regina Confessorum', 'Regina Virginum', 'Regina Sanctorum omnium', 'Regina sine labe originali concepta', 'Regina in caelum assumpta', 'Regina sacratissimi Rosarii']
const LORETO_END = [...AGNUS('parce nobis, Domine', 'exaudi nos, Domine', 'miserere nobis'), 'V. Angelus Domini nuntiavit Mariae.', 'R. Et concepit de Spiritu Sancto.', ANGELUS_ORATION, 'R. Amen.', 'V. Divinum auxilium maneat semper nobiscum. R. Amen.']
/** modern：含 2020 年增补；assumed：含 1950 年后的 Regina in caelum assumpta（1917 年前后的旧本没有） */
function loretoLines(modern) {
  const head = [...LORETO_HEAD, ...(modern ? ['Mater Ecclesiae', 'Mater misericordiae'] : []), 'Mater divinae gratiae', ...(modern ? ['Mater spei'] : [])]
  const mid = LORETO_MID.slice(1, LORETO_MID.indexOf('Refugium peccatorum') + 1)
  const queens = [...(modern ? ['Solacium migrantium'] : []), ...LORETO_QUEEN.filter(x => modern || x !== 'Regina in caelum assumpta'), ...(modern ? ['Regina familiarum'] : []), 'Regina pacis']
  return [...KYRIE, ...TRINITY, ...orp([...head, ...mid, ...queens]), ...LORETO_END]
}
add('圣母德叙祷文', { title: 'Litaniae Lauretanae', when: '教会之母', mode: 'block', la: loretoLines(true), src: 'Litaniae Lauretanae（现行本，含 2020 年增补：Mater Ecclesiae、Mater misericordiae、Mater spei、Solacium migrantium、Regina familiarum）' })
add('圣母德叙祷文', { title: 'Litaniae Lauretanae', mode: 'block', la: loretoLines(false), note: '中文此本无“教会之母”等后增的几条，拉丁照同一本排列。', src: 'Litaniae Lauretanae（1917 年以来通行本，至 Regina pacis）' })

const HOLY_NAME_1 = ['Jesu, Fili Dei vivi', 'Jesu, splendor Patris', 'Jesu, candor lucis aeternae', 'Jesu, rex gloriae', 'Jesu, sol justitiae', 'Jesu, Fili Mariae Virginis', 'Jesu amabilis', 'Jesu admirabilis', 'Jesu, Deus fortis', 'Jesu, pater futuri saeculi', 'Jesu, magni consilii Angele', 'Jesu potentissime', 'Jesu patientissime', 'Jesu obedientissime', 'Jesu, mitis et humilis corde', 'Jesu, amator castitatis', 'Jesu, amator noster', 'Jesu, Deus pacis', 'Jesu, auctor vitae', 'Jesu, exemplar virtutum', 'Jesu, zelator animarum', 'Jesu, Deus noster', 'Jesu, refugium nostrum', 'Jesu, pater pauperum', 'Jesu, thesaurus fidelium', 'Jesu, bone Pastor', 'Jesu, lux vera', 'Jesu, sapientia aeterna', 'Jesu, bonitas infinita', 'Jesu, via et vita nostra', 'Jesu, gaudium Angelorum', 'Jesu, rex Patriarcharum', 'Jesu, magister Apostolorum', 'Jesu, doctor Evangelistarum', 'Jesu, fortitudo Martyrum', 'Jesu, lumen Confessorum', 'Jesu, puritas Virginum', 'Jesu, corona Sanctorum omnium']
const HOLY_NAME_3 = ['Ab omni malo', 'Ab omni peccato', 'Ab ira tua', 'A laqueis diaboli', 'A spiritu fornicationis', 'A morte perpetua', 'A neglectu inspirationum tuarum', 'Per mysterium sanctae Incarnationis tuae', 'Per nativitatem tuam', 'Per infantiam tuam', 'Per divinissimam vitam tuam', 'Per labores tuos', 'Per agoniam et passionem tuam', 'Per crucem et derelictionem tuam', 'Per languores tuos', 'Per mortem et sepulturam tuam', 'Per resurrectionem tuam', 'Per ascensionem tuam', 'Per sanctissimae Eucharistiae institutionem tuam', 'Per gaudia tua', 'Per gloriam tuam']
add('耶稣圣名祷文', {
  title: 'Litaniae de Sanctissimo Nomine Jesu',
  mode: 'block',
  la: [
    ...KYRIE, ...TRINITY,
    ...HOLY_NAME_1.map(x => `${x}, miserere nobis.`),
    'Propitius esto, parce nobis, Jesu.', 'Propitius esto, exaudi nos, Jesu.',
    ...HOLY_NAME_3.map(x => `${x}, libera nos, Jesu.`),
    ...AGNUS('parce nobis, Jesu', 'exaudi nos, Jesu', 'miserere nobis, Jesu'),
    'Jesu, audi nos. Jesu, exaudi nos.',
    'Oremus. Domine Jesu Christe, qui dixisti: Petite, et accipietis; quaerite, et invenietis; pulsate, et aperietur vobis: quaesumus, da nobis petentibus divinissimi tui amoris affectum, ut te toto corde, ore et opere diligamus, et a tua numquam laude cessemus.\nSancti nominis tui, Domine, timorem pariter et amorem fac nos habere perpetuum: quia numquam tua gubernatione destituis, quos in soliditate tuae dilectionis instituis. Qui vivis et regnas in saecula saeculorum. Amen.',
  ],
  src: 'Litaniae de Sanctissimo Nomine Jesu（1886 年 Leo XIII 批准，Rituale Romanum 附录）',
})

const SACRED_HEART = ['Cor Jesu, Filii Patris aeterni', 'Cor Jesu, in sinu Virginis Matris a Spiritu Sancto formatum', 'Cor Jesu, Verbo Dei substantialiter unitum', 'Cor Jesu, majestatis infinitae', 'Cor Jesu, templum Dei sanctum', 'Cor Jesu, tabernaculum Altissimi', 'Cor Jesu, domus Dei et porta caeli', 'Cor Jesu, fornax ardens caritatis', 'Cor Jesu, justitiae et amoris receptaculum', 'Cor Jesu, bonitate et amore plenum', 'Cor Jesu, virtutum omnium abyssus', 'Cor Jesu, omni laude dignissimum', 'Cor Jesu, rex et centrum omnium cordium', 'Cor Jesu, in quo sunt omnes thesauri sapientiae et scientiae', 'Cor Jesu, in quo habitat omnis plenitudo divinitatis', 'Cor Jesu, in quo Pater sibi bene complacuit', 'Cor Jesu, de cujus plenitudine omnes nos accepimus', 'Cor Jesu, desiderium collium aeternorum', 'Cor Jesu, patiens et multae misericordiae', 'Cor Jesu, dives in omnes qui invocant te', 'Cor Jesu, fons vitae et sanctitatis', 'Cor Jesu, propitiatio pro peccatis nostris', 'Cor Jesu, saturatum opprobriis', 'Cor Jesu, attritum propter scelera nostra', 'Cor Jesu, usque ad mortem obediens factum', 'Cor Jesu, lancea perforatum', 'Cor Jesu, fons totius consolationis', 'Cor Jesu, vita et resurrectio nostra', 'Cor Jesu, pax et reconciliatio nostra', 'Cor Jesu, victima peccatorum', 'Cor Jesu, salus in te sperantium', 'Cor Jesu, spes in te morientium', 'Cor Jesu, deliciae Sanctorum omnium']
add('耶稣圣心祷文', {
  title: 'Litaniae Sacratissimi Cordis Jesu',
  mode: 'block',
  la: [
    ...KYRIE, ...TRINITY,
    ...SACRED_HEART.map(x => `${x}, miserere nobis.`),
    ...AGNUS('parce nobis, Domine', 'exaudi nos, Domine', 'miserere nobis'),
    'V. Jesu, mitis et humilis Corde. R. Fac cor nostrum secundum Cor tuum.',
    'Oremus. Omnipotens sempiterne Deus, respice in Cor dilectissimi Filii tui, et in laudes et satisfactiones, quas in nomine peccatorum tibi persolvit, iisque misericordiam tuam petentibus, tu veniam concede placatus, in nomine ejusdem Filii tui Jesu Christi: Qui tecum vivit et regnat in unitate Spiritus Sancti, Deus, per omnia saecula saeculorum. Amen.',
  ],
  src: 'Litaniae Sacratissimi Cordis Jesu（1899 年 Leo XIII 批准）',
})

const JOSEPH = ['Sancte Joseph', 'Proles David inclita', 'Lumen Patriarcharum', 'Dei Genitricis Sponse', 'Custos pudice Virginis', 'Filii Dei nutricie', 'Christi defensor sedule', 'Almae Familiae praeses', 'Joseph justissime', 'Joseph castissime', 'Joseph prudentissime', 'Joseph fortissime', 'Joseph obedientissime', 'Joseph fidelissime', 'Speculum patientiae', 'Amator paupertatis', 'Exemplar opificum', 'Domesticae vitae decus', 'Custos virginum', 'Familiarum columen', 'Solatium miserorum', 'Spes aegrotantium', 'Patrone morientium', 'Terror daemonum', 'Protector Sanctae Ecclesiae']
add('大圣若瑟祷文', {
  title: 'Litaniae de Sancto Joseph',
  mode: 'block',
  la: [
    ...KYRIE, ...TRINITY, 'Sancta Maria, ora pro nobis.',
    ...orp(JOSEPH),
    ...AGNUS('parce nobis, Domine', 'exaudi nos, Domine', 'miserere nobis'),
    'V. Constituit eum dominum domus suae. R. Et principem omnis possessionis suae.',
    'Oremus. Deus, qui ineffabili providentia beatum Joseph sanctissimae Genitricis tuae sponsum eligere dignatus es: praesta, quaesumus; ut quem protectorem veneramur in terris, intercessorem habere mereamur in caelis. Qui vivis et regnas in saecula saeculorum. Amen.',
  ],
  src: 'Litaniae de Sancto Joseph（1909 年 Pius X 批准）',
})

// 圣人列品祷文：《日课》通行的诸圣祷文（Litania），取 DO 的 Preces: Litania 自 Kyrie 至结尾 Kyrie
const litania = core['Latin/Psalterium/Special/Preces.txt'].sections.Litania
const litaniaText = litania.split('$Pater noster Et')[0].replace(/^#[^\n]*\n/, '').replace(/^v\.\s*/, '')
const litaniaLines = litaniaText.split('\n').map(l => plain(l.replace(/\t/g, ' ').trim()).replace(/^_$/, '')).filter((l, i, a) => !(l === '' && (a[i - 1] === '' || i === 0)))
while (litaniaLines.at(-1) === '') litaniaLines.pop()
add('圣人列品祷文', { title: 'Litaniae Sanctorum', mode: 'block', la: litaniaLines, note: '拉丁为《日课》所附诸圣祷文（至结束的 Kyrie）；中文较长的本子在其后还有启应与祝文，此处只对到祷文本身。', src: 'Divinum Officium, Preces: Litania' })

// ---- 玫瑰经各端名目（标题对照，默想、献、求为中文自撰不对） ----
const MYSTERIES = [
  ['Mysterium gaudii I: Annuntiatio Angeli ad Mariam Virginem', 'Mysterium gaudii II: Visitatio Mariae ad Elisabeth', 'Mysterium gaudii III: Nativitas Domini', 'Mysterium gaudii IV: Praesentatio Jesu in Templo', 'Mysterium gaudii V: Inventio Jesu in Templo'],
  ['Mysterium lucis I: Baptismus Jesu in Jordane', 'Mysterium lucis II: Autorevelatio Jesu apud nuptias Canae', 'Mysterium lucis III: Regni Dei annuntiatio cum invitatione ad conversionem', 'Mysterium lucis IV: Transfiguratio Jesu', 'Mysterium lucis V: Eucharistiae institutio'],
  ['Mysterium doloris I: Agonia Jesu in horto', 'Mysterium doloris II: Flagellatio Jesu', 'Mysterium doloris III: Coronatio Jesu spinis', 'Mysterium doloris IV: Bajulatio Crucis', 'Mysterium doloris V: Crucifixio et mors Jesu'],
  ['Mysterium gloriae I: Resurrectio Domini', 'Mysterium gloriae II: Ascensio Domini', 'Mysterium gloriae III: Descensus Spiritus Sancti', 'Mysterium gloriae IV: Assumptio Beatae Mariae Virginis', 'Mysterium gloriae V: Coronatio Beatae Mariae Virginis in caelis'],
]
const headings = {}
yaojing.rosary.forEach((group, g) => {
  const heads = group.items.filter(it => it.k === 'h2').map(it => it.runs.map(r => r[1]).join('').replace(/\s/g, '')).filter(t => /^(欢喜|光明|痛苦|荣福)[一二三四五]端/.test(t))
  heads.forEach((t, n) => { headings[t] = MYSTERIES[g][n] })
})
for (const [zh, la] of Object.entries(headings))
  add(zh, { title: la, la: [], note: '各端名目的拉丁（Mysteria Rosarii）；其后的默想、献、求是中文自撰，无对应拉丁。' })

// ---- 周年瞻礼经各篇的“祝文”：旧礼当日的 Oratio（集祷经）。只收中文与拉丁逐句核过、对得上的 ----
const CONCL = {
  'Per Dominum': 'Per Dominum nostrum Jesum Christum, Filium tuum, qui tecum vivit et regnat in unitate Spiritus Sancti, Deus, per omnia saecula saeculorum. Amen.',
  'Per Dominum eiusdem': 'Per Dominum nostrum Jesum Christum, Filium tuum, qui tecum vivit et regnat in unitate ejusdem Spiritus Sancti, Deus, per omnia saecula saeculorum. Amen.',
  'Per eundem': 'Per eumdem Dominum nostrum Jesum Christum, Filium tuum, qui tecum vivit et regnat in unitate Spiritus Sancti, Deus, per omnia saecula saeculorum. Amen.',
  'Per eumdem': 'Per eumdem Dominum nostrum Jesum Christum, Filium tuum, qui tecum vivit et regnat in unitate Spiritus Sancti, Deus, per omnia saecula saeculorum. Amen.',
  'Qui vivis': 'Qui vivis et regnas cum Deo Patre, in unitate Spiritus Sancti, Deus, per omnia saecula saeculorum. Amen.',
  'Qui tecum': 'Qui tecum vivit et regnat in unitate Spiritus Sancti, Deus, per omnia saecula saeculorum. Amen.',
}
function missaOratio(key) {
  const text = doOratio(key)
  if (text.includes('<<'))
    throw new Error(`DO oratio ${key}: ${text}`)
  return text.split('\n').map(l => l.trim()).filter(Boolean).map((l) => {
    const m = /^\$(.+)$/.exec(l)
    if (!m)
      return l
    if (!CONCL[m[1]])
      throw new Error(`unknown conclusion macro ${l} in ${key}`)
    return CONCL[m[1]]
  }).join(' ').replace(/coel/g, 'cael').replace(/Coel/g, 'Cael')
}
const MARY_MEDIATRIX = 'Domine Jesu Christe, noster apud Patrem mediator, qui beatissimam Virginem, Matrem tuam, matrem quoque nostram et apud te mediatricem constituere dignatus es: concede propitius; ut, quisquis ad te beneficia petiturus accesserit, cuncta se per eam impetrasse laetetur: Qui vivis et regnas cum eodem Deo Patre.'
const GOOD_FRIDAY = 'Deus, a quo et Judas reatus sui poenam, et confessionis suae latro praemium sumpsit, concede nobis tuae propitiationis effectum: ut, sicut in passione sua Jesus Christus, Dominus noster, diversa utrisque intulit stipendia meritorum; ita nobis, ablato vetustatis errore, resurrectionis suae gratiam largiatur: Qui tecum vivit et regnat in unitate Spiritus Sancti, Deus, per omnia saecula saeculorum. Amen.'
/** 祝文标题 → DO 弥撒文件（或 { text, src, note }）。note 写中文与拉丁不尽相合处 */
const ORATIO = {
  立耶稣圣名祝文: 'Sancti/01-01',
  恭敬耶稣圣名祝文: 'Tempora/Nat2-0',
  三王来朝祝文: 'Sancti/01-06',
  圣母献耶稣于主堂祝文: 'Sancti/02-02',
  露德圣母祝文: 'Sancti/02-11',
  圣灰礼仪祝文: 'Tempora/Quadp3-3',
  圣玛弟亚宗徒祝文: 'Sancti/02-24',
  圣斐理伯雅各伯二位宗徒祝文: 'Sancti/05-01',
  圣伯多禄保禄二位宗徒祝文: 'Sancti/06-29',
  圣雅各伯宗徒祝文: 'Sancti/07-25',
  圣巴尔多禄茂宗徒祝文: 'Sancti/08-24',
  圣史玛窦宗徒祝文: 'Sancti/09-21',
  圣西满达陡二位宗徒祝文: 'Sancti/10-28',
  圣安德肋宗徒祝文: 'Sancti/11-30',
  圣多默宗徒祝文: 'Sancti/12-21',
  圣史若望宗徒祝文: 'Sancti/12-27',
  圣母领报祝文: 'Sancti/03-25',
  圣枝礼仪祝文: 'Tempora/Quad6-0',
  耶稣受难祝文: { text: GOOD_FRIDAY, src: 'Missale Romanum, Feria VI in Parasceve（第二祝文 Deus, a quo et Judas；DO Tempora/Quad6-5）' },
  耶稣复活本瞻礼祝文: 'Tempora/Pasc0-0',
  圣史玛尔谷祝文: 'Sancti/04-25',
  寻获十字圣架祝文: 'Sancti/05-03',
  圣母进教之佑祝文: 'Sancti/05-24pl',
  耶稣升天祝文: 'Tempora/Pasc5-4',
  圣母诸宠中保祝文: { text: MARY_MEDIATRIX, src: 'Missale Romanum 1962, Proprium Sanctorum pro aliquibus locis（诸宠中保圣母弥撒集祷经；本机 DO 数据无，据通行本手录）' },
  圣神降临祝文: 'Tempora/Pasc7-0',
  天主圣三祝文: 'Tempora/Pent01-0',
  耶稣圣体祝文: { key: 'Tempora/Pent01-4', note: '中文后半句（“脱免今世愁苦，而享永远欢乐”）是意译，与拉丁“redemptionis tuae fructum in nobis jugiter sentiamus”相去较远。' },
  圣若翰保弟斯大祝文: 'Sancti/06-24',
  耶稣宝血祝文: 'Sancti/07-01',
  圣味增爵祝文: 'Sancti/07-19',
  圣妇亚纳祝文: 'Sancti/07-26',
  圣母雪地殿祝文: { key: 'Commune/C11', note: '拉丁为圣母通用（Commune B.M.V.）的集祷经。' },
  耶稣显圣容祝文: { key: 'Tempora/Quad2-0', note: '中文取的是四旬期第二主日（福音亦为显圣容）的集祷经，不是 8 月 6 日显圣容节本身的集祷经（Deus, qui fidei sacramenta）。' },
  圣老楞佐祝文: 'Sancti/08-10',
  圣母升天祝文: { key: 'Sancti/08-15t', note: '拉丁为 1950 年前的旧集祷经（Famulorum tuorum）；1950 年后改为 Omnipotens sempiterne Deus, qui Immaculatam Virginem。' },
  圣若亚敬祝文: 'Sancti/08-16',
  圣母圣诞祝文: 'Sancti/09-08',
  赞颂圣母圣名祝文: 'Sancti/09-12',
  光荣十字圣架祝文: 'Sancti/09-14',
  圣女婴孩耶稣德肋撒祝文: 'Sancti/10-03',
  圣五伤方济各祝文: 'Sancti/10-04',
  圣母玫瑰祝文: 'Sancti/10-07',
  圣母为天主之母祝文: 'Sancti/10-11',
  圣史路加祝文: 'Sancti/10-18',
  耶稣君王祝文: 'Sancti/10-DU',
  诸圣瞻礼祝文: 'Sancti/11-01',
  献圣母于主堂祝文: 'Sancti/11-21',
  耶稣圣诞子时祝文: 'Sancti/12-25m1',
  耶稣圣诞昧爽祝文: 'Sancti/12-25m2',
  耶稣圣诞天明祝文: 'Sancti/12-25m3',
  圣斯德望祝文: 'Sancti/12-26',
  诸圣婴孩致命祝文: 'Sancti/12-28',
}
{
  const annualDir = path.join(SITE, 'public/data/officium-sinicum/annual')
  const index = JSON.parse(fs.readFileSync(path.join(annualDir, 'index.json'), 'utf8'))
  const zhOf = it => (it.hans ?? it.runs).map(r => r[1]).join('').replace(/\s+/g, ' ').trim()
  const found = new Map()
  for (const sec of index.sections) {
    const { items } = JSON.parse(fs.readFileSync(path.join(annualDir, `${sec.n}.json`), 'utf8'))
    items.forEach((it, i) => {
      if (it.k !== 'h2' && it.k !== 'h1')
        return
      const title = (it.hans ?? it.runs).filter(r => r[0] !== 'r').map(r => r[1]).join('').replace(/\s/g, '')
      if (!ORATIO[title])
        return
      let end = i + 1
      while (end < items.length && items[end].k !== 'h2' && items[end].k !== 'h1')
        end++
      const ps = items.slice(i + 1, end).filter(x => x.k === 'p').map(zhOf)
      // 正文那段：第一个不是“当务之求/宜行之德”等小字说明与校记的长段
      const at = ps.findIndex(t => t.length >= 30 && !/^(当务之求|当之求务|宜行之德|圣伯多禄：|圣保禄：|向圣母始胎诵|教皇|每次|原书|“|（)/.test(t))
      if (at < 0)
        throw new Error(`${title}: no oratio paragraph`)
      const key = `${title}#${ps.length}#${at}#${ps[at].slice(0, 14)}`
      if (!found.has(key))
        found.set(key, { title, count: ps.length, at, when: ps[at].slice(0, 14) })
    })
  }
  const missing = Object.keys(ORATIO).filter(t => ![...found.values()].some(f => f.title === t))
  if (missing.length)
    throw new Error(`祝文标题在数据里找不到：${missing.join('、')}`)
  for (const f of found.values()) {
    const spec = ORATIO[f.title]
    const o = typeof spec === 'string' ? { key: spec } : spec
    const text = o.text ?? missaOratio(o.key)
    const la = Array.from({ length: f.count }, () => '')
    la[f.at] = text
    add(f.title, { title: 'Oratio', when: f.when, la, ...(o.note ? { note: o.note } : {}), src: o.src ?? `Divinum Officium, missa/Latin/${o.key}（旧礼弥撒集祷经，按 1570/1910/Divino Afflatu 取）` })
  }
}

// ---- 苦路里的短句（按中文句子匹配） ----
const lines = [
  ['】在天我等父者、', `V. ${PATER.slice(0, PATER_HALF).trim()}`],
  ['】我等望尔今日与我', `R. ${PATER.slice(PATER_HALF).trim()}`],
  ['】万福玛利亚、满被圣宠者', `V. ${AVE.slice(0, AVE_HALF).trim()}`],
  ['】天主圣母玛利亚。为我等罪人', `R. ${AVE.slice(AVE_HALF).trim()}`],
  ['我等钦崇尔、赞美尔', 'Adoramus te, Christe, et benedicimus tibi.'],
  ['尔因此圣架救赎普世', 'Quia per sanctam crucem tuam redemisti mundum.'],
]

const out = {
  source: '拉丁：Divinum Officium（officium-data 1960）与教会通行文本；见各条 src。',
  prayers,
  lines,
}
const target = path.join(SITE, 'public/data/officium-sinicum/latin.json')
fs.writeFileSync(target, `${JSON.stringify(out, null, 1)}\n`)
console.log(`wrote ${target}: ${Object.keys(prayers).length} titles, ${Object.values(prayers).flat().length} entries, ${lines.length} lines`)
