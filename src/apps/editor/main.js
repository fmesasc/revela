// Application bootstrap: wire the modules together and subscribe the render.

import { hasAccounts, cloudAi, refreshAccount, onAccount, account, watchNewDay } from '../../io/cloud/account.js';
import { mountMilestones } from '../../io/cloud/milestones.js';
import { mountCloudStatus, mountViewAsBanner, openFromLink } from '../../ui/dialogs/cloud.js';
import { mountNotices } from '../../ui/shell/notices.js';
import { watchNewsAsk } from '../../ui/shell/newsask.js';
import { watchFeedbackAsk } from '../../ui/shell/feedbackask.js';
import { docIdFrom } from '../../io/cloud/clouddocs.js';
import * as clouddocs from '../../io/cloud/clouddocs.js';
import { setCloudAi } from '../../features/ai/openrouter.js';
import { openAccount, handleDesktopRequest, handleConnectRequest, BUYABLE, watchTerms } from '../../ui/dialogs/account.js';
import { initModelAi } from '../../ui/dialogs/model3dai.js';
import { openReport } from '../../ui/dialogs/report.js';
import { handleOpenWith } from '../../ui/shell/openwith.js';
import { editText } from '../../ui/canvas/content.js';
import { ACTIONS, noCopyNotice } from '../../ui/ribbon/actions.js';
import { initViews } from '../../ui/shell/views.js';
import { initDeckCSS } from '../../ui/dialogs/devmode.js';
import { handleSsoReturn } from '../../ui/dialogs/teamsso.js';
import { initFileDrop } from '../../ui/shell/openfile.js';
import { initEditAids } from '../../ui/shell/editaids.js';
import * as openfile from '../../ui/shell/openfile.js';
import * as files from '../../features/content/files.js';
import { subscribe, state, undo, redo, selectedBlock, selectedBlocks } from '../../core/store.js';
import * as clip from '../../features/document/clipboard.js';
import * as syspaste from '../../features/document/syspaste.js';
import { sanitizeDeck } from '../../features/document/sanitize.js';
import { initCanvas, renderCanvas, cycleSelection } from '../../ui/canvas/canvas.js';
import { nudge } from '../../ui/canvas/interact.js';
import { initPanel, renderPanel, flushThumbs } from '../../ui/shell/navigator.js';
import { sorterOn, setSorter, sorterColumns } from '../../ui/shell/sorter.js';
import { renderComments } from '../../ui/panels/comments.js';
import { renderReview } from '../../ui/panels/review.js';
import * as review from '../../features/collab/review.js';
import { renderSelectionPane } from '../../ui/panels/selection.js';
import { renderAnimPane } from '../../ui/panels/animation.js';
import { renderAssistant } from '../../ui/dialogs/assistant.js';
import * as aiDeck from '../../features/ai/authoring.js';
import * as aiAgent from '../../features/ai/agent.js';
import * as poll from '../../features/live/poll.js';
import * as dashboards from '../../features/live/dashboards.js';
import * as stock from '../../features/content/stock.js';
import * as markdown from '../../io/formats/markdown.js';
import { refreshLinkedCharts } from '../../features/live/dashboards.js';
import * as comments from '../../features/collab/comments.js';
import * as protect from '../../features/collab/protect.js';
import { initRibbon, renderRibbon } from '../../ui/ribbon/ribbon.js';
import { initColourPicker } from '../../ui/shell/colorpicker.js';
import { initContextMenu } from '../../ui/shell/contextmenu.js';
import * as spellcheck from '../../ui/shell/spellcheck.js';
import * as spelling from '../../features/document/spelling.js';
import { initBusy } from '../../ui/shell/busy.js';
import { initErrorReports } from '../../ui/shell/errors.js';
import { openingScreen, whileOpening } from '../../ui/shell/opening.js';
import { mountStage } from '../../ui/shell/stage.js';
import * as update from '../../ui/shell/update.js';
import * as palette from '../../ui/shell/palette.js';
import { initDraw } from '../../ui/shell/draw.js';
import { initI18n, t } from '../../i18n/index.js';
import { plainText } from '../../core/text.js';
import { deleteSelected, duplicateSelected, groupSelected, ungroupSelected } from '../../features/document/blocks.js';
import { openFindPanel } from '../../ui/dialogs/find.js';
// Namespaces exposed to the test harness (see tests/).
import { initHome } from '../../ui/shell/home.js';
import { initAudience } from '../../ui/shell/audience.js';
import { initTour } from '../../ui/shell/tour.js';
import { initCollabUI } from '../../ui/shell/collab.js';
import * as store from '../../core/store.js';
import { toast } from '../../ui/shell/toast.js';
import * as model from '../../core/model.js';
import * as blocks from '../../features/document/blocks.js';
import * as format from '../../features/document/format.js';
import * as slides from '../../features/document/slides.js';
import * as trans from '../../features/animation/transitions.js';
import * as fonts from '../../features/design/fonts.js';
import * as remote from '../../features/live/remote.js';
import * as search from '../../features/document/search.js';
import * as i18n from '../../i18n/index.js';
import * as gdrive from '../../io/cloud/gdrive.js';
import { openGdriveSetup } from '../../ui/dialogs/gdrive.js';
import * as pptx from '../../io/formats/pptx-export.js';
import * as html from '../../io/formats/html.js';
import * as printing from '../../io/export/print.js';
import * as images from '../../io/export/images.js';
import * as objects from '../../io/export/objects.js';
import * as picture from '../../ui/dialogs/picture.js';
import * as presenting from '../../ui/shell/present.js';
import { publish as publishShare } from '../../io/share/publish.js';
import * as shares from '../../io/share/shares.js';
import * as shareServer from '../../io/cloud/shareserver.js';
import * as a11y from '../../features/document/a11y.js';
import * as reuse from '../../ui/dialogs/reuse.js';
import * as ribbon from '../../ui/ribbon/ribbon.js';
import * as palettes from '../../features/design/palettes.js';
import * as shapeops from '../../features/document/shapeops.js';
import * as master from '../../features/document/master.js';
import * as gallery from '../../features/design/gallery.js';
import * as examples from '../../features/content/examples.js';
import * as designer from '../../features/design/designer.js';
import * as pptxImport from '../../io/formats/pptx-import.js';
import * as odp from '../../io/formats/odp.js';
import { Revela, loadPlugins } from '../../api/index.js';
import { loadNewerDeck, bigDeckWaiting, isUntitled } from '../../core/model.js';
import { startAutoVersions } from '../../features/collab/versions.js';
import * as versions from '../../features/collab/versions.js';
import { finishOpenRouterLogin } from '../../features/ai/openrouter.js';
import { reopenCreateDeck } from '../../ui/dialogs/ai.js';
import { alertDialog, confirmDialog, promptDialog } from '../../ui/dialogs/dialog.js';
import { initModalKeys } from '../../ui/dialogs/modalkeys.js';
import * as notify from '../../core/notify.js';
import * as vendor from '../../core/vendor.js';
import { session } from '../../core/session.js';
import * as ai from '../../features/ai/openrouter.js';
import * as api from '../../api/index.js';

// Every deck from outside (files, Drive, imports, co-editors) is cleaned before use; so is the one saved here.
store.setDeckFilter(sanitizeDeck);
gdrive.setGdriveSetup(openGdriveSetup);
review.startTracking();
sanitizeDeck(state.deck);

// io and features ask the user through core/notify: here, with our dialogs.
notify.setNotifier({ alert: alertDialog, confirm: confirmDialog, prompt: promptDialog });
// Presenting from here: the presentation may ask for its live captions translated for the audience (with this editor's AI, if connected).
window.__revelaTranslate = (text, to) => (ai.aiConnected() ? aiDeck.translateLine(text, to) : Promise.resolve(null));
// (And the open answers, marked by the AI while presenting: the presentation asks — io/runtime/scripts.js.)
window.__revelaGrade = (question, rubric, answers) => (ai.aiConnected() ? aiDeck.gradeOpen(question, rubric, answers) : Promise.resolve(null));
// Slides' placeholders follow their layout's when it is moved in the master view.
master.followLayouts();
// Output of the document (HTML, print, images) and presenting, together for the tests.
const io = { ...html, ...printing, ...images, ...presenting, publishShare };

// change: what changed (store.lastChange(): the document, or only the screen — a selection, a tab); none
// (the language, the tests): everything.
function render(change) {
  renderRibbon(change);
  renderCanvas();
  renderPanel(change);
  renderComments();
  renderReview();
  renderSelectionPane();
  renderAnimPane();
  renderAssistant();
  const s = document.getElementById('status-slide');
  const ns = store.slideSelCount();
  if (s) s.textContent = `${t('Diapositiva')} ${state.ui.slideIndex + 1} ${t('de')} ${state.deck.slides.length}` + (ns > 1 ? ' · ' + t('{n} diapositivas seleccionadas').replace('{n}', ns) : '');
}

// Keys typed into a field (a dialog's input, the equation editor…) are the
// field's: Backspace must not delete the selected object, nor arrows move it.
// composedPath()[0] sees inside shadow DOM (MathLive's math-field).
const TYPING = 'input, textarea, select, math-field, [contenteditable=""], [contenteditable="true"]';
function inField(e) {
  const t = e.composedPath?.()[0] || e.target;
  return !!(t instanceof Element && (t.closest(TYPING) || t.isContentEditable)) || !!document.querySelector('.modal-backdrop');
}
function keyboard(e) {
  const editing = document.activeElement?.isContentEditable;
  // Shared without copies: not the browser's printing either (its pages are blank anyway: ui/styles).
  if (state.ui.noCopy && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); noCopyNotice(); return; }
  // Esc leaves text edit mode (the block stays selected and can be moved).
  if (e.key === 'Escape' && editing) { e.preventDefault(); document.activeElement.blur(); return; }
  // Find & replace works anywhere, including while editing text.
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); openFindPanel(); return; }
  // F7: spelling of the whole presentation, as in PowerPoint and Word (also while writing).
  if (e.key === 'F7' && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('.modal-backdrop')) { e.preventDefault(); ACTIONS.spelling(); return; }
  // Paste without formatting while editing text.
  if (editing && (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v') {
    e.preventDefault();
    navigator.clipboard?.readText?.().then(t => document.execCommand('insertText', false, t)).catch(() => {});
    return;
  }
  // Ctrl+Z while typing undoes the typing (the browser's own undo); once the
  // text is back as it was, it leaves the text and undoes the previous step.
  if (editing && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
    const ed = document.activeElement;
    if (ed.dataset.start !== undefined && ed.innerHTML === ed.dataset.start) { e.preventDefault(); ed.blur(); undo(); }
    return;
  }
  if (editing || inField(e)) return;
  // Tab on the slide moves the selection through the objects (reading order);
  // past the last one, focus leaves the slide as usual.
  if (e.key === 'Tab' && document.activeElement?.id === 'stage' && !e.ctrlKey && !e.altKey) {
    if (cycleSelection(e.shiftKey ? -1 : 1)) e.preventDefault();
    return;
  }
  const meta = e.ctrlKey || e.metaKey;
  // As in PowerPoint: F5 presents from the start, Shift+F5 from this slide.
  if (e.key === 'F5') { e.preventDefault(); ACTIONS[e.shiftKey ? 'present-current' : 'present'](); return; }
  if (meta && e.key.toLowerCase() === 'm') { e.preventDefault(); slides.addSlide(); return; }
  if (meta && e.key.toLowerCase() === 's') { e.preventDefault(); ACTIONS.save(); return; }
  if (meta && e.key.toLowerCase() === 'a' && !((sorterOn() || state.ui.navFocus) && !state.ui.selection)) {   // every object of the slide (from the panel: below)
    e.preventDefault(); const ids = (store.currentSlide()?.blocks || []).filter(b => !b.locked).map(b => b.id);
    store.commit(() => { store.setMulti(ids); }, { history: false }); return;
  }
  // The slides panel (or the sorter) was clicked last and no object is selected: keys act on
  // the selected slides, as in PowerPoint (Ctrl+A all, Shift+arrows extend, Esc just the current one).
  if ((sorterOn() || state.ui.navFocus) && !state.ui.selection) {
    const k = e.key.toLowerCase(), back = e.key === 'ArrowUp' || (sorterOn() && e.key === 'ArrowLeft'), fwd = e.key === 'ArrowDown' || (sorterOn() && e.key === 'ArrowRight');
    const shown = () => document.querySelector('#navigator .thumb.active')?.scrollIntoView?.({ block: 'nearest' });
    if (meta && k === 'a') { e.preventDefault(); slides.selectAllSlides(); return; }
    if (e.shiftKey && !meta && (back || fwd)) { e.preventDefault(); const by = sorterOn() && /Up|Down/.test(e.key) ? sorterColumns() : 1; slides.extendSlideSel(back ? -by : by); shown(); return; }
    if (e.key === 'Escape' && (store.slideSelCount() > 1 || state.ui.slidePick)) { e.preventDefault(); slides.collapseSlideSel(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); slides.deleteSlides(); return; }
    if (meta && k === 'd') { e.preventDefault(); slides.duplicateSlide(); return; }
    if (meta && !e.shiftKey && k === 'c') { e.preventDefault(); slides.copySlides(); return; }
    if (meta && !e.shiftKey && k === 'x') { e.preventDefault(); slides.cutSlides(); return; }
  }
  // The slide sorter: arrows through the grid, Enter/Esc to edit the slide, Delete, Ctrl+D.
  if (sorterOn()) {
    const n = state.deck.slides.length, i = state.ui.slideIndex, cols = sorterColumns();
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); slides.goToSlide(Math.max(0, Math.min(n - 1, to))); document.querySelector('#navigator .thumb.active')?.scrollIntoView?.({ block: 'nearest' }); return; }
    if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); setSorter(false); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && n > 1) { e.preventDefault(); slides.deleteSlide(i); return; }
    if (meta && e.key.toLowerCase() === 'd') { e.preventDefault(); slides.duplicateSlide(); return; }
  }
  if (e.key === 'Escape' && state.ui.selection) { store.commit(() => store.setSelection(null), { history: false }); return; }
  // Moving between slides: Page Up/Down, Home/End, and the arrows when nothing is selected.
  const go = i => { if (i >= 0 && i < state.deck.slides.length && i !== state.ui.slideIndex) slides.goToSlide(i); };
  if (e.key === 'PageDown' || (!state.ui.selection && (e.key === 'ArrowDown' || e.key === 'ArrowRight'))) { e.preventDefault(); go(state.ui.slideIndex + 1); return; }
  if (e.key === 'PageUp' || (!state.ui.selection && (e.key === 'ArrowUp' || e.key === 'ArrowLeft'))) { e.preventDefault(); go(state.ui.slideIndex - 1); return; }
  if (e.key === 'Home' && !state.ui.selection) { e.preventDefault(); go(0); return; }
  if (e.key === 'End' && !state.ui.selection) { e.preventDefault(); go(state.deck.slides.length - 1); return; }
  if (meta && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (meta && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (meta && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelected(); return; }
  // Ctrl+C / Ctrl+X on selected objects (Ctrl+V arrives as a paste event below).
  if (meta && !e.shiftKey && e.key.toLowerCase() === 'c' && selectedBlocks().length) { e.preventDefault(); clip.copySelected(); return; }
  if (meta && !e.shiftKey && e.key.toLowerCase() === 'x' && selectedBlocks().length) { e.preventDefault(); clip.cutSelected(); return; }
  if (meta && e.key.toLowerCase() === 'g') { e.preventDefault(); e.shiftKey ? ungroupSelected() : groupSelected(); return; }
  // Shift+2: zoom to the selection, as in Figma (by the key, not the character: it's " or @ by layout).
  if (e.shiftKey && !meta && !e.altKey && e.code === 'Digit2') { e.preventDefault(); ACTIONS['zoom-selection'](); return; }
  // A text box selected (alone, or the one clicked in a group selected whole): Enter or F2 edits it; typing writes in
  // it, after its text — over it only when it is the sample «Escribe aquí» (Francisco: «si escribo, que me escriba
  // dentro del recuadro»; before, typing replaced all it said).
  const sel = selectedBlocks(), prim = selectedBlock();
  const one = sel.length === 1 ? prim : prim?.groupId && sel.length > 1 && sel.every(x => x.groupId === prim.groupId) ? prim : null;
  if ((one?.type === 'text' || (one?.type === 'shape' && !['line', 'arrow', 'doublearrow', 'curve', 'pathline'].includes(one.shape))) && !one.locked && !meta && !e.altKey) {
    if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); editText(one.id, { selectAll: false }); return; }
    if (e.key.length === 1 && e.key !== ' ') {
      const said = plainText(one.html || '').trim();
      editText(one.id, { selectAll: !said || said === t('Escribe aquí') || said === 'Escribe aquí' }); return;   // (the key then goes in)
    }
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && state.ui.selection) { e.preventDefault(); deleteSelected(); return; }
  if (selectedBlock()) {
    const step = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowLeft')  { e.preventDefault(); nudge(-step, 0); }
    if (e.key === 'ArrowRight') { e.preventDefault(); nudge(step, 0); }
    if (e.key === 'ArrowUp')    { e.preventDefault(); nudge(0, -step); }
    if (e.key === 'ArrowDown')  { e.preventDefault(); nudge(0, step); }
  }
}

initCanvas();
initPanel();
initRibbon();
initColourPicker();                 // (every <input type="color">: Revela's own picker, the same in the browser and the desktop app)
initViews(ACTIONS); initDeckCSS();                                     // (classic, studio or simple: ui/shell/views.js)
initBusy();                                             // (first: the «loading» bar sees every request)
initErrorReports({ testing: new URLSearchParams(location.search).has('test') });   // (the app's errors, to Revela: ui/shell/errors.js)
mountStage();
initContextMenu();
// Spelling of our own (ui/shell/spellcheck.js). The tests download no dictionary: the ones that check spelling bring theirs.
if (new URLSearchParams(location.search).has('test')) spelling.noDownloads();
spellcheck.initSpellcheck();
initDraw();
initModalKeys();
palette.initPalette();
document.addEventListener('keydown', keyboard);
// Paste onto the slide (not while typing): Revela's own objects; from other programs (PowerPoint, Word, Excel, a web
// page…) cells become a table, a picture a picture, text a text box with its formatting (features/document/syspaste.js).
let pasteWait = 0;
document.addEventListener('paste', e => {
  clearTimeout(pasteWait);
  const a = document.activeElement;
  if (a?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName || '') || document.querySelector('.modal-backdrop')) return;
  const cd = e.clipboardData; if (!cd) return;
  const got = syspaste.fromEvent(cd);
  // Slides copied in the panel, pasted there.
  if (slides.pastesSlides() && !got.files.length) { e.preventDefault(); slides.pasteSlides(); return; }
  if (!got.files.length && !got.text && !got.html) { if (clip.hasClipboard()) { e.preventDefault(); clip.paste(); } return; }
  e.preventDefault(); syspaste.pasteData(got);
});
// (The desktop app's web view may send no paste event outside a text: there Ctrl+V reads the clipboard itself.)
document.addEventListener('keydown', e => {
  if (!globalThis.__TAURI__ || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'v' || !syspaste.pastingOnSlide()) return;
  clearTimeout(pasteWait); pasteWait = setTimeout(() => syspaste.pasteAnything(), 150);
}, true);
subscribe(() => render(store.lastChange()));
// Shared without copies (io/cloud/clouddocs.js): the page knows (no selecting or dragging out, blank printouts), and
// copying the slide's text or objects says why instead.
subscribe(() => document.body.classList.toggle('no-copy', !!state.ui.noCopy));
for (const ev of ['copy', 'cut']) document.addEventListener(ev, e => {
  if (!state.ui.noCopy || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) return;
  e.preventDefault(); noCopyNotice();
});
// What an object's text was when editing began (for Ctrl+Z while typing).
document.addEventListener('focusin', e => { const el = e.target; if (el.isContentEditable && el.closest?.('.block')) el.dataset.start = el.innerHTML; });
window.addEventListener('revela:lang', () => render());
render();
initI18n();

// Test hook: exposes the module graph so the headless suite (tests/) can drive
// and inspect the real app. Only active with ?test in the URL.
const testing = new URLSearchParams(location.search).has('test');
if (testing)
  window.__revela = { state, render, flushThumbs, store, model, blocks, format, slides, trans, fonts, remote, search, i18n, gdrive, pptx, io, a11y, reuse, ribbon, palettes, shapeops, master, gallery, examples, designer, pptxImport, odp, api, ai, versions, comments, protect, aiDeck, aiAgent, poll, dashboards, stock, clipboard: clip, markdown, notify, vendor, session, objects, picture, shares, shareServer, clouddocs, review, files, openfile, palette, spelling, spellcheck, video: () => import('../../io/export/video.js') };

// Public scripting API for plugins, macros and the console; installed plugins
// load after the editor is ready (not in the test harness).
window.Revela = Revela;
// A deck too big for localStorage lives in IndexedDB: load it if it's newer.
// (Not when opening someone's shared session: that document comes from them.)
// (A big one takes a while: the loading screen over the editor meanwhile, not an empty black slide.)
if (!testing && !['collab', 'doc'].some(k => new URLSearchParams(location.search).has(k))) {
  const big = bigDeckWaiting(), done = big ? openingScreen(isUntitled(big.name) ? '' : big.name, { delay: 0 }) : () => {};
  loadNewerDeck(state.deck).then(d => { if (d) store.adoptDeck(d, { sameDocument: true }); })
    .finally(() => requestAnimationFrame(() => requestAnimationFrame(done)));      // (once it's drawn)
}
initCollabUI();
initHome();
if (!testing) { initTour(); watchFeedbackAsk(); }                                // (the guided tour, after a new account's first sign-in: ui/shell/tour.js)
initAudience();                                             // (teaching, a company or both: core/audience.js)
initFileDrop();
initEditAids();                                         // (format painter, «/» in text, live previews, save state: ui/shell/editaids.js)
// First visit (nothing saved in this browser, no shared link): start from the
// templates, as PowerPoint and Canva do; closing it leaves the blank slide.
{ const q = new URLSearchParams(location.search), fresh = (() => { try { return !localStorage.getItem(model.STORAGE_KEY) && !localStorage.getItem('revela.welcomed'); } catch { return false; } })();
  if (!testing && fresh && !['collab', 'open', 'u', 'd', 'state', 'dropbox', 'doc', 'lti', 'report', 'buy', 'comprar', 'desktop', 'template', 'plantilla'].some(k => q.has(k))) {
    try { localStorage.setItem('revela.welcomed', '1'); } catch {}
    import('../../ui/dialogs/gallery.js').then(g => g.openGallery());
  } }
// (Leaving the page: what is still waiting to be written is written at once — core/model.js.)
startAutoVersions();
// Opening another presentation over one with changes: a copy of it stays in this browser (Versions).
// If it wasn't saved anywhere else (Drive, Revela's cloud), a note offers it back at once.
{
  versions.keepBeforeReplacing();
  let onlyHere = false;
  store.onBeforeReplace(() => { onlyHere = !gdrive.linkedFile() && !clouddocs.cloudDoc(); }, { first: true });
  versions.onKept(({ id, title }) => {
    if (!onlyHere) return;
    toast(t('«{n}» tenía cambios: se ha guardado una copia en este navegador (Archivo ▸ Versiones).').replace('{n}', title || t('Presentación sin título')),
      { action: { label: t('Recuperar'), run: () => versions.restoreVersion(id) } });
  });
}
if (!testing) loadPlugins();
// Past four fifths of the room this browser gives Revela: said once, before saving fails (Archivo ▸ Espacio ocupado).
if (!testing) import('../../features/document/storage.js').then(S => S.watchStorage(e => toast(
  t('Revela está usando el {p} % del espacio que le deja el navegador. Libera algo antes de que no pueda guardar.').replace('{p}', Math.round(S.share(e) * 100)),
  { error: true, ms: 15000, action: { label: t('Ver el espacio'), run: () => import('../../ui/dialogs/storage.js').then(m => m.openStorage()) } }))).catch(() => {});
// A very big presentation: the desktop app offered once (ui/shell/bigdeck.js).
if (!testing) import('../../ui/shell/bigdeck.js').then(m => m.watchBigDecks()).catch(() => {});
// The desktop app: its menu bar, saving and opening files through the system, its updates (ui/shell/desktop.js).
if (!testing && globalThis.__TAURI__) import('../../ui/shell/desktop.js').then(m => m.initDesktop()).catch(e => console.warn('Escritorio:', e));
// Charts linked to a CSV load fresh data when the editor opens.
if (!testing) refreshLinkedCharts().catch(() => {});
// Back from OpenRouter sign-in (?code=…): exchange it for the key.
// The official edition and the desktop app: the Revela account (its AI, credits,
// payments). The button shows the credits; the desktop app's sign-in is confirmed here.
if (hasAccounts()) {
  setCloudAi(cloudAi);
  const btn = document.getElementById('plan-btn'), paint = me => { btn.hidden = false;
    btn.querySelector('span').textContent = me ? `${Math.max(0, me.credits | 0)}` : t('Iniciar sesión'); btn.classList.toggle('in', !!me); };
  onAccount(paint); paint(null); mountCloudStatus(); mountViewAsBanner(); watchTerms(); mountNotices(); watchNewsAsk();
  initModelAi();
  btn.addEventListener('click', () => openAccount());
  window.addEventListener('revela:lang', () => paint(account()));
  if (!testing) {
    // (A shared link, ?doc=: asked for at once, alongside the account, under a loading screen —
    // not the empty editor first and the presentation popping in later.)
    const opening = docIdFrom() ? openingScreen('', { delay: 0 }) : null;
    if (opening) openFromLink(undefined, { settle: opening }).finally(opening);
    mountMilestones(); watchNewDay();
    refreshAccount().catch(() => {}).finally(() => { handleDesktopRequest(); handleConnectRequest(); handleSsoReturn(); });
    if (new URLSearchParams(location.search).has('paid')) { history.replaceState(null, '', location.pathname); alertDialog(t('¡Gracias! Tu compra se ha registrado.')); }
    // From the prices page (revelaslides.com/pricing): the account, with the product chosen.
    // (?buy=; ?comprar=, its old Spanish name, still works: links already out there.)
    const buy = new URLSearchParams(location.search).get('buy') || new URLSearchParams(location.search).get('comprar');
    if (BUYABLE.includes(buy)) { history.replaceState(null, '', location.pathname); refreshAccount().catch(() => {}).finally(() => openAccount({ buy })); }
  }
}
// From the website's support page (revelaslides.com/support): «Informar de un problema».
// «Hazte embajador» from revelaslides.com/ambassadors: My account, with its form (after signing in, if needed).
if (!testing && ['ambassador', 'embajador'].some(k => new URLSearchParams(location.search).has(k)) && hasAccounts()) {   // (?embajador: its old name)
  refreshAccount().catch(() => {}).finally(() => import('../../ui/dialogs/account.js').then(m => m.openAccount()));
}
// A presentation of the community, from its page (revelaslides.com/community/<id> ▸ «Usar esta presentación»): a copy.
{ const cid = new URLSearchParams(location.search).get('community');
  if (!testing && cid && /^[a-z2-9]{6}$/.test(cid)) { history.replaceState(null, '', location.pathname); import('../../ui/dialogs/community.js').then(m => m.openCommunity(cid)); } }
if (!testing && new URLSearchParams(location.search).has('report')) { history.replaceState(null, '', location.pathname); (hasAccounts() ? refreshAccount().catch(() => {}) : Promise.resolve()).finally(() => openReport()); }
// Opened from Drive's or Dropbox's "Open with ▸ Revela" (or Drive's "New ▸ Revela").
if (!testing) handleOpenWith();
// From a demo (revelaslides.com, fmesasc.com/revela): ?template=<name> (or the old ?plantilla=) opens that sample presentation,
// in the interface's language, ready to change (whatever was open stays in Versions, as always).
{ const k = new URLSearchParams(location.search).get('template') || new URLSearchParams(location.search).get('plantilla');   // (?plantilla: its old name)
  if (!testing && k && Object.hasOwn(examples.EXAMPLES, k)) {
    history.replaceState(null, '', location.pathname);
    whileOpening(examples.loadExample(k, i18n.currentLang())).then(d => { if (d) store.replaceDeck(d); }).catch(() => {});
  } }
if (!testing) finishOpenRouterLogin().then(ok => { if (ok) { alertDialog(t('IA conectada con OpenRouter.')); reopenCreateDeck(); } })
  .catch(e => alertDialog(t('No se pudo conectar con OpenRouter: ') + e.message));

// A newer build published while this tab was open: a bar offers to reload, after saving (ui/shell/update.js).
if (!testing) update.initUpdateCheck();
// Offline support (PWA). Not for the test harness nor file:// pages.
if (!testing && 'serviceWorker' in navigator && location.protocol !== 'file:')
  navigator.serviceWorker.register('sw.js').catch(() => {});

