// The realm jgabc runs in (see jgabcSandbox.ts): a worker, so its changes to String/Array.prototype stay here.
import { JGABC_SOURCE } from './jgabcSandbox'

type Request =
  | { id: number, op: 'tones' }
  | { id: number, op: 'point', verses: string[], tone: string, ending: string }
  | { id: number, op: 'score', verse: string, tone: string, ending: string }

// indirect eval: the source's functions and variables become this worker's globals
;(0, eval)(JGABC_SOURCE)

const g = self as unknown as Record<string, (...args: unknown[]) => unknown>

self.onmessage = (event: MessageEvent<Request>) => {
  const req = event.data
  try {
    const result = req.op === 'tones'
      ? g.__jgabcTones()
      : req.op === 'point'
        ? g.__jgabcPoint(req.verses, req.tone, req.ending)
        : g.__jgabcScore(req.verse, req.tone, req.ending)
    self.postMessage({ id: req.id, result })
  }
  catch (error) {
    self.postMessage({ id: req.id, error: String(error) })
  }
}
