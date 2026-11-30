// 罗马大日课固定小句与祝福词的中文（2026-11-29 新译，待定稿）。
// 两个组件共用这一份：① 1962 罗马大日课（scripts/officium1962/psalms-zh-build.mjs 并入 psalms-zh.json）；
// ② 圣人录里的第一时辰经（scripts/generate-prima1962-data.mjs、components/martyrology/MartyrologyPrima1962.vue）。
// 以后改译文只改这里，再重跑上述两个脚本。
//
// 取材与译法：
//  - 时辰礼仪（万有真原／香港本）现有译文：天主经、Misereátur、Noctem quiétam、Dóminus nos benedícat、Grátiam tuam、
//    Regína cæli 祷词等，沿用或按 1962 拉丁改写（来源见各条注释）。
//  - 《感恩祭典》（弥撒常规）：Jube domne、Confíteor 的措辞与人名译法（若翰、伯多禄、保禄）、Misereátur。
//  - 其余（Matins 各祝福词、Absolutio、旧式 Confiteor、Indulgéntiam、Benedícat et custódiat、亚大纳削信经、
//    圣母终祷对经的 ℣℟ 与集祷经中时辰礼仪没有的几首）为据拉丁新译，术语与时辰礼仪保持一致
//    （Dóminus＝上主，Deus＝天主，persóna＝位格，Trínitas＝圣三）。
// 条目格式：[拉丁整行, 中文, 注释?]；键只看字母（去重音、i/j u/v 不分、忽略 ℣℟ 与标点），见 psalmKey.mjs 的 fixedLineKey。
// 有注释的条目进「注N」显示机制（与颂歌相同），无注释的条目按固定句显示。

import { antiphonTranslationByLatin } from './antiphonsZh.mjs'
import { fixedLineKey } from './psalmKey.mjs'
/** 第一时辰经的圣咏对经（含圣诞、将临、四旬等专用对经）：拉丁行前加 Ant.，与 1962 数据里的对经行同键 */
export const PRIMA_ANTIPHONS_ZH = Object.entries(antiphonTranslationByLatin)
  .filter(([latin]) => Number.isNaN(Number(latin)))
  .map(([latin, zh]) => [`Ant. ${latin}`, zh])

/** 各祝福词与应答：Jube、Absolutio、Benedictio、Tu autem、Laus tibi、Divínum auxílium 等 */
export const BLESSINGS_ZH = [
  // —— 读经前请求降福
  ['℣. Jube, Dómine, benedícere.', '上主，求你降福。'],
  ['℣. Jube, domne, benedícere.', '请神父祝福。'], // 同《感恩祭典》福音前「请神父祝福」
  ['℣. Tu autem, Dómine, miserére nobis.', '上主，求你垂怜我们。'],
  ['Laus tibi, Dómine, Rex ætérnæ glóriæ.', '上主，永恒光荣的君王，赞美归于你。'], // 时辰礼仪、第一时辰经原译
  // —— 夜课 Absolutio（每夜的第一道）
  ['Absolutio. Exáudi, Dómine Jesu Christe, preces servórum tuórum, et miserére nobis: Qui cum Patre et Spíritu Sancto vivis et regnas in sǽcula sæculórum.',
    '主耶稣基督，求你俯听你仆人们的祈祷，怜悯我们；你和圣父及圣神永生永王，世世无穷。'],
  ['Absolutio. Ipsíus píetas et misericórdia nos ádjuvet, qui cum Patre et Spíritu Sancto vivit et regnat in sǽcula sæculórum.',
    '愿他的慈爱与怜悯佑助我们；他和圣父及圣神永生永王，世世无穷。'],
  ['Absolutio. A vínculis peccatórum nostrórum absólvat nos omnípotens et miséricors Dóminus.',
    '愿全能而仁慈的上主，解脱我们罪恶的束缚。'],
  ['Absolutio. Précibus et méritis beátæ Maríæ semper Vírginis et ómnium Sanctórum, perdúcat nos Dóminus ad regna cælórum.',
    '愿上主藉终身童贞荣福玛利亚和诸圣的祈祷与功绩，引领我们进入天国。'],
  // —— 夜课第一夜班
  ['Benedictio. Benedictióne perpétua benedícat nos Pater ætérnus.', '愿永恒的圣父，以永不止息的祝福降福我们。'],
  ['Benedictio. Unigénitus Dei Fílius nos benedícere et adjuváre dignétur.', '愿天主的独生子，俯允降福我们，并助佑我们。'],
  ['Benedictio. Ad gáudia paradísi perdúcat nos misericórdia Christi.', '愿基督的慈悲，引领我们进入天堂的喜乐。'],
  ['Benedictio. Spíritus Sancti grátia illúminet sensus et corda nostra.', '愿圣神的恩宠，光照我们的心思和心灵。'],
  ['Benedictio. In unitáte Sancti Spíritus, benedícat nos Pater et Fílius.', '愿圣父和圣子，在圣神的一体内降福我们。'],
  // —— 第二夜班
  ['Benedictio. Deus Pater omnípotens sit nobis propítius et clemens.', '愿全能的天主圣父，向我们慈悲宽仁。'],
  ['Benedictio. Christus perpétuæ det nobis gáudia vitæ.', '愿基督赐给我们永生的喜乐。'],
  ['Benedictio. Ignem sui amóris accéndat Deus in córdibus nostris.', '愿天主在我们心中，点燃他爱的火焰。'],
  ['Benedictio. A cunctis vítiis et peccátis absólvat nos virtus sanctæ Trinitátis.', '愿圣三的大能，使我们脱离一切恶习和罪过。'],
  // —— 第三夜班
  ['Benedictio. Ille nos benedícat, qui sine fine vivit et regnat.', '愿那位永生永王的天主降福我们。'],
  ['Benedictio. Divínum auxílium máneat semper nobíscum.', '愿天主的助佑常与我们同在。'],
  ['Benedictio. Ad societátem cívium supernórum perdúcat nos Rex Angelórum.', '愿天使之王，引领我们加入天上众圣的团体。'],
  ['Benedictio. Cujus festum cólimus, ipse intercédat pro nobis ad Dóminum.', '愿我们庆祝其庆节的这位圣者，为我们转求上主。'],
  ['Benedictio. Quorum festum cólimus, ipsi intercédant pro nobis ad Dóminum.', '愿我们庆祝其庆节的诸位圣者，为我们转求上主。'],
  ['Benedictio. Cujus festum cólimus, ipsa intercédat pro nobis ad Dóminum.', '愿我们庆祝其庆节的这位圣女，为我们转求上主。'],
  ['Benedictio. Quarum festum cólimus, ipsæ intercédant pro nobis ad Dóminum.', '愿我们庆祝其庆节的诸位圣女，为我们转求上主。'],
  ['Benedictio. Cujus festum cólimus, ipsa Virgo vírginum intercédat pro nobis ad Dóminum.', '愿我们庆祝其庆节的这位贞女中的贞女，为我们转求上主。'],
  ['Benedictio. Cujus festum cólimus, ipse gloriósus Pater noster intercédat pro nobis ad Dóminum.', '愿我们庆祝其庆节的这位光荣的圣父——我们的会父，为我们转求上主。'],
  // —— 福音前（第三夜班）
  ['Benedictio. Evangélica léctio sit nobis salus et protéctio.', '愿福音的诵读，成为我们的救恩和护佑。'],
  ['Benedictio. Per evangélica dicta, deleántur nostra delícta.', '愿藉着福音的话语，涤除我们的罪过。'],
  ['Benedictio. Verba sancti Evangélii dóceat nos Christus Fílius Dei.', '愿天主子基督，以圣福音的话语教导我们。'],
  ['Benedictio. Per Evangélicum verbum regnum mareámur ætérnum.', '愿藉着福音的话语，我们得享永远的天国。'],
  // —— 圣母
  ['Benedictio. Per Vírginem matrem concédat nobis Dóminus salútem et pacem.', '愿上主藉着童贞之母，赐给我们救恩与平安。'],
  ['Benedictio. Nos cum prole pia benedícat Virgo María.', '愿童贞玛利亚与她慈爱的圣子，一同降福我们。'],
  ['Benedictio. Ipsa Virgo Vírginum intercédat pro nobis ad Dóminum.', '愿贞女中的贞女，为我们转求上主。'],
  // —— 小时辰、晚经
  ['Benedictio. Dies et actus nostros in sua pace dispónat Dóminus omnípotens.', '愿全能的上主，以他的平安安排我们的时日和行为。'],
  ['Benedictio. Noctem quiétam et finem perféctum concédat nobis Dóminus omnípotens.', '愿全能的上主使我们圆满地结束这一天，恩赐我们一夜平安。'], // 时辰礼仪
  ['Benedictio. Benedícat et custódiat nos omnípotens et miséricors Dóminus, ✠ Pater, et Fílius, et Spíritus Sanctus.',
    '愿全能而仁慈的上主——圣父、圣子、圣神——降福我们，保护我们。'],
  // —— 夜课、晚经末尾
  ['℣. Divínum auxílium ✠ máneat semper nobíscum.', '愿天主的助佑常与我们同在。'],
  // —— 晨经末尾（Prima 结尾分句，与 psalms-zh-build 的 FIXED 整行「Benedictio. Dóminus nos benedícat…」同一译法）
  ['℣. Adjutórium nostrum ✠ in nómine Dómini.', '上主的圣名，是我们的助佑。'],
  ['℟. Qui fecit cælum et terram.', '他创造了天地。'],
  ['℣. Benedícite.', '请降福我们。'],
  ['℟. Deus.', '愿天主降福我们。'],
]

/** 晨经末尾与会院日课用的单句（第一时辰经组件分句显示，1962 数据里是合成整行，故这里单列） */
export const PRIMA_ENDING_ZH = {
  dominusNos: '愿上主降福我们，保护我们免于一切凶恶，引领我们到达永生。', // 时辰礼仪
  fidelium: '凡诸信者灵魂，赖天主仁慈，息止安所。', // 用户指定译文
}

/** 晚经的认罪：旧式 Confíteor、Misereátur、Indulgéntiam */
export const COMPLINE_ZH = [
  ['Confíteor Deo omnipoténti, beátæ Maríæ semper Vírgini, beáto Michaéli Archángelo, beáto Joánni Baptístæ, sanctis Apóstolis Petro et Paulo, et ómnibus Sanctis, quia peccávi nimis, cogitatióne, verbo et ópere: (percutit sibi pectus) mea culpa, mea culpa, mea máxima culpa. Ídeo precor beátam Maríam semper Vírginem, beátum Michaélem Archángelum, beátum Joánnem Baptístam, sanctos Apóstolos Petrum et Paulum, et omnes Sanctos, oráre pro me ad Dóminum Deum nostrum.',
    '我向全能的天主，向终身童贞荣福玛利亚，向荣福总领天使弥额尔，向荣福圣若翰洗者，向圣宗徒伯多禄和保禄，并向诸位圣人，承认我在思想、言语和行为上犯了许多罪：{（捶胸）}我罪，我罪，我的重罪。为此，我恳求终身童贞荣福玛利亚、荣福总领天使弥额尔、荣福圣若翰洗者、圣宗徒伯多禄和保禄，以及诸位圣人，为我转求上主、我们的天主。'],
  // 与《感恩祭典》忏悔词后的赦罪祷同译
  ['Misereátur nostri omnípotens Deus, et dimíssis peccátis nostris, perdúcat nos ad vitam ætérnam. Amen.',
    '愿全能的天主垂怜我们，赦免我们的罪，使我们得到永生。阿们。'],
  ['Indulgéntiam, ✠ absolutiónem et remissiónem peccatórum nostrórum tríbuat nobis omnípotens et miséricors Dóminus. Amen.',
    '愿全能而仁慈的上主，赐给我们宽恕、赦免，并免除我们的罪过。阿们。'],
]

/** 晚经其余固定部分：Convérte nos、Te lucis 赞美诗、诗篇对经、短答咏与短句（复活期式）、Vísita 祷词、亡者晚经祷词、Triduum 的 Christus factus est、Orémus */
export const COMPLINE_MORE_ZH = [
  ['Orémus.', '请大家祈祷。'],
  ['℣. Convérte nos ✙︎ Deus, salutáris noster.', '我们的救主天主，求你使我们回头；'], // 诗 84:5
  ['℟. Et avérte iram tuam a nobis.', '求你使你的怒气离开我们。'],
  // —— Te lucis ante términum（晚经赞美诗，十二行）
  ['Te lucis ante términum,', '在白昼的光明将尽之前，'],
  ['Rerum Creátor, póscimus,', '万物的创造主，我们向你恳求：'],
  ['Ut pro tua cleméntia', '愿你照你丰厚的仁慈，'],
  ['Sis præsul et custódia.', '作我们的主保与护卫。'],
  ['Procul recédant sómnia,', '愿一切纷乱的梦境远远退去，'],
  ['Et nóctium phantásmata;', '连同黑夜的虚幻魔影；'],
  ['Hostémque nostrum cómprime,', '求你制伏我们的仇敌，'],
  ['Ne polluántur córpora.', '免使我们的肉身遭受玷污。'],
  ['Præsta, Pater piíssime,', '至慈的圣父，求你恩准，'],
  ['Patríque compar Únice,', '与圣父同尊同荣的独生圣子，'],
  ['Cum Spíritu Paráclito', '以及护慰者圣神，'],
  ['Regnans per omne sǽculum.', '你们一同为王，直到永远。'],
  // —— 圣咏对经（Ant. 带 * 与重复式同键）
  ['Ant. Miserére * mihi, Dómine, et exáudi oratiónem meam.', '上主，求你怜悯我，俯听我的祈祷。'],
  ['Ant. Salvum me fac, * Dómine, propter misericórdiam tuam.', '上主，求你因你的慈爱拯救我。'],
  ['Ant. Adjútor meus * et liberátor meus esto, Dómine.', '上主，求你作我的助佑和解救者。'],
  ['Ant. Intret orátio mea * in conspéctu tuo, Dómine.', '上主，愿我的祈祷达于你面前。'],
  ['Ant. Voce mea * ad Dóminum clamávi: neque obliviscétur miseréri Deus.', '我向上主高声呼求；天主决不会忘记怜悯。'],
  ['Ant. Tu, Dómine, * servábis nos: et custódies nos in ætérnum.', '上主，你要保护我们，永远守护我们。'],
  ['Ant. Immíttet Ángelus Dómini * in circúitu timéntium eum: et erípiet eos.', '上主的天使要在敬畏他的人周围安营，拯救他们。'],
  ['Ant. Allelúja, * allelúja, allelúja.', '阿肋路亚，阿肋路亚，阿肋路亚。'],
  ['Ant. Salva nos, * Dómine, vigilántes, custódi nos dormiéntes; ut vigilémus cum Christo, et requiescámus in pace, allelúja.',
    '上主！我们醒寤时，求你帮助我们与基督一起醒寤，我们睡眠时，求你保佑我们获得安眠，阿肋路亚。'],
  // —— 复活期式短答咏与短句
  ['℟.br. In manus tuas, Dómine, comméndo spíritum meum, * Allelúja, allelúja.', '上主，我把灵魂交在你手里， * 阿肋路亚，阿肋路亚。'],
  ['℟. In manus tuas, Dómine, comméndo spíritum meum, * Allelúja, allelúja.', '上主，我把灵魂交在你手里， * 阿肋路亚，阿肋路亚。'],
  ['℟. Allelúja, allelúja.', '阿肋路亚，阿肋路亚。'],
  ['℣. Custódi nos, Dómine, ut pupíllam óculi, allelúja.', '上主，求你保护我们，有如眼中的瞳人，阿肋路亚。'],
  ['℟. Sub umbra alárum tuárum prótege nos, allelúja.', '让我们在你的翼荫下藏身，阿肋路亚。'],
  // —— 祷词
  ['Vísita, quǽsumus, Dómine, habitatiónem istam, et omnes insídias inimíci ab ea longe repélle: Ángeli tui sancti hábitent in ea, qui nos in pace custódiant; et benedíctio tua sit super nos semper.',
    '上主，求你光临这住所，把仇敌的一切陷阱远远驱离；愿你的圣天使住在这里，使我们平安无事；愿你的降福常在我们身上。',
    '据时辰礼仪（万有真原、香港本）的 Vísita 祷词改写：两版均作「我们家中……守护我们一夜平安」，并省去 omnes insídias（一切陷阱）与「住在这里」，且结语不同，故按 1962 拉丁改。'],
  ['Propitiáre, quǽsumus, Dómine, animábus ómnium famulórum famularúmque tuárum, pro quibus majestátem tuam supplíciter exorámus: ut, per hæc piæ deprecatiónis offícia, perveníre mereántur ad réquiem sempitérnam.',
    '上主，求你宽恕你一切仆人婢女的灵魂；我们恳切地为他们向你的威严祈求，愿他们藉这些虔诚祈祷的功德，得以达到永远的安息。'],
  ['℣. A porta ínferi.', '求你从阴府之门，'],
  ['℟. Erue, Dómine, ánimas eórum.', '上主，求你救出他们的灵魂。'],
  // —— 礼规说明（非官方译文，直译）
  ['Gloria omittitur', '省略荣福经。'],
  ['Hymnus{omittitur}', '省略赞美诗。'],
  ['Completorium dicitur tantum ab iis qui solemni vigiliæ paschali non intersunt.', '晚经只由未参加复活节隆重守夜礼的人念诵。'],
  ['Examen conscientiæ vel Pater Noster totum secreto.', '省察良心，或默念整篇天主经。'],
  ['secunda Domine, exaudi omittitur', '第二个“Dómine, exáudi”省略。'],
  ['Et sub silentio concluditur', '默念结束。'],
  ['aliquantulum altius', '声音稍微提高。'],
  ['secreto', '默念。'],
  ['Conclusio', '结束词'],
  ['Conclusio specialis', '特别结束词'],
  ['Oratio', '祷词'],
  // —— 圣周三日的晚经（Triduum）
  ['Christus factus est pro nobis obédiens usque ad mortem.', '基督为了我们，服从至死。'],
  ['Christus factus est pro nobis obédiens usque ad mortem, mortem autem crucis.', '基督为了我们，服从至死，且死在十字架上。'],
]
/** 晨经（Prima）固定部分：Iam lucis 赞美诗、短答咏与短句、会院日课、集祷经及各式结语（赞美诗译法见 docs/ 或 progress.md 的赞美诗说明） */
export const PRIMA_ZH = [
  // —— Iam lucis（晨经赞美诗，十九行；Cum Spíritu Paráclito 与 Te lucis 共用）
  ['Jam lucis orto sídere,', '光明之星既已升起，'],
  ['Deum precémur súpplices,', '我们谦恭地恳求天主，'],
  ['Ut in diúrnis áctibus', '愿他在白日的一切言行中，'],
  ['Nos servet a nocéntibus.', '护佑我们，远离一切凶害。'],
  ['Linguam refrénans témperet,', '愿他勒住并节制我们的口舌，'],
  ['Ne litis horror ínsonet:', '免得纷争的恶声响起；'],
  ['Visum fovéndo cóntegat,', '愿他眷顾并遮护我们的双目，'],
  ['Ne vanitátes háuriat.', '免得它们贪看世俗虚妄。'],
  ['Sint pura cordis íntima,', '愿我们内心深处保持纯洁，'],
  ['Absístat et vecórdia;', '一切愚妄也远远离去；'],
  ['Carnis terat supérbiam', '愿借着饮食的节制，'],
  ['Potus cibíque párcitas.', '消磨肉身的骄傲。'],
  ['Ut, cum dies abscésserit,', '好使白昼消逝、'],
  ['Noctémque sors redúxerit,', '黑夜循序再度降临时，'],
  ['Mundi per abstinéntiam', '我们能因戒绝世俗的贪欲，'],
  ['Ipsi canámus glóriam.', '向他高唱光荣。'],
  ['Deo Patri sit glória,', '愿光荣归于天主圣父，'],
  ['Ejúsque soli Fílio,', '并归于他的独生圣子，'],
  ['Nunc et per omne sǽculum.', '从现今直到永远。'],
  // —— 短章后：短答咏（平常式与复活期式）、短句
  ['℟.br. Christe, Fili Dei vivi, * Miserére nobis.', '基督，永生天主之子， * 求你垂怜我们。'],
  ['℟. Christe, Fili Dei vivi, * Miserére nobis.', '基督，永生天主之子， * 求你垂怜我们。'],
  ['℟. Miserére nobis.', '求你垂怜我们。'],
  ['℟. Miserére nobis, * Allelúja, allelúja.', '求你垂怜我们， * 阿肋路亚，阿肋路亚。'],
  ['℟.br. Christe, Fili Dei vivi, miserére nobis, * Allelúja, allelúja.', '基督，永生天主之子，求你垂怜我们， * 阿肋路亚，阿肋路亚。'],
  ['℟. Christe, Fili Dei vivi, miserére nobis, * Allelúja, allelúja.', '基督，永生天主之子，求你垂怜我们， * 阿肋路亚，阿肋路亚。'],
  ['℣. Qui sedes ad déxteram Patris.', '你坐在圣父右边，'],
  ['℣. Qui ventúrus es in mundum.', '你将要来到世上，'],
  ['℣. Qui natus es de María Vírgine.', '你由童贞玛利亚所生，'],
  ['℣. Qui apparuísti hódie.', '你今日显现，'],
  ['℣. Qui surrexísti a mórtuis.', '你从死者中复活，'],
  ['℣. Qui scandis super sídera.', '你升到星辰之上，'],
  ['℣. Qui Maríæ et Joseph súbditus fuísti.', '你服从玛利亚和若瑟，'],
  ['℣. Qui passus es propter nostram salútem.', '你为我们的救恩受难，'],
  ['℣. Qui primátum in ómnibus tenes.', '你在万物中居首位，'],
  ['℣. Qui tuo nos sánguine redémisti.', '你以自己的宝血救赎了我们，'],
  ['℣. Qui corde fundis grátiam.', '你从圣心倾注恩宠，'],
  ['℣. Qui natus est de María Vírgine.', '他由童贞玛利亚所生，'],
  ['℣. Exsúrge, Christe, ádjuva nos.', '基督，求你兴起，援助我们。'],
  ['℟. Et líbera nos propter nomen tuum.', '为了你的圣名，求你解救我们。'],
  ['℣. Exsúrge, Christe, ádjuva nos, allelúja.', '基督，求你兴起，援助我们，阿肋路亚。'],
  ['℟. Et líbera nos propter nomen tuum, allelúja.', '为了你的圣名，求你解救我们，阿肋路亚。'],
  ['Ant. Hæc dies * quam fecit Dóminus: exsultémus et lætémur in ea.', '这是上主所造的日子；我们要在这日欢乐喜悦。'], // 诗 117:24
  // —— 会院日课（De Officio Capituli）
  ['Kýrie, eléison. Christe, eléison. Kýrie, eléison.', '上主，求你垂怜。基督，求你垂怜。上主，求你垂怜。'],
  ['Pater Noster dicitur secreto usque ad Et ne nos indúcas in tentatiónem:', '天主经默念，直到“不要让我们陷于诱惑”。'],
  ['℣. Réspice in servos tuos, Dómine, et in ópera tua, et dírige fílios eórum.', '上主，求你垂顾你的仆人和你的化工，并引导他们的子孙。'],
  ['℟. Et sit splendor Dómini Dei nostri super nos, et ópera mánuum nostrárum dírige super nos, et opus mánuum nostrárum dírige.',
    '愿上主、我们的天主的荣光临于我们；求你使我们手中的工作在我们身上成功，求你使我们手中的事业成功。'],
  ['Dirígere et sanctificáre, régere et gubernáre dignáre, Dómine Deus, Rex cæli et terræ, hódie corda et córpora nostra, sensus, sermónes et actus nostros in lege tua, et in opéribus mandatórum tuórum: ut hic et in ætérnum, te auxiliánte, salvi et líberi esse mereámur, Salvátor mundi: Qui vivis et regnas in sǽcula sæculórum.',
    '上主天主，天地的君王，世界的救主，求你垂允，今天引导并圣化、统御并治理我们的心灵和身体、感官、言语和行为，使这一切遵循你的法律，实行你的诫命；愿我们在今世与永世，蒙你的助佑，堪当得救，获享自由。你永生永王，世世无穷。'],
  // —— 集祷经（晨经）
  ['Dómine Deus omnípotens, qui ad princípium hujus diéi nos perveníre fecísti: tua nos hódie salva virtúte; ut in hac die ad nullum declinémus peccátum, sed semper ad tuam justítiam faciéndam nostra procédant elóquia, dirigántur cogitatiónes et ópera.',
    '上主、全能的天主，你使我们得以迎来这一天的开始；求你今天以你的大能护佑我们，使我们在这一天不陷于任何罪恶；使我们的言语常以履行你的正义为依归，并使我们的思想和行为都蒙你引导。'],
  ['Per eúmdem Dóminum nostrum Jesum Christum Fílium tuum, qui tecum vivit et regnat in unitáte Spíritus Sancti, Deus, per ómnia sǽcula sæculórum.',
    '因你的圣子、我们的主耶稣基督，他和你及圣神，是唯一天主，永生永王，世世无穷。'],
  ['Qui tecum vivit et regnat in unitáte Spíritus Sancti, Deus, per ómnia sǽcula sæculórum.', '他和你及圣神，是唯一天主，永生永王，世世无穷。'],
  ['Concéde, quǽsumus, omnípotens Deus: ut, qui Fílii tui resurrectiónem devóta exspectatióne prævenímus; ejúsdem resurrectiónis glóriam consequámur.',
    '全能的天主，求你俯允：我们既怀着虔诚的期待，预先迎接你圣子的复活，愿我们也获得这复活的光荣。'],
  // —— 圣周三日的晨经祷词与亡者晨经祷词
  ['Christus factus est pro nobis obédiens usque ad mortem, mortem autem crucis: propter quod et Deus exaltávit illum, et dedit illi nomen, quod est super omne nomen.',
    '基督为了我们，服从至死，且死在十字架上；为此，天主极其举扬了他，赐给了他一个名字，超越其他所有的名字。'], // 斐 2:8-9
  ['Réspice, quǽsumus, Dómine, super hanc famíliam tuam, pro qua Dóminus noster Jesus Christus non dubitávit mánibus tradi nocéntium, et crucis subíre torméntum:',
    '上主，求你垂顾你的这个家庭；我们的主耶稣基督为了她，甘愿被交在恶人手中，并承受十字架的苦刑；'],
  ['Súpplices, Dómine, pro animábus ómnium famulórum famularúmque tuárum preces effúndimus: ut, quidquid conversatióne contraxérunt humána, clemens indúlgeas, et pœnis eórum finem benígnus impónas.',
    '上主，我们为你一切仆人婢女的灵魂谦恭地呈上祈求：愿他们在人世生活中所沾染的一切，蒙你慈悲宽赦，并愿你仁慈地结束他们所受的刑罚。'],
  // —— 殉道录前后
  ['℣. Et álibi aliórum plurimórum sanctórum Mártyrum et Confessórum, atque sanctárum Vírginum.', '在其他地方，还有许多圣殉道者、精修者及圣童贞女。'],
  ['℣. In memória ætérna erunt justi.', '义人必永远被人记念。'], // 诗 111:7
  ['℟. Ab auditióne mala non timébunt.', '他们不怕恶耗。'],
  ['Deus, véniæ largítor et humánæ salútis amátor: quǽsumus cleméntiam tuam; ut ánimas ómnium fidélium qui ex hoc sǽculo transiérunt, beáta María semper Vírgine intercedénte cum ómnibus Sanctis tuis, ad perpétuæ beatitúdinis consórtium perveníre concédas. Per Christum Dóminum nostrum.',
    '天主，你是宽赦的赐予者，也是人类救恩的爱护者；求你因终身童贞荣福玛利亚和你诸圣的转求，使一切已离世的信徒的灵魂，得以进入永远真福的团体。以上所求，是靠我们的主基督。'],
  ['℣. Pretiósa in conspéctu Dómini.', '在上主台前何其珍贵的，'],
  ['℟. Mors Sanctórum ejus.', '是他圣徒们的死亡。'],
  ['Sancta María et omnes Sancti intercédant pro nobis ad Dóminum, ut nos mereámur ab eo adjuvári et salvári, qui vivit et regnat in sǽcula sæculórum.',
    '愿圣母玛利亚和诸圣在上主台前为我们转求，使我们堪当蒙他助佑和拯救；他永生永王，世世无穷。'],
  // —— 圣节、节日专用的圣咏对经（晨经）
  ['Ant. Ante lucíferum génitus, * et ante sǽcula, Dóminus Salvátor noster hódie mundo appáruit.', '在晨星之前、在万世之前受生的上主、我们的救主，今天向世界显现了。'],
  ['Ant. Assúmpta est María in cælum: * gaudent Angeli, laudántes benedícunt Dóminum.', '玛利亚被接升天；众天使欢乐，赞颂并称谢上主。'],
  ['Ant. Cum compleréntur * dies Pentecóstes, erant omnes páriter in eódem loco, allelúja.', '五旬节的日子满了的时候，众人都聚集在同一个地方，阿肋路亚。'],
  ['Ant. Deus, mundi ópifex, * pósuit hóminem ut operarétur et custodíret terram, allelúja.', '世界的创造者天主，安置了人，叫他耕种并看守大地，阿肋路亚。'],
  ['Ant. Elísabeth Zacharíæ * magnum virum génuit, Joánnem Baptístam, præcursórem Dómini.', '匝加利亚的妻子依撒伯尔生了一位伟人，就是上主的先驱、洗者若翰。'],
  ['Ant. Fáciem meam * non avérti ab increpántibus, et conspuéntibus in me.', '我没有转面躲避那些斥责我、唾污我的人。'],
  ['Ant. Glória tibi, Trínitas * æquális, una Déitas, et ante ómnia sǽcula, et nunc et in perpétuum.', '平等的圣三，唯一的天主，光荣归于你；在万世之先，现在，直到永远。'],
  ['Ant. Hi qui amícti sunt * stolis albis, qui sunt, et unde venérunt?', '这些穿白衣的是谁？他们是从哪里来的？'],
  ['Ant. Ibant paréntes Jesu * per omnes annos in Jerúsalem, in die solémni Paschæ.', '耶稣的父母每年逾越节庆日，都上耶路撒冷去。'],
  ['Ant. Judǽa et Jerúsalem, * nolíte timére: cras egrediémini, et Dóminus erit vobíscum, allelúja.', '犹大和耶路撒冷，不要害怕；明天你们出去，上主必与你们同在，阿肋路亚。'],
  ['Ant. Líbera me * de sanguínibus, Deus, Deus meus: et exsultábit lingua mea justítiam tuam.', '天主，我的天主，求你救我脱免血债；我的舌头要欢呼你的正义。'],
  ['Ant. Missus est * Gábriel Angelus ad Maríam Vírginem desponsátam Joseph. (Allelúja.)', '天使加俾额尔奉派到许配了若瑟的童贞玛利亚那里。（阿肋路亚。）'],
  ['Ant. O admirábile commércium: * Creátor géneris humáni, animátum corpus sumens, de Vírgine nasci dignátus est; et procédens homo sine sémine, largítus est nobis suam Deitátem.',
    '啊，奇妙的交易：人类的创造者取了有灵魂的身体，屈尊由童贞女诞生；他成了人，却不是由人种而生，并把他的天主性赐给了我们。'],
  ['Ant. Petrus et Joánnes * ascendébant in templum ad horam oratiónis nonam.', '伯多禄和若望在第九时的祈祷时辰，上圣殿去。'],
  ['Ant. Quem vidístis, * pastóres? dícite, annuntiáte nobis, in terris quis appáruit? Natum vídimus, et choros Angelórum collaudántes Dóminum, allelúja, allelúja.',
    '牧人们，你们看见了谁？请告诉我们，在世上显现的是谁？我们看见了新生的婴儿，也看见众天使的歌队一同赞颂上主，阿肋路亚，阿肋路亚。'],
  ['Ant. Sapiéntia * ædificávit sibi domum, míscuit vinum et pósuit mensam, allelúja.', '智慧为自己建造了房屋，调好了酒，摆设了筵席，阿肋路亚。'],
  ['Ant. Stetit Angelus * juxta aram templi, habens thuríbulum áureum in manu sua.', '一位天使站在圣殿的祭坛旁，手里拿着金香炉。'],
  ['Ant. Suscitábit * Deus cæli regnum quod commínuet et consúmet univérsa regna, et ipsum stabit in ætérnum.', '天上的天主要建立一个王国；它要击碎并灭绝所有的王国，而它自己将永远存立。'],
  ['Ant. Tota pulchra * es, María, et mácula originális non est in te.', '玛利亚，你全然美丽；在你身上没有原罪的污点。'],
  ['Ant. Unus mílitum * láncea latus ejus apéruit et contínuo exívit sanguis et aqua.', '一个兵士用枪刺开了他的肋旁，立时流出了血和水。'],
  ['Ant. Vide, Dómine, * et consídera, quóniam tríbulor: velóciter exáudi me.', '上主，求你看，求你察看我何等困苦；求你快快俯听我。'],
  ['Ant. Vidi turbam magnam, * quam dinumeráre nemo póterat, ex ómnibus géntibus, stantes ante thronum.', '我看见一大群人，没有人能数清，来自万国，站在宝座前。'],
  ['Ant. Viri Galilǽi, * quid aspícitis in cælum? Hic Jesus qui assúmptus est a vobis in cælum, sic véniet, allelúja.', '加里肋亚人，你们为什么站着望天？这位离开你们被接到天上去的耶稣，也要这样降来，阿肋路亚。'],  // —— 礼规说明（非官方译文，直译）
  ['Capitulum Responsorium Versus{omittitur}', '省略短章、短答咏与短句。'],
  ['Conclusio{omittitur}', '省略结束词。'],
  ['De Officio Capituli{omittitur}', '省略会院日课。'],
  ['Incipit{omittitur}', '省略开端。'],
  ['Lectio brevis{omittitur}', '省略短读经。'],
]
/** 圣母终祷对经（Alma Redemptóris、Ave Regína、Regína cæli、Salve Regína）的 ℣℟ 与集祷经；对经本文见 canticles-zh.mjs 与 psalms-zh-build.mjs 的 FIXED */
export const MARIAN_ZH = [
  // Alma Redemptóris（将临期）
  ['Grátiam tuam, quǽsumus, Dómine, méntibus nostris infúnde: ut, qui, Ángelo nuntiánte, Christi Fílii tui incarnatiónem cognóvimus; per passiónem ejus et crucem, ad resurrectiónis glóriam perducámur. Per eúmdem Christum Dóminum nostrum. Amen.',
    '上主，求你将你的恩宠倾注在我们心中，使我们既由天使的传报，得知你的圣子基督降生成人的喜讯，也能仰赖他的苦难和十字架，获享复活的光荣。以上所求，是靠我们的主基督。阿们。',
    '据时辰礼仪香港本「Grátiam tuam」祷词（将临期 12 月 24 日），改用 1962 拉丁的结语「Per eúmdem Christum Dóminum nostrum」。'],
  // Alma Redemptóris（圣诞期至二月二日）
  ['℣. Post partum, Virgo, invioláta permansísti.', '生产之后，童贞，你仍保持无玷无损。'],
  ['℟. Dei Génetrix, intercéde pro nobis.', '天主之母，请为我们转求。'],
  ['Ant. Post partum, Virgo, invioláta permansísti: Dei Génetrix, intercéde pro nobis.', '生产之后，童贞，你仍保持无玷无损；天主之母，请为我们转求。'],
  ['Deus, qui salútis ætérnæ, beátæ Maríæ virginitáte fecúnda, humáno géneri prǽmia præstitísti: tríbue, quǽsumus; ut ipsam pro nobis intercédere sentiámus, per quam merúimus auctórem vitæ suscípere, Dóminum nostrum Jesum Christum Fílium tuum. Amen.',
    '天主，你藉着玛利亚丰盛的童贞，把永远得救的恩赐赏给了人类；求你使我们感受到她为我们转祷，因为我们正是藉着她，得以领受生命的创始者，你的圣子、我们的主耶稣基督。阿们。',
    '据时辰礼仪「圣母玛利亚」共同篇的同一祷词（万有真原、香港本）改写：两版都把 virginitáte fecúnda（丰盛的童贞）译作孕育或生育，并略去 prǽmia（赏赐），故按拉丁文改。'],
  // 圣母日课（周六圣母纪念）的集祷经：1962 数据在此行末以冒号断开，后接另一行结语
  ['Deus, qui salútis ætérnæ, beátæ Maríæ virginitáte fecúnda, humáno géneri prǽmia præstitísti: tríbue, quǽsumus; ut ipsam pro nobis intercédere sentiámus, per quam merúimus auctórem vitæ suscípere, Dóminum nostrum Jesum Christum Fílium tuum:',
    '天主，你藉着玛利亚丰盛的童贞，把永远得救的恩赐赏给了人类；求你使我们感受到她为我们转祷，因为我们正是藉着她，得以领受生命的创始者，你的圣子、我们的主耶稣基督：',
    '拉丁行止于冒号，结语在下一行；译文同「Deus, qui salútis ætérnæ」圣母对经的集祷经，来源与改动见该条。'],
  ['℟.br. Post partum, Virgo, * Invioláta permansísti.', '生产之后，童贞， * 你仍保持无玷无损。'],
  ['℟. Invioláta permansísti.', '你仍保持无玷无损。'],
  ['Ant. Dignáre me * laudáre te, Virgo sacráta: da mihi virtútem contra hostes tuos.', '圣洁的贞女，求你使我堪当赞美你；求你赐我力量，抵抗你的仇敌。',
    '同 Ave Regína 的 ℣℟（Dignáre me…），据拉丁文新译，仍待复核。'],  // Ave, Regína cælórum
  ['Concéde, miséricors Deus, fragilitáti nostræ præsídium; ut, qui sanctæ Dei Genetrícis memóriam ágimus; intercessiónis ejus auxílio, a nostris iniquitátibus resurgámus. Per eúmdem Christum Dóminum nostrum. Amen.',
    '仁慈的天主，求你扶助我们的软弱；使我们在纪念圣洁的天主之母时，藉着她转祷的助佑，从自己的罪恶中重新振作起来。以上所求，是靠我们的主基督。阿们。'],
  // Regína cæli
  ['Deus, qui per resurrectiónem Fílii tui, Dómini nostri Jesu Christi, mundum lætificáre dignátus es: præsta, quǽsumus; ut, per ejus Genetrícem Vírginem Maríam, perpétuæ capiámus gáudia vitæ. Per eúmdem Christum Dóminum nostrum. Amen.',
    '天主，你曾使你的圣子、我们的主耶稣基督复活，使普世欢乐；求你赐给我们，藉着他的母亲童贞玛利亚，获享永生的喜乐。以上所求，是靠我们的主基督。阿们。'],
  // Salve, Regína
  ['Omnípotens sempitérne Deus, qui gloriósæ Vírginis Matris Maríæ corpus et ánimam, ut dignum Fílii tui habitáculum éffici mererétur, Spíritu Sancto cooperánte, præparásti: da, ut, cujus commemoratióne lætámur, ejus pia intercessióne, ab instántibus malis et a morte perpétua liberémur. Per eúmdem Christum Dóminum nostrum. Amen.',
    '全能永生的天主，你曾使圣神与她合作，预备了光荣的童贞圣母玛利亚的身体和灵魂，使她堪当成为你圣子的居所；求你使我们因纪念她而欢乐，也藉着她慈爱的转祷，免于当前的灾祸和永远的死亡。以上所求，是靠我们的主基督。阿们。'],
]

/**
 * 亚大纳削信经 Quicúmque（拉丁据 DO Psalm234，共 40 行；" * " 为半句分隔，与拉丁行的 * 对应）。
 * 第一行 Symbolum Athanasium 是标题。
 */
export const QUICUMQUE_ZH = [
  ['Quicúmque vult salvus esse, * ante ómnia opus est, ut téneat cathólicam fidem:', '不拘谁愿意得救， * 必须首先坚信公教会的信仰：'],
  ['Quam nisi quisque íntegram inviolatámque serváverit, * absque dúbio in ætérnum períbit.', '这信仰，除非完整地及不错误地坚信， * 无疑地永远沦亡。'],
  ['Fides autem cathólica hæc est: * ut unum Deum in Trinitáte, et Trinitátem in unitáte venerémur.', '公教的信仰如下： * 我们在三位内恭敬一个天主，及在一体内恭敬三位；'],
  ['Neque confundéntes persónas, * neque substántiam separántes.', '三个位格既不混淆， * 在实体上也不分离：'],
  ['Alia est enim persóna Patris, ália Fílii, * ália Spíritus Sancti:', '父是一个位格，子是另一个位格， * 圣神是另一个位格；'],
  ['Sed Patris, et Fílii, et Spíritus Sancti una est divínitas, * æquális glória, coætérna majéstas.', '但父及子及圣神是一个天主， * 同等的光荣，永远同存的尊威。'],
  ['Qualis Pater, talis Fílius, * talis Spíritus Sanctus.', '父如何，子就如何， * 圣神也如何；'],
  ['Increátus Pater, increátus Fílius, * increátus Spíritus Sanctus.', '父是非受造的，子是非受造的， * 圣神是非受造的；'],
  ['Imménsus Pater, imménsus Fílius, * imménsus Spíritus Sanctus.', '父是无限的，子是无限的， * 圣神是无限的；'],
  ['Ætérnus Pater, ætérnus Fílius, * ætérnus Spíritus Sanctus.', '父是永远的，子是永远的， * 圣神是永远的；'],
  ['Et tamen non tres ætérni, * sed unus ætérnus.', '但不是三个永远者， * 而是一个永远者；'],
  ['Sicut non tres increáti, nec tres imménsi, * sed unus increátus, et unus imménsus.', '正如不是三个非受造者，也不是三个无限者， * 而是一个非受造者及一个无限者。'],
  ['Simíliter omnípotens Pater, omnípotens Fílius, * omnípotens Spíritus Sanctus.', '相似地，父是全能的，子是全能的， * 圣神是全能的；'],
  ['Et tamen non tres omnipoténtes, * sed unus omnípotens.', '但不是三个全能者， * 而是一个全能者。'],
  ['Ita Deus Pater, Deus Fílius, * Deus Spíritus Sanctus.', '如此，父是天主，子是天主， * 圣神是天主；'],
  ['Et tamen non tres Dii, * sed unus est Deus.', '但不是三个天主， * 而是一个天主。'],
  ['Ita Dóminus Pater, Dóminus Fílius, * Dóminus Spíritus Sanctus.', '如此，父是主，子是主， * 圣神是主；'],
  ['Et tamen non tres Dómini, * sed unus est Dóminus.', '但不是三个主， * 而是一个主：'],
  ['Quia, sicut singillátim unamquámque persónam Deum ac Dóminum confitéri christiána veritáte compéllimur: * ita tres Deos aut Dóminos dícere cathólica religióne prohibémur.', '因为，正如基督徒的道理命令我们信，就每一位单独而言，都是天主及主； * 如此，公教会禁止我们说三个天主，或三个主。'],
  ['Pater a nullo est factus: * nec creátus, nec génitus.', '父不是由别的存有物造成的， * 也不是受造的或被生的；'],
  ['Fílius a Patre solo est: * non factus, nec creátus, sed génitus.', '子只是由父而存在的， * 不是由别的存有物造成的或受造的，而是受生的；'],
  ['Spíritus Sanctus a Patre et Fílio: * non factus, nec creátus, nec génitus, sed procédens.', '圣神是由父及子而来的， * 不是由别的存有物造成的或受造的，也不是受生的，而是发出的。'],
  ['Unus ergo Pater, non tres Patres: unus Fílius, non tres Fílii: * unus Spíritus Sanctus, non tres Spíritus Sancti.', '所以，一个父，不是三个父；一个子，不是三个子； * 一个圣神，不是三个圣神。'],
  ['Et in hac Trinitáte nihil prius aut postérius, nihil majus aut minus: * sed totæ tres persónæ coætérnæ sibi sunt et coæquáles.', '而且，在这圣三内，无先无后，无大无小， * 反而三个位格在彼此之间永远同存同等。'],
  ['Ita ut per ómnia, sicut jam supra dictum est, * et únitas in Trinitáte, et Trínitas in unitáte veneránda sit.', '如此，在一切中，一如上述的， * 应当尊敬在三位中的一体及在一体中的三位。'],
  ['Qui vult ergo salvus esse, * ita de Trinitáte séntiat.', '所以谁愿得救， * 应当这样认同圣三的教义。'],
  ['Sed necessárium est ad ætérnam salútem, * ut Incarnatiónem quoque Dómini nostri Jesu Christi fidéliter credat.', '不过为了永远的救恩， * 一定也要忠信地信我们的主耶稣基督的降生。'],
  ['Est ergo fides recta ut credámus et confiteámur, * quia Dóminus noster Jesus Christus, Dei Fílius, Deus et homo est.', '真正的信仰要我们信及承认： * 我们的主耶稣基督，天主子，是天主，同样又是人。'],
  ['Deus est ex substántia Patris ante sǽcula génitus: * et homo est ex substántia matris in sǽculo natus.', '他是天主，在万世之前由父的实体所生； * 他又是人，在时间中由母亲的实体所生；'],
  ['Perféctus Deus, perféctus homo: * ex ánima rationáli et humána carne subsístens.', '他是完全的天主，完全的人， * 藉着理性的灵魂及人的血肉而存在；'],
  ['Æquális Patri secúndum divinitátem: * minor Patre secúndum humanitátem.', '按天主性而言，他与父同等； * 按人性而言，他比父小。'],
  ['Qui licet Deus sit et homo, * non duo tamen, sed unus est Christus.', '虽然他是天主又是人， * 但不是两个，而是一个基督；'],
  ['Unus autem non conversióne divinitátis in carnem, * sed assumptióne humanitátis in Deum.', '不过，他是一个，不是因为他的天主性变成血肉， * 而是因为他将人性取到天主内；'],
  ['Unus omníno, non confusióne substántiæ, * sed unitáte persónæ.', '他是完全的一个， * 不是因为实体混淆，而是因为位格的统一。'],
  ['Nam sicut ánima rationális et caro unus est homo: * ita Deus et homo unus est Christus.', '正如理性的灵魂与血肉是一个人， * 如此，天主与人是一个基督。'],
  ['Qui passus est pro salúte nostra: descéndit ad ínferos: * tértia die resurréxit a mórtuis.', '他为了我们的救恩受难，降到阴府， * 第三天从死者中复活；'],
  ['Ascéndit ad cælos, sedet ad déxteram Dei Patris omnipoténtis: * inde ventúrus est judicáre vivos et mórtuos.', '他升了天，坐在全能天主父的右边， * 将来他要来审判生者及死者。'],
  ['Ad cujus advéntum omnes hómines resúrgere habent cum corpóribus suis; * et redditúri sunt de factis própriis ratiónem.', '在他来临时，众人该在自己的身体内复活， * 且对自己的行为要交账；'],
  ['Et qui bona egérunt, ibunt in vitam ætérnam: * qui vero mala, in ignem ætérnum.', '那些行过善的人将入永生， * 那些行过恶的人将入永火。'],
  ['Hæc est fides cathólica, * quam nisi quisque fidéliter firmitérque credíderit, salvus esse non póterit.', '这是公教会的信仰： * 除非人忠信地坚强地相信，否则将不能得救。'],
]

export const QUICUMQUE_TITLE_ZH = ['Symbolum Athanasium', '亚大纳削信经']

/** 并入 1962 圣咏中文数据的全部固定条目（无注释者进 fixed，有注释者进 canticles） */
export const ALL_FIXED_ZH = [
  ...BLESSINGS_ZH,
  ...COMPLINE_ZH,
  ...COMPLINE_MORE_ZH,
  ...PRIMA_ZH,
  ...PRIMA_ANTIPHONS_ZH,
  ...MARIAN_ZH,
  ...QUICUMQUE_ZH,
  QUICUMQUE_TITLE_ZH,
]

/** 按拉丁行查中文（第一时辰经组件与生成脚本共用）；没有则返回 undefined */
const BY_KEY = new Map(ALL_FIXED_ZH.map(([la, zh]) => [fixedLineKey(la), zh]))
export function fixedZh(latin) {
  return BY_KEY.get(fixedLineKey(latin))
}
