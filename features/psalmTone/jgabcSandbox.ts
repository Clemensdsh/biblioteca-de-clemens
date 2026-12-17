// jgabc (https://github.com/bbloomf/jgabc, Unlicense) is a browser script that patches String.prototype and
// Array.prototype and needs window / jQuery. It is therefore never loaded into the page's own realm: the
// source text built here is evaluated in a separate realm only (a Web Worker in the browser, `vm` in the
// tests). The rules (syllabification, accents, preparatory syllables, tone data) are jgabc's own files under
// vendor/jgabc, unmodified; only the small glue at the bottom is ours (it mirrors the non-GABC branch of
// updateEditor() in jgabc's psalmtone.html.js).
import hypherSrc from 'hypher/lib/hypher.js?raw'
import laPatternsSrc from '../../vendor/jgabc/la-hypher.js?raw'
import psalmtoneSrc from '../../vendor/jgabc/psalmtone.js?raw'
import utilSrc from '../../vendor/jgabc/util.js?raw'

/** What the vendor files expect from a browser page; nothing here changes any rule. */
const PRELUDE = `
var window = globalThis;
var localStorage = {};
var _clef;
// jgabc's English word cache polls a server with these timers; nothing here needs that
globalThis.setTimeout = function () { return 0; };
globalThis.clearTimeout = function () {};
var HTMLTextAreaElement = function () {};
var jQuery = function () {};
jQuery.fn = {};
jQuery.extend = function () {
  var args = Array.prototype.slice.call(arguments), deep = args[0] === true;
  if (deep) args.shift();
  var target = args.shift();
  args.forEach(function (src) {
    for (var k in src) {
      var v = src[k];
      target[k] = (deep && v && typeof v === 'object') ? jQuery.extend(true, Array.isArray(v) ? [] : {}, v) : v;
    }
  });
  return target;
};
var $ = jQuery;
`

/** hypher (npm, BSD-3), the engine jgabc's Latin hyphenation patterns (la-hypher.js) are loaded into, as jquery.hypher.js did */
const HYPHER = `(function () {
var module = { exports: null };
${hypherSrc}
window['Hypher'] = module.exports;
window['Hypher']['languages'] = {};
}());`

/**
 * Glue: point one psalm. `verses` are the verse texts as jgabc takes them: half-verses joined by " * "
 * (a flex " † " stays in the text). Returns the HTML of each verse (<b> accent, <i> preparatory syllables).
 */
const GLUE = `
function __jgabcTones() {
  return Object.keys(g_tones).map(function (name) {
    var t = g_tones[name];
    return { name: name, clef: t.clef, endings: t.terminations ? Object.keys(t.terminations) : [] };
  });
}
function __jgabcTable() { return JSON.parse(JSON.stringify(g_tones)); }
function __jgabcGabc(name, ending) {
  var t = g_tones[name];
  return {
    clef: t.clef,
    mediant: t.mediant,
    termination: t.terminations ? t.terminations[ending] : (t.termination || t.mediant),
  };
}
function __jgabcPoint(verses, name, ending) {
  var t = g_tones[name];
  var g = __jgabcGabc(name, ending);
  _clef = t.clef;
  var med = getGabcTones(g.mediant), ter = getGabcTones(g.termination);
  // the flex: jgabc's own flex tones (getFlexGabc, as the GABC branch of updateEditor builds them) read as accent counts
  var flex = getGabcTones(getFlexGabc(med));
  var bi = function (text, tones, i) {
    return addBoldItalic(text, tones.accents, tones.preparatory, tones.afterLastAccent, 'html', false, '', false, false, i, false);
  };
  return verses.map(function (text, i) {
    // "A * B": mediant, termination.  "A † B * C": flex, mediant, termination.  No mark: mediant only (as jgabc does).
    var parts = text.split(/ ([*†]) /);
    var marks = parts.filter(function (p, k) { return k % 2 === 1; }).join(' ');
    var segs = parts.filter(function (p, k) { return k % 2 === 0; });
    if (marks === '') return bi(segs[0], med, i);
    if (marks === '*') return bi(segs[0], med, i) + '&nbsp;* ' + bi(segs[1], ter, i);
    if (marks === '† *') return bi(segs[0], flex, i) + '&nbsp;† ' + bi(segs[1], med, i) + '&nbsp;* ' + bi(segs[2], ter, i);
    return null;
  });
}`

/** GABC of one verse with its text under the notes (the non-flex branch of jgabc's updateEditor), for the score shown above the psalm. */
const GLUE_SCORE = `
function __jgabcScore(verse, name, ending) {
  var t = g_tones[name];
  var g = __jgabcGabc(name, ending);
  _clef = t.clef;
  var med = getGabcTones(g.mediant), ter = getGabcTones(g.termination);
  var line = splitLine(verse);
  var out = '(' + t.clef + ') ' + applyPsalmTone({
    text: line[0].trim(), gabc: med, useOpenNotes: false, useBoldItalic: true, firstPrefix: true, onlyVowel: false,
    formatPunctuation: false, verseNumber: '', prefix: false, suffix: false, italicizeIntonation: false,
    result: { shortened: false }, favor: 'intonation',
  });
  if (line.length > 1) {
    out += ' *(:) ' + applyPsalmTone({
      text: line[1].trim(), gabc: ter, useOpenNotes: false, useBoldItalic: true, firstPrefix: true, onlyVowel: false,
      formatPunctuation: false, verseNumber: '', prefix: false, suffix: false, italicizeIntonation: false, favor: 'termination',
    });
  }
  out += ' (::)';
  // a verse with a flex: jgabc's "Flex:" line, from the GABC branch of updateEditor (the last syllables up to the flex, in the flex tones)
  var flexI = line[0].indexOf('†');
  if (flexI >= 0) {
    var syls = getSyllables(line[0].slice(0, flexI));
    var index = syls.length - 1;
    syls[index].punctuation += ' †';
    syls[index].space = '';
    var sylcount = syls[index].word.length;
    index -= sylcount - 1;
    while ((syls.length - index) < 3 && index > 0) {
      --index;
      sylcount = syls[index].word.length;
      index -= sylcount - 1;
    }
    syls.splice(0, Math.max(index, 0));
    var flexGabc = applyPsalmTone({
      text: syls, gabc: getFlexGabc(med), useOpenNotes: false, useBoldItalic: false, firstPrefix: true,
      onlyVowel: false, formatPunctuation: false,
    });
    out += '\\n<i>Flex:</i>() ' + flexGabc.slice(0, -1) + new Array(4).join(' ' + med.toneTenor) + '  ::)';
  }
  return out;
}
`

export const JGABC_SOURCE = [PRELUDE, HYPHER, laPatternsSrc, utilSrc, psalmtoneSrc, GLUE, GLUE_SCORE].join('\n;\n')

export interface ToneInfo { name: string, clef: string, endings: string[] }
