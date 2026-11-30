// Letters the presentation's font doesn't have (Korean in Montserrat, Thai in Open Sans…): the Noto font of that
// writing system is added after the chosen one, so the text reads the same on every computer, also one without a
// system font for it (it showed as empty squares).
// - Detection by Unicode ranges, remembered per object while its strings don't change (this runs at every redraw);
//   a presentation with only Latin, Greek or Cyrillic letters asks for nothing and its page is exactly as before.
// - The chosen font stays first. Noto goes before the generic family when the first font is a web one (it surely has
//   the Latin letters), else at the very end: Latin text never changes.
// - Google Fonts serves each family in pieces (unicode-range): only the pieces with letters in use are downloaded.
//   Nothing of the presentation's text goes in the request (no «&text=»).
// - The stacks are completed on the page (scriptFontsRuntime), where each element's final font is known: its own, the
//   box's, the theme's or a style sheet's. The same function goes inside the exported presentation.

// Writing system → its ranges and its Noto families [sans, serif]. 'han' picks its families by language (hanFamily).
const SCRIPTS = {
  hangul: ['\\u1100-\\u11FF\\u3130-\\u318F\\uA960-\\uA97F\\uAC00-\\uD7FF\\uFFA0-\\uFFDC', 'KR'],
  kana: ['\\u3040-\\u30FF\\u31F0-\\u31FF\\uFF61-\\uFF9F\\u{1B000}-\\u{1B16F}', 'JP'],
  bopomofo: ['\\u3100-\\u312F\\u31A0-\\u31BF', 'TC'],
  han: ['\\u2E80-\\u2FDF\\u3000-\\u303F\\u3190-\\u319F\\u31C0-\\u31EF\\u3200-\\u4DBF\\u4E00-\\u9FFF\\uF900-\\uFAFF\\uFE30-\\uFE4F\\uFF00-\\uFF60\\uFFE0-\\uFFEF\\u{20000}-\\u{3FFFF}', null],
  thai: ['\\u0E01-\\u0E5B', 'Thai'],
  lao: ['\\u0E81-\\u0EDF', 'Lao'],
  devanagari: ['\\u0900-\\u097F\\uA8E0-\\uA8FF', 'Devanagari'],
  bengali: ['\\u0980-\\u09FF', 'Bengali'],
  gurmukhi: ['\\u0A00-\\u0A7F', 'Gurmukhi'],
  gujarati: ['\\u0A80-\\u0AFF', 'Gujarati'],
  oriya: ['\\u0B00-\\u0B7F', 'Oriya'],
  tamil: ['\\u0B80-\\u0BFF', 'Tamil'],
  telugu: ['\\u0C00-\\u0C7F', 'Telugu'],
  kannada: ['\\u0C80-\\u0CFF', 'Kannada'],
  malayalam: ['\\u0D00-\\u0D7F', 'Malayalam'],
  sinhala: ['\\u0D80-\\u0DFF', 'Sinhala'],
  myanmar: ['\\u1000-\\u109F\\uA9E0-\\uA9FF\\uAA60-\\uAA7F', 'Myanmar'],
  georgian: ['\\u10A0-\\u10FF\\u1C90-\\u1CBF\\u2D00-\\u2D2F', 'Georgian'],
  armenian: ['\\u0531-\\u058F\\uFB13-\\uFB17', 'Armenian'],
  hebrew: ['\\u0591-\\u05F4\\uFB1D-\\uFB4F', 'Hebrew'],
  arabic: ['\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFC', 'Arabic'],
  ethiopic: ['\\u1200-\\u139F\\u2D80-\\u2DDF\\uAB00-\\uAB2F', 'Ethiopic'],
  khmer: ['\\u1780-\\u17FF\\u19E0-\\u19FF', 'Khmer'],
};
const RE = Object.fromEntries(Object.entries(SCRIPTS).map(([k, [r]]) => [k, new RegExp(`[${r}]`, 'u')]));
const ANY_SOURCE = `[${Object.values(SCRIPTS).map(s => s[0]).join('')}]`;
const ANY = new RegExp(ANY_SOURCE, 'u');
export const hasScriptLetters = text => ANY.test(String(text ?? ''));
// → the writing systems (beyond Latin, Greek and Cyrillic) with some letter in the text.
export const scriptsOf = text => { const s = String(text ?? ''); return ANY.test(s) ? Object.keys(RE).filter(k => RE[k].test(s)) : []; };

// Chinese characters are drawn differently in China, Taiwan, Japan and Korea: by the presentation's language, else by
// the other letters it has (kana: Japanese; hangul: Korean), else simplified Chinese.
export function hanRegion(scripts, lang = '') {
  const l = String(lang || '').toLowerCase();
  if (/^ja\b/.test(l)) return 'JP';
  if (/^ko\b/.test(l)) return 'KR';
  if (/^(zh|yue)\b/.test(l)) return /hant|-(tw|hk|mo)\b/.test(l) || /^yue/.test(l) ? 'TC' : 'SC';
  return scripts.has('kana') ? 'JP' : scripts.has('hangul') ? 'KR' : scripts.has('bopomofo') ? 'TC' : 'SC';
}
const familyName = (suffix, serif) => (serif && suffix === 'Arabic' ? 'Noto Naskh Arabic' : `Noto ${serif ? 'Serif' : 'Sans'} ${suffix}`);
// → { sans, serif }: the Noto families for those writing systems, the one for the Chinese characters first.
export function fallbackFamilies(scripts, lang = '') {
  const set = new Set(scripts), keys = Object.keys(SCRIPTS).filter(k => set.has(k));
  const suffixes = [...new Set([...(set.has('han') ? [hanRegion(set, lang)] : []), ...keys.map(k => SCRIPTS[k][1]).filter(Boolean)])];
  return { sans: suffixes.map(s => familyName(s, false)), serif: suffixes.map(s => familyName(s, true)) };
}

// ---- PowerPoint ----
// A run's East Asian (a:ea) and complex-script (a:cs) faces, which our export gives the same name as its Latin one:
// when that font is one of Revela's list (`latinOnly`) and the run has letters it lacks, the Noto family of those
// letters is declared instead (PowerPoint substitutes its own if the computer doesn't have it).
const ASIAN = ['hangul', 'kana', 'han', 'bopomofo'];
const COMPLEX = ['thai', 'lao', 'devanagari', 'bengali', 'gurmukhi', 'gujarati', 'oriya', 'tamil', 'telugu', 'kannada', 'malayalam', 'sinhala', 'myanmar', 'khmer', 'hebrew', 'arabic'];
const COVERS = { arabic: /^(arial|times new roman|tahoma|courier new)$/i, hebrew: /^(arial|times new roman|tahoma|courier new|rubik)$/i, thai: /^tahoma$/i };
export function officeScriptFaces(xml, { latinOnly, lang = '', all = new Set() }) {
  if (!ANY.test(xml)) return xml;
  return xml.replace(/<a:r>[\s\S]*?<\/a:r>/g, run => {
    const found = scriptsOf(/<a:t>([\s\S]*?)<\/a:t>/.exec(run)?.[1] || ''); if (!found.length) return run;
    const face = /<a:latin typeface="([^"]*)"/.exec(run)?.[1]; if (!face || !latinOnly(face)) return run;
    const serif = SERIF_NAME.test(face), set = new Set([...all, ...found]);
    const put = (out, tag, keys) => {
      if (!keys.length) return out;
      // (Several in one run: the Chinese characters' region decides the East Asian one; else the first found.)
      const key = keys.find(k => SCRIPTS[k][1]), suffix = key ? SCRIPTS[key][1] : hanRegion(set, lang);
      const family = familyName(keys.includes('han') ? hanRegion(set, lang) : suffix, serif);
      return out.replace(new RegExp(`<a:${tag} typeface="[^"]*"[^>]*/>`), `<a:${tag} typeface="${family}"/>`);
    };
    return put(put(run, 'ea', found.filter(k => ASIAN.includes(k))), 'cs', found.filter(k => COMPLEX.includes(k) && !COVERS[k]?.test(face)));
  });
}

// ---- What a presentation has ----
const SKIP = new Set(['src', 'poster', 'data', 'shot', 'thumb', 'file', 'i18n']);   // (files, and the other languages' texts)
const SERIF_STACK = /,\s*serif(?![\w-])/i;
export const SERIF_NAME = /^(cambria|caladea|times|tinos|georgia|gelasio|garamond|eb garamond|book antiqua|palatino|constantia|rockwell|arvo|merriweather|playfair|lora|pt serif|cormorant|abril|ms mincho|simsun|noto serif|noto naskh|aptos serif|liberation serif)/i;
const stripRe = /rv-fbi?(?![\w-])/;
// The strings of an object, in order (files left out).
function strings(v, out, key) {
  if (typeof v === 'string') { if (!/^(data|blob|https?):/.test(v)) out.push(v); }
  else if (v && typeof v === 'object') for (const k in v) if (!SKIP.has(k)) {
    // (Our own additions to a stack, read back from the page with what was typed or pasted: taken out of the model.)
    if (k === 'html' && typeof v[k] === 'string' && stripRe.test(v[k])) v[k] = stripFallback(v[k]);
    strings(v[k], out, k);
  }
  return out;
}
const seen = new WeakMap();
function scan(obj) {
  const list = strings(obj, []), c = seen.get(obj);
  if (c && c.list.length === list.length && c.list.every((s, i) => s === list[i])) return c;
  const scripts = new Set(); let serif = false;
  for (const s of list) {
    for (const k of scriptsOf(s)) scripts.add(k);
    if (!serif && s.length > 4 && s.includes('serif')) serif = SERIF_STACK.test(s);
  }
  const r = { list, scripts: [...scripts], serif }; seen.set(obj, r); return r;
}
export const deckLang = deck => (deck?.lang && deck.lang !== 'auto' ? deck.lang : !['auto', 'none'].includes(deck?.textLang) && deck?.textLang) || deck?.i18n?.base || '';
// → { scripts: Set, serif: whether some of its fonts is a serif one, lang }
export function deckScripts(deck) {
  const scripts = new Set(); let serif = SERIF_NAME.test(String(deck?.bodyFont || '').replace(/^["']/, ''));
  const take = o => { if (!o || typeof o !== 'object') return; const r = scan(o); r.scripts.forEach(k => scripts.add(k)); serif ||= r.serif; };
  const slides = [...(deck?.slides || []), ...(deck?.layouts || []), deck?.master, ...(deck?.masters || [])].filter(Boolean);
  for (const s of slides) {
    for (const b of s.blocks || []) take(b);
    take(s.styles);
    if (s.notes && hasScriptLetters(s.notes)) scriptsOf(s.notes).forEach(k => scripts.add(k));
  }
  take({ footer: deck?.footer, sections: deck?.sections, watermark: deck?.watermark, bodyFont: deck?.bodyFont, name: deck?.name });
  return { scripts, serif, lang: deckLang(deck) };
}

// ---- Completing the stacks on a page ----
// Self-contained: it goes as text inside the exported presentation. cfg: { re (letters that need it), sans, serif (the
// Noto families, in order), web (the first families that are web fonts, lower case), serifName (a RegExp's source) }.
// What it writes is marked: «rv-fb» (added to the element's own font) or «rv-fbi» (the element had none: the whole
// declaration is ours), so it can be taken out again (stripFallback).
export function scriptFontsRuntime(cfg, doc) {
  doc = doc || document;
  var win = doc.defaultView || window, generic = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|math|ui-[a-z-]+)$/;
  var skip = /^(script|style|template|noscript|title|option|textarea)$/i, observer = null;
  function bare(s) { return s.replace(/^["']|["']$/g, '').toLowerCase(); }
  function stack(value, mark) {
    var parts = (value.match(/"[^"]*"|'[^']*'|[^,"']+/g) || []).map(function (p) { return p.trim(); }).filter(Boolean);
    var first = parts.length ? bare(parts[0]) : '', serif = parts.indexOf('serif') >= 0 || (parts.indexOf('sans-serif') < 0 && new RegExp(cfg.serifName, 'i').test(first));
    var add = [mark].concat((serif ? cfg.serif : cfg.sans).map(function (f) { return '"' + f + '"'; })), at = parts.length;
    if (cfg.web.indexOf(first) >= 0) for (var i = 1; i < parts.length; i++) if (generic.test(parts[i])) { at = i; break; }
    return parts.slice(0, at).concat(add, parts.slice(at)).join(', ');
  }
  function family(el) { return win.getComputedStyle(el).fontFamily; }
  function patch(el) {
    var value = family(el);
    if (!value || /rv-fb/.test(value)) return;
    // (The highest element with that same font: it is inherited from there, and what is typed inside stays untouched.)
    for (var p = el.parentElement; p && p !== doc.body && p !== doc.documentElement && family(p) === value; p = p.parentElement) el = p;
    if (el.style) el.style.fontFamily = stack(value, el.style.fontFamily ? 'rv-fb' : 'rv-fbi');
  }
  function apply(root) {
    if (!root || !cfg.sans.length) return;
    var re = new RegExp(cfg.re, 'u');
    function one(n) { var el = n.parentElement; if (el && !skip.test(el.localName) && re.test(n.data)) patch(el); }
    if (root.nodeType === 3) one(root);
    else { var w = doc.createTreeWalker(root, 4); for (var n; (n = w.nextNode());) one(n); }
  }
  function font(style) { var m = /font(-family)?\s*:[^;]*/.exec(style || ''); return m ? m[0] : ''; }
  function watch() {
    if (observer || !win.MutationObserver) return;
    observer = new win.MutationObserver(function (records) {
      var todo = new Set();
      records.forEach(function (r) {
        if (r.type === 'childList') r.addedNodes.forEach(function (n) { if (n.nodeType === 1 || n.nodeType === 3) todo.add(n); });
        else if (r.type === 'characterData') todo.add(r.target);
        else if (!/rv-fb/.test(r.target.getAttribute('style') || '') && font(r.oldValue) !== font(r.target.getAttribute('style'))) {
          // (A font changed by the page — never our own writing —: what was inherited from the old one goes.)
          [].slice.call(r.target.querySelectorAll('[style*="rv-fbi"]')).forEach(function (el) { el.style.fontFamily = ''; });
          todo.add(r.target);
        }
      });
      todo.forEach(function (n) { if (n.isConnected) apply(n); });
    });
    observer.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style'], attributeOldValue: true });
  }
  return { apply: apply, watch: watch, stack: stack };
}
// What the runtime added to a stack, taken out of some HTML read back from a page.
export function stripFallback(html) {
  const s = String(html ?? ''); if (!s.includes('rv-fb')) return s;
  const q = `(?:&quot;|&#39;|["'])`;
  return s
    .replace(/font-family:(?:&quot;|&#39;|&amp;|[^;"<>])*?rv-fbi(?![\w-])(?:&quot;|&#39;|'[^'<>]*'|[^;"<>])*;?\s*/g, '')
    .replace(new RegExp(`,\\s*${q}?rv-fb(?![\\w-])${q}?(?:\\s*,\\s*${q}?Noto (?:Sans|Serif|Naskh) [A-Za-z]+${q}?)*`, 'g'), '')
    .replace(/\sstyle="\s*"/g, '');
}
export const runtimeConfig = ({ sans, serif }, web, useSerif) => ({ re: ANY_SOURCE, sans, serif: useSerif ? serif : sans,
  web: web.map(w => w.toLowerCase()), serifName: SERIF_NAME.source });

// ---- On this page (the editor, the phone's pages, a picture being drawn) ----
export const scriptFontURL = family => `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:wght@400;700&display=swap`;
// Per page: what has been needed so far, the runtime that completes its stacks, and the style sheets asked for.
const pages = new WeakMap();
function pageOf(doc) {
  let p = pages.get(doc);
  if (!p) {
    p = { scripts: new Set(), web: new Set(), serif: false, lang: '', key: '', links: new Map(), cfg: runtimeConfig({ sans: [], serif: [] }, [], false) };
    p.runtime = scriptFontsRuntime(p.cfg, doc); pages.set(doc, p);
  }
  return p;
}
function link(p, doc, family) {
  if (p.links.has(family)) return;
  const href = scriptFontURL(family), el = [...doc.querySelectorAll('link[rel=stylesheet]')].find(l => l.getAttribute('href') === href)
    || Object.assign(doc.createElement('link'), { rel: 'stylesheet', href });
  const ready = el.sheet ? Promise.resolve() : new Promise(r => { el.addEventListener('load', r); el.addEventListener('error', () => { p.links.delete(family); el.remove(); r(); }); });
  p.links.set(family, ready);
  if (!el.isConnected) { el.dataset.rvScript = ''; doc.head.appendChild(el); }
}
// Takes the marks off a page's elements (the families have changed: they are written again).
function clear(doc) {
  for (const el of doc.body.querySelectorAll('[style*="rv-fb"]')) {
    el.style.fontFamily = /rv-fbi/.test(el.getAttribute('style')) ? '' : el.style.fontFamily.replace(/,\s*["']?rv-fb["']?(\s*,\s*["']?Noto (Sans|Serif|Naskh) [A-Za-z]+["']?)*/g, '');
  }
}
// These writing systems are on the page now: their style sheets asked for (once), and the page's stacks completed,
// also those of what appears later. web: the first families that are web fonts. → the Noto families in use.
export function useScripts(scripts, { serif = false, lang = '', web = [], doc = globalThis.document } = {}) {
  if (!doc || !scripts) return [];
  const p = pageOf(doc), list = [...scripts];
  if (!list.length && !p.scripts.size) return [];
  list.forEach(k => p.scripts.add(k)); web.forEach(w => p.web.add(w.toLowerCase())); p.serif ||= serif; if (lang) p.lang = lang;
  const fams = fallbackFamilies(p.scripts, p.lang), use = p.serif ? [...fams.sans, ...fams.serif] : fams.sans;
  use.forEach(f => link(p, doc, f));
  const key = use.join() + '|' + [...p.web].join();
  if (key !== p.key) {
    const again = !!p.key; p.key = key;
    Object.assign(p.cfg, runtimeConfig(fams, [...p.web], p.serif));
    if (doc.body) { if (again) clear(doc); p.runtime.apply(doc.body); p.runtime.watch(); }
  }
  return use;
}
// Right now, without waiting for the page to notice: an element about to be measured.
export function applyScriptFonts(el) { const p = el && pages.get(el.ownerDocument); if (p?.key) p.runtime.apply(el); }
// Before drawing or measuring something: its stacks completed and the pieces of the fonts its letters need loaded
// (at most `ms`; with no connection it goes on with what there is).
export async function prepareScriptFonts(root, { text = root.textContent, web = [], serif = false, lang = '', ms = 8000 } = {}) {
  const found = scriptsOf(text); if (!found.length) return;
  const doc = root.ownerDocument, fams = useScripts(found, { web, serif, lang, doc }), p = pageOf(doc);
  applyScriptFonts(root);
  const wait = x => Promise.race([x, new Promise(r => setTimeout(r, ms))]);
  const letters = [...new Set(text)].join('');
  await wait(Promise.all(fams.map(f => p.links.get(f))).then(() => Promise.all(fams.flatMap(f => [400, 700].map(w => doc.fonts.load(`${w} 16px "${f}"`, letters).catch(() => {}))))));
}
// Typing: a new writing system is noticed as it is written (before the text is saved).
export function watchTypedScripts(doc = document) {
  doc.addEventListener('input', e => {
    const el = e.target; if (!el?.isContentEditable) return;
    const s = e.data ?? el.textContent; if (hasScriptLetters(s)) useScripts(scriptsOf(s));
  }, true);
}
// A small page whose text arrives as it goes (voting, the phone remote's notes): watched.
export function followScriptFonts(...elements) {
  for (const el of elements.filter(Boolean)) {
    const look = () => { const found = scriptsOf(el.textContent); if (found.length) { useScripts(found, { lang: el.ownerDocument.documentElement.dataset.textLang || '', doc: el.ownerDocument }); applyScriptFonts(el); } };
    new MutationObserver(look).observe(el, { subtree: true, childList: true, characterData: true }); look();
  }
}
