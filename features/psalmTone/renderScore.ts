// GABC -> SVG with exsurge (MIT, npm exsurge-ts). Browser only; loaded when a tone is first shown.
import { ChantContext, ChantScore, Gabc } from 'exsurge-ts'
import { scoreWidth } from './scoreWidth'

export interface ScoreOptions {
  /** CSS colour of the staff, notes and text: 'currentColor' follows the page's text colour, so the score is readable in dark mode too */
  color: string
  /** layout width in px (default: scoreWidth, the width of the hour): a score that is longer goes on to a second line */
  width?: number
}

export function renderGabc(gabc: string, options: ScoreOptions): Promise<string> {
  const ctxt = new ChantContext()
  ctxt.textColor = options.color
  ctxt.setFont('Georgia, "Times New Roman", serif', 21)
  ctxt.setRubricColor(options.color)
  ctxt.neumeLineColor = options.color
  ctxt.staffLineColor = options.color
  ctxt.dividerLineColor = options.color
  const mappings = Gabc.createMappingsFromSource(ctxt, gabc)
  const score = new ChantScore(ctxt, mappings, false)
  return new Promise((resolve, reject) => {
    try {
      score.performLayoutAsync(ctxt, () => {
        try {
          score.layoutChantLines(ctxt, options.width ?? scoreWidth.value, () => resolve(score.createSvg(ctxt)))
        }
        catch (error) { reject(error) }
      })
    }
    catch (error) { reject(error) }
  })
}

