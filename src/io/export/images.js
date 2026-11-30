// Slides and objects as images (html2canvas): PNG/JPG export, a zip of all
// slides, and pictures of objects other formats can't draw natively.

import { state } from '../../core/store.js';
import { KATEX, HTML2CANVAS, JSZIP, loadScript } from '../../core/vendor.js';
import { alertUser } from '../../core/notify.js';
import { tableCSS, levelCSS } from '../../render/svg.js';
import { deckFg, deckBodyFont } from '../../features/design/palettes.js';
import { webFamilies } from '../../features/design/fonts.js';
import { prepareScriptFonts, deckScripts, deckLang } from '../../features/design/scriptfonts.js';
import { tallyVotes, pollResultsHTML, savedVotes, pollLabels } from '../../features/live/poll.js';
import { t } from '../../i18n/index.js';
import { blockHTML, slideInnerHTML, magnifyInsetHTML } from '../formats/html.js';
import { download, slug } from '../files.js';
import { watermarkHTML } from '../../features/document/watermark.js';
import { specOf, applyLook, decorate } from '../../render/imagelook.js';
import { applyAdjustments, fitRect } from './objects.js';
import { milestone } from '../../core/milestones.js';


// Fill in what the exported page draws with scripts, for rasterising: KaTeX
// equations (block and inline) and poll results.
export async function hydrateStatic(root, deck) {
  if (root.querySelector('.math[data-latex]') || /\$[^$]/.test(root.textContent)) {
    if (!document.querySelector('link[data-katex]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `${KATEX}/katex.min.css`; l.dataset.katex = '1'; document.head.appendChild(l);
    }
    await loadScript(`${KATEX}/katex.min.js`, 'katex');
    root.querySelectorAll('.math[data-latex]').forEach(el => { try { window.katex.render(el.dataset.latex, el, { throwOnError: false, displayMode: true, strict: 'ignore' }); } catch { el.textContent = el.dataset.latex; } });
    if (/\$[^$]/.test(root.textContent)) {
      await loadScript(`${KATEX}/contrib/auto-render.min.js`, 'renderMathInElement');
      try { window.renderMathInElement(root, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false }); } catch {}
    }
    await document.fonts?.ready;
  }
  // Letters the presentation's fonts don't have: their Noto font, loaded before the picture is taken.
  await prepareScriptFonts(root, deck ? { web: webFamilies(deck), serif: deckScripts(deck).serif, lang: deckLang(deck) } : {});
  // 3D models can't be rasterised: their picture instead, in the model's own box.
  const posters = [...root.querySelectorAll('model-viewer[data-poster]')].map(mv => {
    const k = parseFloat(mv.getAttribute('data-bleed')) || 1, d = document.createElement('div'), img = new Image();
    d.style.cssText = mv.style.cssText; d.style.webkitMaskImage = d.style.maskImage = 'none';
    img.crossOrigin = 'anonymous'; img.src = mv.getAttribute('data-poster'); img.alt = '';
    img.style.cssText = `position:absolute;left:${(1 - 1 / k) * 50}%;top:${(1 - 1 / k) * 50}%;width:${100 / k}%;height:${100 / k}%;object-fit:contain`;
    d.appendChild(img); mv.replaceWith(d); return img.decode().catch(() => {});
  });
  await Promise.all(posters);
  // A map's box that fades at its sides or in an oval (a CSS mask: html2canvas draws none): its picture, faded the same
  // way, in its place. (Rounded corners and ovals with a clean edge, and the frame, html2canvas draws as they are.)
  await Promise.all([...root.querySelectorAll('[data-edge="soft"] > .rv-map-shot, [data-edge="oval"] > .rv-map-shot')]
    .filter(img => img.style.visibility !== 'hidden').map(fadeMapShot));
  // (And its shadow — a drop-shadow filter, which html2canvas doesn't draw —: as the box's shadow, in its shape.)
  root.querySelectorAll('[data-geomap]').forEach(el => {
    const ds = /drop-shadow\(((?:[^()]|\([^()]*\))*)\)/.exec(el.style.filter || '')?.[1]; if (!ds) return;
    el.style.boxShadow = ds; el.style.filter = 'none';
  });
  root.querySelectorAll('.rv-poll').forEach(el => {
    try { const p = JSON.parse(el.getAttribute('data-poll')); el.querySelector('.rv-poll-res').innerHTML = pollResultsHTML(p, tallyVotes(p, savedVotes(p.pollId)), currentPalette(deck).accents, pollLabels()); } catch {}
  });
}

// The picture faded as its box's mask (features/content/geomap.js mapEdgeCSS): at the four sides, as wide as a seventh
// of the box's shorter side; or out of an oval, from 68 % of the way to its edge.
async function fadeMapShot(img) {
  const box = img.parentElement, edge = box.getAttribute('data-edge');
  try { await img.decode(); } catch { return; }
  const w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) return;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h); g.globalCompositeOperation = 'destination-in';
  const bw = parseFloat(box.style.width) || w, bh = parseFloat(box.style.height) || h, k = Math.min(bw, bh) * 0.14;
  if (edge === 'soft') {
    const ramp = (x0, y0, x1, y1, f) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(f, '#000'); gr.addColorStop(1 - f, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)'); return gr; };
    g.fillStyle = ramp(0, 0, w, 0, k / bw); g.fillRect(0, 0, w, h);
    g.fillStyle = ramp(0, 0, 0, h, k / bh); g.fillRect(0, 0, w, h);
  } else {
    g.save(); g.translate(w / 2, h / 2); g.scale(1, h / w);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, w / 2); gr.addColorStop(0.68, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(-w / 2, -w / 2, w, w); g.restore();
  }
  // (Its credits, faded with its corner: written again, as the live map shows them — over the fade, in sight.)
  let credit = ''; try { credit = JSON.parse(box.getAttribute('data-geomap') || '{}').credit || ''; } catch {}
  if (credit) {
    g.globalCompositeOperation = 'source-over';
    const k2 = w / bw; let fs = 10 * k2; g.font = fs + 'px system-ui,sans-serif';
    const tw0 = g.measureText(credit).width; if (tw0 > w * 0.96) { fs *= w * 0.96 / tw0; g.font = fs + 'px system-ui,sans-serif'; }
    const cw = g.measureText(credit).width + fs, ch = fs * 1.5;
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(w - cw, h - ch, cw, ch); g.fillStyle = '#333'; g.textBaseline = 'middle'; g.fillText(credit, w - cw + fs / 2, h - ch / 2);
  }
  img.src = c.toDataURL('image/png'); img.style.webkitMaskImage = img.style.maskImage = 'none';
  try { await img.decode(); } catch {}
}

// html2canvas with the gradient texts right. It ignores background-clip:text (Text Art «Oro», gradient…) and
// paints the gradient as a solid bar. Those texts are drawn apart: the letters (a mask), the gradient, and the
// gradient kept only where the letters are, over the rest of the picture.
const isClipped = el => /text/.test(el.style.backgroundClip || el.style.webkitBackgroundClip || '');
// A copy of the holder with only that element in it (in the same place), on a clear background.
function alone(holder, el) {
  const path = []; for (let n = el; n !== holder; n = n.parentNode) path.unshift([...n.parentNode.children].indexOf(n));
  const copy = holder.cloneNode(true); copy.style.background = 'transparent';
  let node = copy;
  for (const i of path) {
    const keep = node.children[i];
    [...node.childNodes].forEach(c => { if (c !== keep && c.nodeName !== 'STYLE') c.remove(); });
    if (node !== copy) { node.style.background = 'transparent'; node.style.border = '0'; }
    node = keep;
  }
  document.body.appendChild(copy);
  return { copy, target: node };
}
// html2canvas ignores object-fit: a picture «contain» or «cover» in a box of another shape came out the wrong
// size (taller than its box, over the text). Each one is given here the size and place the browser draws it at.
async function fitPictures(holder) {
  for (const img of holder.querySelectorAll('img')) {
    const fit = getComputedStyle(img).objectFit; if (!['contain', 'cover', 'scale-down'].includes(fit)) continue;
    try { await img.decode(); } catch {}
    const nw = img.naturalWidth, nh = img.naturalHeight, bw = img.clientWidth, bh = img.clientHeight; if (!nw || !nh || !bw || !bh) continue;
    let k = fit === 'cover' ? Math.max(bw / nw, bh / nh) : Math.min(bw / nw, bh / nh);
    if (fit === 'scale-down') k = Math.min(1, k);
    const w = nw * k, h = nh * k, pos = getComputedStyle(img).objectPosition.split(' ').map(v => (v.endsWith('%') ? parseFloat(v) / 100 : null));
    const fx = pos[0] ?? 0.5, fy = pos[1] ?? 0.5;
    const abs = getComputedStyle(img).position === 'absolute', ol = img.offsetLeft, ot = img.offsetTop, box = document.createElement('div');
    box.style.cssText = `${abs ? `position:absolute;left:${ol}px;top:${ot}px` : 'position:relative;display:inline-block;vertical-align:top'};overflow:hidden;width:${bw}px;height:${bh}px`;
    const cs = img.getAttribute('style') || '';
    img.parentNode.insertBefore(box, img); box.appendChild(img);
    img.setAttribute('style', cs + `;position:absolute;left:${(bw - w) * fx}px;top:${(bh - h) * fy}px;width:${w}px;height:${h}px;max-width:none;max-height:none;object-fit:fill`);
  }
}
// html2canvas copies the whole page into an iframe for every picture, each element with its computed style: with the
// editor's own interface and a thumbnail per slide, that copy was nearly all of an export's time (a 300-slide
// PowerPoint with 100 equations: ~2.5 min). Only what the picture can show is copied: the page's head (its styles and
// fonts, and any other stylesheet), the element drawn with its ancestors, and what is inside it. (The holders are fixed and off the page, so
// leaving the rest out moves nothing.)
const h2c = (el, opts) => window.html2canvas(el, { ...opts,
  ignoreElements: n => !(n.closest('head') || /^(STYLE|LINK)$/.test(n.tagName) || n.contains(el) || el.contains(n)) || !!opts.ignoreElements?.(n) });
// html2canvas draws no CSS filter nor clip-path either: a picture with corrections, a filter, a shape… (render/imagelook.js)
// or a crop is drawn here as it shows in its box — the box's size, its fit and focus, the crop, and the look on those
// pixels, as the SVG filter does it — and goes in with all that taken off. (One from another site that doesn't allow
// reading its pixels stays as it is.)
async function bakeLooks(holder) {
  for (const img of holder.querySelectorAll('img')) {
    const f = img.style.filter || '', clip = /inset\(([^)]*)\)/.exec(img.style.clipPath || '')?.[1].trim().split(/\s+/).map(v => parseFloat(v) / 100 || 0);
    const n = re => +(f.match(re)?.[1] ?? 100), adj = { brightness: n(/brightness\(([\d.]+)%\)/), contrast: n(/contrast\(([\d.]+)%\)/), saturate: n(/saturate\(([\d.]+)%\)/) };
    const look = specOf(f.match(/url\(["']?#([\w-]+)/)?.[1] || '');
    // (Its shadow — render/svg.js shadowCSS, a drop-shadow in the same filter — drawn too: taking the filter off lost it.)
    // (The browser writes it back its own way — the colour first, as rgba(…) —: read in any order.)
    const ds = /drop-shadow\(((?:[^()]|\([^()]*\))*)\)/.exec(f)?.[1], px = ds ? (ds.replace(/rgba?\([^)]*\)|#[0-9a-f]+/gi, '').match(/-?[\d.]+px/g) || []).map(parseFloat) : [];
    const sh = ds && px.length >= 2 ? { x: px[0], y: px[1], blur: px[2] || 0, color: /rgba?\([^)]*\)|#[0-9a-f]{3,8}/i.exec(ds)?.[0] || '#00000066' } : null;
    // (Turned, and not «fill»: html2canvas clips a contained picture to its box unturned — a turned logo came out cut
    // off —, while one filled draws right; so it is drawn here as it shows, and goes in as «fill».)
    const turned = /rotate\((?!0deg\))/.test(img.style.transform || '') || !/^(|none|0deg)$/.test(img.style.rotate || '');
    if (!look && !clip && !sh && !(turned && getComputedStyle(img).objectFit !== 'fill') && adj.brightness === 100 && adj.contrast === 100 && adj.saturate === 100) continue;
    try {
      await img.decode();
      const nw = img.naturalWidth, nh = img.naturalHeight, bw = img.clientWidth, bh = img.clientHeight; if (!nw || !nh || !bw || !bh) continue;
      const cs = getComputedStyle(img), fit = cs.objectFit || 'contain', [, , w, h] = fitRect(fit, nw, nh, bw, bh);
      // (As many pixels per box pixel as the picture has where it is drawn — its sharpness kept —, within a canvas's limit.)
      const k = Math.max(1, Math.min(nw / w, 4096 / Math.max(bw, bh))), W = Math.round(bw * k), H = Math.round(bh * k);
      const pos = (fit === 'cover' ? cs.objectPosition : '').split(' ').map(v => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
      if (clip) { const [t, r = t, b = t, l = r] = clip; g.beginPath(); g.rect(W * l, H * t, W * (1 - l - r), H * (1 - t - b)); g.clip(); }
      g.drawImage(img, (bw - w) * (pos[0] ?? 0.5) * k, (bh - h) * (pos[1] ?? 0.5) * k, w * k, h * k);
      g.putImageData(applyLook(applyAdjustments(g.getImageData(0, 0, W, H), adj), look, k), 0, 0);
      // (A shadow's style, a reflection: past the box, the picture larger by that much on each side.)
      let { canvas: out, pad: [pl, pt, pr, pb] } = decorate(c, look, k), pad = 0;
      if (sh) {
        const { x, y, blur } = sh; pad = Math.ceil(Math.abs(x) + Math.abs(y) + blur * 2);
        out = Object.assign(document.createElement('canvas'), { width: W + 2 * pad * k, height: H + 2 * pad * k });
        const o = out.getContext('2d'); Object.assign(o, { shadowColor: sh.color, shadowBlur: blur * k, shadowOffsetX: x * k, shadowOffsetY: y * k });
        o.drawImage(c, pad * k, pad * k);
      }
      img.src = out.toDataURL('image/png'); await img.decode().catch(() => {});
      Object.assign(img.style, { filter: 'none', clipPath: 'none', objectFit: 'fill', objectPosition: '50% 50%' });
      // (Shadowed: the picture larger by the shadow's room on each side, so that the box stays where it was.)
      if (pad) pl = pt = pr = pb = pad;
      if (pl || pt || pr || pb) Object.assign(img.style, { left: `${img.offsetLeft - pl}px`, top: `${img.offsetTop - pt}px`, width: `${bw + pl + pr}px`, height: `${bh + pt + pb}px`, maxWidth: 'none', maxHeight: 'none' });
    } catch {}
  }
}
export async function rasterize(holder, opts) {
  await loadScript(HTML2CANVAS, 'html2canvas');
  await bakeLooks(holder);
  await fitPictures(holder);
  const clipped = [...holder.querySelectorAll('[style]')].filter(isClipped);
  if (!clipped.length) return h2c(holder, opts);
  const saved = clipped.map(el => el.style.cssText);
  const draw = async (el, style) => {
    const { copy, target } = alone(holder, el);
    try { target.style.cssText += ';' + style; return await h2c(copy, { ...opts, backgroundColor: null }); } finally { copy.remove(); }
  };
  try {
    const parts = [];
    for (const el of clipped) {
      const mask = await draw(el, 'background:none;color:#000');
      const fill = await draw(el, 'color:transparent;-webkit-background-clip:border-box;background-clip:border-box');
      const both = Object.assign(document.createElement('canvas'), { width: fill.width, height: fill.height }), g = both.getContext('2d');   // (a new canvas: html2canvas's own keep a clip)
      g.drawImage(fill, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0);
      parts.push(both);
    }
    clipped.forEach(el => { el.style.visibility = 'hidden'; });
    const out = await h2c(holder, opts);
    const o = out.getContext('2d'); o.save(); o.setTransform(1, 0, 0, 1, 0, 0);
    parts.forEach(c => o.drawImage(c, 0, 0));
    o.restore();
    return out;
  } finally { clipped.forEach((el, i) => { el.style.cssText = saved[i]; }); }
}

// One object as a PNG data URL (for formats that can't draw it natively).
export async function blockImage(b, slide, deck = state.deck) {
  const holder = document.createElement('div');
  holder.style.cssText = `position:fixed;left:-99999px;top:0;width:${b.w}px;height:${b.h}px;overflow:hidden;color:${deckFg(deck)};font-family:${deckBodyFont(deck) || 'inherit'}`;
  holder.innerHTML = `<style>*{box-sizing:border-box}${tableCSS()}${levelCSS()}</style>` + blockHTML({ ...b, x: 0, y: 0, rotation: 0, animation: null }, { ...slide, blocks: [b] });
  document.body.appendChild(holder);
  try {
    await hydrateStatic(holder, deck);
    const c = await rasterize(holder, { width: b.w, height: b.h, scale: 2, useCORS: true, logging: false, backgroundColor: null });
    return c.toDataURL('image/png');
  } finally { holder.remove(); }
}

// What a magnifier's box shows (the slide under its area, enlarged), as a PNG
// data URL: for formats that draw its frame and lines themselves.
export async function magnifyImage(b, slide, deck = state.deck) {
  const holder = document.createElement('div');
  holder.style.cssText = `position:fixed;left:-99999px;top:0;width:${b.w}px;height:${b.h}px;overflow:hidden;color:${deckFg(deck)};font-family:${deckBodyFont(deck) || 'inherit'}`;
  holder.innerHTML = `<style>*{box-sizing:border-box}${tableCSS()}${levelCSS()}</style>` + magnifyInsetHTML({ ...b, insetShadow: false, border: { ...b.border, radius: 0 } }, slide, deck);
  document.body.appendChild(holder);
  try {
    await hydrateStatic(holder, deck);
    const c = await rasterize(holder, { width: b.w, height: b.h, scale: 2, useCORS: true, logging: false, backgroundColor: null });
    return c.toDataURL('image/png');
  } finally { holder.remove(); }
}

// Rasterise one slide with html2canvas. Web embeds can't be rasterised (they
// come out blank), 3D models come out as their picture; everything else does.
// scale: pixels per slide pixel (2 for export; small for previews); quality: JPG's.
export async function slideImageBlob(s, type = 'png', deck = state.deck, opts = {}) { return (await slidePicture(s, type, deck, opts)).blob; }
// The slide's lines of text where they are drawn (slide pixels), for a PDF whose text can be selected and
// searched over the picture: [{ text, x, y, w, h }]. Words on one line make one run.
function textRuns(holder) {
  const o = holder.getBoundingClientRect(), runs = [], walk = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    if (!n.textContent.trim() || n.parentElement.closest('style, script, .katex-mathml')) continue;
    const cs = getComputedStyle(n.parentElement); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const r = document.createRange();
    for (const m of n.textContent.matchAll(/\S+/g)) {
      r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const b = r.getBoundingClientRect(); if (b.width < 1 || b.height < 1) continue;
      const w = { text: m[0], x: b.left - o.left, y: b.top - o.top, w: b.width, h: b.height };
      const last = runs.at(-1);
      // (Same line: about the same top and height, and right after the previous word.)
      if (last && Math.abs(last.y - w.y) < w.h * 0.3 && Math.abs(last.h - w.h) < w.h * 0.3 && w.x >= last.x + last.w - 2 && w.x - (last.x + last.w) < w.h * 1.5) {
        last.text += ' ' + w.text; last.w = w.x + w.w - last.x;
      } else runs.push(w);
    }
  }
  return runs.filter(t => t.x + t.w > 0 && t.y + t.h > 0 && t.x < o.width && t.y < o.height);
}
// → { blob, runs (with text: true) }. mark: with the presentation's watermark, if it has one (the PDF: pdf.js).
export async function slidePicture(s, type = 'png', deck = state.deck, { scale = 2, quality = 0.92, text = false, mark = false } = {}) {
  const { w, h } = deck.size;
  const holder = document.createElement('div'); holder.className = 'rst';   // (.rst: the images' size rule below must not reach html2canvas's own iframe)
  holder.style.cssText = `position:fixed;left:-99999px;top:0;width:${w}px;height:${h}px;overflow:hidden;color:${deckFg(deck)};font-family:${deckBodyFont(deck) || 'inherit'};background:${s.background}`;
  holder.innerHTML = `<style>*{box-sizing:border-box}ul{list-style-type:var(--bullet,disc)}ol{list-style-type:var(--num,decimal)}`
    + `.rst img,.rst video,.rst model-viewer,.rst iframe{width:100%;height:100%}${tableCSS()}${levelCSS()}</style>`
    + slideInnerHTML(s, deck);
  document.body.appendChild(holder);
  try {
    await hydrateStatic(holder, deck);
    // JPG has no transparency: paint the page colour underneath.
    const runs = text ? textRuns(holder) : null;
    if (mark) holder.insertAdjacentHTML('beforeend', watermarkHTML(deck));   // (after the text layer: its words aren't the slide's text)
    const canvas = await rasterize(holder, { width: w, height: h, scale, useCORS: true, logging: false,
      backgroundColor: type === 'jpg' ? '#ffffff' : null });
    return { blob: await new Promise(res => canvas.toBlob(res, type === 'jpg' ? 'image/jpeg' : 'image/png', quality)), runs };
  } finally { holder.remove(); }
}

// Current slide, or every visible slide in a .zip (PowerPoint "Export > all slides").
export async function exportImages({ type = 'png', all = false } = {}) {
  const name = slug(state.deck.name);
  try {
    if (!all) {
      const blob = await slideImageBlob(state.deck.slides[state.ui.slideIndex], type);
      if (blob) { download(blob, `${name}-${state.ui.slideIndex + 1}.${type}`); milestone('exported'); }
      return;
    }
    const blob = await buildImagesZip(state.deck, type);
    download(blob, `${name}-${type}.zip`); milestone('exported');
  } catch (e) {
    alertUser(t('No se pudo exportar la imagen: ') + e.message);
  }
}
export async function buildImagesZip(deck = state.deck, type = 'png') {
  await loadScript(JSZIP, 'JSZip');
  const zip = new window.JSZip();
  const vis = deck.slides.filter(s => !s.hidden);
  const pad = String(vis.length).length;
  for (let i = 0; i < vis.length; i++) {
    const b = await slideImageBlob(vis[i], type, deck);
    if (b) zip.file(`${t('Diapositiva')}-${String(i + 1).padStart(pad, '0')}.${type}`, b);
  }
  return zip.generateAsync({ type: 'blob' });
}
