// Synced from officium-engine/src/do/conditionals.ts via tools/bundle/sync-to-site.ts.
// Port of the conditional directives of divinum-officium web/cgi-bin/DivinumOfficium/SetupString.pl
// (commit 515a213f): $conditional_regex, parse_conditional() and process_conditional_lines().
//
// A directive is a line starting "(stopword condition scope)", e.g. "(sed rubrica 1960)" or
// "(deinde rubrica monastica dicuntur)". Its stopword gives a strength (sed/vero 1, atque 2,
// attamen 3, si 0, deinde 1); sed/vero/atque/attamen also replace preceding text when true
// (backward scope). The scope words decide how far back and forward it reaches.
// Whether a condition holds is decided by the caller (normally vero()).
import { B_END, B_START, perlTrue } from './perl'

const STOPWORD_WEIGHTS: Record<string, number> = { sed: 1, vero: 1, atque: 2, attamen: 3, si: 0, deinde: 1 }
const BACKSCOPED = new Set(['sed', 'vero', 'atque', 'attamen'])

export const SCOPE_NULL = 0 // null scope
export const SCOPE_LINE = 1 // single line
export const SCOPE_CHUNK = 2 // until the next blank line
export const SCOPE_NEST = 3 // until a (weakly) stronger conditional

const STOPWORDS = `(?:${Object.keys(STOPWORD_WEIGHTS).join('|')})`
const SCOPE = `(?:${B_START}loco\\s+(?:hu[ij]us\\s+versus|horum\\s+versuum)${B_END})?`
  + `\\s*`
  + `(?:${B_START}(?:(?:dicitur|dicuntur)(?:\\s+semper)?|(?:hic\\s+versus\\s+)?omittitur|(?:hoc\\s+versus\\s+)?omittitur|(?:hæc\\s+versus\\s+)?omittuntur|(?:hi\\s+versus\\s+)?omittuntur|(?:haec\\s+versus\\s+)?omittuntur)${B_END})?`
/** $conditional_regex: groups 1 stopword (last repetition), 2 condition, 3 scope. */
export const CONDITIONAL = `\\(\\s*(?:(${STOPWORDS}${B_END}))*(.*?)(${SCOPE})?\\s*\\)`
const DIRECTIVE_LINE = new RegExp(`^\\s*${CONDITIONAL}\\s*(.*)$`, 'iu')
const BLANK_LINE = /^\s*_?\s*$/u

export interface ParsedConditional {
  strength: number
  condition: string
  backscope: number
  forwardscope: number
}

/** parse_conditional() without evaluating the condition. */
export function parseConditional(stopwords: string, condition: string, scope: string): ParsedConditional {
  let strength = 0
  let implicitBackscope = false
  for (const w of stopwords.toLowerCase().split(/\s+/u)) {
    strength += STOPWORD_WEIGHTS[w] ?? 0
    if (BACKSCOPED.has(w)) implicitBackscope = true
  }
  const backscope = /versuum|omittuntur/i.test(scope) ? SCOPE_NEST
    : /versus|omittitur/i.test(scope) ? SCOPE_CHUNK
      : !/semper/i.test(scope) && implicitBackscope ? SCOPE_LINE
        : SCOPE_NULL
  let forwardscope: number
  if (/omittitur|omittuntur/i.test(scope)) forwardscope = SCOPE_NULL
  else if (/dicuntur/i.test(scope)) forwardscope = backscope === SCOPE_CHUNK ? SCOPE_CHUNK : SCOPE_NEST
  else forwardscope = backscope === SCOPE_CHUNK || backscope === SCOPE_NEST ? SCOPE_CHUNK : SCOPE_LINE
  return { strength, condition, backscope, forwardscope }
}

/** If the line starts with a directive: its parts and the text after it on the same line. */
export function matchDirective(line: string): { parsed: ParsedConditional, sequel: string } | undefined {
  const m = DIRECTIVE_LINE.exec(line)
  if (!m) return undefined
  return { parsed: parseConditional(m[1] ?? '', m[2] ?? '', m[3] ?? ''), sequel: m[4] ?? '' }
}

const COND_NOT_YET_AFFIRMATIVE = 0
const COND_AFFIRMATIVE = 1
const COND_DUMMY_FRAME = 2
type Frame = [number, number] // [state, forward scope]

/** process_conditional_lines(@lines) with conditions decided by `holds`. */
export function processConditionalLines(lines: readonly string[], holds: (condition: string) => boolean): string[] {
  const output: string[] = []
  let stack: Frame[] = [[COND_AFFIRMATIVE, SCOPE_NEST]]
  const offsets: number[] = [-1] // $#conditional_offsets === offsets.length - 1
  const top = () => stack[stack.length - 1]

  for (const original of lines) {
    let line = original
    const directive = matchDirective(line)
    if (directive) {
      const { strength, backscope } = directive.parsed
      let forwardscope = directive.parsed.forwardscope
      let result = holds(directive.parsed.condition)
      line = directive.sequel
      const lastOffset = offsets.length - 1
      if (top()[0] === COND_AFFIRMATIVE || strength >= lastOffset) {
        if (strength >= lastOffset) stack = []
        else if (strength >= lastOffset - (stack.length - 1)) stack.length = lastOffset - strength

        if (result) {
          const fence = lastOffset >= strength ? offsets[strength] : -1
          if (backscope === SCOPE_LINE) {
            if (output.length - 1 > fence) output.pop()
          }
          else if (backscope === SCOPE_CHUNK) {
            while (output.length - 1 > fence && !BLANK_LINE.test(output[output.length - 1])) output.pop()
            while (output.length - 1 > fence && BLANK_LINE.test(output[output.length - 1])) output.pop()
          }
          else if (backscope === SCOPE_NEST) {
            output.length = fence + 1
          }
        }
        if (forwardscope === SCOPE_NULL) {
          forwardscope = SCOPE_NEST
          result = true
        }
        if (result) {
          for (let i = 0; i <= strength; i++) offsets[i] = output.length - 1
        }
        while (strength < (offsets.length - 1) - (stack.length - 1) - 1) stack.push([COND_DUMMY_FRAME, forwardscope])
        stack.push([result ? COND_AFFIRMATIVE : COND_NOT_YET_AFFIRMATIVE, forwardscope])
      }
      if (!perlTrue(line)) continue
    }

    line = line.replace(/^~/u, '')
    if (top()[0] === COND_AFFIRMATIVE) output.push(line)

    while (top()[1] === SCOPE_LINE || (top()[1] === SCOPE_CHUNK && BLANK_LINE.test(line))) {
      do stack.pop()
      while (stack.length && top()[0] === COND_DUMMY_FRAME)
      if (stack.length === 0) stack.push([COND_AFFIRMATIVE, SCOPE_NEST])
    }
  }
  return output
}
