// What every ribbon button does, by its data-action (also used by keyboard
// shortcuts, the context menu and the tests).

import { editText } from '../canvas/content.js';
import { readFile, openProject, openPresentation, insertMarkdown, insertFiles, openAnyPresentation } from '../shell/openfile.js';
import { openSaveWhere } from '../shell/where.js';
import * as clouddocs from '../../io/cloud/clouddocs.js';
import * as onedrive from '../../io/cloud/onedrive.js';
import { openOneDrive } from '../dialogs/onedrive.js';
import { openFindPanel } from '../dialogs/find.js';
import { toggleDictation } from '../shell/dictate.js';
import { toggleSelectionPane } from '../panels/selection.js';
import { openGdriveSetup, driveSaveUI, driveSaveAsUI } from '../dialogs/gdrive.js';
import { openCloud } from '../dialogs/othercloud.js';
import { state, commit, undo, redo, replaceDeck, currentSlide, selectedBlock, selectedBlocks, targetSlides } from '../../core/store.js';
import { isBlankDeck, newDeck, savedHere } from '../../core/model.js';
import * as slides from '../../features/document/slides.js';
import * as blocks from '../../features/document/blocks.js';
import * as format from '../../features/document/format.js';
import * as trans from '../../features/animation/transitions.js';
import * as templates from '../../features/document/templates.js';
import { openScormExport } from '../dialogs/scorm.js';
import { openClassPace } from '../dialogs/classpace.js';
import { downloadProject } from '../shell/downloadproject.js';
import { milestone } from '../../core/milestones.js';
import { exportPDF } from '../../io/export/print.js';
import { present, openCallPresent } from '../shell/present.js';
import { sorterOn, setSorter } from '../shell/sorter.js';
import { startCoach } from '../shell/coach.js';
import { openTourMenu } from '../shell/tour.js';
import { openAiAnimation } from '../dialogs/aianim.js';
import { openCollab } from '../shell/collab.js';
import { openHome } from '../shell/home.js';
import { openElements } from '../shell/elements.js';
import { canvasOn, setCanvasMode } from '../../features/design/canvasmode.js';
import { toggleCanvasView } from '../shell/canvasview.js';
import { openSignatures, toggleFinal } from '../dialogs/signature.js';
import * as gdrive from '../../io/cloud/gdrive.js';
import { exportPPTX } from '../../io/formats/pptx-export.js';
import * as odp from '../../io/formats/odp.js';
import { pickReuseFile } from '../dialogs/reuse.js';
import { openA11yCheck, openReadingOrder } from '../panels/a11y.js';
import { openHandoutDialog, openImageDialog, openVideoDialog, openPdfDialog } from '../dialogs/print.js';
import { openSaveAsPicture } from '../dialogs/picture.js';
import { openShare } from '../dialogs/share.js';
import { openTextStyles } from '../dialogs/textstyles.js';
import * as mv from '../shell/masterview.js';
import * as recorder from '../shell/recorder.js';
import * as master from '../../features/document/master.js';
import * as clip from '../../features/document/clipboard.js';
import { openGallery, openDesignIdeas } from '../dialogs/gallery.js';
import { autocorrectOn, setAutocorrect } from '../../features/document/autocorrect.js';
import { openSpellPanel } from '../panels/spelling.js';
import { openSpellLangs } from '../shell/spellcheck.js';
import { openPlugins, openMacros } from '../dialogs/plugins.js';
import { openVersions } from '../dialogs/versions.js';
import { openStorage } from '../dialogs/storage.js';
import { openClassResults, shareToClassroom } from '../dialogs/classroom.js';
import { openCloudDocs, openCloudShare } from '../dialogs/cloud.js';
import { toggleCall } from '../panels/call.js';
import * as protect from '../../features/collab/protect.js';
import { toggleComments } from '../panels/comments.js';
import { toggleReview } from '../panels/review.js';
import * as media from '../../features/live/media.js';
import * as poll from '../../features/live/poll.js';
import { openPollEditor } from '../dialogs/poll.js';
import { openCodeEditor } from '../dialogs/code.js';
import { openBackgroundDialog } from '../dialogs/background.js';
import { openBrandKit } from '../dialogs/brandkit.js';
import { openResize } from '../dialogs/resize.js';
import { openSettings } from '../dialogs/settings.js';
import { openAppearance } from '../shell/appearance.js';
import { openEffects } from '../dialogs/effects.js';
import { openDashboardDialog } from '../dialogs/data.js';
import { playAnimations } from '../canvas/preview.js';
import { togglePainter } from '../canvas/painter.js';
import { startPathDraw } from '../canvas/pathdraw.js';
import { startMagnifyDraw } from '../canvas/magnifyview.js';
import { openAddAnimation } from './animadd.js';
import { openHostPanel } from '../dialogs/remote.js';
import { t } from '../../i18n/index.js';
import { confirmDialog, promptDialog, alertDialog } from '../dialogs/dialog.js';
import { renderRibbon } from './ribbon.js';
import { toast, withProgress } from '../shell/toast.js';
import { openShortcuts } from '../dialogs/shortcuts.js';
import { openReport } from '../dialogs/report.js';
import { openHeaderFooter } from '../dialogs/headerfooter.js';
import { toggleAnimPane } from '../panels/animation.js';
import { setZoom, fitZoom, zoomToSelection } from './zoom.js';
import { setNavHidden } from '../shell/navigator.js';
import { AI_ACTIONS } from '../dialogs/ai.js';
import { openModelAi } from '../dialogs/model3dai.js';
import { toggleAssistant } from '../dialogs/assistant.js';
import { setView } from '../shell/views.js';
import { openDevMode, insertHTML } from '../dialogs/devmode.js';
import { openLanguages } from '../dialogs/languages.js';
import { openBroadcast } from '../shell/broadcast.js';
import { pasteAnything } from '../../features/document/syspaste.js';

const $ = s => document.querySelector(s);

export { readFile };                                        // (it lives in ui/shell/openfile.js)
let deskSave = null;                                         // (the desktop app's Save: ui/shell/desktop.js)
export const setDesktopSave = fn => { deskSave = fn; };
// The slides panel (or the sorter) was the last place clicked, with no object selected.
export const slidesFocused = () => (state.ui.navFocus || document.body.classList.contains('sorter')) && !selectedBlocks().length;
export let animPaint = null;       // animation being copied with the painter
export function endAnimPaint() { animPaint = null; document.body.classList.remove('anim-painting'); $('[data-action="anim-paint"]')?.classList.remove('on'); }
export const ACTIONS = {
  'new': () => (isBlankDeck(state.deck) ? Promise.resolve(true) : confirmDialog(t('¿Nueva presentación? Se perderá la actual si no la has guardado.'), { ok: t('Descartar la actual'), danger: true }))
    .then(ok => { if (ok) replaceDeck(newDeck()); }),
  'open': () => openAnyPresentation(),
  'save-protected': async () => {
    const pw = await promptDialog(t('Contraseña para cifrar el proyecto (no se puede recuperar si la olvidas):'), ''); if (!pw) return;
    const pw2 = await promptDialog(t('Repite la contraseña:'), ''); if (pw2 !== pw) { alertDialog(t('Las contraseñas no coinciden.')); return; }
    const env = await protect.encryptDeck(state.deck, pw);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(env)], { type: 'application/json' }));
    a.download = (state.deck.name || 'presentacion').replace(/[^\p{L}\p{N}]+/gu, '-') + '.revela.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000); milestone('exported');
  },
  'mark-final': () => toggleFinal(),
  'signatures': () => openSignatures(),
  // Save (Ctrl+S, the disk): where it is kept — its Drive file now, its cloud copy now —; kept only in
  // this browser, the choice of where. (A file to keep oneself: «Descargar».)
  'save': () => {
    if (gdrive.linkedFile()) return driveSaveUI();
    if (onedrive.linkedOneDrive()) return onedrive.saveOneDriveNow().then(r => toast(r === true ? t('Guardado en OneDrive.') : r === 'conflict' ? t('Ha cambiado en OneDrive desde otro dispositivo: pulsa su estado, junto al nombre, para elegir.') : t('No se pudo guardar en OneDrive: pulsa su estado, junto al nombre.')));
    if (clouddocs.cloudDoc()) return clouddocs.flushCloud().then(() => toast(t('Guardado en la nube de Revela.')));
    if (deskSave) return deskSave();                       // (the desktop app: the .revela's own file — ui/shell/desktop.js)
    const at = [document.getElementById('save-state'), document.querySelector('.qat [data-action="save"]')].find(x => x && x.offsetParent);
    if (savedHere() && at) return openSaveWhere(at);
    ACTIONS['download-project']();
  },
  'download-project': () => downloadProject(),
  'gallery': () => openGallery(),
  'home': () => openHome(),
  'versions': () => openVersions(),
  'storage': () => openStorage(),
  'open-desktop': () => import('../shell/bigdeck.js').then(m => m.bigDeckNotice({ asked: true })),
  'review-panel': () => toggleReview(),
  'cloud-docs': () => openCloudDocs(),
  'cloud-share': () => openCloudShare(),
  'cloud-call': () => toggleCall(),
  'design-ideas': () => openDesignIdeas(),
  'master-ai': () => import('../dialogs/masterai.js').then(m => m.openMasterDesign()),
  'gdrive-open': () => gdrive.openWithUI(),
  'gslides-import': () => gdrive.pickSlidesFile().then(f => f && openPresentation(f)).catch(e => alertDialog(e.message === 'NO_TOKEN' ? t('Vuelve a iniciar sesión con Google.') : e.message)),
  'gdrive-save': () => driveSaveUI(),
  'gdrive-save-as': () => driveSaveAsUI(),
  'gdrive-html': () => gdrive.saveHtmlWithUI(),
  'gdrive-config': () => openGdriveSetup(),
  'cloud-onedrive': () => openOneDrive({ mode: 'open' }),
  'onedrive-save': () => openOneDrive({ mode: 'save' }),
  'cloud-dropbox': () => openCloud('dropbox'),
  // (A download alone is easy to miss: each one says what it was and what next.)
  'export': () => import('../dialogs/htmlexport.js').then(m => m.openHtmlExport()),
  // SCORM: for learning platforms (Moodle, Canvas…): fixed or dynamic, and the pass mark (dialogs/scorm.js).
  'export-scorm': () => openScormExport(),
  'export-embed': () => import('../dialogs/embed.js').then(m => m.openEmbedExport()),
  // Question banks in and out (Moodle XML, GIFT, Kahoot, CSV), and flashcards and practice as a page of their own (dialogs/questions.js).
  'import-questions': () => import('../dialogs/questions.js').then(m => m.openQuestionImport()),
  'export-questions': () => import('../dialogs/questions.js').then(m => m.openQuestionExport()),
  'export-study': () => import('../dialogs/questions.js').then(m => m.openStudyExport()),
  'export-pptx': () => withProgress(t('Creando el archivo de PowerPoint…'), say => exportPPTX({ say }), t('PowerPoint descargado.')),
  // (The file itself, made here; printing — or the browser's «Save as PDF», with selectable text — is «Imprimir».)
  'export-pdf': () => openPdfDialog(),
  'print': () => exportPDF(msg => toast(msg, { ms: 9000 })),
  'export-png': () => openImageDialog(),
  'share': () => openShare(),
  'collab': () => openCollab(),
  'slide-sorter': () => setSorter(!sorterOn()),
  'toggle-nav': () => { setNavHidden(!document.body.classList.contains('nav-hidden')); requestAnimationFrame(fitZoom); },
  'save-picture': () => (selectedBlocks().length ? openSaveAsPicture() : alertDialog(t('Selecciona primero uno o varios objetos.'))),
  'export-video': () => openVideoDialog(),
  'present': () => present(),
  'present-current': () => present({ fromCurrent: true }),
  'present-call': () => openCallPresent(),
  'rehearse': () => present({ rehearse: true }),
  'classroom': () => commit(() => { if (state.deck.classroom) delete state.deck.classroom; else state.deck.classroom = true; }),
  'classroom-results': () => openClassResults(),
  gradebook: () => import('../dialogs/gradebook.js').then(m => m.openGradebook()),
  'community-publish': () => import('../dialogs/community.js').then(m => m.openPublish()),
  'community-mine': () => import('../dialogs/community.js').then(m => m.openMine()),
  'community-browse': () => import('../../core/config.js').then(c => window.open(c.OFFICIAL_SITE + '/community', '_blank', 'noopener')),
  'present-self': () => present({ selfPaced: true }),
  'class-pace': () => openClassPace(),
  'share-classroom': () => shareToClassroom(),
  'coach': () => startCoach(),
  'record-show': () => recorder.recordSlideshow(),
  'prompter': () => import('../shell/prompter.js').then(m => m.openPrompter()),
  'record-screen': () => recorder.recordToSlide('screen'),
  'record-camera': () => recorder.recordToSlide('camera'),
  'insert-camera': () => media.addCamera('circle'),
  'insert-poll': () => openPollEditor(poll.addPoll(), { fresh: true }),
  'insert-dashboard': () => openDashboardDialog(),
  'insert-stock': () => openElements('images'),
  'insert-online-icon': () => openElements('icons'),
  'trans-apply-all': () => trans.applyTransitionToAll(),
  'import-pptx': () => readFile('.pptx,.pptm,.potx,.odp,.otp,.key', openPresentation, 'file'),
  'export-odp': () => withProgress(t('Creando el archivo ODP…'), async () => {
    try {
      const blob = await odp.buildODP();
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = (state.deck.name || 'presentacion').replace(/[^\p{L}\p{N}]+/gu, '-') + '.odp'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000); milestone('exported');
    } catch (e) { alertDialog(t('No se pudo exportar: ') + e.message); return false; }
  }, t('Archivo ODP descargado.')),
  'reuse-slides': () => pickReuseFile(),
  'import-md': () => readFile('.md,.markdown,.txt,text/markdown', insertMarkdown, 'text'),
  'a11y-check': () => openA11yCheck(),
  'reading-order': () => openReadingOrder(),
  'comments': () => toggleComments(),
  ...AI_ACTIONS,
  'ai-assistant': () => toggleAssistant(),
  'plugins': () => openPlugins(),
  'macros': () => openMacros(),
  'autocorrect': () => { setAutocorrect(!autocorrectOn()); renderRibbon(); },
  'spelling': () => openSpellPanel(),
  'spell-lang': () => openSpellLangs(),
  'master-edit': () => master.toggleMasterEdit(),
  'master-close': () => master.toggleMasterEdit(false),
  'master-styles': () => openTextStyles(),
  'layout-new': () => master.addLayout(),
  'master-new': () => master.addMaster(),
  'master-delete': () => mv.deleteItem(),
  'layout-dup': () => master.addLayout(state.ui.editMaster),
  'layout-rename': () => mv.renameItem(),
  'layout-delete': () => mv.deleteItem(),
  'master-item-delete': () => mv.deleteItem(),
  'layout-hide-graphics': () => mv.toggleLayoutGraphics(),
  'layout-master-bg': () => mv.toggleLayoutMasterBg(),
  'hide-master': () => master.toggleHideMaster(),
  'export-handout': () => openHandoutDialog(),
  'undo': undo, 'redo': redo,
  'slide-add': slides.addSlide, 'slide-duplicate': slides.duplicateSlide,
  'slide-vertical': () => slides.toggleVertical(),
  'bg-advanced': () => openBackgroundDialog(),
  'brand-kit': () => openBrandKit(),
  'resize-deck': () => openResize(),
  'deck-settings': () => openSettings(),
  'appearance': () => openAppearance(),
  'effects': () => openEffects(),
  'slide-delete': () => slides.deleteSlide(),
  'section-add': () => slides.addSection(),   // creates + renames inline (no prompt)
  'insert-text': () => { blocks.addText(); requestAnimationFrame(() => editText(state.ui.selection)); },   // (ready to type, as in PowerPoint)
  'insert-image': () => readFile('image/*', blocks.addImage),
  'insert-table': blocks.addTable,
  'insert-table-csv': () => import('../dialogs/sheets.js').then(S => readFile(S.SHEET_ACCEPT, async f => { const txt = await S.sheetText(f); if (txt) blocks.addTableFromText(txt); }, 'file')),
  'insert-table-paste': () => promptDialog(t('Pega aquí las celdas copiadas de una hoja de cálculo (o texto CSV):'), '')
    .then(v => { if (v) blocks.addTableFromText(v); }),
  'insert-code': () => { blocks.addCode(); const b = selectedBlock(); if (b?.type === 'code') openCodeEditor(b); },
  'insert-chart': blocks.addChart,
  'insert-math': blocks.addMath,
  'insert-timer': () => blocks.addTimer(),
  'bulk-generate': () => import('../dialogs/bulk.js').then(m => m.openBulk()),
  // A map that flies from place to place: its dialog at once (cancelled, it goes: an empty map is no use).
  // (If anything fails on the way — a module that doesn't load on that browser —, say so: on an iPhone the button
  // seemed to do nothing, 2026-10-11.)
  'insert-map': () => import('../../features/content/geomap.js').then(G => { const b = G.addMap(); if (b) return import('../dialogs/geomap.js').then(m => m.openMapEditor(b, { isNew: true })); })
    .catch(e => { console.error(e); alertDialog(t('No se pudo completar: ') + (e?.message || e)); }),
  'insert-lock': () => { const b = blocks.addLock(); if (b) import('../dialogs/lock.js').then(m => m.openLock(b)); },
  // A QR code: the dialog first and the picture when it is accepted — a code with nothing inside is no use, and an
  // empty picture on the slide would have to be undone by hand.
  'insert-qr': () => import('../dialogs/qrmaker.js').then(m => m.openQRMaker())
    .catch(e => { console.error(e); alertDialog(t('No se pudo completar: ') + (e?.message || e)); }),
  'insert-file': () => { const i = document.createElement('input'); i.type = 'file'; i.addEventListener('change', () => { if (i.files.length) insertFiles(i.files); }); i.click(); },
  'insert-model': () => readFile('.glb,.gltf', blocks.addModel),
  'resources': () => openElements('gif'),
  // (The editor's interface: PowerPoint's, Canva's or slides.com's — ui/shell/views.js.)
  // (Developer mode: the deck's CSS, an object's classes, HTML objects — ui/dialogs/devmode.js.)
  'present-live': () => openBroadcast(),           // (to a big audience, in their browsers: ui/shell/broadcast.js)
  'dev-css': () => openDevMode(), 'insert-html': () => insertHTML(), languages: () => openLanguages(),
  'view-classic': () => setView('classic'), 'view-studio': () => setView('studio'), 'view-simple': () => setView('simple'),
  // Canvas mode (Prezi-like), off by default; turning it on opens the canvas view.
  'canvas-mode': () => { const on = !canvasOn(); setCanvasMode(on); toggleCanvasView(on); },
  'canvas-view': () => { if (!canvasOn()) setCanvasMode(true); toggleCanvasView(); },
  'resources-3d': () => openElements('anim3d'),
  'model-ai': () => openModelAi(),
  // A GIF is inserted as an image (it can have segments and a colour key too).
  'insert-video': () => readFile('video/*,image/gif', src => (/^data:image\/gif/.test(src) ? blocks.addImage(src) : blocks.addVideo(src)), 'media'),
  'insert-audio': () => readFile('audio/*', blocks.addAudio, 'media'),
  'insert-embed': () => promptDialog(t('Dirección de la página web (URL):'), 'https://').then(url => {
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    blocks.addEmbed(url);
  }),
  'obj-delete': () => blocks.deleteSelected(),
  // (From the slides panel, with no object selected: the selected slides.)
  'clip-copy': () => (slidesFocused() ? slides.copySlides() : clip.copySelected()),
  'clip-cut': () => (slidesFocused() ? slides.cutSlides() : clip.cutSelected()),
  // (Also what another program copied: features/document/syspaste.js.)
  'clip-paste': () => (slides.pastesSlides() ? slides.pasteSlides()
    : pasteAnything().then(ok => { if (!ok) toast(t('No hay nada que pegar. Si lo copiaste en otro programa, prueba con Ctrl+V.')); })),
  'obj-duplicate': () => (slidesFocused() ? slides.duplicateSlide() : blocks.duplicateSelected()),
  'group': () => blocks.groupSelected(),
  'ungroup': () => blocks.ungroupSelected(),
  'connect-blocks': () => blocks.addConnector(),
  'insert-link': format.link,
  'forward': blocks.bringForward, 'backward': blocks.sendBackward,
  'front': blocks.bringToFront, 'back': blocks.sendToBack,
  'obj-anim-clear': trans.clearAnimation,
  'anim-paint': () => {
    const a = trans.copyAnimationFrom();
    if (!a) { alertDialog(t('Selecciona primero un objeto con animación.')); return; }
    animPaint = a; document.body.classList.add('anim-painting');
    $('[data-action="anim-paint"]')?.classList.add('on');
  },
  'template-save': () => promptDialog(t('Nombre de la plantilla')).then(n => n && templates.saveCurrentAsTemplate(n)).catch(() => alertDialog(t('No se pudo guardar la plantilla: el navegador no tiene sitio para ella.'))),
  'toggle-guides': () => commit(() => (state.ui.showGuides = !state.ui.showGuides), { history: false }),
  'toggle-ruler': () => commit(() => (state.ui.showRuler = !state.ui.showRuler), { history: false }),
  'toggle-snap': () => commit(() => (state.ui.snap = state.ui.snap === false), { history: false }),
  'toggle-loop': () => commit(() => (state.deck.loop = !state.deck.loop)),
  // (Off — the default —, a background shared by two slides stays still while their content changes: io/formats/html.js backdropPlan.)
  'toggle-anim-bg': () => commit(() => { if (state.deck.animateBg) delete state.deck.animateBg; else state.deck.animateBg = true; }),
  'toggle-autoanimate': () => slides.toggleAutoAnimate(),
  'dup-animate': () => slides.duplicateForAnimate(),
  'toggle-notes': () => commit(() => (state.ui.showNotes = !state.ui.showNotes), { history: false }),
  'connect-mobile': () => openHostPanel(),
  'shortcuts': () => openShortcuts(),
  'report-problem': () => openReport(),
  'send-opinion': () => openReport({ opinion: true }),
  'ai-anim': () => openAiAnimation(),
  'tour': () => { const all = [...document.querySelectorAll('[data-action="tour"]')]; openTourMenu(all.find(b => b.getBoundingClientRect().width > 0) || all[0]); },
  'insert-hf': () => openHeaderFooter(),
  'anim-panel': () => toggleAnimPane(),
  'anim-play': () => playAnimations(),
  'draw-path': () => startPathDraw(),
  'anim-add': () => openAddAnimation(document.querySelector('[data-action="anim-add"]')),
  'anim-more': () => import('../dialogs/animfx.js').then(m => m.openMoreEffects()),
  'insert-date': () => blocks.addDate(),
  'insert-figindex': () => blocks.addFigIndex(),
  'insert-slideref': () => blocks.addSlideRef(),
  'insert-summary': () => blocks.addSummaryZoom(),
  'insert-magnify': () => startMagnifyDraw(),
  'find-replace': () => openFindPanel(),
  dictate: () => toggleDictation(),
  'selection-pane': () => toggleSelectionPane(),
  // The brush (ui/canvas/painter.js): one click for one object, a double click for several; the copy stays for «Pegar formato».
  'copy-style': () => { togglePainter(); commit(() => {}, { history: false }); },   // refresh: Pegar formato becomes available
  'paste-style': () => format.pasteStyle(),
  // «Reducir si no cabe» on every text placeholder of the presentation (new slides have it already: slides.js).
  'text-shrink-all': () => import('../shell/textaids.js').then(m => m.shrinkAllPlaceholders()),
  'bg-gradient': () => {
    const a = $('[data-grad1]')?.value || '#3f6497', b = $('[data-grad2]')?.value || '#101317';
    commit(() => targetSlides().forEach(s => { s.background = `linear-gradient(135deg, ${a}, ${b})`; }));
  },
  'bg-image': () => readFile('image/*', src => commit(() => targetSlides().forEach(s => { s.background = `#000 url(${src}) center/cover no-repeat`; }))),
  'bg-all': () => { const bg = currentSlide().background; commit(() => { for (const s of state.deck.slides) s.background = bg; }); },
  'set-logo': () => readFile('image/*', src => commit(() => { state.deck.logo.src = src; })),
  'clear-logo': () => commit(() => { state.deck.logo.src = ''; }),
  'zoom-in': () => setZoom((state.ui.zoom || 1) + 0.1),
  'zoom-out': () => setZoom((state.ui.zoom || 1) - 0.1),
  'zoom-reset': () => setZoom(1),
  'zoom-fit': () => fitZoom(),
  'zoom-selection': () => zoomToSelection(),
  // Tidying the selection (Inicio ▸ Alinear / distribuir, and the objects' tab).
  'tidy-grid': () => blocks.tidySelected('grid'), 'tidy-row': () => blocks.tidySelected('row'), 'tidy-col': () => blocks.tidySelected('col'),
  'match-w': () => blocks.matchSize('w'), 'match-h': () => blocks.matchSize('h'), 'match-size': () => blocks.matchSize('both'),
  'swap-objects': () => blocks.swapSelected(),
};

// Shared without copies (Compartir ▸ Ajustes de permisos; the server says so: io/cloud/clouddocs.js state.ui.noCopy):
// whatever takes the presentation out — downloads, exports, printing, saving it elsewhere, sharing it on — says why
// instead, wherever it is started from (ribbon, File, palette, shortcuts). Copying objects: features/document/clipboard.js.
export const TAKES_OUT = ['save-protected', 'download-project', 'export', 'export-pptx', 'export-pdf', 'print', 'export-png', 'export-video', 'export-odp', 'export-embed',
  'export-handout', 'save-picture', 'gdrive-save', 'gdrive-save-as', 'gdrive-html', 'onedrive-save', 'share', 'collab', 'share-classroom', 'community-publish', 'record-show'];
export const noCopyNotice = () => toast(t('Quien la comparte no permite descargarla, imprimirla ni copiarla.'));
for (const id of TAKES_OUT) { const run = ACTIONS[id]; ACTIONS[id] = (...a) => (state.ui.noCopy ? noCopyNotice() : run(...a)); }
