// Synced from officium-engine/src/engine/hours/horas.ts via tools/bundle/sync-to-site.ts.
// Port of the parts of divinum-officium (commit 515a213f) that turn a script line into text, for
// Rubrics 1960, Latin, Office, the settings do-export.pl runs with ($expand 'tota', $column 1,
// $Ck 0, $missa 0, $votive 'Hodie', no GABC):
//   horas.pl        resolve_refs, adjust_refs, getantcross, depunct, Septuagesima_vesp,
//                   triduum_gloria_omitted, ant123_special, canticum, getordinarium,
//                   postprocess_ant / _vr / _short_resp, alleluia_required
//   webdia.pl       getunit, expand, setfont, setcross, setvrbar
//   horasscripts.pl the & script functions
//   Scripting.pm    dispatch_script_function, parse_script_arguments
//   dialogcommon.pl chompd
//
// Display settings: with the empty setup do-export.pl runs with, every font ($redfont,
// $largefont, $smallblack, $smallfont, $initiale) is undef, so setfont() returns its text
// unchanged except for the literal 'italic' font; $nonumbers, $noinnumbers, $noflexa,
// $nofancychars, $priest, $psalmvar, $oldhymns are all false (tools/difftest/lang-consts.pl).
//
// Branches that only run for other versions, GABC, $Ck, other expand modes or the missa are left
// out, as in precedence.ts; where a Perl condition mixes them in, only the 1960 value is kept.
import { dayOfWeek, getSday, nextday } from '../../do/date'
import { processConditionalLines } from '../../do/conditionals'
import { perlNum as n, perlSplit, perlStr as s, perlTrue as t } from '../../do/perl'
import type { Sections } from '../../do/setupstring'
import { type FlatFile, selectSections } from '../../flatten/flatten'
import { type EngineData, Precedence } from '../precedence'
import type { OfficeState, PV } from '../state'
import { END, FlipFlop, splitWords } from './perlre'
import { OMIT_RE, TextTools } from './texttools'

export interface HoursData extends EngineData {
  /** flattened data file by path relative to web/www/horas ("Ordinarium/Prima.txt", "Latin/...") */
  flat: (path: string) => FlatFile | undefined
}

const split = (sep: RegExp, v: PV) => perlSplit(s(v), sep)
const rx = (re: RegExp, v: PV) => re.test(s(v))

/** chompd(): chomp, then remove \r */
export const chompd = (v: PV) => s(v).replace(/\n$/u, '').replace(/\r/gu, '')

/** setfont($font, $text) for the fonts in force: only 'italic' is non-empty */
export function setfont(font: string, text: string): string {
  if (!font) return text
  if (font === 'italic') return text ? `<FONT ><I>${text}</I></FONT>` : '<FONT >'
  throw new Error(`setfont: font ${font} not ported`)
}

/** setcross($line) */
export function setcross(line: string): string {
  return line.replace(/ (\+{1,3}) /gu, (_m, p: string) =>
    ` <span style='color:red; font-size:1.25em'>${p === '+++' ? '✙︎' : p === '++' ? '+' : '✠'}</span> `)
}

/** setvrbar($line) */
export function setvrbar(line: string): string {
  return line.replace(/^V\./gu, '℣.').replace(/^R\./gu, '℟.')
}

/** depunct($item) */
export function depunct(item: string): string {
  return item.replace(/[.,:?!"';*()]/gu, '').replace(/[áÁ]/gu, 'a').replace(/[éÉ]/gu, 'e').replace(/[íí]/gu, 'i')
    .replace(/[Jj]/gu, c => (c === 'J' ? 'I' : 'i')).replace(/[óöõÓÖÔ]/gu, 'o').replace(/[úüûÚÜÛ]/gu, 'u')
    .replace(/æ/gu, 'ae').replace(/œ/gu, 'oe')
}

/**
 * parse_script_arguments($list_str). An argument that matches neither form yields `$1 || $2` of
 * the last successful match outside the map block (captures are dynamically scoped per
 * iteration, checked with Perl): in expand() that is its own /(.*?)(?:[(](.*)[)])?$/, so `outer`
 * is [function name, argument string].
 */
export function parseScriptArguments(list: string | undefined, outer: [PV, PV]): PV[] {
  if (list === undefined) return []
  const parts = list.split(/,(?=(?:[^']|'[^']*')*$)/u)
  while (parts.length && parts[parts.length - 1] === '') parts.pop()
  return parts.map((p) => {
    const m = /'(.*)'|(-?\d+)/u.exec(p)
    const [g1, g2] = m ? [m[1], m[2]] : outer
    return t(s(g1)) ? g1 : g2
  })
}

// flip-flops of postprocess_short_resp (their state outlives the call, as in Perl)
const FF_SHORT_RESP = new FlipFlop(true)
const FF_SHORT_RESP_VR = new FlipFlop(false)

export type ScriptFn = (args: PV[]) => string

export class Horas extends Precedence {
  declare protected d: HoursData
  tt!: TextTools

  // package globals used by the hour scripts
  /** our @s: the script being built by specials() */
  s: string[] = []
  label: PV = ''
  comment: PV = ''
  column = 1
  psalmnum1 = 0
  psalmnum2 = 0
  octavam: PV = ''
  litaniaflag: PV = undefined
  /** $main::precesferiales (set by preces()) */
  precesferiales: PV = undefined
  /** the file lexical `my $precesferiales` of horasscripts.pl */
  precesferialesScripts: PV = undefined
  /** $psalmline1: global assigned in getantcross */
  private psalmline1: PV = undefined

  constructor(state: OfficeState, data: HoursData) {
    super(state, data)
  }

  // ---- data ------------------------------------------------------------------------------

  /** setupstring('Latin', $fname) as a hash (undef/'' -> {}) */
  ss(fname: string): Sections {
    return this.d.loader.setupstring('Latin', fname) ?? {}
  }

  /** do_read() of a raw file (relative to web/www/horas); [] if missing */
  doRead(path: string): string[] {
    const f = this.d.flat(path)
    if (!f) return []
    if (!f.raw) throw new Error(`${path}: no raw lines in the flattened data`)
    return [...f.raw]
  }

  /** checkfile('Latin', $file) path (the English/Latin fallbacks only matter for missing files) */
  checkfile(file: string): string { return `Latin/${file}` }

  /** load_languages_data(): preload with the context current at that point (before precedence) */
  loadLanguagesData() {
    this.tt = new TextTools({
      prayers: this.ss('Psalterium/Common/Prayers.txt'),
      rubrics: this.ss('Psalterium/Common/Rubricae.txt'),
      preces: this.ss('Psalterium/Special/Preces.txt'),
      translate: this.ss('Psalterium/Common/Translate.txt'),
    })
    this.ss('Psalterium/Comment.txt') // omit_regexp: loaded (and cached) here
  }

  /** setsecondcol(): %winner2 etc. are never read with $lang1 eq $lang2, but officestring() runs */
  setsecondcol() {
    const st = this.st
    if (t(s(st.winner))) this.officestring(st.winner, rx(/tempora/iu, st.winner) && n(st.vespera) === 1)
    if (t(s(st.commemoratio))) this.officestring(st.commemoratio, rx(/tempora/iu, st.commemoratio) && n(st.cvespera) === 1)
    if (t(s(st.commune))) this.officestring(st.commune)
    if (t(s(st.scriptura))) this.officestring(st.scriptura)
  }

  // ---- horas.pl --------------------------------------------------------------------------

  /** Septuagesima_vesp */
  septuagesimaVesp(): boolean {
    const st = this.st
    return n(st.dayofweek) === 6 && /Vespera/iu.test(st.hora)
      && ((n(st.vespera) === 1 && rx(/Quadp1/u, st.dayname[0])) || (n(st.vespera) === 3 && rx(/Quadp1-0/u, st.cwinner)))
  }

  /** triduum_gloria_omitted */
  triduumGloriaOmitted(): boolean {
    const st = this.st
    return rx(/Quad6/iu, st.dayname[0]) && n(st.dayofweek) > 3 && n(st.vespera) !== 1
  }

  /** getantcross($psalmline, $antline) */
  getantcross(psalmlineIn: string, antlineIn: string): string {
    const psalmline = splitWords(psalmlineIn)
    const antline = splitWords(antlineIn)
    let pind = 0
    let aind = 0
    this.psalmline1 = psalmlineIn
    let out = ''
    while (aind < antline.length && pind < psalmline.length) {
      const item1 = depunct(psalmline[pind])
      pind++
      if (!t(item1)) continue
      const item2 = depunct(antline[aind])
      aind++
      if (!t(item2)) { pind--; continue }
      if (!perlMatchI(item1, item2)) return s(this.psalmline1)
      out += ` ${psalmline[pind - 1]}`
    }
    if (aind < antline.length && pind === psalmline.length) return s(this.psalmline1)
    while (pind < psalmline.length && !t(depunct(psalmline[pind]))) out += ` ${psalmline[pind++]}`
    out += ' /:‡:/'
    while (pind < psalmline.length) out += ` ${psalmline[pind++]}`
    return out
  }

  /** adjust_refs($name, $lang) */
  adjustRefs(name: string): string {
    const st = this.st
    if (/&Gloria/u.test(name) && rx(/Requiem gloria/iu, st.rule)) return '$Requiem'
    // sic: `A || B && C && D` binds as `A || (B && C && D)`
    if ((/&Gloria$/iu.test(name) && this.triduumGloriaOmitted())
      || (/&Gloria[12]/iu.test(name) && rx(/(Quad[56])/iu, st.dayname[0]) && !rx(/Sancti/iu, st.winner) && !rx(/Gloria responsory/iu, st.rule)))
      return setfont('', this.tt.translate('Gloria omittitur'))
    if ((/&Dominus_vobiscum1/iu.test(name) && this.preces('Dominicales et Feriales')) || /&Dominus_vobiscum2/iu.test(name)) {
      const text = this.tt.prayer('Dominus')
      return s(split(/\n/u, text)[4])
    }
    return name
  }

  /** resolve_refs($text_of_block, $lang) */
  resolveRefs(text: string): string {
    const lines = split(/\n/u, text)
    if (lines.length && OMIT_RE.test(lines[0])) {
      lines[0] = lines[0].replace(/^\s*#/u, '!!!')
    }
    else if (lines.length) {
      // s/^\s*(\#.*)(\{.*\})?\s*$/'!!' . substr(translate($1, $lang), 1) . $2/e  ($2 is always empty)
      lines[0] = lines[0].replace(/^\s*(#.*)(\{.*\})?\s*$/u, (_m, a: string, b?: string) => `!!${this.tt.translate(a).slice(1)}${b ?? ''}`)
    }
    const resolved: string[] = []
    let merged = ''
    for (let it = 0; it < lines.length; it++) {
      let line = this.adjustRefs(lines[it])
      line = line.replace(/\s+$/u, '').replace(/^\s+/u, '')
      const mergeWithNext = /~$/u.test(line)
      if (mergeWithNext) line = line.replace(/~$/u, '')

      if (/^[#$&]/u.test(line)) {
        line = line.replace(/\./gu, '')
        if (/psalm/u.test(line) && it > 0 && /^\s*Ant\. /iu.test(lines[it - 1])) {
          line = this.expand(line, lines[it - 1])
          if (/‡/u.test(line)) resolved[resolved.length - 1] = `${resolved.at(-1) ?? ''} ${setfont('', '‡')}`
        }
        else {
          line = this.expand(line)
        }
        if (!/<input/iu.test(line)) line = this.resolveRefs(line)
      }

      if (/^Ant\./u.test(line)) line = line.replace(new RegExp(`(\\p{L}|\\p{M}|\\p{N}|\\p{Pc})${END}`, 'u'), '$&.')

      let m = /^(R\.br\.|R\.|V\.|Ant\.|Benedictio\.|Absolutio\.|Responsorium\.)([^\n]*)/u.exec(line)
      if (m) {
        let h = setvrbar(m[1])
        h = h.replace(/(Benedictio|Absolutio)/u, (_x, w: string) => this.tt.translate(w))
        line = setfont('', h) + m[2]
      }
      line = setcross(line)

      if ((m = /^!!!([^\n]*)/u.exec(line))) {
        line = setfont('', m[1])
      }
      else if ((m = /^!!([^\n]*)/u.exec(line))) {
        let l = m[1]
        let suffix = ''
        const sm = /(\{[^:][^\n]*?\})/u.exec(l)
        if (sm) { l = l.replace(sm[1], ''); suffix = setfont('', sm[1]) }
        line = `${setfont('', l)} ${suffix}\n`
      }
      else if ((m = /^!([^\n]*)/u.exec(line))) {
        let l = m[1]
        let suffix = ''
        let sm = /(\s*\{[^:][^\n]*?\})/u.exec(l)
        if (sm) { l = l.replace(sm[1], ''); suffix = setfont('', sm[1]) }
        sm = /(\s*\[[^:][^\n]*?\])/u.exec(l)
        if (sm) { l = l.replace(sm[1], ''); suffix = setfont('', sm[1]) }
        line = setfont('', l) + suffix
      }
      else if ((m = /^r\.\s*([^\n]\.?)([^\n]*)/u.exec(line))) {
        line = setfont('', m[1]) + m[2]
      }
      else if ((m = /^v\.\s*([^\n]*)/u.exec(line) ?? /\{:[^\n]*?:\}\s*v\.\s*([^\n]*)/u.exec(line))) {
        line = m[1]
        line = setfont('', [...line].slice(0, 1).join('')) + [...line].slice(1).join('')
      }

      if (/\/:[^\n]*«[^\n]*»[^\n]*:\//u.test(line)) line = line.replace(/«\s?([^\n]*?)\s?»/gu, `<span class='nigra'>$1</span>`)
      line = line.replace(/\/:([^\n]*?):\//gu, (_x, a: string) => setfont('', a))
      line = line.replace(/\[([æaeiou]m?)\]/gu, (_x, a: string) => setfont('italic', a))

      if (mergeWithNext) merged += `${line} `
      else {
        resolved.push(merged + line)
        merged = ''
      }
    }
    resolved.push('')
    let block = resolved.join('<br/>\n')
    block = block.replace(/<br\/>\s*<br\/>/giu, '<br/>')
    block = block.replace(/<\/P>\s*<br\/>/giu, '</P>')
    return block
  }

  /** alleluia_required($dayname, $votive) */
  alleluiaRequired(): boolean {
    return rx(/Pasc/iu, this.st.dayname[0]) && !/C(?:9|12)/u.test(this.st.votive)
  }

  /** postprocess_ant(\$ant, $lang) */
  postprocessAnt(ant: string): string {
    if (!t(ant)) return ant
    if (this.alleluiaRequired()) return this.tt.ensureSingleAlleluia(ant) ?? ant
    return ant
  }

  /** postprocess_vr(\$vr, $lang) */
  postprocessVr(vr: string): string {
    if (!t(vr)) return vr
    if (this.alleluiaRequired()) {
      // split(/(?=^\s*R\/?\.)/m, $$vr): only the first two pieces are kept
      const parts = perlSplit(vr, /(?=^\s*R\/?\.)/mu)
      const versicle = this.tt.ensureSingleAlleluia(parts[0])
      const response = this.tt.ensureSingleAlleluia(parts[1])
      return `${s(versicle)}\n${s(response)}`
    }
    return vr
  }

  /** postprocess_short_resp(\@capit, $lang): modifies the array */
  postprocessShortResp(capit: string[]): void {
    for (let i = 0; i < capit.length; i++) capit[i] = capit[i].replace(/&Gloria1?/u, '&Gloria1')
    const st = this.st
    if (this.alleluiaRequired() || (rx(/Responsory Breve cum Alleluja/u, st.rule) && /Tertia|Sexta|Nona/u.test(st.hora))) {
      let rlines = 0
      for (let i = 0; i < capit.length; i++) {
        const cur = () => capit[i]
        if (FF_SHORT_RESP.test(() => /^R\.br\./u.test(cur()), () => /^R\./u.test(cur()) && ++rlines >= 3)) {
          if (FF_SHORT_RESP_VR.test(() => /^V\./u.test(cur()), () => /^R\./u.test(cur())) && /^R\./u.test(cur())) {
            capit[i] = `R. ${this.tt.prayer('Alleluia Duplex')}`
          }
          else if (/^R\./u.test(cur())) {
            capit[i] = this.tt.ensureDoubleAlleluia(cur())
          }
        }
        else if (/^[VR]\./u.test(cur()) && !rx(/Responsory Breve cum Alleluja/u, st.rule)) {
          capit[i] = this.tt.ensureSingleAlleluia(cur()) ?? cur()
        }
      }
    }
  }

  /** getordinarium($lang, $command) */
  getordinarium(command: string): string[] {
    command = command.replace(/Vesperae/u, 'Vespera')
    if (/Tertia|Sexta|Nona/iu.test(command)) command = 'Minor'
    const f = this.d.flat(`Ordinarium/${command}.txt`)
    const script: string[] = f ? JSON.parse(selectSections(f, this.veroValues())['']) : []
    if (!script.length) this.st.error = `Ordinarium/${command}.txt cannot be opened or gives an empty script.`
    return ['#Prelude', '', ...script]
  }

  // ---- webdia.pl ---------------------------------------------------------------------------

  /** getunit(\@s, $ind) with $Ck false */
  getunit(script: readonly PV[], ind: number): [string, number] {
    let text = ''
    while (ind < script.length) {
      const line = chompd(script[ind])
      ind++
      if (t(line) && !/^\s+$/u.test(line)) {
        text += `${line}\n`
        continue
      }
      if (!t(text)) continue
      break
    }
    return [text, ind]
  }

  /** expand($line, $lang, $antline) with $expand 'tota' */
  expand(line: string, antline?: string): string {
    line = line.replace(/^\s+/u, '').replace(/\s+$/u, '')
    const m = /^([&$](?:rubrica |Preces )?)/u.exec(line)
    if (!m) return line
    const sigil = m[1]
    line = line.slice(sigil.length)
    if (sigil === '&') {
      const [, fname, argString] = /^([\s\S]*?)(?:[(]([\s\S]*)[)])?$/u.exec(line) ?? []
      const args = [...parseScriptArguments(argString, [fname, argString]), 'Latin']
      if (t(antline)) args.push(antline!.replace(/^\s*Ant\. /iu, ''))
      return this.dispatch(fname, args)
    }
    if (sigil === '$rubrica ') return this.tt.rubric(line)
    if (sigil === '$Preces ') return this.tt.prex(`Preces ${line}`)
    return this.tt.prayer(line)
  }

  // ---- Scripting.pm ------------------------------------------------------------------------

  dispatch(name: string, args: PV[]): string {
    const fns: Record<string, ScriptFn> = {
      teDeum: () => `\n!Te Deum\n${this.tt.prayer('Te Deum')}`,
      Deus_in_adjutorium: () => this.Deus_in_adjutorium(),
      Alleluia: () => this.Alleluia(),
      Gloria: () => this.Gloria(),
      Gloria1: () => this.Gloria1(),
      Gloria2: () => this.Gloria2(),
      Dominus_vobiscum: () => this.Dominus_vobiscum(),
      Dominus_vobiscum1: () => this.Dominus_vobiscum1(),
      Dominus_vobiscum2: () => this.Dominus_vobiscum2(),
      mLitany: () => this.mLitany(),
      Benedicamus_Domino: () => this.Benedicamus_Domino(),
      psalm: a => this.psalm(a),
      Divinum_auxilium: () => this.Divinum_auxilium(),
      Domine_labia: () => this.tt.prayer('Domine labia'),
      special: a => this.special(s(a[0])),
      lectio: a => this.lectio(a),
    }
    const fn = fns[name]
    if (!fn) throw new Error(`Invalid script function ${name}.`)
    return fn(args)
  }

  // ---- horasscripts.pl ---------------------------------------------------------------------

  Deus_in_adjutorium(): string {
    // the Latin winner file is loaded (and cached) by this function
    this.ss(s(this.st.winner))
    return this.tt.prayer('Deus in adjutorium')
  }

  Alleluia(): string {
    const text = split(/\n/u, this.tt.prayer('Alleluia'))
    if (rx(/Quad/iu, this.st.dayname[0]) && !this.septuagesimaVesp()) return s(text[1])
    return s(text[0])
  }

  Gloria(): string {
    if (this.triduumGloriaOmitted()) return ''
    if (rx(/Requiem gloria/iu, this.st.rule)) return this.tt.prayer('Requiem')
    return this.tt.prayer('Gloria')
  }

  Gloria1(): string {
    const st = this.st
    if (rx(/(Quad5|Quad6)/iu, st.dayname[0]) && !rx(/Sancti/iu, st.winner) && !rx(/Gloria responsory/iu, st.rule)) return ''
    return this.tt.prayer('Gloria1')
  }

  Gloria2(): string {
    if (rx(/(Quad[56])/iu, this.st.dayname[0])) return ''
    if (rx(/Requiem gloria/iu, this.st.rule)) return this.tt.prayer('Requiem')
    return this.tt.prayer('Gloria')
  }

  Dominus_vobiscum(): string {
    const text = split(/\n/u, this.tt.prayer('Dominus'))
    let out: string
    if (!t(s(this.precesferialesScripts))) out = `${s(text[2])}\n${s(text[3])}`
    else out = s(text[4])
    this.precesferialesScripts = 0
    return out
  }

  Dominus_vobiscum1(): string {
    if (this.preces('Dominicales et Feriales') || t(s(this.litaniaflag))) this.precesferialesScripts = 1
    return this.Dominus_vobiscum()
  }

  Dominus_vobiscum2(): string {
    this.precesferialesScripts = 1
    return this.Dominus_vobiscum()
  }

  mLitany(): string {
    if (this.preces('Dominicales')) return ''
    return '$Kyrie\n$pater secreto'
  }

  Benedicamus_Domino(): string {
    const st = this.st
    const text = this.tt.prayer('Benedicamus Domino')
    if (/(Laudes|Vespera)/iu.test(st.hora) && (rx(/Pasc0/iu, st.dayname[0]) || this.septuagesimaVesp())) {
      const all = this.tt.prayer('Alleluia Duplex').toLowerCase()
      return text.replace(/\.\s*\n/gu, () => `, ${all}\n`)
    }
    return text
  }

  Divinum_auxilium(): string {
    const text = split(/\n/u, this.tt.prayer('Divinum auxilium'))
    text[text.length - 2] = `V. ${s(text.at(-2))}`
    text[text.length - 1] = s(text.at(-1)).replace(/^[^\n]*\. /u, '')
    text[text.length - 1] = `R. ${s(text.at(-1))}`
    return text.join('\n')
  }

  /** handleverses(\@lines, 0, '', ''): modifies the lines */
  handleverses(lines: string[]) {
    for (let i = 0; i < lines.length; i++) {
      let l = lines[i]
      // the non-GABC tail of the tone branch ($_[3] = '' is neither /[ab]$/ nor antiquo nor g2)
      l = l.replace(/(.*)\(j(.*?)jr\)(.*?)\(i\.\)/u, '$1(h$2gr)$3(gh..)')
      l = l.replace(/(<\/i>[,.:;]?)\(h\)/u, '$1(hi)')
      l = l.replace(/(.*\))(.*?)\(j\)(\s*<i>)/u, '$1<i>$2</i>(ji)$3')
      l = l.replace(/^(?:\d+:)?\d+[a-z]?/u, '/:$&:/')
      l = l.replace(/\(\d+[a-z]?\)/u, '/:$&:/')
      l = l.replace(/(\(.*?\))/u, '/:$&:/')
      l = l.replace(/\s‡\s/gu, ' † ')
      lines[i] = l
    }
  }

  /** psalm($chapter, $lang, $antline) or psalm($chapter, $fromverse, $toverse, $lang, $antline) */
  psalm(args: PV[]): string {
    let psnum = s(args[0])
    const rest = args.slice(1)
    let antline: PV
    let nogloria: PV
    let v1: PV = 0
    let v2: PV = 1000
    let c1: PV
    let c2: PV
    if (rest.length < 3) {
      if (/^1$/u.test(s(rest[0]))) nogloria = rest.shift()
      antline = rest[1]
    }
    else {
      let m = /^(\d+)([a-z])?/u.exec(s(rest[0]))
      if (m) { v1 = m[1]; c1 = m[2] }
      m = /^(\d+)([a-z])?/u.exec(s(rest[1]))
      if (m) { v2 = m[1]; c2 = m[2] }
      antline = rest[3]
    }
    psnum = psnum.replace(/^-(.*)/u, '$1') // the Tridentine/Monastic nogloria rule does not apply

    let lines = this.doRead(this.checkfile(`Psalterium/Psalmorum/Psalm${psnum}.txt`))
    if (!lines.length) return `Psalm${psnum} not found`

    let title = `${this.tt.translate('Psalmus')} ${psnum}`
    if (t(s(v1))) title = title.replace(/(; Tonus:.*)?$/u, `(${s(v1)}${s(c1)}-${s(v2)}${s(c2)})$1`)
    let source: PV
    if (n(psnum) > 150 && n(psnum) < 300 && lines.length) {
      const first = s(lines.shift())
      const m = /\(?(?<title>.*?) \* (?<source>.*?)\)?\s*$/u.exec(first)
      if (!m) throw new Error(`psalm ${psnum}: title line does not match`)
      title = m.groups!.title
      source = m.groups!.source
      if (t(s(v1))) source = s(source).replace(/:(.*)/u, `:${s(v1)}-${s(v2)}`)
    }

    if (t(s(v1))) {
      lines = lines.filter((line) => {
        const m = /^(?:\d+:)?(?<v>\d+)(?<c>[a-z])?/u.exec(line)
        // sic: `A && B || C || D`; without numbering C and D see %+ of the last match before the
        // grep (dynamically scoped per iteration, checked with Perl), which has no 'v': undef
        const vv = n(m?.groups!.v)
        const cc = s(m?.groups!.c)
        return (m && vv === n(v1) && (!t(s(c1)) || cc >= s(c1)))
          || (vv === n(v2) && (!t(s(c2)) || cc <= s(c2)))
          || (vv > n(v1) && vv < n(v2))
      })
    }

    if (t(s(antline)) && n(psnum) !== 232) {
      lines[0] = s(lines[0]).replace(/^(\d+:\d+[a-z]? )(.*)/u, (_m, pre: string, rest2: string) => pre + this.getantcross(rest2, s(antline)))
      if (/\/:‡:\/$/u.test(s(lines[0]))) {
        lines[0] = s(lines[0]).replace(/\/:‡:\/$/u, '')
        lines[1] = s(lines[1]).replace(/^(\d+:\d+[a-z]? )/u, '$1/:‡:/ ')
      }
    }

    this.handleverses(lines)
    if (n(psnum) === 234) lines[0] = s(lines[0]).replace(/^(?=\p{L})/u, 'v. ')

    let output = `!${title}`
    if (!(230 < n(psnum) && n(psnum) < 234)) output += ` [${++this.psalmnum1}]`
    if (t(s(source))) output += `\n!${s(source)}`
    output += `\n${lines.join('\n')}${/^\{/u.test(s(lines[0])) ? '}\n' : '\n'}`
    if (n(psnum) !== 210 && !t(s(nogloria))) output += '&Gloria\n'
    if (n(psnum) === 94) output = output.replace(/\$ant/gu, `Ant. ${s(antline)}`).replace(/94C/u, '94')
    return output
  }

  // ---- subs defined in later files ---------------------------------------------------------

  preces(_item: string): boolean { throw new Error('preces: not ported') }
  special(_name: string): string { throw new Error('special: not ported') }
  lectio(_args: PV[]): string { throw new Error('lectio: not ported') }

  // ---- helpers from other files ------------------------------------------------------------

  /** dirge($version, $hora, $day, $month, $year, $dioecesis) */
  dirge(): boolean {
    const st = this.st
    if (!/Vespera|Laudes/iu.test(st.hora)) return false
    const sday = /Laudes/iu.test(st.hora) ? getSday(st.month, st.day, st.year) : nextday(st.month, st.day, st.year)
    const line = `${this.d.directorium.get('transfer', 'dirge1', st.year)} ${this.d.directorium.get('transfer', 'dirge2', st.year)} ${this.d.directorium.get('transfer', 'dirge3', st.year)}`
    return new RegExp(sday, 'u').test(line)
  }

  /** hymnshift / hymnshiftmerge: get_from_directorium("transfer", ..., "Hy$sday") =~ /2(;;Generale)?/ */
  hymnFlag(digit: string): boolean {
    const st = this.st
    return new RegExp(`${digit}(;;Generale)?`, 'u').test(this.d.directorium.get('transfer', `Hy${getSday(st.month, st.day, st.year)}`, st.year))
  }

  /** gettempora($caller) */
  gettempora(caller: string): string {
    const st = this.st
    const d0 = s(st.dayname[0])
    const dow = n(st.dayofweek)
    let tname = (/^Adv[34]$/u.test(d0) && caller === 'Invitatorium') ? 'Adv3'
      : (/^Adv/u.test(d0) && caller !== 'Doxology' && caller !== 'Nunc dimittis') ? 'Adv'
          : (/^Quad[56]/u.test(d0) && caller !== 'Doxology') ? 'Quad5'
              : (/^Quad(?!p)/u.test(d0) && caller !== 'Doxology') ? 'Quad'
                  : (/^Pasc6/u.test(d0) || (/Pasc5/iu.test(d0) && dow > 3 && !rx(/^Dominica/u, st.dayname[1]))) ? 'Asc'
                      : /^Pasc[0-5]/u.test(d0) ? 'Pasch'
                        : /^Pasc7/u.test(d0) ? 'Pent'
                          : ''
    if ((caller === 'Psalmi minor' || caller === 'Invitatorium' || caller === 'Hymnus matutinum') && (tname === 'Asc' || tname === 'Pent')) tname = 'Pasch'
    if (caller === 'Lectio brevis Prima') tname ||= 'Per Annum'
    if (caller === 'Hymnus major' && !tname) tname = `Day${dow}`
    if (/^Capitulum|major$/u.test(caller) && !tname) {
      tname = dow === 0 || (caller === 'Capitulum minor' && rx(/Duplex/iu, st.dayname[1]) && !rx(/(Dominica|Vigilia)/iu, st.dayname[1])) ? 'Dominica' : 'Feria'
    }
    // the 1960 version matches /196/
    if (caller === 'Doxology' || caller === 'Prima responsory' || (caller !== 'Psalmi minor' && caller !== 'Nunc dimittis')) {
      if (/^Nat/u.test(d0)) tname = (st.day >= 6 && st.day < 13) ? 'Epi' : 'Nat'
      else if (/^Epi[01]/iu.test(d0) && st.day < 14) tname = 'Epi'
    }
    if ((caller === 'MM Capitulum' || caller === 'Nunc dimittis') && tname) {
      tname = ` ${tname}`
      if (caller === 'Nunc dimittis' && /^Quad[34]/u.test(d0)) tname += '3'
    }
    return tname
  }

  /** papal_rule($rule): ($plural, $class, $name) or [] */
  papalRule(rule: PV): PV[] {
    const m = /OPapa(e)?([CMD])=(.*?);/iu.exec(s(rule))
    return m ? [m[1], m[2], m[3]] : []
  }

  dayOfWeek(day: number, month: number, year: number) { return dayOfWeek(day, month, year) }
  processConditionalLines = processConditionalLines
}

/** `$a !~ /$b/i` with $b a data-supplied pattern */
function perlMatchI(text: string, pattern: string): boolean {
  let re: RegExp
  try { re = new RegExp(pattern, 'iu') }
  catch { re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'), 'iu') }
  return re.test(text)
}
