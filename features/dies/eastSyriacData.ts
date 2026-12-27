// 东叙利亚传统礼仪年的“专用日”（proper）与礼仪读经，逐条照 Maclean, East Syrian Daily Offices (London 1894)
// 附录 The Kalendar and Lectionary（pp. 264–282）的页面图像录入（archive.org eastsyriandailyo00macluoft）。
// Maclean 的历法取自 Khudhra（日课经），读经取自 1889 年乌尔米亚版读经集；书中标星号（已废）的日子不收。
// 书中注明出自 1443 年 Kashkul 抄本（不在 Khudhra 里）的日子标 kashkul，没有专用读经。
// 读经五栏：律法、先知、宗徒大事录、宗徒书信（保禄）、福音；空串表示没有。经文出处照书改用阿拉伯数字，“end”= 至章末。
// 中文名称站内自译（非法定）；叙利亚语只写传统名称，没有把握的留空。

export type EsRank = '主节' | '纪念' | ''

export interface EsProper {
  zh: string
  syr: string
  en: string
  rank: EsRank
  /** 五栏读经；或另一个专用日的 id（书里写“As on …’s day”） */
  lessons?: [string, string, string, string, string] | string
  /** 出自 Kashkul 抄本，不在 Khudhra 里 */
  kashkul?: boolean
  /** p.282–283 “没有专用读经的日子”表里的地方纪念（书中说“若有地方守”）：显示在最后，不标等级，月历不上底色 */
  local?: boolean
  /** 简短说明（中文） */
  note?: string
}

const L = (law: string, prophecy: string, acts: string, apostle: string, gospel: string): [string, string, string, string, string] => [law, prophecy, acts, apostle, gospel]

export const ES_PROPERS: Record<string, EsProper> = {
  // —— 预报期 ——
  subara1: { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 17', 'Isa 42:18-43:14', '', 'Eph 5:21-6:10', 'Luke 1:5-26') },
  subara2: { zh: '', syr: '', en: '', rank: '', lessons: L('Num 22:9-21', 'Isa 43:14-44:6', '', 'Col 4:2-end', 'Luke 1:26-57') },
  subara3: { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 18:1-20', 'Judg 13:2-25', '', 'Eph 3', 'Luke 1:57-end') },
  subara4: { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 24:50-end; 25:12-29', '1 Sam 1:1-19', '', 'Eph 5:5-21', 'Matt 1:18-end') },
  // —— 圣诞期 ——
  nativity: { zh: '耶稣圣诞', syr: 'ܥܐܕܐ ܕܝܠܕܐ', en: 'The Nativity', rank: '主节', lessons: L('', 'Isa 7:10-16; 9:1-4, 6-8; Mic 4:1-5:6; 5:7-10', '', 'Gal 3:15-4:7', 'Luke 2:1-21') },
  yalda1: { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 21:9-22', '1 Sam 1:19-end', '', 'Gal 4:18-5:2', 'Matt 2') },
  'fri-mary': { zh: '圣母纪念', syr: 'ܕܘܟܪܢܐ ܕܡܪܬܝ ܡܪܝܡ', en: 'Mart Mariam (St Mary)', rank: '纪念', lessons: L('Exod 15:11-22', 'Mic 6:1-6', 'Acts 1:1-15', 'Rom 16', 'Luke 1:26-57') },
  yalda2: { zh: '', syr: '', en: '', rank: '', lessons: L('Exod 2:1-11', 'Isa 49:1-7', '', '2 Tim 2:16-end', 'Luke 2:21-end') },
  // —— 主显期 ——
  epiphany: { zh: '主显（耶稣受洗）', syr: 'ܥܐܕܐ ܕܕܢܚܐ', en: 'Epiphany (the Shining forth): the Lord’s baptism', rank: '主节', lessons: L('Num 24:2-end', 'Isa 4:2-6; 11:1-6, 9-11; 12', '', 'Titus 2:11-3:8', 'Matt 3') },
  'fri-john': { zh: '圣若翰洗者', syr: 'ܕܘܟܪܢܐ ܕܡܪܝ ܝܘܚܢܢ ܡܥܡܕܢܐ', en: 'Mar Yukhanan (John) the Baptist', rank: '纪念', lessons: L('', 'Isa 35:3-end; 40:1-9', 'Acts 13:13-34', 'Eph 2:19-3:end', 'Mark 6:14-30') },
  denha1: { zh: '', syr: '', en: '', rank: '', lessons: L('Exod 3:1-16', 'Isa 44:21-45:5', '', '2 Tim 3:1-16', 'Luke 4:14-31') },
  'rog-virgins': { zh: '童贞女祈求', syr: '', en: 'Rogation of the Virgins', rank: '', note: '部分地方由少女守' },
  'fri-peterpaul': { zh: '圣伯多禄及圣保禄（宗徒）', syr: 'ܕܘܟܪܢܐ ܕܡܪܝ ܦܛܪܘܣ ܘܡܪܝ ܦܘܠܘܣ', en: 'Patrus-Polus (St Peter and St Paul)', rank: '纪念', lessons: L('', '2 Kgs 4:8-38', 'Acts 9:32-43; 14:8-16; 20:7-13', '2 Cor 10:1-8; 11:21-end', 'Matt 16:13-20; John 21:15-25') },
  denha2: { zh: '', syr: '', en: '', rank: '', lessons: L('Num 10:29-11:11', 'Isa 45:11-18', '', 'Heb 3:1-14', 'John 1:1-29') },
  'fri-evangelists': { zh: '四圣史', syr: 'ܕܘܟܪܢܐ ܕܐܘܢܓܠܣܛܐ', en: 'The four Evangelists', rank: '纪念', lessons: L('', '1 Kgs 18:30-40', 'Acts 5:12-33', '2 Cor 1:8-15', 'Matt 10:1-16') },
  denha3: { zh: '', syr: '', en: '', rank: '', lessons: L('Num 11:11-21', 'Isa 45:18-46:5', '', 'Heb 3:14-4:11', 'John 1:29-43') },
  'fri-stephen': { zh: '圣斯德望（首位殉道）', syr: 'ܕܘܟܪܢܐ ܕܡܪܝ ܐܣܛܦܢܘܣ', en: 'Mar Istapanus (St Stephen)', rank: '纪念', lessons: L('', '1 Kgs 21:1-22', 'Acts 6:8-7:2; 7:51-8:3', '2 Cor 3:18-4:end', 'Matt 11:20-end; 23:29-end') },
  denha4: { zh: '', syr: '', en: '', rank: '', lessons: L('Num 11:23-12:end', 'Isa 46:5-end', '', 'Heb 7:18-end', 'John 1:43-2:12') },
  'fri-greek': { zh: '希腊圣师', syr: 'ܕܘܟܪܢܐ ܕܡܠܦܢܐ ܝܘܢܝܐ', en: 'The Greek Doctors', rank: '纪念', note: '尤指塔尔索的狄奥多若、聂斯多略、诠释者狄奥多尔', lessons: L('', '1 Sam 22:6-18', 'Acts 21:27-35; 22:30-23:17', '2 Tim 2:8-20; 4:1-9, 14-19', 'Matt 4:23-5:20') },
  denha5: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 18:9-end', 'Isa 48:12-21', '', 'Heb 6:9-7:4', 'John 3:1-22') },
  'nineveh-1': { zh: '尼尼微祈求 星期一（守斋）', syr: 'ܒܥܘܬܐ ܕܢܝܢܘܝܐ', en: 'Monday of the Rogation of the Ninevites', rank: '', note: '纪念约纳宣讲；复活节前七十天', lessons: L('', 'Isa 63:17-64:end; Amos 5:3-16; Hab 3', '', '1 Tim 2:1-3:11', 'Matt 5:17-38') },
  'nineveh-2': { zh: '尼尼微祈求 星期二（守斋）', syr: 'ܒܥܘܬܐ ܕܢܝܢܘܝܐ', en: 'Tuesday of the Rogation of the Ninevites', rank: '', lessons: L('', 'Isa 59:1-19; Lam 5', '', 'Rom 12', 'Matt 5:17-38') },
  'nineveh-3': { zh: '尼尼微祈求 星期三（守斋）', syr: 'ܒܥܘܬܐ ܕܢܝܢܘܝܐ', en: 'Wednesday of the Rogation of the Ninevites', rank: '', lessons: L('Gen 18:20-end', 'Isa 63:7-17', '', 'Col 3:1-4:2', 'Matt 6:1-19') },
  'nineveh-4': { zh: '尼尼微祈求 星期四', syr: 'ܒܥܘܬܐ ܕܢܝܢܘܝܐ', en: 'Thursday of the Rogation of the Ninevites', rank: '', note: '斋戒只到礼仪举行为止', lessons: L('', 'Isa 65:16-66:3; Jer 17:21-27', '', 'Col 3:1-18', 'John 16:23-end') },
  'fri-syrian': { zh: '叙利亚圣师', syr: '', en: 'The Syrian Doctors', rank: '纪念', note: '即东叙利亚圣师，尤指圣厄弗冷、圣纳赛', lessons: L('', '2 Kgs 13:14-22', 'Acts 12:25-13:13', 'Heb 13:1-10, 16-22', 'Matt 16:24-17:10') },
  denha6: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 24:9-end', 'Isa 63:7-17', '', 'Heb 8:1-9:11', 'John 3:22-4:4') },
  'fri-awa': { zh: '圣阿巴一世宗主教（各堂主保日）', syr: '', en: 'Mar Awa, Catholicos, or ‘One Person’ (the Patron Saint)', rank: '纪念', note: 'Mar Awa 在位 536–552 年；或纪念各堂的主保', lessons: L('', 'Isa 41:8-17', 'Acts 18:19-19:21', '2 Cor 10:4-end', 'Matt 24:45-25:24') },
  denha7: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 14:2-15:5', 'Isa 42:5-10, 14-18', '', '1 Tim 6:9-end', 'Matt 7:28-8:14') },
  'fri-forty': { zh: '色巴斯德四十殉道圣人', syr: '', en: 'The forty Martyrs of Sebaste', rank: '纪念', lessons: 'confessors' },
  denha8: { zh: '', syr: '', en: '', rank: '', lessons: L('Exod 15:22-26; 16:4-8, 9-11', 'Isa 44:23-45:8; 65:17-25; 66:1-3', '', 'Eph 1:15-2:8', 'Mark 1:1-12') },
  'fri-departed': { zh: '追思已亡诸信者', syr: 'ܥܪܘܒܬܐ ܕܥܢܝܕܐ', en: 'Friday of the Departed', rank: '纪念', lessons: L('', 'Ezek 37:1-15; Sir 44:1-23', '', '1 Cor 15:34-57', 'John 5:19-30') },
  // —— 大斋期（第一、四、七周称“奥迹周”，每天都有专用读经，星期六除外）——
  sawma1: { zh: '入大斋主日', syr: '', en: 'Sunday entering the Great Fast', rank: '', lessons: L('Exod 34:1-8, 27-end', 'Isa 58:1-13; 58:14', '', 'Eph 4:17-5:5, 15-22', 'Matt 3:16-4:12') },
  'fast-1-1': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 1:1-20', 'Josh 1:1-12', '', 'Rom 1:1-26', 'Matt 5:17-38') },
  'fast-1-2': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 1:20-2:8', 'Josh 1:12-2:12', '', 'Rom 1:26-2:6', 'Matt 5:38-end') },
  'fast-1-3': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 2:8-end', 'Josh 2:8-end', '', 'Rom 2:6-28', 'Matt 6:1-19') },
  'fast-1-4': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 3:1-20', 'Josh 3:1-14', '', 'Rom 2:28-3:27', 'Matt 6:19-end') },
  'fast-1-5': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 3:20-end', 'Josh 3:14-4:10', '', 'Rom 3:27-4:end', 'Matt 7:1-15') },
  sawma2: { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 5:18-32', 'Josh 4:15-end', '', 'Rom 5', 'Matt 7:15-28') },
  'fast-2-5': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 5:32-6:end', 'Josh 5:1-13', '', 'Rom 7:1-14', 'Mark 11:27-12:12') },
  sawma3: { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 7', 'Josh 5:13-6:6', '', 'Rom 7:14-end', 'Matt 20:17-29') },
  'fast-3-5': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 9:8-end', 'Josh 6:6-end', '', 'Rom 7:25-8:12', 'Mark 12:13-35') },
  sawma4: { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 11', 'Josh 7:10-16', '', 'Rom 8:12-28', 'Matt 21:23-end') },
  'fast-4-1': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 12:1-10', 'Josh 7:16-end', '', 'Rom 9:1-14', 'John 5:1-19') },
  'fast-4-2': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 12:10-13:8', 'Josh 8:1-18', '', 'Rom 9:14-30', 'John 5:19-end') },
  'fast-4-3': { zh: '大斋中分日', syr: '', en: 'Middle Wednesday, or the Division of the Fast', rank: '', lessons: L('Gen 13:8-end', 'Josh 8:18-30', '', 'Rom 9:30-10:18', 'John 6:51-70') },
  'fast-4-4': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 14:1-18', 'Josh 8:30-end', '', 'Rom 10:17-11:13', 'John 7:1-14') },
  'fast-4-5': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 14:18-15:16', 'Josh 9:1-15', '', 'Rom 11:25-end', 'John 7:14-37') },
  sawma5: { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 16; 17', 'Josh 9:15-end', '', 'Rom 12', 'John 7:37-8:21') },
  'fast-5-5': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 18:1-20', 'Josh 14:6-end', '', 'Rom 13', 'John 8:31-end') },
  sawma6: { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 19:1-27', 'Josh 21:43-22:10', '', 'Rom 14:10-end', 'John 9:39-10:22') },
  'fast-6-5': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 19:27-end', 'Josh 22:10-21', '', 'Rom 15:1-14', 'John 11:1-45') },
  hosanna: { zh: '圣枝主日（和散那主日）', syr: 'ܚܕܒܫܒܐ ܕܐܘܫܥܢܐ', en: 'Feast (or Sunday) of Hosannas', rank: '主节', lessons: L('Gen 49:1-13, 22-27', 'Zech 3:7-4:7, 11-end; 7:9-11; 8:4-6, 12, 16-20; 9:9-13', '', 'Rom 11:13-25', 'Matt 20:29-21:23') },
  'fast-7-1': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 37:1-23', 'Josh 22:21-30', '', 'Heb 1; 2', 'John 11:47-12:12') },
  'fast-7-2': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 37:23-end', 'Josh 22:30-23:2', '', 'Heb 4:14-6:9', 'John 12:12-44') },
  'fast-7-3': { zh: '', syr: '', en: '', rank: '', lessons: L('Gen 39:7-40:end', 'Josh 23', '', 'Heb 9:11-end', 'John 13:1-18') },
  passover: { zh: '逾越节星期四', syr: 'ܚܡܫܒܫܒܐ ܕܦܨܚܐ', en: 'The Passover (Maundy Thursday)', rank: '主节', lessons: L('Exod 12:1-21', 'Zech 9:9-13; 11:4-6, 12-14; 12:9-end; 13:7-end', '', '1 Cor 5:7-9; 10:15-18; 11:23-end', 'Matt 26:17-25; John 13:22-28; Matt 26:25; John 13:3-16; Matt 26:26-31') },
  passion: { zh: '受难星期五', syr: 'ܥܪܘܒܬܐ ܕܚܫܐ', en: 'Friday of the Passion', rank: '主节', note: '这一天不举行礼仪', lessons: L('', 'Isa 52:13-53:end; Dan 9:21-end', '', 'Gal 2:17-3:15', 'Matt 27:1-33; Luke 23:27-31; Matt 27:33-44; Luke 23:39-44; Matt 27:45-55; John 19:31-38; Matt 27:57-62') },
  sabbath: { zh: '光明星期六（大安息日）', syr: 'ܫܒܬܐ ܕܢܘܗܪܐ', en: 'The Great Sabbath, or Saturday of Light', rank: '', lessons: L('Gen 22:1-20', 'Jonah 1; 2', '', '1 Cor 1:18-end', 'Matt 27:62-end') },
  // —— 复活期 ——
  easter: { zh: '耶稣复活主日', syr: 'ܥܐܕܐ ܕܩܝܡܬܐ', en: 'Feast of the Resurrection', rank: '主节', note: '前一晚：格前 15:20–29，玛 28；晨祷：路 24:1–13；下列为礼仪读经', lessons: L('', 'Isa 60:1-8; 1 Sam 2:1-11', '', 'Rom 5:20-6:end; Heb 13:20-end', 'John 20:1-19') },
  'weeks-1': { zh: '', syr: '', en: '', rank: '', lessons: L('', 'Isa 60:9-end', 'Acts 2:14-37', 'Eph 6:10-end', 'John 14:18-15:15') },
  'weeks-2': { zh: '', syr: '', en: '', rank: '', lessons: L('', 'Isa 61:1-10', 'Acts 2:37-end', '1 Cor 15:1-20', 'Luke 24:13-36') },
  'weeks-3': { zh: '', syr: '', en: '', rank: '', lessons: L('', 'Isa 61:10-62:6', 'Acts 4:23-32', 'Eph 4:1-17', 'John 15:1-26') },
  'weeks-4': { zh: '', syr: '', en: '', rank: '', lessons: L('', 'Isa 54:1-16', 'Acts 6:1-8', 'Col 2:8-3:4', 'Matt 10:1-16') },
  confessors: { zh: '宣信者星期五', syr: 'ܥܪܘܒܬܐ ܕܡܘܕܝܢܐ', en: 'Friday of the Week of Weeks: the Confessors', rank: '纪念', note: '沙普尔王时代的殉道者', lessons: L('', 'Song of the Three Children 2-35', 'Acts 6:8-8:3', 'Heb 11:3-11, 32-12:3', 'Matt 10:16-34') },
  newsunday: { zh: '新主日', syr: 'ܚܕܒܫܒܐ ܚܕܬܐ', en: 'New Sunday (also Red Sunday)', rank: '', lessons: L('', 'Isa 55:4-end', 'Acts 4:32-5:6', 'Col 1:1-21', 'John 20:19-end') },
  george: { zh: '圣乔治（殉道）', syr: 'ܕܘܟܪܢܐ ܕܡܪܝ ܓܝܘܪܓܝܣ', en: 'Mar Giwargis (George), April 24', rank: '纪念', lessons: L('', 'Dan 6:6-end', 'Acts 12:1-25', 'Phil 1:12-27', 'Matt 10:37-end; 19:27-end') },
  khananya: { zh: '圣哈南尼亚（“狼群中的”）', syr: '', en: 'Mar Khananya (Ananias) ‘of the wolves’', rank: '纪念', kashkul: true },
  qyamta3: { zh: '', syr: '', en: '', rank: '', lessons: L('', 'Isa 56:1-8', 'Acts 5:34-end', 'Eph 1:1-15', 'John 14:1-15') },
  hurmizd: { zh: '设拉子的拉班·霍尔米兹', syr: '', en: 'Raban Hurmizd of Shiraz', rank: '纪念', lessons: 'fri-awa' },
  shmuni: { zh: '什穆尼之子（玛加伯七兄弟）', syr: '', en: 'Sons of Shmuni (Salamone)', rank: '纪念', note: '加下 7 章的殉道者；书中说通常在五月第一个星期二纪念', lessons: 'confessors' },
  qyamta4: { zh: '', syr: '', en: '', rank: '', lessons: L('', 'Isa 49:13-24', 'Acts 8:14-26', 'Eph 1:15-2:2', 'John 16:16-end') },
  qyamta5: { zh: '', syr: '', en: '', rank: '', lessons: L('', 'Isa 49:7-14', 'Acts 9:1-20', 'Heb 10:19-37', 'John 21:1-15') },
  qyamta6: { zh: '圣阿代宗徒', syr: 'ܕܘܟܪܢܐ ܕܡܪܝ ܐܕܝ', en: 'Mar Adai (Addaeus)', rank: '纪念', lessons: L('', 'Isa 51:9-12; 52:7-13', 'Acts 10:1-17', 'Eph 2:4-end', 'John 17') },
  ascension: { zh: '耶稣升天', syr: 'ܥܐܕܐ ܕܣܘܠܩܐ', en: 'Ascension Day', rank: '主节', lessons: L('', '2 Kgs 2:1-16', 'Acts 1:1-15', '1 Tim 1:18-2:end; 3:14-end', 'Luke 24:36-end') },
  qyamta7: { zh: '升天后主日', syr: '', en: 'Sunday after the Ascension', rank: '', lessons: L('', 'Isa 6', 'Acts 1:15-end', 'Phil 1:27-2:12', 'Mark 16:2-end') },
  // —— 宗徒期 ——
  pentecost: { zh: '圣神降临', syr: 'ܥܐܕܐ ܕܦܢܛܩܘܣܛܐ', en: 'Pentecost', rank: '主节', note: '礼仪后另有“敬拜礼”，福音若 4:4–31', lessons: L('Exod 19:1-10; 20:18-22', '', 'Acts 2:1-22', '1 Cor 12:1-28', 'John 14:15-18, 25-27; 15:26-16:16') },
  gold: { zh: '金星期五', syr: 'ܥܪܘܒܬܐ ܕܕܗܒܐ', en: 'Friday of Gold', rank: '', note: '指宗徒大事录第 3 章（“金银我都没有”）', lessons: L('', 'Isa 35:3-end', 'Acts 3', '1 Cor 12:28-13:end', 'Luke 7:1-23') },
  shlihe2: { zh: '', syr: '', en: '', rank: '', lessons: L('', 'Joel 2:15-27', 'Acts 4:5-23', '1 Cor 5:6-6:12', 'Luke 7:31-end') },
  shlihe3: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 1:3-18', 'Isa 1:1-11', '', '1 Cor 7:1-8', 'Luke 10:23-end') },
  shlihe4: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 1:16-34', 'Isa 1:11-21', '', '1 Cor 9:13-end', 'Luke 6:12-47') },
  shlihe5: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 1:33-2:2', 'Isa 1:21-end', '', '1 Cor 14:1-20', 'Luke 12:16-35') },
  shlihe6: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 4:1-10', 'Isa 2:1-22', '', '1 Cor 10:14-33', 'Luke 12:57-13:18') },
  shlihe7: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 4:10-24', 'Isa 5:8-26', '', '1 Cor 15:58-16:end', 'Luke 13:22-end') },
  seventy: { zh: '七十门徒', syr: '', en: 'The Seventy Apostles', rank: '纪念', lessons: L('', 'Isa 41:8-21', 'Acts 13:13-24; 14:20-24', 'Rom 8:28-9:6', 'Matt 10:37-11:15') },
  // —— 夏季期 ——
  qayta1: { zh: '十二宗徒主日（努萨尔德尔）', syr: '', en: 'Sunday of the Twelve Apostles, or Nusardeil', rank: '纪念', lessons: L('', '1 Kgs 18:30-40', 'Acts 5:12-33', '2 Cor 1:8-15', 'Luke 14:1-15') },
  sargis: { zh: '圣塞尔吉乌斯及苏瓦的圣雅各伯', syr: '', en: 'Mar Sargis (Sergius) and Mar Yaqu (James) of Suwa', rank: '纪念', kashkul: true },
  qayta2: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 4:3-41', 'Isa 3:16-4:end', '', '2 Cor 3:4-end', 'Luke 15:4-end') },
  mari: { zh: '圣马里（圣阿代的门徒）', syr: 'ܕܘܟܪܢܐ ܕܡܪܝ ܡܪܝ', en: 'Mar Mari, disciple of Mar Adai', rank: '纪念', kashkul: true },
  qayta3: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 5:1-17', 'Isa 5:1-8', '', '2 Cor 7:1-12', 'John 9:1-39') },
  qayta4: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 5:16-6:4', 'Isa 9:8-end', '', '2 Cor 10', 'Mark 7:1-24') },
  tuma: { zh: '圣多默（宗徒）', syr: 'ܕܘܟܪܢܐ ܕܡܪܝ ܬܐܘܡܐ ܫܠܝܚܐ', en: 'Mar Tuma (St Thomas the Apostle), July 3', rank: '纪念', note: '先知、宗徒书信两栏也可照圣阿巴一世宗主教日', lessons: L('', 'Isa 55:4-57:12', '', 'Eph 3', 'John 20:19-end') },
  transfig: { zh: '耶稣显圣容', syr: 'ܥܐܕܐ ܕܓܠܝܢܐ', en: 'Transfiguration [lit. Revelation], August 6', rank: '主节', lessons: L('', 'Isa 6', 'Acts 1:15-end', '1 Tim 1:18-2:end; 3:14-end', 'Matt 16:24-17:10') },
  qayta5: { zh: '', syr: '', en: '', rank: '', lessons: L('Lev 22:26-23:23', 'Isa 28:14-23', '', '2 Cor 12:14-13:end', 'Luke 16:19-17:11') },
  qayta6: { zh: '', syr: '', en: '', rank: '', lessons: L('Lev 19:1-15', 'Isa 29:13-end', '', '1 Thess 2:1-13', 'Luke 17:5-20') },
  shimun: { zh: '圣西默盎·巴尔·萨巴厄宗主教（殉道）', syr: '', en: 'Mar Shimun Bar Saba’i, Catholicos and Martyr', rank: '纪念', lessons: L('', 'Isa 41:8-17', 'Acts 18:19-19:21', '2 Cor 10:4-end', 'John 15:1-26') },
  qayta7: { zh: '', syr: '', en: '', rank: '', lessons: L('Lev 19:15-end; 20:9-15', 'Isa 30:1-16', '', '1 Thess 2:14-20', 'Luke 18:2-15') },
  // —— 厄里亚期、十架期 ——
  eliya1: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 6:20-7:7', 'Isa 31:4-end', '', '2 Thess 1', 'Luke 18:35-19:11') },
  eliya2: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 7:7-12', 'Isa 30:15-27', '', '2 Thess 2:15-3:end', 'Matt 13:1-9') },
  eliya3: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 7:12-end', 'Isa 32:1-33:7', '', 'Phil 1:12-26', 'Matt 13:24-44') },
  'eliya-fri': { zh: '先知厄里亚及圣依舒雅布', syr: '', en: 'Eliya the Tishbite, and Mar Ishuyaw (Jesusdedit)', rank: '纪念', kashkul: true },
  cross: { zh: '光荣十字圣架', syr: 'ܥܐܕܐ ܕܨܠܝܒܐ', en: 'Feast of the Cross, September 13', rank: '主节', note: '主要纪念寻获十字圣架', lessons: L('', 'Isa 52:13-53:end', 'Acts 2:14-37', '1 Cor 1:18-end', 'Luke 24:13-36') },
  eliya4: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 8:11-end', 'Isa 33:13-end', '', 'Phil 1:27-2:12', 'Matt 4:12-5:17') },
  eliya5: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 9:1-9', 'Isa 25:1-9', '', 'Phil 3:1-15', 'Matt 17:14-end') },
  eliya6: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 9:13-23', 'Isa 25:9-26:20', '', 'Phil 4:4-end', 'Matt 15:21-39') },
  eliya7: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 10:12-end', 'Isa 28:23-29:13', '', '1 Cor 14:26-end', 'Matt 18:1-19') },
  // —— 梅瑟期 ——
  mushe1: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 11:1-13', 'Isa 40:1-18', '', '2 Cor 1:23-2:17', 'Matt 20:1-17') },
  mushe2: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 11:26-12:2', 'Isa 40:18-41:8', '', 'Gal 5:16-end', 'Matt 12:46-end') },
  mushe3: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 12:1-29', 'Isa 41:8-21', '', 'Gal 6', 'John 5:1-19') },
  mushe4: { zh: '', syr: '', en: '', rank: '', lessons: L('Deut 12:29-14:3', 'Isa 41:21-42:5', '', '1 Tim 5:1-17', 'Matt 8:23-9:10') },
  // —— 祝圣教会期 ——
  qudash1: { zh: '', syr: '', en: '', rank: '', note: '又称“进入”：信众从夏季小堂回到圣堂正殿念日课', lessons: L('Exod 40', 'Isa 6', '', '1 Cor 12:28-13:end', 'Matt 16:13-20; 21:12-14') },
  qudash2: { zh: '', syr: '', en: '', rank: '', lessons: L('Exod 39:32-end', '1 Kgs 8:10-30', '', 'Heb 8:1-9:6', 'Matt 12:1-14') },
  qudash3: { zh: '', syr: '', en: '', rank: '', lessons: L('Num 7:1-11', 'Isa 54:1-16', '', 'Heb 9:6-16', 'John 2:12-23') },
  augin: { zh: '圣奥金', syr: '', en: 'Mar Augin', rank: '纪念', kashkul: true },
  qudash4: { zh: '', syr: '', en: '', rank: '', lessons: L('', '1 Kgs 6:1-20; Ezek 42:1-8', '', 'Heb 9:16-end', 'Matt 22:41-23:13') },
  // —— 固定日期（Khudhra 所载、书中“没有专用读经”的圣母日，照书用一月圣母纪念的读经）——
  'mary-may': { zh: '圣母纪念', syr: 'ܕܘܟܪܢܐ ܕܡܪܬܝ ܡܪܝܡ', en: 'Mart Mariam, May 15', rank: '纪念', lessons: 'fri-mary' },
  'mary-fast': { zh: '圣母斋开始', syr: '', en: 'Fast of Mart Mariam begins, August 1', rank: '' },
  'mary-aug': { zh: '圣母纪念', syr: 'ܕܘܟܪܢܐ ܕܡܪܬܝ ܡܪܝܡ', en: 'Mart Mariam, August 15', rank: '纪念', lessons: 'fri-mary' },
  // —— p.282–283 Kashkul 固定日期表里 Maclean 时仍在守的（标星号已废的不收）；没有专用读经 ——
  'local-giwargis-mar': { zh: '圣乔治', syr: 'ܕܘܟܪܢܐ ܕܡܪܝ ܓܝܘܪܓܝܣ', en: 'Mar Giwargis (March, first Wednesday)', rank: '', kashkul: true, local: true },
  'local-shimun': { zh: '圣西默盎·巴尔·萨巴厄（殉道）', syr: '', en: 'Mar Shimun Bar Saba’i, martyr (April 15)', rank: '', kashkul: true, local: true, note: '另见夏季期第六主日后的星期五' },
  'local-quriaqus': { zh: '圣基利科及其母朱利达', syr: '', en: 'Mar Quriaqus (Cyriac) and Yuliti (Julitta) his mother (July 15)', rank: '', kashkul: true, local: true },
  'local-mary-nativity': { zh: '圣母诞辰（及其父母若亚敬、亚纳）', syr: '', en: 'Nativity of Mart Mariam, and Yunakhir and Khana her parents (September 8)', rank: '', kashkul: true, local: true },
  'local-shalita': { zh: '圣沙利塔（圣奥金的门徒）', syr: '', en: 'Mar Shalita, disciple of Mar Augin (September 19)', rank: '', kashkul: true, local: true },
  'local-giwargis-oct': { zh: '圣乔治', syr: 'ܕܘܟܪܢܐ ܕܡܪܝ ܓܝܘܪܓܝܣ', en: 'Mar Giwargis (October, first Monday)', rank: '', kashkul: true, local: true },
  'local-pithiun': { zh: '拉班·皮提翁（殉道，反对祆教祭司）', syr: '', en: 'Raban Pithiun, martyr, opponent of the Magi (October 25)', rank: '', kashkul: true, local: true },
  'local-cyprian': { zh: '圣基普利安（殉道）', syr: '', en: 'Mar Qupriánus (Cyprian), martyr (November 1)', rank: '', kashkul: true, local: true, note: 'Maclean 说大概是迦太基主教' },
  'local-audishu': { zh: '圣奥迪舒', syr: '', en: 'Mar Audishu (November 15)', rank: '', kashkul: true, local: true, note: '书中注“传统”' },
  'local-quriaqus-dec': { zh: '圣基利科（在波斯殉道）；圣师亚巴郎', syr: '', en: 'Mar Quriaqus (Cyriac), ‘killed by Halinus in Persia’; Mar Auraham (Abraham), Doctor (December 22)', rank: '', kashkul: true, local: true },
}
