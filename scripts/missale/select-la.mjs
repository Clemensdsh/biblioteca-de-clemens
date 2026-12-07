// 拉丁弥撒格式（missal-la.json 的 tempore 部分）按“礼仪时期/周/星期”建索引，供按日期选取。
// 用法：node --experimental-transform-types --no-warnings scripts/missale/select-la.mjs [YYYY-MM-DD ...]
//
// 键的约定（idx 的键 → form 序号列表）：
//   adv:W:D / quad:W:D / pasc:W:D / per:W:0   季节·周·星期（0=主日）；per:34:D 为第三十四周平日（主日是基督君王）
//   die:M-D                                   固定日期（12/17–24、12/29–31、1/1）
//   nat:vig|nocte|aurora|die                  圣诞四台弥撒；nat:sfam 圣家；nat:dom2 圣诞后第二主日
//   epi:vig|die                               主显节；natfer:D（D=1..6）圣诞期平日（1/2 起至主受洗前），natfer:D:post 为主显节后的集祷经等
//   bapt                                      主受洗
//   hs:0|1|2|3                                圣枝主日、圣周一至三；hs:chrism 圣油弥撒
//   tri:cena                                  主的晚餐；tri:vigil 复活前夕（无进堂咏）；pasc:1:0 复活节当日；pasc:1:D 复活八日庆期
//   asc:vig|die、pent:vig|die                 升天、五旬节
//   sol:trin|corpus|cor|regis                 圣三、圣体圣血、圣心、基督君王
//   ?:N                                       未识别（应为空，--check 时报错）
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { seasonDay } from '../../features/missale/calendar.ts'

const here = dirname(fileURLToPath(import.meta.url))
const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16, XVII: 17, XVIII: 18, XIX: 19, XX: 20, XXI: 21, XXII: 22, XXIII: 23, XXIV: 24, XXV: 25, XXVI: 26, XXVII: 27, XXVIII: 28, XXIX: 29, XXX: 30, XXXI: 31, XXXII: 32, XXXIII: 33, XXXIV: 34 }
const WD = { secunda: 1, tertia: 2, quarta: 3, quinta: 4, sexta: 5, sabbato: 6 }
const WDR = { II: 1, III: 2, IV: 3, V: 4, VI: 5 }
const MONTH = { ianuarii: 1, februarii: 2, martii: 3, aprilis: 4, maii: 5, iunii: 6, iulii: 7, augusti: 8, septembris: 9, octobris: 10, novembris: 11, decembris: 12 }

// 标题行（标题行可能夹在上一个格式的尾部文字与本格式之间，故在 heading 中顺序扫描，取最后一次命中）。
// 返回 { sub?: 上下文, key?: 键, ctx?: 季节上下文 }
function scanLine(l, st) {
  let m
  if (/^(DOMINICA \w+ (ADVENTUS|IN QUADRAGESIMA|PASCHÆ|“)|FERIA QUARTA CINERUM|HEBDOMADA \w+ “|TEMPUS QUADRAGESIMÆ|IN BAPTISMATE DOMINI)/.test(l)) st.sub = null
  if (/^IN NATIVITATE DOMINI$/.test(l)) { st.sub = 'nat'; return }
  if (/^IN EPIPHANIA DOMINI$/.test(l)) { st.sub = 'epi'; return }
  if (/^IN ASCENSIONE DOMINI$/.test(l)) { st.sub = 'asc'; return }
  if (/^DOMINICA PENTECOSTES$/.test(l)) { st.sub = 'pent'; return }
  if (/^(DOMINICA PASCHÆ|VIGILIA PASCHALIS IN NOCTE SANCTA)$/.test(l)) { st.sub = 'easter'; if (/^VIGILIA/.test(l)) return 'tri:vigil'; return }
  if (/^IN FERIIS TEMPORIS NATIVITATIS$/.test(l)) { st.sub = 'natfer'; return }
  if ((m = /^Ad Missam in (Vigilia|nocte|aurora|die)$/.exec(l))) {
    const w = m[1] === 'Vigilia' ? 'vig' : m[1]
    if (st.sub === 'easter') return m[1] === 'die' ? 'pasc:1:0' : undefined
    if (['nat', 'epi', 'asc', 'pent'].includes(st.sub)) return `${st.sub}:${w}`
    return
  }
  if (/^Ad Missam chrismatis$/.test(l)) return 'hs:chrism'
  if (/^Ad Missam vespertinam$/.test(l)) return 'tri:cena'
  if (/^FERIA V IN CENA DOMINI$/.test(l)) return 'tri:cena'
  if (/^DOMINICA IN PALMIS/.test(l)) return 'hs:0'
  if ((m = /^FERIA (II|III|IV) HEBDOMADÆ SANCTÆ$/.exec(l))) return `hs:${WDR[m[1]]}`
  if ((m = /^FERIA (II|III|IV|V|VI) INFRA OCTAVAM PASCHÆ$/.exec(l))) return `pasc:1:${WDR[m[1]]}`
  if (/^SABBATO INFRA OCTAVAM PASCHÆ$/.test(l)) return 'pasc:1:6'
  if (/^S\. FAMILIÆ IESU, MARIÆ ET IOSEPH$/.test(l)) return 'nat:sfam'
  if (/^DOMINICA II POST NATIVITATEM$/.test(l)) return 'nat:dom2'
  if (/^IN BAPTISMATE DOMINI$/.test(l)) return 'bapt'
  if (/^SANCTISSIMÆ TRINITATIS$/.test(l)) return 'sol:trin'
  if (/CORPORIS ET SANGUINIS|Feria V post Ss\.mam Trinitatem/.test(l)) return 'sol:corpus'
  if (/^SACRATISSIMI CORDIS IESU$/.test(l)) return 'sol:cor'
  if (/^UNIVERSORUM REGIS$/.test(l)) return 'sol:regis'
  if (st.sub === 'natfer' && (m = /^Feria (secunda|tertia|quarta|quinta|sexta)$/.exec(l))) return `natfer:${WD[m[1]]}`
  if (st.sub === 'natfer' && /^Sabbato$/.test(l)) return 'natfer:6'
}

export function loadTempore() {
  const forms = JSON.parse(readFileSync(join(here, 'out', 'parsed', 'missal-la.json'), 'utf8')).tempore
  const idx = {} // key → form 序号列表（同键多次出现保留列表）
  const add = (k, i) => { (idx[k] ||= []).push(i) }
  let ctx = { season: null, week: 0 }
  const st = { sub: null }
  let lastNatfer = null
  forms.forEach((f, i) => {
    const heads = f.heading.map(l => l.replace(/\s+\d{2,4}\s*$/, '').trim())
    // 1) 特殊日子：顺序扫描标题，取最后一次命中
    let special = null
    for (const l of heads) { const k = scanLine(l, st); if (k) special = k }
    // 2) 一般标题：从后往前找第一个符合的
    let t = null
    for (let j = heads.length - 1; j >= 0 && !t; j--) {
      const l = heads[j]
      if (/^(DOMINICA|Dominica) /.test(l) || /^(Feria|FERIA|SABBATO|Sabbato)\b/.test(l) || /^Die \d+ /.test(l) || /^IN /.test(l)) t = l
    }
    f._title = t
    // 页码兜底：逾越节三日部分的标题行不在 heading 里（复活前夕、复活节当日）；第 1、34 周平日格式的标题只是一句说明
    if (f.page === 223 && !f.blocks.some(b => b.key === 'introit')) special = 'tri:vigil'
    if (f.page === 224 && f.blocks.some(b => b.key === 'introit')) special = 'pasc:1:0'
    if (/Dominica prima “ ?per annum ?” fit festum/.test(heads.join(' '))) special = 'per:1:0'
    if (/Dominica ultima “ ?per annum ?” fit sollemnitas/.test(heads.join(' '))) special = 'per:34:wd'
    let m
    const hasIntroit = f.blocks.some(b => b.key === 'introit')
    const hasCollect = f.blocks.some(b => b.key === 'collect')
    // 主显节后平日的“后半”（没有进堂咏与集祷经，只有颂谢词、领主咏、领圣体后经）：并入上一个圣诞期平日
    if (!hasIntroit && !hasCollect && lastNatfer && /Post sollemnitatem Epiphaniæ/.test(heads.join(' '))) {
      add(`${lastNatfer}:post`, i)
      return
    }
    if (!hasIntroit && special !== 'tri:vigil') { add(`?:${i}`, i); return }
    if (special) {
      add(special, i)
      if (special.startsWith('natfer:')) lastNatfer = special
      else lastNatfer = null
      if (special === 'pasc:1:0') ctx = { season: 'pasc', week: 1 }
      return
    }
    t = f._title
    if (t && (m = /^DOMINICA (\w+) ADVENTUS/.exec(t))) { ctx = { season: 'adv', week: ROMAN[m[1]] }; add(`adv:${ctx.week}:0`, i) }
    else if (t && (m = /^DOMINICA (\w+) IN QUADRAGESIMA/.exec(t))) { ctx = { season: 'quad', week: ROMAN[m[1]] }; add(`quad:${ctx.week}:0`, i) }
    else if (t && (m = /^DOMINICA (\w+) PASCHÆ/.exec(t))) { ctx = { season: 'pasc', week: ROMAN[m[1]] }; add(`pasc:${ctx.week}:0`, i) }
    else if (t && (m = /^DOMINICA (\w+) “ ?PER ANNUM ?”/.exec(t))) { ctx = { season: 'per', week: ROMAN[m[1]] }; add(`per:${ctx.week}:0`, i) }
    else if (t && /^Dominica ultima “ ?per annum ?”$/.test(t)) add('sol:regis', i)
    else if (t && (m = /^HEBDOMADA (\w+) “ ?PER ANNUM/.exec(t))) { ctx = { season: 'per', week: ROMAN[m[1]] }; add(`per:${ctx.week}:0`, i) }
    else if (t && (m = /^Die (\d+) (\w+)/.exec(t))) add(`die:${MONTH[m[2]]}-${m[1]}`, i)
    else if (t && /^FERIA QUARTA CINERUM/.test(t)) add('quad:0:3', i)
    else if (t && (m = /^(?:Feria (quinta|sexta)|Sabbato) post Cineres/.exec(t))) add(`quad:0:${m[1] ? WD[m[1]] : 6}`, i)
    else if (t && (m = /^(?:Feria|FERIA) (secunda|tertia|quarta|quinta|sexta)\b/i.exec(t)) && ctx.season) add(`${ctx.season}:${ctx.week}:${WD[m[1].toLowerCase()]}`, i)
    else if (t && /^Sabbato\b/i.test(t) && ctx.season) add(`${ctx.season}:${ctx.week}:6`, i)
    else add(`?:${i}`, i)
  })
  return { forms, idx }
}

/** 返回 { main, alts }：main 为默认格式序号，alts 为同日可选的其他格式（如圣诞四台弥撒、复活前夕）。 */
// opts.epiphany：'jan6'（普世礼历：1 月 6 日，主受洗为其后的主日）或 'sunday'（1 月 2–8 日之间的主日；该主日为 7、8 日时，主受洗在次日星期一）。
export function pickAll(db, date, opts = {}) {
  const mode = opts.epiphany || 'jan6'
  const s = seasonDay(date)
  const t = new Date(date + 'T00:00:00Z')
  if (t.getUTCMonth() === 0 && t.getUTCDate() <= 13) {
    const day = 86400000
    const y = t.getUTCFullYear()
    const jan = n => Date.UTC(y, 0, n)
    const wd = n => new Date(jan(n)).getUTCDay()
    const E = mode === 'sunday' ? 2 + ((7 - wd(2)) % 7) : 6
    const B = mode === 'sunday' ? (E >= 7 ? E + 1 : E + 7) : E + ((7 - wd(E)) % 7 || 7)
    const n = t.getUTCDate()
    const get = k => db.idx[k]?.[0]
    const R = (main, ...alts) => ({ main, alts: alts.filter(x => x != null) })
    if (n === 1) return R(get('die:1-1'))
    if (n === E) return R(get('epi:die'), get('epi:vig'))
    if (n === B) return R(get('bapt'))
    if (n < E && s.weekday === 0) return R(get('nat:dom2'))
    if (n < B) return R(get(`natfer:${s.weekday}`)) // 1/2 至主受洗前的圣诞期平日（主显节后的集祷经见 :post）
    const ref = new Date(jan(B)).getUTCDay() === 0 ? B : B - 1
    return R(get(`per:${Math.floor((jan(n) - jan(ref)) / (7 * day)) + 1}:0`))
  }
  const md = `${t.getUTCMonth() + 1}-${t.getUTCDate()}`
  const get = k => db.idx[k]?.[0]
  const R = (main, ...alts) => ({ main, alts: alts.filter(x => x != null) })
  const day = 86400000
  const easter = new Date(s.easter + 'T00:00:00Z').getTime()
  const off = Math.round((t.getTime() - easter) / day) // 距复活节的天数
  if (s.season === 'adventus') return R(s.lateAdvent && s.weekday !== 0 ? get(`die:${md}`) : get(`adv:${s.week}:${s.weekday}`))
  if (s.season === 'nativitas') {
    if (md === '12-25') return R(get('nat:die'), get('nat:nocte'), get('nat:aurora'), get('nat:vig'))
    if (md === '12-24') return R(get('die:12-24'), get('nat:vig')) // 12/24 的上午弥撒是将临期，晚上才是圣诞前夕
    if (md === '1-1') return R(get('die:1-1'))
    if (md === '1-6') return R(get('epi:die'), get('epi:vig'))
    if (s.weekday === 0) {
      if (md === '1-2' || md === '1-3' || md === '1-4' || md === '1-5' || md === '1-7' || md === '1-8') return R(get('epi:die')) // 主显节移至主日（待按各地规定核对）
      if (md === '1-9' || md === '1-10' || md === '1-11' || md === '1-12' || md === '1-13') return R(get('bapt'))
      const a = new Date(date + 'T00:00:00Z'); a.setUTCDate(a.getUTCDate() - 1)
      return R(s.week === 1 ? get('nat:sfam') : get('nat:dom2'))
    }
    if (md === '12-29' || md === '12-30' || md === '12-31') return R(get(`die:${md}`))
    if (md === '12-26' || md === '12-27' || md === '12-28') return R(undefined) // 圣斯德望等（Sanctis）
    if (s.afterEpiphany || (t.getUTCMonth() === 0 && t.getUTCDate() >= 2)) {
      // 1/2 至主受洗前：圣诞期平日（主显节后另加集祷经）
      return R(get(`natfer:${s.weekday}`))
    }
    return R(undefined)
  }
  if (s.season === 'quadragesima') return R(get(`quad:${s.week}:${s.weekday}`))
  if (s.season === 'hebdomada-sancta') return R(s.weekday === 0 ? get('hs:0') : get(`hs:${s.weekday}`), s.weekday === 4 ? get('hs:chrism') : null)
  if (s.season === 'triduum') return R(s.weekday === 4 ? get('tri:cena') : undefined, s.weekday === 4 ? get('hs:chrism') : null, s.weekday === 6 ? get('tri:vigil') : null) // 周五苦难礼仪无进堂咏，格式未接
  if (s.season === 'pascha') {
    if (off === -1) return R(get('tri:vigil'))
    if (off >= 0 && off <= 6) return R(get(`pasc:1:${off === 0 ? 0 : s.weekday}`), off === 0 ? get('tri:vigil') : null)
    const ascOff = opts.ascension === 'sunday' ? 42 : 39 // 升天节：周四（普世）或第七主日（中国、台湾等）
    if (off === ascOff) return R(get('asc:die'), get('asc:vig'))
    if (off === 49) return R(get('pent:die'), get('pent:vig'))
    if (s.weekday === 6 && off === 48) return R(get(`pasc:${s.week}:6`), get('pent:vig'))
    return R(get(`pasc:${s.week}:${s.weekday}`))
  }
  // 常年期
  const pent = easter + 49 * day
  const sinceP = Math.round((t.getTime() - pent) / day)
  if (sinceP === 7) return R(get('sol:trin'))
  if (sinceP === (opts.corpus === 'sunday' ? 14 : 11)) return R(get('sol:corpus')) // 圣体圣血节：周四或其后主日
  if (sinceP === 19) return R(get('sol:cor'))
  if (s.week === 34 && s.weekday === 0) return R(get('sol:regis'))
  if (s.week === 34) return R(get('per:34:wd'))
  return R(get(`per:${s.week}:0`))
}

export function pick(db, date, opts) { return pickAll(db, date, opts).main }

if (process.argv[1] && process.argv[1].endsWith('select-la.mjs')) {
  const db = loadTempore()
  const un = Object.keys(db.idx).filter(k => k.startsWith('?'))
  console.log('键数', Object.keys(db.idx).length, '；未识别', un.length)
  for (const k of un) { const f = db.forms[db.idx[k][0]]; console.log('  ', k, 'p' + f.page, f.blocks.map(b => b.key.slice(0, 3)).join(','), JSON.stringify(f.heading.slice(-2))) }
  for (const date of process.argv.slice(2)) {
    const { main, alts } = pickAll(db, date)
    const f = main == null ? null : db.forms[main]
    console.log(date, main, f?._title, f?.blocks.map(b => b.key.slice(0, 3)).join(','), f?.blocks[0]?.ref, '| 备选', alts.join(','))
  }
}
