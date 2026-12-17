# vendor/jgabc

Verbatim copies from https://github.com/bbloomf/jgabc, commit d2e19f2ca459f7e3c9e295bac0fd6fda90545a17 (fetched 2026-12-16).
Licence: Unlicense (public domain), see LICENSE here and the repository's LICENSE.

| file | upstream path | used for |
|---|---|---|
| psalmtone.js | psalmtone.js | tone table `g_tones`, syllabifier, accent / preparatory-syllable rules, `addBoldItalic`, `applyPsalmTone` |
| util.js | util.js | helpers psalmtone.js calls (`getTagsFrom`, ...) |
| la-hypher.js | patterns/la-hypher.js | Latin hyphenation patterns |

The hyphenation engine is the npm package `hypher` (BSD-3-Clause, Bram Stein), the engine these patterns are written for; jgabc's own copy of it (jquery.hypher.js, no licence header) is not kept. Pointing output was compared before and after the swap for 19,343 pointings (667 psalm texts x 29 tone choices): identical.

Not modified. They patch String/Array.prototype and expect a browser page, so they are only ever evaluated in a separate
realm (Web Worker; `vm` in tests): see features/psalmTone/jgabcSandbox.ts.
