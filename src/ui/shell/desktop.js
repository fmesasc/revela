// The desktop application (Tauri: desktop/src-tauri): what the window adds to the same web app.
//
// - The menu bar, native (Archivo, Editar, Ver, Insertar, Ayuda; on macOS also the app's own menu), in the
//   interface's language and built again when it changes. Its items run the ribbon's actions; none has its
//   own key shortcut: the editor already handles the keys (main.js keyboard()), and a menu's shortcut would
//   catch them first — Ctrl+Z while typing would undo the slide instead of the typing. (macOS keeps the system's
//   Edit items, which the web view needs for copying and pasting text with ⌘.) On Windows and Linux the bar is
//   hidden until Alt (or F10) is pressed, as in Firefox or Edge — the ribbon already has everything —, unless
//   Ver ▸ «Mostrar siempre la barra de menús» is on (kept in this computer).
// - «Acerca de Revela»: the system's own about box, with the version.
// - Saving: a download (any of the app's: projects, PowerPoint, PDF, CSV…) goes to the system's «Save as»
//   dialog (main.rs save_file) — a web view doesn't always keep downloads, and never asks where. «Guardar» (Ctrl+S) writes a .revela
//   over its own file with no dialog once it has one (opened from disk, or saved before), atomically; «Guardar como…» always asks.
// - Opening: a presentation opened with Revela (a double click on a .pptx or .odp, «Open with») opens as if
//   dropped on the editor (openfile.js dropFiles); a PDF, as a new presentation.
// - Choosing files: the system's own «Open» dialog, with each input's types (WebKitGTK's hid .pptx files).
// - Anonymous statistics (appstats.js): asked once, at the first launch; Ayuda ▸ «Estadísticas de uso anónimas» switches them.
// - Updates: looked for when it opens and from Ayuda ▸ «Buscar actualizaciones», asked in the interface's language.

import { ACTIONS, setDesktopSave } from '../ribbon/actions.js';
import { dropFiles, openPdfDeck } from './openfile.js';
import { openPalette } from './palette.js';
import { toast } from './toast.js';
import { startAppStats, toggleStats, statsState } from './appstats.js';
import { confirmDialog, alertDialog } from '../dialogs/dialog.js';
import { undo, redo, canRedo, setHistoryLimit, state, docEpoch } from '../../core/store.js';
import { slug } from '../../io/files.js';
import { t } from '../../i18n/index.js';
import { milestone } from '../../core/milestones.js';
import { OFFICIAL_SITE } from '../../core/config.js';
import { setDeskApi, holdDesktopFile, openDeskZip, registerDiskMedia } from '../../io/deskzip.js';
import { setPackageSaver, extOf } from '../../io/formats/package.js';
import { setDiskMedia, setMediaByAddress, dehydrate, usedRefs, mediaEntry, mediaBlobOf, MEDIA_REF } from '../../core/mediastore.js';

const mac = () => /Mac/i.test(globalThis.navigator?.platform || globalThis.navigator?.userAgent || '');
const SEP = '-';

// The menu bar: [label, [items]] where an item is [label, action] — an action of the ribbon (ACTIONS) or one of
// these (DESK) —, a submenu [label, [items]], or SEP. Labels in Spanish: translated with t() when built.
export const MENU = [
  ['Archivo', [['Nuevo', 'new'], ['Abrir…', 'open'], ['Mi nube de Revela', 'cloud-docs'], SEP,
    ['Guardar', 'save'], ['Guardar como…', 'desk:saveas'], ['Descargar una copia', 'download-project'], ['Versiones', 'versions'], ['Espacio ocupado', 'storage'], SEP,
    ['Importar', [['PowerPoint u OpenDocument…', 'import-pptx'], ['Reutilizar diapositivas…', 'reuse-slides'], ['Markdown…', 'import-md'], ['Importar preguntas', 'import-questions']]],
    ['Exportar', [['PDF', 'export-pdf'], ['PowerPoint', 'export-pptx'], ['ODP', 'export-odp'], ['HTML', 'export'], ['Insertar en Moodle o en una web', 'export-embed'], ['Imágenes', 'export-png'], ['Vídeo', 'export-video'],
      ['SCORM', 'export-scorm'], SEP, ['Exportar preguntas', 'export-questions'], ['Fichas y práctica', 'export-study']]],
    SEP, ['Imprimir', 'print'], ['Compartir', 'share'], SEP, ['Salir', 'desk:quit']]],
  ['Editar', [['Deshacer', 'desk:undo'], ['Rehacer', 'desk:redo'], SEP, ['Duplicar', 'obj-duplicate'], ['Eliminar', 'obj-delete'], SEP,
    ['Buscar y reemplazar', 'find-replace'], ['Buscar comandos…', 'desk:palette']]],
  ['Ver', [['Presentar desde el principio', 'present'], ['Presentar desde la diapositiva actual', 'present-current'], ['Ensayar', 'rehearse'], SEP,
    ['Clasificador', 'slide-sorter'], ['Panel de diapositivas', 'toggle-nav'], ['Notas', 'toggle-notes'], ['Regla', 'toggle-ruler'], ['Guías', 'toggle-guides'], SEP,
    ['Acercar', 'zoom-in'], ['Alejar', 'zoom-out'], ['Ajustar a la ventana', 'zoom-fit'], ['Tamaño real', 'zoom-reset'], SEP, ['Pantalla completa', 'desk:fullscreen'],
    ['Mostrar siempre la barra de menús', 'desk:menubar']]],
  ['Insertar', [['Nueva diapositiva', 'slide-add'], SEP, ['Cuadro de texto', 'insert-text'], ['Imagen', 'insert-image'], ['Tabla', 'insert-table'], ['Gráfico', 'insert-chart'],
    ['Ecuación', 'insert-math'], ['Código', 'insert-code'], ['Vídeo', 'insert-video'], ['Audio', 'insert-audio'], ['Modelo 3D', 'insert-model'], ['Mapa', 'insert-map'], SEP,
    ['Votación en directo', 'insert-poll'], ['Candado', 'insert-lock'], ['Cuenta atrás', 'insert-timer']]],
  ['Ayuda', [['Guías en vídeo', 'desk:guides'], ['Atajos de teclado', 'shortcuts'], ['Buscar comandos…', 'desk:palette'], ['Informar de un problema', 'report-problem'], ['Enviar una opinión o una idea', 'send-opinion'], SEP,
    ['Buscar actualizaciones', 'desk:update'], ['Estadísticas de uso anónimas', 'desk:stats'], ['Acerca de Revela', 'desk:about']]],
];

let api = null;
const undoers = [];                     // (what initDesktop changed in the page, for stopDesktop: the tests)
const invoke = (...a) => api.core.invoke(...a);

// ---- Updates -----------------------------------------------------------------------------------------------
// asked: from the menu (also says when there's none, or when it couldn't look); else quiet.
export async function checkUpdates({ asked = false } = {}) {
  let v = null;
  try { v = await invoke('update_available'); } catch { if (asked) alertDialog(t('No se pudo buscar actualizaciones: comprueba la conexión a internet.')); return; }
  if (!v) { if (asked) alertDialog(t('Ya tienes la última versión de Revela.')); return; }
  if (!(await confirmDialog(t('Hay una versión nueva de Revela ({v}). ¿Actualizar ahora? Se reiniciará en unos segundos.').replace('{v}', v), { ok: t('Actualizar') }))) return;
  // (Linux, installed with apt: the system asks for the password first — main.rs install_update.)
  const busy = toast(t('Descargando la actualización…'), { busy: true });
  try {
    const r = await invoke('install_update'); busy.close();
    if (r === 'page') toast(t('Instala el paquete nuevo desde la página que se ha abierto. Si instalaste Revela con apt: sudo apt update && sudo apt upgrade.'), { ms: 12000 });
  } catch (e) { busy.close(); toast(t('No se pudo actualizar:') + ' ' + (e?.message || e), { error: true }); }
}

// ---- The menu --------------------------------------------------------------------------------------------
const DESK = {
  'desk:undo': () => undo(),                     // (it does nothing without anything to undo; canUndo() is the button's, as of the last redraw)
  'desk:redo': () => { if (canRedo()) redo(); },
  'desk:palette': () => openPalette(),
  'desk:guides': () => api.opener.openUrl(OFFICIAL_SITE + '/guides'),
  'desk:update': () => checkUpdates({ asked: true }),
  'desk:saveas': () => saveAs(),
  'desk:quit': () => api.window.getCurrentWindow().close(),
  'desk:fullscreen': async () => { const w = api.window.getCurrentWindow(); await w.setFullscreen(!(await w.isFullscreen())); },
};
export const run = id => { if (!pinned()) bar(false); return (DESK[id] || ACTIONS[id])?.(); };

// ---- The bar: hidden until Alt ------------------------------------------------------------------------------
const PIN = 'revela.menubar';
const pinned = () => { try { return localStorage.getItem(PIN) === '1'; } catch { return false; } };
let shown = null;
const bar = on => { if (mac() || shown === on) return; shown = on; invoke('menu_bar', { show: on }).catch(() => {}); };
DESK['desk:stats'] = async () => { try { await toggleStats(); } finally { build().catch(() => {}); } };   // (appstats.js: the anonymous count, only if said yes)
DESK['desk:menubar'] = () => { const on = !pinned(); try { localStorage.setItem(PIN, on ? '1' : '0'); } catch {} bar(on); build().catch(() => {}); };
// Alt pressed and let go alone (not Alt+Q, not AltGr typing a character), or F10: the bar shows, or hides again;
// a click on the editor or Esc hides it — unless it's always shown.
function altShowsBar() {
  let alone = false;
  const down = e => { if (e.key === 'Alt' && !e.repeat) alone = true; else alone = false;
    if (e.key === 'F10' && !e.shiftKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); bar(!shown); }
    if (e.key === 'Escape' && shown && !pinned()) bar(false); };
  const up = e => { if (e.key === 'Alt' && alone && !pinned()) { e.preventDefault(); bar(!shown); } alone = false; };
  const click = () => { if (shown && !pinned()) bar(false); };
  document.addEventListener('keydown', down, true); document.addEventListener('keyup', up, true); document.addEventListener('pointerdown', click, true);
  undoers.push(() => { document.removeEventListener('keydown', down, true); document.removeEventListener('keyup', up, true); document.removeEventListener('pointerdown', click, true); });
}

async function aboutItem() {
  const A = api.app, [version, icon] = await Promise.all([A.getVersion().catch(() => ''), A.defaultWindowIcon?.().catch(() => null)]);
  return api.menu.PredefinedMenuItem.new({ text: t('Acerca de Revela'), item: { About: {
    name: 'Revela', version, ...(icon && { icon }), website: OFFICIAL_SITE, websiteLabel: OFFICIAL_SITE.replace(/^https?:\/\//, ''),
    authors: ['FM Lab'], license: 'MIT', copyright: `© ${new Date().getFullYear()} FM Lab · MIT`,
    comments: t('Editor de presentaciones interactivas'),
  } } });
}

async function build() {
  const { Menu, Submenu, MenuItem, PredefinedMenuItem } = api.menu;
  const sep = () => PredefinedMenuItem.new({ item: 'Separator' }), about = await aboutItem();
  const items = list => Promise.all(list.map(x => x === SEP ? sep()
    : x[1] === 'desk:about' ? about
    : x[1] === 'desk:stats' ? api.menu.CheckMenuItem.new({ text: t(x[0]), checked: statsState() === 'yes', action: () => run(x[1]) })
    : x[1] === 'desk:menubar' ? (mac() ? null : api.menu.CheckMenuItem.new({ text: t(x[0]), checked: pinned(), action: () => run(x[1]) }))
    : Array.isArray(x[1]) ? items(x[1]).then(sub => Submenu.new({ text: t(x[0]), items: sub }))
    : MenuItem.new({ text: t(x[0]), action: () => run(x[1]) })));
  const subs = [];
  for (const [label, list] of MENU) {
    let parts = list;
    if (mac()) {                                     // (macOS: About and Quit live in the app's menu)
      parts = list.filter(x => x === SEP || !['desk:about', 'desk:quit'].includes(x[1]));
      while (parts.at(-1) === SEP) parts = parts.slice(0, -1);
    }
    const own = (await items(parts)).filter(Boolean);
    if (mac() && label === 'Editar') own.push(...await Promise.all([sep(), ...['Cut', 'Copy', 'Paste', 'SelectAll'].map(item => PredefinedMenuItem.new({ item }))]));
    subs.push(await Submenu.new({ text: t(label), items: own }));
  }
  if (mac()) subs.unshift(await Submenu.new({ text: 'Revela', items: [about, await sep(),
    ...await Promise.all(['Services', 'Hide', 'HideOthers', 'ShowAll'].map(item => PredefinedMenuItem.new({ item }))), await sep(), await PredefinedMenuItem.new({ item: 'Quit' })] }));
  await (await Menu.new({ items: subs })).setAsAppMenu();
}

// ---- Saving and opening files ------------------------------------------------------------------------------
// Every download of the app is a link with «download» clicked (io/files.js and others): in the window, its
// bytes go to the system's «Save as» instead.
function saveDownloads() {
  const click = HTMLAnchorElement.prototype.click;
  undoers.push(() => { HTMLAnchorElement.prototype.click = click; });
  HTMLAnchorElement.prototype.click = function () {
    if (!this.hasAttribute('download') || !/^(blob|data):/.test(this.href)) return click.call(this);
    const name = this.getAttribute('download') || 'Revela';
    // (A big one — a package of gigabytes —: written a piece at a time; whole, it was in memory twice.)
    fetch(this.href).then(r => r.blob()).then(b => (b.size > BIG ? saveBig(b, name)
      : b.arrayBuffer().then(buf => invoke('save_file', new Uint8Array(buf), { headers: { 'x-name': encodeURIComponent(name) } }))))
      .then(path => { if (path) toast(t('Guardado en {path}').replace('{path}', path)); })
      .catch(e => toast(t('No se pudo guardar el archivo:') + ' ' + (e?.message || e), { error: true }));
  };
}
const BIG = 64 << 20, PIECE = 16 << 20;
async function saveBig(blob, name) {
  const token = await invoke('save_begin', { name: encodeURIComponent(name) }); if (token == null) return null;
  try {
    for (let at = 0; at < blob.size; at += PIECE) await invoke('save_chunk', new Uint8Array(await blob.slice(at, at + PIECE).arrayBuffer()), { headers: { 'x-token': String(token) } });
    return await invoke('save_end', { token, keep: true });
  } catch (e) { await invoke('save_end', { token, keep: false }).catch(() => {}); throw e; }
}
// A package opened (.revela): read a piece at a time when needed (main.rs read_range) — what io/formats/zipstore.js
// reads it through —, never whole in memory: a File-like object with its size, slices and text.
export class DesktopFile {
  constructor(path, size) { this.path = path; this.size = size; this.name = path.split(/[\\/]/).pop(); this.type = TYPES[this.name.split('.').pop().toLowerCase()] || ''; }
  slice(a = 0, b = this.size, type = '') { return new DesktopPiece(this.path, Math.max(0, a), Math.min(b, this.size), type); }
  text() { return this.slice().text(); }
  deskZip() { return openDeskZip(this.path); }              // (a .pptx or .revela, read by the window: io/deskzip.js)
}
class DesktopPiece {
  constructor(path, a, b, type) { this.path = path; this.a = a; this.b = Math.max(a, b); this.size = this.b - this.a; this.type = type; }
  slice(a = 0, b = this.size, type = this.type) { return new DesktopPiece(this.path, this.a + a, this.a + Math.min(b, this.size), type); }
  async blob() {
    const parts = [];
    for (let at = this.a; at < this.b; at += PIECE) parts.push(await invoke('read_range', { path: this.path, start: at, len: Math.min(PIECE, this.b - at) }));
    return new Blob(parts, { type: this.type });
  }
  async arrayBuffer() { return (await this.blob()).arrayBuffer(); }
  async text() { return (await this.blob()).text(); }
}
// A path opened: a package or a PowerPoint as a DesktopFile — read by the window, its pictures and videos never through
// the page — (then let go: release_opened); anything else read whole, as before.
const ZIPPED = /\.(revela|pptx|pptm|potx|ppsx)$/i;
async function opened(path) {
  if (!ZIPPED.test(path)) return { file: fileAt(path, await invoke('read_opened', { path })), done: () => {} };
  return { file: new DesktopFile(path, await invoke('opened_size', { path })), done: () => invoke('release_opened', { path }).catch(() => {}) };
}
// Choosing files: every «choose a file» of the app (an <input type="file">, clicked or through its label) opens the
// system's «Open» dialog (main.rs pick_files) with the input's types; what is chosen goes into the input, which
// then works as on the web. (WebKitGTK's own dialog filters only by MIME type: «.pptx» was left out.)
const KINDS = { 'image/*': ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif', 'bmp'], 'video/*': ['mp4', 'webm', 'mov', 'm4v', 'ogv'],
  'audio/*': ['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'flac', 'opus', 'webm'], 'application/json': ['json'], 'application/pdf': ['pdf'],
  'text/markdown': ['md', 'markdown'], 'text/csv': ['csv'], 'text/plain': ['txt'], 'text/*': ['txt', 'md', 'csv'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['pptx'], 'application/vnd.oasis.opendocument.presentation': ['odp'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'], 'model/gltf-binary': ['glb'], 'model/gltf+json': ['gltf'] };
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', m4v: 'video/mp4', ogv: 'video/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg',
  m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/ogg', pdf: 'application/pdf', json: 'application/json', md: 'text/markdown', csv: 'text/csv',
  txt: 'text/plain', revela: 'application/vnd.revela+zip', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', odp: 'application/vnd.oasis.opendocument.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', glb: 'model/gltf-binary', gltf: 'model/gltf+json' };
// accept → the dialog's filters: [[name, [extensions]]], the accepted ones first, then any file.
export function filtersOf(accept) {
  const exts = [];
  for (const a of String(accept || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean)) {
    for (const e of a.startsWith('.') ? [a.slice(1)] : KINDS[a] || KINDS[a.replace(/\/.*$/, '/*')] || []) if (!exts.includes(e)) exts.push(e);
  }
  return [...(exts.length ? [[t('Archivos compatibles'), exts]] : []), [t('Todos los archivos'), ['*']]];
}
const fileAt = (path, bytes) => { const name = path.split(/[\\/]/).pop(); return new File([bytes], name, { type: TYPES[name.split('.').pop().toLowerCase()] || '' }); };
async function pickInto(inp) {
  let paths = [];
  try { paths = await invoke('pick_files', { filters: filtersOf(inp.accept), multiple: inp.multiple }); }
  catch (e) { toast(t('No se pudo abrir el archivo:') + ' ' + (e?.message || e), { error: true }); return; }
  if (!paths.length) { inp.dispatchEvent(new Event('cancel')); return; }
  // (A package: opened from here, read a piece at a time — an input can only hold whole files.)
  const pkg = paths.find(p => /\.revela$/i.test(p));
  if (pkg) { const o = await opened(pkg); try { if (await dropFiles([o.file])) remember(pkg); } finally { o.done(); } return; }
  const dt = new DataTransfer();
  // (A PowerPoint goes in as a stand-in for the file on disk, which the importer reads through the window: io/deskzip.js.)
  for (const path of paths) dt.items.add(ZIPPED.test(path) ? holdDesktopFile(new DesktopFile(path, await invoke('opened_size', { path })))
    : fileAt(path, await invoke('read_opened', { path })));
  inp.files = dt.files;
  inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
}
function chooseFiles() {
  const isFile = el => el instanceof HTMLInputElement && el.type === 'file' && !el.disabled;
  // (Inputs made and clicked in code, never in the page — openfile.js readFile —, and showPicker.)
  for (const m of ['click', 'showPicker']) {
    const own = HTMLInputElement.prototype[m]; if (!own) continue;
    undoers.push(() => { HTMLInputElement.prototype[m] = own; });
    HTMLInputElement.prototype[m] = function (...a) { if (!isFile(this) || this.isConnected) return own.apply(this, a); pickInto(this); };
  }
  // (In the page — also through its <label> —: the click reaches the input, and its default, the web view's dialog, is stopped.)
  const onClick = e => { if (isFile(e.target)) { e.preventDefault(); pickInto(e.target); } };
  document.addEventListener('click', onClick, true); undoers.push(() => document.removeEventListener('click', onClick, true));
}

// ---- Pictures, videos and sounds on disk (desktop/src-tauri/src/media.rs) ------------------------------------------
// A presentation's files live in Revela's own folder and are shown from there (an asset: address, core/mediastore.js).
// Read back after a restart: found there by their id. Saved as a .revela: put together by the window from that folder
// (those only this page has — a picture just inserted — written there first). Nothing referred to: deleted after a day.
const typeOfPath = p => TYPES[p.split('.').pop().toLowerCase()] || '';
// path: the file a «Save» writes over without asking (Rust allows only one the person gave, and a .revela: main.rs target);
// remember: this file is now the presentation's (Save as, Save), a copy's is not (Descargar una copia).
async function savePackage(deck, name, { path: over = null, remember: keep = false } = {}) {
  const light = await dehydrate(deck), files = {}, list = [];
  for (const id of usedRefs(light, new Set())) {
    let e = mediaEntry(id);
    if (!e?.path) {
      const b = await mediaBlobOf(MEDIA_REF + id); if (!b) continue;
      const r = await invoke('media_put', new Uint8Array(await b.arrayBuffer()), { headers: { 'x-ext': extOf(b.type) } });
      if (r?.[0] !== id) continue;
      e = { type: b.type, size: r[2] };
    }
    const at = `files/${id}.${extOf(e.type)}`;
    files[id] = { path: at, type: e.type || '', size: e.size || 0 }; list.push([id, at]);
  }
  const json = JSON.stringify({ format: 'revela-package', version: 1, files, deck: light });
  const path = await invoke('save_package', { name: encodeURIComponent(name), json, files: list, ...(over && { path: over }) });
  if (path && keep) remember(path);
  if (path) milestone('exported');                         // (a file of their own on disk: core/milestones.js)
  if (path) toast(over ? t('Guardado') : t('Guardado en {path}').replace('{path}', path));
  return path;
}
// ---- Save over the same file (Ctrl+S, as any desktop application) --------------------------------------------------
// The .revela this presentation lives in — opened from disk, or saved before with «Guardar como» or the first «Guardar» —,
// for the document that is open now (store.docEpoch: another one replacing it forgets it). Kept in memory only.
let deskFile = null;
const remember = path => { deskFile = path ? { path, epoch: docEpoch() } : null; };
const fileOfDoc = () => (deskFile && deskFile.epoch === docEpoch() ? deskFile.path : null);
const packageName = () => slug(state.deck.name) + '.revela';
const saveAs = () => savePackage(state.deck, packageName(), { remember: true }).catch(e => toast(t('No se pudo guardar el archivo:') + ' ' + (e?.message || e), { error: true }));
// Without a file yet: the dialog, and the path is remembered. With one: written over it, with no dialog (atomic: main.rs); if
// that fails (the folder is gone, no permission), it says so and asks where, and the original is untouched.
async function saveNow() {
  const at = fileOfDoc();
  if (at) {
    try { if (await savePackage(state.deck, packageName(), { path: at })) return; }
    catch (e) { remember(null); toast(t('No se pudo guardar el archivo:') + ' ' + (e?.message || e), { error: true }); }
  }
  await saveAs();
}
function diskMedia() {
  setDiskMedia({
    find: async id => { const r = await invoke('media_find', { id }); if (r) registerDiskMedia(id, r[0], typeOfPath(r[0]), r[1]); },
    gc: keep => invoke('media_gc', { keep }),
  });
  setPackageSaver((deck, name) => savePackage(deck, name));
  setDesktopSave(saveNow);
  undoers.push(() => { setDiskMedia({}); setPackageSaver(null); setDesktopSave(null); deskFile = null; });
  // (Drawn on a canvas — a crop, a smaller copy, an export —, a picture of that folder must be asked for with CORS, or
  // the canvas can't be read: every <img> given such an address asks so.)
  const prefix = api.core.convertFileSrc?.('') || '';
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (!prefix || !d?.set) return;
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...d, set(v) { if (typeof v === 'string' && v.startsWith(prefix) && !this.crossOrigin) this.crossOrigin = 'anonymous'; d.set.call(this, v); } });
  undoers.push(() => Object.defineProperty(HTMLImageElement.prototype, 'src', d));
}

// Files opened with Revela: each one as if dropped on the editor (a presentation opens; it asks first if the open
// one would be lost).
async function openGiven() {
  let paths = [];
  try { paths = await invoke('opened_files'); } catch { return; }
  for (const path of paths) {
    try {
      const o = await opened(path), f = o.file;
      try { if (/\.pdf$/i.test(f.name)) await openPdfDeck(f); else if ((await dropFiles([f])) && /\.revela$/i.test(path)) remember(path); } finally { o.done(); }
    } catch (e) { toast(t('No se pudo abrir el archivo:') + ' ' + (e?.message || e), { error: true }); }
  }
}

// Presentations of Revela's cloud asked for by a revela://open?doc=… link (the web app's «Abrir en la aplicación de
// escritorio», ui/shell/bigdeck.js): opened as their link would be in the browser.
async function openLinks() {
  let ids = [];
  try { ids = await invoke('opened_links'); } catch { return; }
  for (const id of Array.isArray(ids) ? ids : []) { try { await (await import('../dialogs/cloud.js')).openFromLink(id); } catch (e) { toast(t('No se pudo abrir la presentación:') + ' ' + (e?.message || e), { error: true }); } }
}

// Links of the app's own pages that open in a new tab (the legal notices in the footer…): the opener plugin (init script) sends
// every <a target=_blank> — or Ctrl/Shift click — with an http(s) address to the system browser, and an address of the app itself
// (http://tauri.localhost/privacy.html) is not one it may open: «Not allowed to open url», a rejected promise. These go to the
// same page of the website instead (the legal ones at its root, the rest under /app). Ahead of the plugin's own listener
// (the window, on the way down), which then sees the click already handled.
function appLinks() {
  const onClick = e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.altKey) return;
    const a = e.composedPath().find(n => n instanceof Node && n.nodeName.toUpperCase() === 'A');
    const target = a?.getAttribute('target') ?? a?.ownerDocument.querySelector('base[target]')?.getAttribute('target');
    if (!a || !a.href || (target !== '_blank' && !e.ctrlKey && !e.shiftKey)) return;
    let u; try { u = new URL(a.href); } catch { return; }
    if (!/^https?:$/.test(u.protocol) || u.origin !== location.origin) return;
    e.preventDefault();
    const legal = /^\/(privacy|terms|legal)\.html$/.test(u.pathname);
    api?.opener?.openUrl?.(OFFICIAL_SITE + (legal ? '' : '/app') + u.pathname + u.search + u.hash)?.catch?.(() => {});
  };
  window.addEventListener('click', onClick, true); undoers.push(() => window.removeEventListener('click', onClick, true));
}

// What the browser's tab can't hold and a computer's window can (docs/ESCRITORIO-NATIVO.md): undo keeps 200 steps, not 60
// (measured: ~0.2 MB each with 300 slides of 10 objects); a video or sound inserted goes by its address, not as a text of
// hundreds of millions of characters (core/mediastore.js mediaSrc). Taken back by stopDesktop.
export const DESKTOP_HISTORY = 200;
function nativeLimits() {
  setHistoryLimit(DESKTOP_HISTORY); undoers.push(() => setHistoryLimit(60));
  setMediaByAddress(true); undoers.push(() => setMediaByAddress(false));
}

// tauri: window.__TAURI__ (withGlobalTauri; tests give their own).
export async function initDesktop({ tauri = globalThis.__TAURI__, updates = true } = {}) {
  if (!tauri?.core) return false;
  api = tauri; setDeskApi(tauri);
  saveDownloads(); chooseFiles(); diskMedia(); appLinks(); nativeLimits();
  try { await build(); } catch (e) { console.warn('Menú no creado:', e); }
  bar(pinned()); altShowsBar();
  const rebuild = () => build().catch(() => {});
  window.addEventListener('revela:lang', rebuild); undoers.push(() => window.removeEventListener('revela:lang', rebuild));
  await openGiven(); await openLinks();
  // (Opened while running: a file — double click, «Open with», one the web app downloaded for it — or a revela:// link;
  // desktop/src-tauri/src/main.rs sends them to this window.)
  tauri.event?.listen?.('revela://opened', () => openGiven());
  tauri.event?.listen?.('revela://link', () => openLinks());
  undoers.push(startAppStats());                                    // (the anonymous count of openings: asks once, sends nothing without a yes — appstats.js)
  if (updates) setTimeout(() => checkUpdates(), 3000);              // (after the editor is ready; quiet without internet)
  return true;
}
export function stopDesktop() { while (undoers.length) undoers.pop()(); api = null; shown = null; }
export const openGivenForTests = () => openGiven();
