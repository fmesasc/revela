// Text and formatting: fonts, paragraphs, lists, styles, WordArt, links, find & replace, languages.

export default async function ({ R, D, frame, test, sleep, waitFor, assert, eq, reset, slide, last, select, richOf, newText }) {
  await test('varias cajas seleccionadas: aumentar la letra, negrita, fuente, alineación… a todas (cada una desde su tamaño)', async () => {
    reset(); const mk = (html, size, y) => { R.blocks.addText(); const b = last(); b.html = html; b.fontSize = size; b.y = y; return b; };
    const a = mk('Uno', 20, 100), b = mk('Dos', 28, 220), c = mk('Tres', 40, 340);
    R.store.setMulti([a.id, b.id, c.id]); R.render(); await sleep(30);
    D.querySelector('[data-fontdelta="4"]').click(); await sleep(20);
    eq([a, b, c].map(x => x.fontSize).join(), '24,32,44', 'cada una, 4 más que la suya');
    R.format.exec('bold'); await sleep(20);
    assert([a, b, c].every(x => /<b>|font-weight:\s*(bold|700)/.test(x.html)), 'negrita en las tres: ' + [a, b, c].map(x => x.html).join(' | '));
    R.format.fontFamily('Georgia, serif'); R.format.align('center'); R.format.lineSpacing(1.6); await sleep(20);
    assert([a, b, c].every(x => x.fontFamily === 'Georgia, serif' && x.textAlign === 'center' && x.lineHeight === 1.6), 'fuente, alineación e interlineado, a todas');
    R.format.list('insertUnorderedList'); await sleep(20);
    assert([a, b, c].every(x => /<ul>/.test(x.html)), 'viñetas en las tres');
    // One alone: as always, only that one.
    R.store.setMulti([b.id]); R.state.ui.selection = b.id; R.render(); await sleep(20);
    D.querySelector('[data-fontdelta="4"]').click(); await sleep(20);
    eq([a, b, c].map(x => x.fontSize).join(), '24,36,44', 'con una, solo esa');
  });

  await test('selector de color propio (igual en el navegador y en la app): a la parte seleccionada, colores del tema, código y cuentagotas', async () => {
    reset(); const W = frame.contentWindow, CP = await W.eval("import('/src/ui/shell/colorpicker.js')");
    R.blocks.addText(); const b = last(); b.html = 'Hola mundo'; R.render(); select(b); await sleep(20);
    const rich = richOf(b); rich.dispatchEvent(new W.MouseEvent('dblclick', { bubbles: true })); await sleep(20);
    const tn = D.createTreeWalker(rich, 4).nextNode(); const r = D.createRange(); r.setStart(tn, 5); r.setEnd(tn, 10);
    const sel = W.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    // A click on the text colour: Revela's picker, not the browser's.
    const inp = D.querySelector('#ribbon [data-color]'), ev = new W.MouseEvent('click', { bubbles: true, cancelable: true }); inp.dispatchEvent(ev);
    const pop = D.querySelector('.cp-pop');
    assert(ev.defaultPrevented && pop, 'se abre el de Revela (el del navegador, no)');
    const theme = R.palettes.paletteColours().map(c => c.toLowerCase());
    assert(theme.some(c => pop.querySelector(`[data-c="${c}"]`)), 'con los colores del tema');
    // A swatch: only the selected words, and the selection stays.
    const sw = pop.querySelector('[data-c="#ff0000"]'), md = new W.MouseEvent('mousedown', { bubbles: true, cancelable: true }); sw.dispatchEvent(md);
    assert(md.defaultPrevented, 'pulsar un color no quita la selección'); sw.click(); await sleep(30);
    const red = /(#ff0000|rgb\(255,\s*0,\s*0\))/i, html = richOf(b).innerHTML;
    assert(red.test(html) && /mundo/.test(html.slice(html.search(red))) && !red.test(html.slice(0, html.indexOf('Hola') + 4)), 'solo «mundo», en rojo: ' + html);
    eq(W.getSelection().toString(), 'mundo', 'la selección sigue');
    // The code: typed (any form), Enter.
    const code = pop.querySelector('.cp-code'); eq(code.value, '#ff0000', 'su código');
    code.focus(); code.value = 'rgb(0, 128, 255)'; code.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await sleep(30);
    assert(/(#0080ff|rgb\(0,\s*128,\s*255\))/i.test(richOf(b).innerHTML), 'escrito (rgb…) y aplicado: ' + richOf(b).innerHTML);
    eq(CP.parseColour('#abc'), '#aabbcc'); eq(CP.parseColour('tomato'), '#ff6347'); eq(CP.parseColour('nada'), null, 'lo que no es un color, no');
    assert(D.querySelector('.cp-pop [data-c="#0080ff"]') || JSON.parse(W.localStorage.getItem('revela.colours.recent') || '[]').includes('#0080ff'), 'queda entre los recientes');
    D.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(10);
    assert(!D.querySelector('.cp-pop'), 'Esc lo cierra');
    // The eyedropper without the browser's (the desktop app): a click on the slide takes the colour of what is there.
    reset(); CP.useNativeEyedropper(false);
    try {
      R.blocks.addShape('rect'); const a = last(); R.blocks.addShape('rect'); const g = last();
      R.store.commit(() => { Object.assign(a, { x: 40, y: 40, w: 200, h: 120, fill: '#3f6497' }); Object.assign(g, { x: 600, y: 300, w: 300, h: 200, fill: '#12ab34', stroke: 'none' }); });
      R.state.ui.multi = []; select(a); await sleep(30);
      D.querySelector('#ribbon [data-shape-fill]').dispatchEvent(new W.MouseEvent('click', { bubbles: true, cancelable: true })); await sleep(10);
      D.querySelector('.cp-pop .cp-drop').click(); await sleep(20);
      const shield = D.querySelector('.cp-eyedrop'); assert(shield, 'el cursor de cuentagotas');
      const st = D.getElementById('stage').getBoundingClientRect(), k = st.width / R.state.deck.size.w;
      shield.dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: st.left + 750 * k, clientY: st.top + 400 * k }));
      const fillOf = () => slide().blocks.find(x => x.id === a.id)?.fill;
      for (let i = 0; i < 300 && fillOf() === '#3f6497'; i++) await sleep(50);
      eq(fillOf(), '#12ab34', 'el color de la otra forma, tomado de la diapositiva');
    } finally { CP.useNativeEyedropper(true); CP.closeColourPicker(); }
  });

  await test('color del texto con el objeto seleccionado (sin escribir dentro): a todo su texto, en un cuadro y en una forma; Esc cierra el selector sin deseleccionar', async () => {
    const W = frame.contentWindow;
    const pick = async (sel, c) => { D.querySelector(sel).dispatchEvent(new W.MouseEvent('click', { bubbles: true, cancelable: true })); await sleep(20);
      const sw = D.querySelector(`.cp-pop [data-c="${c}"]`); sw.dispatchEvent(new W.MouseEvent('mousedown', { bubbles: true, cancelable: true })); sw.click(); await sleep(50);
      D.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await sleep(20); };
    for (const kind of ['text', 'shape']) {
      reset(); if (kind === 'text') R.blocks.addText(); else R.blocks.addShape('rect');
      const b = last(); R.store.commit(() => { b.html = 'Hola mundo'; }); R.state.ui.multi = []; select(b); await sleep(30); D.activeElement?.blur?.();
      const now = () => slide().blocks.find(x => x.id === b.id);
      await pick('#ribbon [data-color]', '#ff0000');
      assert(/(#ff0000|rgb\(255,\s*0,\s*0\))[^>]*>Hola mundo/i.test(now().html), kind + ': todo su texto, en rojo: ' + now().html);
      eq(R.state.ui.selection, b.id, kind + ': sigue seleccionado tras cerrar con Esc');
      await pick('#ribbon [data-highlight]', '#ffff00');
      assert(/background-color:\s*rgb\(255,\s*255,\s*0\)/.test(now().html), kind + ': y resaltado: ' + now().html);
      if (kind === 'shape') { await pick('#ribbon [data-shape-fill]', '#00b050'); eq(now().fill, '#00b050', 'y su relleno'); }
    }
  });

  await test('cuadros como en PowerPoint: segundo clic para escribir donde se pulsa, escribir añade (no borra), y en un grupo el segundo clic elige uno', async () => {
    reset(); const W = frame.contentWindow, now = id => slide().blocks.find(x => x.id === id);
    R.blocks.addText(); const a = last(); R.blocks.addText(); const g1 = last(); R.blocks.addText(); const g2 = last();
    R.store.commit(() => { Object.assign(a, { x: 60, y: 60, w: 400, h: 100, html: 'Texto del cuadro' }); Object.assign(g1, { x: 60, y: 400, w: 250, h: 80, html: 'Uno' }); Object.assign(g2, { x: 400, y: 400, w: 250, h: 80, html: 'Dos' }); });
    R.store.setMulti([g1.id, g2.id]); R.blocks.groupSelected(); R.state.ui.multi = []; R.state.ui.selection = null; R.render(); await sleep(30);
    const click = async id => { const el = D.querySelector(`#stage .block[data-id="${id}"]`), r = el.querySelector('.rich').getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.left + 10, clientY: r.top + r.height / 2, pointerId: 1, button: 0 };
      el.dispatchEvent(new W.PointerEvent('pointerdown', o)); el.dispatchEvent(new W.PointerEvent('pointerup', o)); await sleep(40); };
    const editing = id => D.querySelector(`#stage .block[data-id="${id}"]`)?.classList.contains('editing');
    await click(a.id); eq(R.state.ui.selection, a.id, 'primer clic: seleccionado'); assert(!editing(a.id), 'aún sin escribir');
    await click(a.id); assert(editing(a.id), 'segundo clic: escribiendo en él');
    D.activeElement.blur(); R.state.ui.multi = []; R.state.ui.selection = a.id; R.render(); await sleep(20);
    D.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'X', bubbles: true, cancelable: true })); await sleep(20);
    assert(editing(a.id), 'una tecla con el cuadro seleccionado: a escribir en él'); D.execCommand('insertText', false, 'X'); D.activeElement.blur(); await sleep(30);
    eq(now(a.id).html, 'Texto del cuadroX', 'se añade al final, sin borrar lo que había');
    // A group: the first click, all of it; the second, the one clicked; typing goes to the one clicked.
    R.state.ui.multi = []; R.state.ui.selection = null; R.render(); await sleep(20);
    await click(g1.id); eq(R.store.selectedIds().length, 2, 'primer clic: el grupo entero'); eq(R.state.ui.selection, g1.id, 'con el pulsado como principal');
    D.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Z', bubbles: true, cancelable: true })); await sleep(20);
    assert(editing(g1.id), 'escribir con el grupo seleccionado: en el pulsado'); D.activeElement.blur(); await sleep(20);
    R.state.ui.multi = []; R.state.ui.selection = null; R.render(); await sleep(20);
    await click(g2.id); await click(g2.id); eq(R.store.selectedIds().join(), g2.id, 'segundo clic: solo ese del grupo');
    // Placeholder text («Escribe aquí»): typed over.
    R.blocks.addText(); const n = last(); R.state.ui.multi = []; R.state.ui.selection = n.id; R.render(); await sleep(20);
    D.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'H', bubbles: true, cancelable: true })); await sleep(20);
    eq(W.getSelection().toString().trim(), R.i18n.t('Escribe aquí'), 'el texto de ejemplo, seleccionado para escribir encima'); D.activeElement.blur();
  });

  await test('fuentes propias: se suben, van dentro de la presentación y se usan como las demás', async () => {
    reset(); const W = frame.contentWindow, F = await W.eval("import('/src/features/design/fonts.js')");
    const data = F.fontDataURL('data:application/octet-stream;base64,AAEAAAALAIAAAwAwT1MvMg==', 'MiMarca-Bold.ttf');
    eq(data.slice(0, 20), 'data:font/ttf;base64', 'con su tipo de fuente');
    const stack = R.blocks.addCustomFont('Mi Marca', data); await sleep(20);
    eq(stack, '"Mi Marca", sans-serif', 'su nombre, para usarla');
    const sel = D.querySelector('#ribbon [data-font]');
    assert([...sel.querySelectorAll('optgroup option')].some(o => o.value === stack), 'en el selector, entre las fuentes de la presentación');
    assert([...sel.options].some(o => o.value === '__upload'), 'y la opción para subir otra');
    assert(/@font-face\{font-family:"Mi Marca";src:url\(data:font\/ttf;base64,/.test(D.getElementById('rv-custom-fonts')?.textContent || ''), 'el editor la conoce');
    const b = newText(); R.store.commit(() => { slide().blocks.find(x => x.id === b.id).fontFamily = stack; }); await sleep(10);
    assert(/@font-face\{font-family:"Mi Marca"/.test(R.io.buildHTML()), 'la presentación la lleva dentro');
    // Nothing that could break out of the style sheet.
    eq(F.customFonts({ fonts: [{ name: 'x";}body{display:none', src: data }, { name: 'Ok', src: 'data:font/ttf;base64,AA)};' }] }).length, 0, 'nombres y datos raros, fuera');
  });

  await test('el cuadro de texto se renderiza con .rich editable-capable', async () => {
    reset(); const b = newText(); await sleep(20);
    assert(richOf(b), 'no hay .rich en el DOM');
  });

  await test('alineación de párrafo con el cuadro seleccionado (sin seleccionar texto)', async () => {
    reset(); const b = newText(); await sleep(20);
    R.state.ui.selection = b.id; window.getSelection().removeAllRanges();
    R.format.align('center'); await sleep(20);
    eq(b.textAlign, 'center', 'textAlign del modelo');
    eq(richOf(b).style.textAlign, 'center', 'textAlign en el DOM');
  });

  await test('tamaño de letra personalizable (valor arbitrario)', async () => {
    reset(); const b = newText(); R.format.setFontSize(37); await sleep(10);
    eq(b.fontSize, 37, 'fontSize'); eq(richOf(b).style.fontSize, '37px', 'fontSize DOM');
  });

  await test('tamaño de un título con el de cada trozo (de PowerPoint): manda el que se pone, y A+/A− los mueve juntos', async () => {
    // (MEDSIM, 2026-10-19: «MEDSIM<br><span style="font-size:36px">…» — the box down to 8 and the title still at 36.)
    reset(); R.slides.addSlide('titleContent'); await sleep(10);
    const b = R.state.deck.slides[R.state.ui.slideIndex].blocks.find(x => x.ph === 'title');
    R.store.commit(() => { b.html = 'MEDSIM<br><span style="font-size:36px">Modular Emergency Department Simulator</span>'; b.fontSize = 44; });
    R.store.setSelection(b.id); R.render(); await sleep(20);
    const px = () => Math.round(parseFloat(getComputedStyle(richOf(b).querySelector('span') || richOf(b)).fontSize));
    eq(px(), 36, 'antes: el del trozo');
    R.format.fontSize(4); await sleep(20);
    assert(/font-size:\s*40px/.test(b.html) && b.fontSize === 48, 'A+: el cuadro y el trozo, cada uno 4 más: ' + b.html);
    R.format.setFontSize(60); await sleep(20);
    assert(!/font-size/.test(b.html), 'un tamaño para el cuadro: los de dentro se quitan: ' + b.html);
    eq(b.fontSize, 60); eq(px(), 60, 'y se ve a ese tamaño');
    assert(/MEDSIM<br><span>Modular|MEDSIM<br>Modular/.test(b.html), 'el texto, igual');
  });

  await test('tamaño de unas palabras seleccionadas dentro del cuadro: solo a ellas (también desde el campo de la cinta, que se lleva el foco)', async () => {
    reset(); const b = newText(); R.store.commit(() => { b.html = 'Uno dos tres'; b.fontSize = 30; }); R.render(); await sleep(20);
    const el = richOf(b); el.contentEditable = 'true'; el.focus();
    const sel = (a, z) => { R.format.setTextCaret(el, { start: a, end: z }); };
    sel(4, 7); await sleep(20); R.format.setFontSize(60); await sleep(20);
    assert(/Uno <span style="font-size:\s*60px;?">dos<\/span> tres/.test(b.html), 'solo «dos», a 60: ' + b.html); eq(b.fontSize, 30, 'el cuadro, igual');
    // A+: those words, from their own size.
    R.format.fontSize(4); await sleep(20); assert(/font-size:\s*64px;?">dos</.test(b.html) && b.fontSize === 30, 'A+ desde su tamaño, solo esas palabras: ' + b.html);
    R.format.fontSize(4); R.format.fontSize(-4); await sleep(20); assert(/font-size:\s*64px;?">dos</.test(b.html) && b.fontSize === 30, 'y otra vez, y otra: siguen siendo esas palabras: ' + b.html + ' caja ' + b.fontSize);
    // The ribbon's A+ / A− keep the words selected (they don't take the focus) and change only them.
    for (const btn of D.querySelectorAll('#ribbon [data-fontdelta]')) { const ev = new MouseEvent('mousedown', { bubbles: true, cancelable: true }); btn.dispatchEvent(ev); assert(ev.defaultPrevented, 'A+/A− no se llevan el foco ni la selección'); }
    sel(4, 7); await sleep(20); D.querySelector('#ribbon [data-fontdelta="-4"]').click(); await sleep(20);
    assert(/font-size:\s*60px;?">dos</.test(b.html) && b.fontSize === 30, 'A− de la cinta: solo esas palabras (64 → 60): ' + b.html + ' caja ' + b.fontSize);
    // The ribbon's field takes the focus: the words selected before still get it.
    sel(0, 3); await sleep(20); const field = D.createElement('input'); D.getElementById('ribbon').appendChild(field); field.focus(); await sleep(20);
    R.format.setFontSize(20); await sleep(20); field.remove(); await sleep(50);
    assert(/<span style="font-size:\s*20px;?">Uno<\/span>/.test(b.html), 'con el foco en la cinta, a las palabras de antes: ' + b.html);
    // Nothing selected (the box clicked elsewhere): the whole box.
    el.blur(); getSelection().removeAllRanges(); await sleep(30); D.getElementById('stage').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); R.store.setSelection(b.id); await sleep(30);
    R.format.setFontSize(40); await sleep(20); assert(!/font-size/.test(b.html) && b.fontSize === 40, 'sin selección: todo el cuadro: ' + b.html);
  });

  await test('interlineado personalizable', async () => {
    reset(); const b = newText(); R.format.lineSpacing('1.35'); await sleep(10);
    eq(b.lineHeight, 1.35, 'lineHeight'); eq(richOf(b).style.lineHeight, '1.35', 'lineHeight DOM');
  });

  await test('interlineado en un título con el de cada párrafo (de PowerPoint): manda el que se pone', async () => {
    reset(); R.slides.addSlide('titleContent'); await sleep(10);
    const b = R.state.deck.slides[R.state.ui.slideIndex].blocks.find(x => x.ph === 'title');
    R.store.commit(() => { b.html = '<p style="line-height:1.2;margin:0">Primera línea del título</p><p style="line-height:1.2;margin:0">y la segunda</p>'; b.fontSize = 40; });
    R.store.setSelection(b.id); R.render(); await sleep(20);
    const gap = () => { const ps = richOf(b).querySelectorAll('p'); return Math.round((ps[1].getBoundingClientRect().top - ps[0].getBoundingClientRect().top) * 1280 / D.getElementById('stage').getBoundingClientRect().width); };
    const before = gap();
    R.format.lineSpacing('2'); await sleep(20);
    assert(!/line-height/.test(b.html), 'el de cada párrafo se quita: ' + b.html);
    assert(gap() > before * 1.4, `las líneas se separan (${before} → ${gap()})`);
    assert(/<p style="margin:\s*0(px)?;?">Primera/.test(b.html), 'lo demás de cada párrafo se queda');
    // Editing it (the caret inside): the same.
    R.store.commit(() => { b.html = '<p style="line-height:1">Uno</p><p style="line-height:1">Dos</p>'; }); R.render(); await sleep(10);
    richOf(b).contentEditable = 'true'; richOf(b).focus(); R.format.lineSpacing('1.5'); await sleep(10);
    assert(!/line-height/.test(b.html) && !richOf(b).querySelector('[style*="line-height"]'), 'también escribiendo en él');
    eq(b.lineHeight, 1.5, 'y queda el del cuadro');
  });

  await test('espaciado entre letras', async () => {
    reset(); const b = newText(); R.format.letterSpacing(2); await sleep(10);
    eq(b.letterSpacing, 2, 'letterSpacing'); eq(richOf(b).style.letterSpacing, '2px', 'letterSpacing DOM');
  });

  await test('catálogo de fuentes amplio (40+)', async () => {
    assert(D.querySelectorAll('[data-font] option').length >= 40, 'faltan fuentes en el selector');
  });

  await test('fuente de Google se carga bajo demanda y se embebe al exportar', async () => {
    reset(); const b = newText(); R.format.fontFamily("'Roboto', sans-serif"); await sleep(20);
    assert(D.querySelector('link[href*="Roboto"]'), 'no se inyectó la fuente Roboto');
    assert(/fonts\.googleapis\.com\/css2\?family=Roboto/.test(R.io.buildHTML()), 'export sin la fuente');
  });

  await test('estilos de texto con nombre (Título, Cita…)', async () => {
    reset(); const b = newText(); R.format.applyTextStyle('quote'); await sleep(10);
    eq(b.fontStyle, 'italic', 'cursiva de cita'); eq(b.indent, 40, 'sangría de cita'); eq(b.textStyle, 'quote', 'estilo guardado');
    R.format.applyTextStyle('title'); eq(b.fontSize, 64, 'tamaño de título');
    assert(/font-weight:700/.test(R.io.buildHTML()), 'peso en el export');
  });

  await test('columnas de texto en lienzo y export', async () => {
    reset(); const b = newText(); R.format.setColumns(2); await sleep(10);
    eq(richOf(b).style.columnCount, '2', 'dos columnas en el lienzo');
    assert(/column-count:2/.test(R.io.buildHTML()), 'columnas en el export');
  });

  await test('Tab en una lista anida el elemento (niveles de viñeta)', async () => {
    reset(); const b = newText(); b.html = '<ul><li>uno</li><li>dos</li></ul>'; R.render(); await sleep(10);
    const rich = richOf(b); rich.dispatchEvent(new frame.contentWindow.MouseEvent('dblclick', { bubbles: true })); await sleep(10);
    const li = rich.querySelectorAll('li')[1]; const r = D.createRange(); r.selectNodeContents(li); r.collapse(false);
    const sel = frame.contentWindow.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    rich.dispatchEvent(new frame.contentWindow.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    await sleep(10);
    assert(rich.querySelector('li ul, ul ul, li ol'), 'el segundo elemento queda anidado');
    rich.blur();
  });

  await test('sangría de párrafo', async () => {
    reset(); const b = newText(); R.format.indent(40); await sleep(10);
    eq(b.indent, 40, 'indent'); assert(/padding:6px 6px 6px 46px/.test(R.io.buildHTML()), 'export: margen interno + sangría, igual que en el editor');
    R.format.adjustIndent(24); eq(b.indent, 64, 'aumentar sangría');
    R.format.adjustIndent(-100); eq(b.indent, 0, 'no baja de 0');
  });

  await test('alineación vertical del cuadro de texto en el export', async () => {
    reset(); const b = newText(); R.format.setVAlign('middle');
    assert(/align-content:center/.test(R.io.buildHTML()), 'centrado vertical');
    // (On the block itself, not as a flex column: a bold word stays in its line.)
    b.html = 'Una <b>palabra</b> en negrita'; b.h = 300; R.render(); await sleep(20);
    const r = richOf(b), bold = r.querySelector('b').getBoundingClientRect(), all = r.getBoundingClientRect();
    assert(Math.abs(bold.top + bold.height / 2 - (all.top + all.height / 2)) < 30, 'centrado en el editor');
    const range = D.createRange(); range.selectNodeContents(r);
    eq(new Set([...range.getClientRects()].map(x => Math.round(x.top))).size, 1, 'todo en una línea');
  });

  await test('insertar símbolo en el texto', async () => {
    reset(); const b = newText(); b.html = ''; R.render(); await sleep(20);
    const rich = richOf(b); rich.contentEditable = 'true'; rich.focus();
    R.format.insertSymbol('★'); await sleep(10);
    assert((b.html || '').includes('★'), 'símbolo insertado');
  });

  await test('cuadro de texto con relleno y borde en el export', async () => {
    reset(); const b = newText(); R.blocks.setBoxStyle({ bg: '#3f6497', borderColor: '#1e2a3a', radius: 12 });
    const html = R.io.buildHTML();
    assert(/background:#3f6497;border:2px solid #1e2a3a;border-radius:12px/.test(html), 'relleno/borde en export');
  });

  await test('LaTeX en línea ($…$) en el texto se renderiza en el export', async () => {
    reset(); const b = newText(); b.html = 'Energía: $E=mc^2$'; R.render();
    const html = R.io.buildHTML();
    assert(/auto-render\.min\.js/.test(html), 'auto-render de KaTeX incluido');
    assert(/renderMathInElement/.test(html), 'inicialización de math en línea');
  });

  await test('copiar y pegar formato entre cuadros de texto', async () => {
    reset(); R.blocks.addText(); R.blocks.addText();
    const a = slide().blocks.at(-2), b = slide().blocks.at(-1);
    a.fontSize = 66; a.textAlign = 'center'; a.bullet = 'square';
    R.state.ui.selection = a.id; R.format.copyStyle();
    R.state.ui.selection = b.id; R.state.ui.multi = [b.id]; R.format.pasteStyle();
    eq(b.fontSize, 66, 'tamaño copiado'); eq(b.textAlign, 'center', 'alineación'); eq(b.bullet, 'square', 'viñeta');
  });

  await test('copiar formato de cualquier objeto: formas, imágenes, conectores, y de una forma a un cuadro de texto', async () => {
    reset(); const pick = x => { R.state.ui.multi = []; select(x); };
    R.blocks.addShape('rect'); R.blocks.addShape('ellipse'); R.blocks.addText();
    const [s1, s2, tx] = slide().blocks.slice(-3);
    Object.assign(s1, { fill: '#ff0000', fill2: '#0000ff', gradType: 'radial', stroke: '#00ff00', strokeWidth: 5, dash: 'dot', sketch: true, fontSize: 50, color: '#ffffff' });
    s2.shadow = { x: 4, y: 4, blur: 8 };
    pick(s1); await sleep(10);
    assert(!D.querySelector('[data-action="copy-style"]').disabled, 'se puede copiar con una forma');
    D.querySelector('[data-action="copy-style"]').click(); await sleep(10);
    pick(s2); await sleep(10); D.querySelector('[data-action="paste-style"]').click(); await sleep(10);
    eq(s2.fill, '#ff0000'); eq(s2.gradType, 'radial'); eq(s2.strokeWidth, 5); eq(s2.dash, 'dot'); assert(s2.sketch, 'a mano alzada');
    assert(!s2.shadow, 'sin la sombra que el original no tiene'); eq(s2.shape, 'ellipse', 'su forma no cambia');
    pick(tx); R.format.pasteStyle(); eq(tx.fontSize, 50, 'a un texto: el tamaño de letra'); eq(tx.color, '#ffffff'); assert(!tx.fill, 'pero no el relleno de forma');
    // Pictures: corrections and border.
    R.store.commit(() => slide().blocks.push({ id: 'i1', type: 'image', src: 'data:image/png;base64,iVBORw0KGgo=', x: 0, y: 0, w: 100, h: 100, rotation: 0, animation: null, adj: { brightness: 130 }, radius: 20 },
      { id: 'i2', type: 'image', src: 'data:image/png;base64,iVBORw0KGgo=', x: 200, y: 0, w: 100, h: 100, rotation: 0, animation: null }));
    const [i1, i2] = slide().blocks.slice(-2);
    pick(i1); R.format.copyStyle(); pick(i2); R.format.pasteStyle();
    eq(i2.adj.brightness, 130, 'correcciones de imagen'); eq(i2.radius, 20, 'redondeo');
    i1.adj.brightness = 50; eq(i2.adj.brightness, 130, 'copia independiente');
  });

  await test('insertar campo de fecha', async () => {
    reset(); const n0 = slide().blocks.length; D.querySelector('[data-action="insert-date"]').click(); await sleep(10);
    eq(slide().blocks.length, n0 + 1, 'se añadió un bloque de fecha');
    assert(/\d/.test(slide().blocks.at(-1).html || ''), 'contiene la fecha');
  });

  await test('Text Art (WordArt) aplica estilo en lienzo y export', async () => {
    reset(); R.blocks.addWordArt('gradient'); const b = last(); select(b); await sleep(20);
    eq(b.wordart, 'gradient', 'preset guardado');
    const rich = richOf(b);
    assert(/text/.test(rich.style.webkitBackgroundClip || rich.style.backgroundClip || ''), 'clip de texto en el lienzo');
    assert(/-webkit-background-clip:text|background-clip:text/.test(R.io.buildHTML()), 'wordart en el export');
  });

  await test('enlaces: normaliza diapositiva y correo', async () => {
    eq(R.format.normalizeLink('3'), '#/2', 'nº de diapositiva');
    eq(R.format.normalizeLink('a@b.com'), 'mailto:a@b.com', 'correo');
    eq(R.format.normalizeLink('https://x.com'), 'https://x.com', 'URL intacta');
  });

  await test('estilo de viñeta y lista numerada por cuadro en el export', async () => {
    reset(); const b = newText(); R.format.setBullet('square'); R.format.setNumStyle('lower-roman');
    const html = R.io.buildHTML();
    assert(/--bullet:square/.test(html), '--bullet'); assert(/--num:lower-roman/.test(html), '--num');
  });

  await test('dirección RTL del texto en el export', async () => {
    reset(); const b = newText(); R.format.toggleDir();
    assert(/direction:rtl/.test(R.io.buildHTML()), 'direction:rtl en el export');
  });

  await test('texto vertical en el export', async () => {
    reset(); const b = newText(); R.format.toggleVertical();
    assert(/writing-mode:vertical-rl/.test(R.io.buildHTML()), 'writing-mode vertical');
  });

  await test('buscar y reemplazar respeta el formato (nodos de texto)', async () => {
    reset(); const b = newText();
    b.html = 'Hola <b>mundo</b> y mundo'; R.render();
    eq(R.search.countMatches('mundo', true), 2, 'cuenta coincidencias');
    const n = R.search.replaceAll('mundo', 'planeta', true);
    eq(n, 2, 'reemplazos'); eq(b.html, 'Hola <b>planeta</b> y planeta', 'conserva el <b>');
  });

  await test('autocorrección al escribir (y se puede desactivar)', async () => {
    reset(); const b = slide().blocks[1]; const el = D.querySelector(`.block[data-id="${b.id}"]`);
    el.dispatchEvent(new frame.contentWindow.MouseEvent('dblclick', { bubbles: true })); await sleep(10);
    const rich = el.querySelector('.rich'); rich.textContent = 'a -';
    const put = () => { const r = D.createRange(); r.selectNodeContents(rich); r.collapse(false); const s = D.getSelection(); s.removeAllRanges(); s.addRange(r); };
    put(); D.execCommand('insertText', false, '>');
    eq(rich.textContent, 'a →', '-> se convierte en flecha'); eq(b.html, 'a →', 'guardado en el modelo');
    D.execCommand('insertText', false, ' (c)'); eq(rich.textContent, 'a → ©', '(c) → ©');
    D.execCommand('insertText', false, ' 11/2'); assert(rich.textContent.endsWith('11/2'), 'no toca 11/2');
    D.querySelector('[data-action="autocorrect"]').click();
    D.execCommand('insertText', false, ' --'); assert(rich.textContent.endsWith('--'), 'desactivada no sustituye');
    D.querySelector('[data-action="autocorrect"]').click();
    rich.blur();
  });

  await test('Markdown, ajustar texto al cuadro y ampliar imágenes', async () => {
    reset();
    const md = '# Mi charla\n\n---\n\n## Puntos\n\n- **Uno** y *dos*\n  - anidado\n- [enlace](https://x.org)\n\nNote: decir esto\n\n--\n\n## Código\n\n```js [1|2]\nlet a = 1;\nlet b = 2;\n```\n\n---\n\n![Logo](https://x.org/l.png)';
    const sl = R.markdown.markdownToSlides(md);
    eq(sl.length, 4, 'cuatro diapositivas'); eq(sl[0].blocks[0].textAlign, 'center', 'portada centrada');
    const body = sl[1].blocks.find(b => b.ph === 'body').html;
    assert(/<ul><li><b>Uno<\/b> y <i>dos<\/i><\/li><ul><li>anidado<\/li><\/ul><li><a href="https:\/\/x\.org">enlace<\/a><\/li><\/ul>/.test(body), 'listas anidadas, negrita, cursiva y enlaces: ' + body);
    eq(sl[1].notes, 'decir esto', 'notas'); assert(sl[2].vertical, '-- crea una vertical');
    const code = sl[2].blocks.find(b => b.type === 'code'); eq(code.lang, 'js', 'lenguaje'); eq(code.lineSteps, '1|2', 'pasos de líneas');
    eq(sl[3].blocks[0].type, 'image', 'imagen');
    // ajustar al cuadro
    const t = slide().blocks[1]; t.html = 'Hola'; t.fontSize = 20; R.render(); await sleep(10);
    const { fitTextToBox } = await frame.contentWindow.eval("import('/src/ui/canvas/canvas.js')");
    fitTextToBox(t); assert(t.fontSize > 40, 'crece hasta llenar el cuadro: ' + t.fontSize);
    const big = t.fontSize; t.html = 'Hola '.repeat(40); R.render(); fitTextToBox(t); assert(t.fontSize < big, 'con más texto, más pequeño');
    // ampliar imagen
    R.blocks.addImage('data:image/gif;base64,R0lGODlhAQABAAAAACw='); const im = last(); im.zoomable = true;
    const html = R.io.buildHTML(); assert(/data-lightbox/.test(html) && /cursor:zoom-in/.test(html), 'imagen ampliable en el export');
  });

  await test('localización: cambiar de idioma traduce la interfaz', async () => {
    await R.i18n.setLang('en');
    const tab = D.querySelector('#ribbon .tabs button[data-tab="home"]');
    eq(tab.textContent.trim(), 'Home', 'Inicio → Home');
    eq(R.i18n.t('Guardar'), 'Save', 't() traduce');
    eq(R.i18n.t('Datos del gráfico'), 'Chart data', 'cadena de modal traducida');
    eq(R.i18n.t('Buscar y reemplazar'), 'Find and replace', 'panel de búsqueda traducido');
    await R.i18n.setLang('fr');
    eq(tab.textContent.trim(), 'Accueil', 'Inicio → Accueil');
    await R.i18n.setLang('nl');
    eq(D.querySelector('#ribbon .tabs button[data-tab="file"]').textContent.trim(), 'Bestand', 'Archivo → Bestand');
    eq(R.i18n.t('Diagramas'), 'Diagrammen', 'NL cubre más etiquetas'); assert(/toegankelijkheid/i.test(R.i18n.t('Comprobar accesibilidad')), 'NL completo');
    await R.i18n.setLang('gl');
    eq(R.i18n.t('Pie de página'), 'Pé de páxina', 'GL cubre más etiquetas');
    await R.i18n.setLang('eu');
    eq(tab.textContent.trim(), 'Hasiera', 'euskera');
    await R.i18n.setLang('ar');
    eq(D.documentElement.dir, 'rtl', 'árabe: interfaz de derecha a izquierda');
    eq(tab.textContent.trim(), 'الصفحة الرئيسية', 'árabe traducido');
    assert(/[\u0600-\u06FF]/.test(R.i18n.t('Comprobar accesibilidad')), 'el árabe ya está completo');
    eq(R.i18n.t('Texto que no existe'), 'Texto que no existe', 'lo desconocido se queda como está');
    eq(getComputedStyle(D.getElementById('canvas-wrap')).direction, 'ltr', 'la diapositiva sigue de izquierda a derecha');
    await R.i18n.setLang('es');
    eq(D.documentElement.dir, 'ltr', 'vuelve a LTR');
    eq(tab.textContent.trim(), 'Inicio', 'vuelve a español');
  });

  await test('localización: todos los textos de la interfaz tienen traducción (también los nuevos)', async () => {
    const tbl = await (await fetch(new URL('../src/i18n/strings.js', D.baseURI))).text();
    const files = ['src/ui/dialogs/symbols.js', 'src/ui/shell/textaids.js', 'src/ui/shell/savestate.js', 'src/ui/shell/changeimage.js', 'src/ui/ribbon/livepreview.js', 'src/ui/dialogs/shortcuts.js', 'src/ui/dialogs/lock.js', 'src/ui/dialogs/lessonplan.js', 'src/ui/shell/audience.js', 'src/features/document/watermark.js', 'src/ui/dialogs/settings.js', 'src/ui/dialogs/classpace.js', 'src/apps/view/main.js', 'src/ui/dialogs/bulk.js', 'src/features/ai/lessonplan.js', 'src/ui/shell/palette.js', 'src/ui/dialogs/share.js', 'src/ui/dialogs/cloud.js', 'src/ui/dialogs/cloudlibrary.js', 'src/ui/panels/a11y.js', 'src/ui/panels/review.js', 'src/ui/dialogs/poll.js', 'src/ui/dialogs/classroom.js', 'src/ui/dialogs/ai.js', 'src/ui/dialogs/assistant.js', 'src/ui/dialogs/account.js', 'src/ui/dialogs/team.js', 'src/ui/panels/call.js', 'src/ui/dialogs/picture.js', 'src/ui/dialogs/textstyles.js', 'src/ui/shell/masterview.js', 'src/io/share/publish.js', 'src/ui/canvas/content.js', 'src/ui/dialogs/object.js', 'src/io/export/objects.js', 'src/ui/canvas/puppetview.js', 'src/ui/dialogs/autorig.js', 'src/ui/dialogs/model3d.js', 'src/ui/ribbon/animribbon.js', 'src/ui/dialogs/gdrive.js', 'src/ui/panels/animation.js', 'src/ui/shell/notices.js', 'src/ui/shell/newsask.js', 'src/ui/shell/feedbackask.js', 'src/ui/dialogs/report.js', 'src/ui/dialogs/questions.js', 'src/io/formats/questions.js', 'src/io/export/study.js', 'src/ui/shell/spellcheck.js', 'src/ui/panels/spelling.js', 'src/ui/shell/update.js', 'src/ui/dialogs/embed.js', 'src/ui/dialogs/qr.js', 'src/ui/dialogs/qrmaker.js', 'src/ui/dialogs/dlgkit.js', 'src/ui/dialogs/imageedit.js', 'src/features/document/imagetools.js'];
    const missing = [];
    for (const f of files) {
      const src = await (await fetch(new URL('../' + f, D.baseURI))).text();
      for (const m of src.matchAll(/\bt\('((?:[^'\\]|\\.)+)'\)/g)) if (!tbl.includes(`['${m[1]}'`)) missing.push(m[1]);
    }
    eq(missing.length, 0, 'sin traducir: ' + missing.slice(0, 5).join(' | '));
    await R.i18n.setLang('en');
    eq(R.i18n.t('Compartir'), 'Share'); eq(R.i18n.t('Estilos de texto del patrón'), 'Master text styles');
    eq(D.querySelector('[data-action="save-picture"] span').innerHTML, 'Selection<br>as picture', 'la cinta en inglés');
    eq(D.querySelector('#ribbon .mb-ph option[value="picture"]').textContent, 'Image', 'la pestaña del patrón en inglés');
    eq(D.querySelector('#ribbon [data-tab="master"]').textContent, 'Slide Master', 'con su nombre');
    await R.i18n.setLang('de'); eq(R.i18n.t('Nuevo patrón'), 'Neuer Master', 'alemán');
    await R.i18n.setLang('es'); eq(D.querySelector('[data-action="save-picture"] span').innerHTML, 'Selección<br>como imagen', 'vuelve al español');
  });

  await test('dictar: la voz se escribe donde está el cursor, con la puntuación dicha', async () => {
    reset(); const W = frame.contentWindow, M = await W.eval("import('/src/ui/shell/dictate.js')");
    eq(M.spokenText('hola mundo punto nueva línea segunda frase coma sin más', 'es'), 'hola mundo.\nsegunda frase, sin más');
    eq(M.spokenText('abrir interrogación qué tal cerrar interrogación', 'es'), '¿qué tal?');
    let inst = null;
    W.SpeechRecognition = class { constructor() { inst = this; } start() { this.started = true; } stop() { this.stopped = true; } };
    W.localStorage.setItem('revela.consent.dictation', '1');
    R.slides.addSlide('blank'); await sleep(10);
    D.querySelector('[data-action="dictate"]').click(); await sleep(30);
    assert(inst?.started && inst.continuous && D.getElementById('dictate-bar'), 'escuchando, con su barra');
    const b = last(); eq(b.type, 'text', 'sin texto seleccionado, en un cuadro nuevo');
    const say = (text, isFinal = true) => inst.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal })] });
    say('esto es', false); assert(/esto es/.test(D.querySelector('#dictate-bar .dt-heard').textContent), 'lo que va oyendo');
    say('hola a todos punto nueva línea bienvenidos'); await sleep(20);
    const txt = D.querySelector(`#stage .block[data-id="${b.id}"] .rich`).innerText;
    assert(/^Hola a todos\.\n+Bienvenidos$/.test(txt.trim()), 'escrito, con mayúsculas y punto: ' + JSON.stringify(txt));
    assert(/Hola a todos\./.test(b.html) && /Bienvenidos/.test(b.html), 'guardado en el cuadro');
    D.querySelector('[data-action="dictate"]').click(); await sleep(10);
    assert(inst.stopped && !D.getElementById('dictate-bar'), 'se detiene');
    delete W.SpeechRecognition; W.localStorage.removeItem('revela.consent.dictation');
  });

  await test('tabulaciones: regla del texto (izquierda, centrada, derecha, decimal), tecla Tab, presentación y PowerPoint', async () => {
    reset(); const W = frame.contentWindow;
    R.blocks.addText('x'); const b = last();
    R.store.commit(() => { Object.assign(b, { x: 100, y: 200, w: 800, h: 200, fontSize: 30, html: '<div>Café\t1,50 €</div><div>Menú del día\t12,75 €</div>', tabs: [{ pos: 500, align: 'decimal' }] }); });
    await sleep(80);
    const rich = D.querySelector(`#stage .block[data-id="${b.id}"] .rich`);
    const spans = rich.querySelectorAll('span.rv-tab'); eq(spans.length, 2, 'cada tabulador, colocado');
    // Decimal: the commas one under the other, at 500 px from the text's edge.
    const k = rich.getBoundingClientRect().width / rich.offsetWidth, left = rich.getBoundingClientRect().left + parseFloat(W.getComputedStyle(rich).paddingLeft) * k;
    const commaX = el => { const t = el.nextSibling; const r = D.createRange(); const i = t.nodeValue.indexOf(','); r.setStart(t, i); r.setEnd(t, i + 1); return (r.getBoundingClientRect().left - left) / k; };
    assert(Math.abs(commaX(spans[0]) - 500) < 2 && Math.abs(commaX(spans[1]) - 500) < 2, 'decimal: las comas alineadas en su tope: ' + commaX(spans[0]).toFixed(1) + ' / ' + commaX(spans[1]).toFixed(1));
    eq(b.html, '<div>Café\t1,50 €</div><div>Menú del día\t12,75 €</div>', 'el modelo guarda tabuladores sin más');
    // Right tab.
    R.blocks.setTabs(b.id, [{ pos: 600, align: 'right' }]); await sleep(80);
    const s2 = rich.querySelector('span.rv-tab'), r2 = D.createRange(); r2.selectNodeContents(s2.parentNode); 
    const end = (r2.getBoundingClientRect().right - left) / k; assert(Math.abs(end - 600) < 2, 'derecha: el texto acaba en su tope: ' + end.toFixed(1));
    // Editing: the ruler over the text; a click puts a tab there; Tab writes one.
    R.store.commit(() => { R.state.ui.showRuler = true; }, { history: false });
    rich.closest('.block').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await sleep(30);
    const ruler = D.getElementById('text-ruler'); assert(ruler, 'la regla del texto aparece');
    eq(ruler.querySelectorAll('.tr-stop').length, 1, 'con su tabulación');
    ruler.querySelector('.tr-kind').click(); await sleep(10);     // left → centre
    const rr = D.getElementById('text-ruler').getBoundingClientRect(), kk = rr.width / D.getElementById('text-ruler').offsetWidth;
    D.getElementById('text-ruler').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: rr.left + (6 + 200) * kk, clientY: rr.top + 5 }));
    await sleep(20);
    assert(b.tabs.some(s => s.align === 'center' && Math.abs(s.pos - 200) < 6), 'un clic en la regla pone una tabulación centrada: ' + JSON.stringify(b.tabs));
    const sel = W.getSelection(), rg = D.createRange(); rg.selectNodeContents(rich); rg.collapse(false); sel.removeAllRanges(); sel.addRange(rg);
    rich.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })); await sleep(20);
    assert(/12,75 €\t<\/div>$/.test(b.html), 'Tab escribe un tabulador: ' + JSON.stringify(b.html));
    rich.blur(); await sleep(20); assert(!D.getElementById('text-ruler'), 'la regla se va al dejar de escribir');
    R.store.commit(() => { R.state.ui.showRuler = false; }, { history: false });
    // Presentation: laid out there too; PowerPoint: a:tabLst, and back.
    const html = R.io.buildHTML();
    assert(/data-tabs="\[\{&quot;pos&quot;:/.test(html) && /white-space:pre-wrap;tab-size:96px/.test(html) && /rv-tab/.test(html), 'en la presentación');
    const blob = await R.pptx.buildPptxBlob(), zip = await W.JSZip.loadAsync(blob), xml = await zip.file('ppt/slides/slide1.xml').async('string');
    assert(/<a:tabLst><a:tab pos="\d+" algn="ctr"\/><a:tab pos="5715000" algn="r"\/><\/a:tabLst>/.test(xml), 'tabulaciones en PowerPoint: ' + (xml.match(/<a:tabLst>.*?<\/a:tabLst>/) || [''])[0]);
    assert(/Café\t1,50/.test(xml), 'con sus tabuladores');
    const back = (await R.pptxImport.importPPTX(new W.File([blob], 't.pptx'))).slides[0].blocks.find(x => x.tabs);
    eq(JSON.stringify(back?.tabs?.map(s => [Math.round(s.pos), s.align])), JSON.stringify(b.tabs.map(s => [Math.round(s.pos), s.align])), 'y vuelven');
  });

  // Typing for real (the browser's own insertText: input events as from the keyboard).
  const typeIn = async (rich, text) => { for (const ch of text) { frame.contentDocument.execCommand('insertText', false, ch); await sleep(5); } };
  const editEmpty = async b => {
    const rich = richOf(b); rich.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await sleep(10);
    rich.innerHTML = ''; rich.focus(); const r = D.createRange(); r.selectNodeContents(rich); r.collapse(true);
    const s = frame.contentWindow.getSelection(); s.removeAllRanges(); s.addRange(r); return rich;
  };

  await test('reducir si no cabe: activado en los marcadores de las diapositivas y presentaciones nuevas; encoge al escribir y vuelve al borrar', async () => {
    reset();
    assert(R.model.emptyDeck().slides[0].blocks.every(b => b.shrink === true), 'una presentación nueva: sus marcadores reducen el texto');
    R.slides.addSlide('titleContent'); await sleep(20);
    const title = slide().blocks.find(b => b.ph === 'title'), body = slide().blocks.find(b => b.ph === 'body');
    assert(title.shrink && body.shrink, 'una diapositiva nueva: también');
    eq(R.state.deck.slides[0].blocks.some(b => b.shrink), false, 'las diapositivas que ya había, como estaban');
    select(title); await sleep(10);
    const rich = await editEmpty(title);
    rich.innerHTML = 'Un título larguísimo que no cabe de ninguna manera en una sola línea del cuadro del título, ni en dos, ni siquiera en tres líneas seguidas de texto';
    rich.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'o' })); await sleep(10);
    assert(title.fit > 0 && title.fit < 1 && title.fontSize == null, 'encoge siguiendo al patrón (un factor): ' + title.fit);
    assert(rich.scrollHeight <= rich.clientHeight + 2, 'y ya cabe');
    rich.innerHTML = 'Corto'; rich.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' })); await sleep(10);
    eq(title.fit, undefined, 'al borrar, vuelve a su tamaño');
    rich.blur(); await sleep(10);
    // A box with its own size: it keeps it to come back to.
    const t2 = newText(); R.store.commit(() => { Object.assign(t2, { w: 300, h: 60, fontSize: 40, shrink: true }); }); await sleep(10);
    const r2 = await editEmpty(t2); r2.innerHTML = 'Mucho texto que no cabe en un cuadro tan pequeño como este';
    r2.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'e' })); await sleep(10);
    assert(t2.fontSize < 40 && t2.shrinkBase === 40, 'encoge y recuerda su tamaño');
    r2.innerHTML = 'Poco'; r2.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' })); await sleep(10);
    eq(t2.fontSize, 40, 'y vuelve a él'); r2.blur();
  });

  await test('texto que no cabe: aviso en el cuadro para reducirlo (un paso de deshacer), y en toda la presentación', async () => {
    reset(); const b = newText();
    R.store.commit(() => { Object.assign(b, { w: 260, h: 50, fontSize: 40, html: 'Un texto bastante largo que no cabe aquí dentro' }); }); select(b); await sleep(40);
    const hint = D.getElementById('overflow-hint'); assert(hint && !hint.querySelector('.of-all'), 'el aviso aparece (sin «toda la presentación»: no es un marcador)');
    hint.querySelector('[data-of="one"]').click(); await sleep(40);
    const nb = slide().blocks.find(x => x.id === b.id);
    assert(nb.shrink && nb.fontSize < 40, 'activado, y ya más pequeño: ' + nb.fontSize);
    assert(!D.getElementById('overflow-hint'), 'el aviso se va');
    R.store.undo(); await sleep(20); const back = slide().blocks.find(x => x.id === b.id);
    assert(!back.shrink && back.fontSize === 40, 'deshacer: todo de una vez');
    // A placeholder offers the whole presentation.
    R.slides.addSlide('titleContent'); await sleep(10);
    const tt = slide().blocks.find(x => x.ph === 'title');
    R.store.commit(() => { delete tt.shrink; tt.html = 'Un título larguísimo que no cabe de ninguna manera en el cuadro del título, ni en dos líneas, ni siquiera en tres líneas seguidas'; }); select(tt); await sleep(40);
    assert(D.querySelector('#overflow-hint .of-all'), '«En toda la presentación», en un marcador');
    const TA = await frame.contentWindow.eval("import('/src/ui/shell/textaids.js')");
    const n = await TA.shrinkAllPlaceholders(); await sleep(20);
    const t3 = slide().blocks.find(x => x.id === tt.id);
    assert(n >= 1 && t3.shrink && t3.fit < 1, 'activado en todos los marcadores, y el que no cabía, más pequeño: ' + t3.fit);
    assert(R.state.deck.slides[0].blocks.every(x => !x.ph || x.shrink), 'también en las demás diapositivas');
    // The object's tab: on, and off again (back to its size).
    R.store.commit(() => R.store.setSelection(t3.id), { history: false }); await sleep(20);
    const tog = D.querySelector('#ribbon [data-page="ctx"] [data-ctx="shrink"]'); assert(tog?.getAttribute('aria-pressed') === 'true', 'el botón lo muestra');
    tog.click(); await sleep(20); const t4 = slide().blocks.find(x => x.id === tt.id);
    assert(!t4.shrink && t4.fit == null, 'desactivado: vuelve a su tamaño');
  });

  await test('«/» al empezar una línea de un cuadro de texto: menú para insertar; Esc o seguir escribiendo lo cierra y deja la barra', async () => {
    reset(); const b = newText(); await sleep(10);
    let rich = await editEmpty(b);
    await typeIn(rich, '/'); await sleep(10);
    const menu = () => D.getElementById('slash-menu');
    assert(menu(), 'el menú aparece'); assert(menu().querySelectorAll('[data-slash]').length >= 8, 'imagen, tabla, gráfico, lista, ecuación, código, icono, votación…');
    D.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await sleep(10);
    assert(!menu(), 'Esc lo cierra'); assert(D.activeElement === rich, 'sin salir del texto'); eq(rich.textContent, '/', 'y la barra se queda');
    await typeIn(rich, 'x'); eq(rich.textContent, '/x', 'escribiendo otra cosa: texto normal'); assert(!menu(), 'sin menú');
    // Not in the middle of a line.
    await typeIn(rich, ' a/'); assert(!menu(), 'en medio de una línea, no');
    // A list, there: the «/» goes.
    rich = await editEmpty(b); await typeIn(rich, '/'); await sleep(10);
    menu().querySelector('[data-slash="bullets"]').click(); await sleep(20);
    assert(rich.querySelector('ul li') && !/\//.test(rich.textContent), 'lista con viñetas, sin la barra');
    rich.blur(); await sleep(10);
    // An object: the text is left and it is inserted.
    const n = slide().blocks.length; rich = await editEmpty(b); await typeIn(rich, '/'); await sleep(10);
    D.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    eq(menu().querySelector('[aria-selected="true"]').dataset.slash, 'table', 'las flechas eligen');
    D.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await sleep(30);
    eq(slide().blocks.length, n + 1, 'Intro inserta'); eq(slide().blocks.at(-1).type, 'table', 'una tabla');
    assert(!/\//.test(slide().blocks.find(x => x.id === b.id).html), 'y la barra no se queda en el texto');
  });

  await test('listas automáticas: «- » o «* » hacen viñetas, «1. » o «1) » números; Ctrl+Z justo después lo deja como se escribió; respeta la autocorrección', async () => {
    reset(); const b = newText(); await sleep(10);
    const AC = await frame.contentWindow.eval("import('/src/features/document/autocorrect.js')");
    let rich = await editEmpty(b);
    await typeIn(rich, '- Uno'); await sleep(10);
    assert(rich.querySelector('ul li') && rich.querySelector('li').textContent === 'Uno', '«- » hace una lista con viñetas: ' + rich.innerHTML);
    rich = await editEmpty(b); await typeIn(rich, '1) '); assert(rich.querySelector('ol li'), '«1) » una numerada');
    rich = await editEmpty(b); await typeIn(rich, '* '); assert(rich.querySelector('ul'), '«* » también');
    const z = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }); D.activeElement.dispatchEvent(z);
    assert(z.defaultPrevented && !rich.querySelector('ul') && rich.textContent.replace(/ /g, ' ') === '* ', 'Ctrl+Z: lo escrito, sin lista: ' + rich.innerHTML);
    await typeIn(rich, 'x'); eq(rich.textContent.replace(/ /g, ' '), '* x', 'el cursor, detrás');
    eq(slide().blocks.find(x => x.id === b.id).html.replace(/&nbsp;/g, ' '), '* x', 'y el cuadro lo guarda');
    rich = await editEmpty(b); await typeIn(rich, 'a - b'); assert(!rich.querySelector('ul'), 'en medio de una línea, no');
    AC.setAutocorrect(false);
    try { rich = await editEmpty(b); await typeIn(rich, '- '); assert(!rich.querySelector('ul'), 'con la autocorrección apagada, no'); }
    finally { AC.setAutocorrect(true); rich.blur(); }
  });

  // ---- Spelling of our own (ui/shell/spellcheck.js): with a tiny dictionary of the tests (tests/fixtures/spell), loaded
  // by the same path as the real ones (worker, Cache Storage); the engine comes from the CDN, as the other libraries.
  const W = frame.contentWindow;
  const until = async (fn, ms = 30000) => { const end = Date.now() + ms; for (;;) { const v = fn(); if (v || Date.now() > end) return v; await sleep(50); } };
  const FIX = { aff: '/tests/fixtures/spell/es-mini.aff', dic: '/tests/fixtures/spell/es-mini.dic' };
  const spellOn = () => { try { W.localStorage.removeItem('revela.spell.words'); } catch {} R.spelling.useDictionary('es-ES', FIX); };
  const spellOff = () => { D.getElementById('spell-panel')?.querySelector('.cm-close')?.click(); D.getElementById('spell-langs')?.remove(); R.spelling.noDownloads(); try { W.localStorage.removeItem('revela.spell.words'); } catch {} };
  const marked = id => R.spellcheck.spellMarks().filter(m => !id || m.id === id).map(m => m.word);
  // A text box out of the way, not being written in.
  const box = html => { R.blocks.addText(html); const b = last(); R.store.commit(() => { b.x = 80; b.y = 470; b.w = 700; R.store.setSelection(null); }, { history: false }); D.activeElement?.blur?.(); R.render(); return b; };
  // Where a word of a box is on the screen.
  const wordAt = (b, word) => {
    const rich = richOf(b), w = D.createTreeWalker(rich, 4); let n;
    while ((n = w.nextNode())) { const i = n.nodeValue.search(new RegExp(`(^|\\s)${word}(\\s|$)`)); if (i < 0) continue;
      const r = D.createRange(), a = i + (n.nodeValue[i] === word[0] ? 0 : 1); r.setStart(n, a); r.setEnd(n, a + word.length);
      const q = r.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }
    return null;
  };
  const rightClick = (b, word) => { const p = wordAt(b, word); richOf(b).dispatchEvent(new W.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y })); };
  const menuItems = () => [...D.querySelectorAll('#context-menu:not([hidden]) .ctx-item')];

  await test('ortografía: marca «ola» y no «hola» en un cuadro sin foco, con su subrayado (sin tocar el HTML) y su idioma; el diccionario queda guardado', async () => {
    reset(); spellOn();
    try {
      const b = box('hola ola');
      const words = await until(() => marked(b.id).length && marked(b.id));
      eq((words || []).join(), 'ola', 'solo «ola» marcada');
      eq(marked().join(), 'ola', 'el título y el subtítulo, bien escritos');
      assert(W.CSS.highlights.get('rv-spell')?.size === 1, 'subrayada con ::highlight(rv-spell)');
      eq(slide().blocks.find(x => x.id === b.id).html, 'hola ola', 'el HTML del documento no cambia');
      eq(richOf(b).lang, 'es-ES', 'el cuadro dice su idioma'); eq(richOf(b).spellcheck, false, 'y el corrector del navegador no subraya también');
      eq(D.getElementById('stage').lang, 'es-ES', 'la diapositiva, también');
      const c = await W.caches.open('revela-dicts-v1');
      assert(await c.match(new URL(FIX.dic, D.baseURI).href), 'el diccionario, en Cache Storage para la próxima vez');
      // Written again (not being written in now): marked again, a moment later.
      R.store.commit(() => { slide().blocks.find(x => x.id === b.id).html = 'ola mundoo <b>hola</b>'; }); R.render();
      const again = await until(() => marked(b.id).length === 2 && marked(b.id));
      eq((again || []).join(), 'ola,mundoo', 'cada palabra mal escrita del cuadro');
      // Not checked: numbers, addresses, e-mails, CAPITALS, words with digits, code.
      const P = await W.eval("import('/src/features/document/proofing.js')");
      eq(P.tokenize('ONU 3D H2O mp3 www.ejemplo.com ana@correo.es https://x.org/olaa iPhone ola').map(x => x.word).join(), 'ola', 'lo que no se revisa');
    } finally { spellOff(); }
  });

  await test('ortografía: clic derecho en una palabra marcada → sugerencias arriba, «Omitir todo», «Agregar al diccionario» (quita la marca) e «Idioma…»', async () => {
    reset(); spellOn();
    try {
      const b = box('hola ola'), c = box('mundoo');
      await until(() => marked(b.id).length && marked(c.id).length);
      rightClick(b, 'ola');
      await until(() => menuItems().some(x => x.classList.contains('ctx-sugg')));
      const labels = menuItems().map(x => x.textContent), sugg = menuItems().filter(x => x.classList.contains('ctx-sugg')).map(x => x.textContent);
      assert(sugg.includes('hola'), 'sugiere «hola»: ' + labels.join('|'));
      assert(labels.indexOf('Omitir todo') > labels.indexOf('hola') && labels.includes('Agregar al diccionario') && labels.includes('Idioma…'), 'y sus opciones: ' + labels.join('|'));
      assert(labels.indexOf('Copiar') > labels.indexOf('Idioma…'), 'después, el menú de siempre');
      menuItems().find(x => x.textContent === 'Agregar al diccionario').click();
      assert(await until(() => !marked(b.id).length), 'agregarla quita la marca');
      assert(JSON.parse(W.localStorage.getItem('revela.spell.words')).es.includes('ola'), 'en el diccionario personal (este navegador)');
      // A suggestion replaces the word in the model (the box isn't being written in).
      rightClick(c, 'mundoo');
      await until(() => menuItems().some(x => x.textContent === 'mundo'));
      menuItems().find(x => x.textContent === 'mundo').click();
      eq(slide().blocks.find(x => x.id === c.id).html, 'mundo', 'cambiada por la sugerencia');
      assert(await until(() => !marked(c.id).length), 'y ya no está marcada');
      // Elsewhere on a box, the usual menu at once.
      richOf(b).dispatchEvent(new W.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: wordAt(b, 'hola').x, clientY: wordAt(b, 'hola').y }));
      eq(menuItems()[0]?.textContent, 'Copiar', 'en una palabra bien escrita, el menú de siempre');
      D.getElementById('context-menu').hidden = true;
    } finally { spellOff(); }
  });

  await test('ortografía: el idioma desde la barra inferior (la presentación, un cuadro, «No revisar»), y el lang en el HTML exportado', async () => {
    reset(); spellOn();
    try {
      const b = box('hola ola'), btn = D.getElementById('spell-lang'), name = () => btn.querySelector('bdi').textContent;
      await until(() => marked(b.id).length);
      eq(name(), 'Español (España)', 'por defecto, el de la interfaz');
      btn.click(); await sleep(20);
      let menu = D.getElementById('spell-langs'); assert(menu, 'abre la lista');
      for (const l of ['es-ES', 'ca-ES', 'gl-ES', 'eu-ES', 'en-US', 'en-GB', 'fr-FR', 'de-DE', 'it-IT', 'pt-PT', 'pt-BR', 'nl-NL', 'ar', 'auto', 'none']) assert(menu.querySelector(`[data-lang="${l}"]`), 'ofrece ' + l);
      eq(menu.querySelector('[aria-checked="true"]').dataset.lang, 'es-ES', 'marcado el actual');
      menu.querySelector('[data-lang="en-GB"]').click(); await sleep(30);
      eq(R.state.deck.textLang, 'en-GB', 'se guarda en la presentación'); eq(name(), 'Inglés (Reino Unido)', 'y la barra lo dice');
      assert(await until(() => !marked(b.id).length), 'sin diccionario de inglés aquí: sin marcas nuestras');
      eq(richOf(b).lang, 'en-GB', 'el cuadro, en inglés'); eq(richOf(b).spellcheck, true, 'y el corrector del navegador se queda');
      // The selected box: a language of its own.
      R.store.commit(() => R.store.setSelection(b.id), { history: false }); await sleep(10);
      btn.click(); await sleep(20); menu = D.getElementById('spell-langs');
      eq(menu.querySelector('.sl-head').textContent, 'Idioma del cuadro seleccionado', 'con un cuadro seleccionado, el suyo');
      menu.querySelector('[data-lang="es-ES"]').click(); await sleep(30);
      eq(slide().blocks.find(x => x.id === b.id).textLang, 'es-ES', 'el cuadro, en español'); eq(name(), 'Español (España)', 'la barra dice el del cuadro');
      assert(await until(() => marked(b.id).join() === 'ola'), 'y se revisa en español');
      const html = R.io.buildHTML();
      assert(/<html lang="en-GB"/.test(html), 'la página exportada, en el de la presentación');
      assert(new RegExp(`lang="es-ES"[^>]*>[^]*?hola ola`).test(html), 'y el cuadro con su lang');
      // «No revisar la ortografía»: nothing marked, not even by the browser.
      R.store.commit(() => R.store.setSelection(null), { history: false }); await sleep(10);
      btn.click(); await sleep(20); D.querySelector('#spell-langs [data-lang="es-ES"]').click(); await sleep(10);
      const c = box('olaa');
      assert(await until(() => marked(c.id).length), 'en español otra vez');
      btn.click(); await sleep(20); D.querySelector('#spell-langs [data-lang="none"]').click();
      assert(await until(() => !marked(c.id).length), '«No revisar»: sin marcas');
      eq(richOf(c).spellcheck, false, 'tampoco las del navegador');
      eq(marked(b.id).join(), 'ola', 'el cuadro con su idioma sigue revisándose');
    } finally { delete R.state.deck.textLang; spellOff(); }
  });

  await test('ortografía: Revisar ▸ Ortografía (F7) recorre las diapositivas y las notas: Cambiar, Omitir, Agregar y Omitir todo', async () => {
    reset(); spellOn();
    try {
      const b = box('hola ola');
      R.slides.addSlide(); const s2 = slide(); const c = box('casa mundoo'); R.store.commit(() => { s2.notes = 'una notaa'; });
      R.slides.goToSlide(0); await sleep(10);
      D.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'F7', bubbles: true, cancelable: true }));
      const panel = D.getElementById('spell-panel'); assert(panel, 'F7 abre el panel de Ortografía');
      const word = () => panel.querySelector('.spp-context mark')?.textContent;
      eq(await until(() => word()), 'ola', 'la primera palabra'); eq(R.state.ui.slideIndex, 0, 'en su diapositiva'); eq(R.state.ui.selection, b.id, 'con su cuadro seleccionado');
      await until(() => !panel.querySelector('[data-sp="change"]').disabled);
      const sel = panel.querySelector('.spp-sugg'); assert([...sel.options].some(o => o.value === 'hola'), 'con sus sugerencias');
      sel.value = 'hola'; panel.querySelector('[data-sp="change"]').click();
      eq(await until(() => word() === 'mundoo' && word()), 'mundoo', 'Cambiar: la siguiente, en la otra diapositiva');
      eq(slide().blocks.find(x => x.id === c.id) && R.state.ui.slideIndex, 1, 'lleva a la diapositiva 2');
      eq(R.state.deck.slides[0].blocks.find(x => x.id === b.id).html, 'hola hola', 'cambiada en el documento');
      panel.querySelector('[data-sp="skip"]').click();
      eq(await until(() => word() === 'notaa' && word()), 'notaa', 'Omitir: después, las notas');
      assert(/Notas del orador/.test(panel.querySelector('.spp-where').textContent), 'dice que es en las notas');
      panel.querySelector('[data-sp="add"]').click();
      assert(await until(() => panel.querySelector('.spp-done')), 'Agregar: ya no queda ninguna');
      assert(JSON.parse(W.localStorage.getItem('revela.spell.words')).es.includes('notaa'), 'agregada al diccionario');
      panel.querySelector('.spp-close').click(); assert(!D.getElementById('spell-panel'), 'Cerrar');
      // Omitir todo, from the ribbon's button.
      R.slides.goToSlide(0); await sleep(10);
      D.querySelector('[data-action="spelling"]').click();
      const p2 = D.getElementById('spell-panel');
      eq(await until(() => p2.querySelector('.spp-context mark')?.textContent), 'mundoo', 'lo omitido vuelve en otra revisión');
      p2.querySelector('[data-sp="skipAll"]').click();
      assert(await until(() => p2.querySelector('.spp-done')), 'Omitir todo: terminada');
      assert(await until(() => { R.slides.goToSlide(1); return !marked(c.id).length; }), 'y tampoco se marca en la diapositiva');
    } finally { spellOff(); }
  });

  await test('interlineado de las presentaciones nuevas (1,4 en el cuerpo); las antiguas y las plantillas, igual que siempre; lienzo, HTML y PPTX de acuerdo', async () => {
    const W = frame.contentWindow, lhPx = b => W.getComputedStyle(richOf(b)).lineHeight;
    // An older presentation (no deck.lineHeight): nothing is added, in the editor or in the exports.
    reset(); R.blocks.addText(); const old = last(); old.html = 'Texto antiguo'; select(old); await sleep(30);
    eq(R.model.emptyDeck().lineHeight, undefined, 'la presentación vacía de las plantillas no lleva el valor');
    eq(R.master.styled(old, slide()), old, 'sin valor en la presentación: el objeto sale tal cual');
    assert(!/line-height/.test(old.html) && !old.lineHeight, 'el texto nuevo no lleva interlineado propio');
    eq(lhPx(old), 'normal', 'el lienzo, como siempre');
    const own = h => (h.match(/Texto (?:antiguo|nuevo)/) ? [...h.matchAll(/style="[^"]*line-height:1\.4;[^"]*">Texto /g)].length : -1);
    eq(own(R.io.buildHTML()) + 1, 1, 'el HTML, sin 1,4 en ese texto');
    eq(D.querySelector('[data-linespacing]').value, '1', 'la cinta, como siempre');
    const oldBlob = await R.pptx.buildPptxBlob(), oldXml = await (await W.JSZip.loadAsync(oldBlob)).file('ppt/slides/slide1.xml').async('string');
    assert(!/spcPct val="140000"/.test(oldXml), 'el PPTX, sin 140 %');
    // A new presentation: 1.4 in running text; not in titles, Text Art or big numbers; an own value wins.
    const nd = R.model.newDeck(); eq(nd.lineHeight, 1.4, 'la nueva lleva 1,4');
    R.store.replaceDeck(nd); R.render(); R.blocks.addText(); const b = last(); b.html = 'Texto nuevo'; b.fontSize = 28; select(b); await sleep(40);
    eq(b.lineHeight, undefined, 'el objeto no se toca: el valor es de la presentación');
    eq(R.master.styled(b, slide()).lineHeight, 1.4, 'valor efectivo 1,4');
    assert(Math.abs(parseFloat(lhPx(b)) - 28 * 1.4) < 0.6, 'el lienzo pinta 1,4: ' + lhPx(b));
    eq(D.querySelector('[data-linespacing]').value, '1.4', 'la cinta muestra el valor efectivo');
    const ph = slide().blocks.find(x => x.ph === 'title');
    eq(R.master.styled(ph, slide()).lineHeight, undefined, 'el título del marcador, sin él');
    R.blocks.addText(); const big = last(); big.fontSize = 90; eq(R.master.styled(big, slide()).lineHeight, undefined, 'una cifra enorme, sin él');
    R.blocks.addText(); const art = last(); art.wordart = 'gold'; eq(R.master.styled(art, slide()).lineHeight, undefined, 'Text Art, sin él');
    big.html = art.html = ''; slide().blocks.splice(slide().blocks.indexOf(big), 1); slide().blocks.splice(slide().blocks.indexOf(art), 1);
    eq(own(R.io.buildHTML()), 1, 'el HTML exportado lleva line-height:1.4 en ese texto');
    const newBlob = await R.pptx.buildPptxBlob(), xml = await (await W.JSZip.loadAsync(newBlob)).file('ppt/slides/slide1.xml').async('string');
    assert(/spcPct val="140000"/.test(xml), 'el PPTX lleva el 140 %');
    const pv = (await W.eval("import('/src/ui/shell/preview.js')")).blockPreview(R.master.styled(b, slide()));
    assert(/line-height:1\.4/.test(pv.innerHTML), 'la vista previa/miniatura, igual');
    // Changing it: the box's own value wins, and the ribbon shows it.
    select(b); R.format.lineSpacing(1.8); await sleep(20);
    eq(b.lineHeight, 1.8, 'un cambio queda en el objeto'); eq(R.master.styled(b, slide()).lineHeight, 1.8, 'y manda');
    R.format.lineSpacing(1); await sleep(20);
    eq(R.master.styled(b, slide()).lineHeight, 1, '1 también se respeta (no se confunde con «sin valor»)');
    // Saved and reloaded with the presentation.
    eq(JSON.parse(JSON.stringify(R.state.deck)).lineHeight, 1.4, 'se guarda con la presentación');
  });

  await test('letras sin fuente: cada escritura se detecta y pide su Noto; el latín no pide nada', async () => {
    const W = frame.contentWindow, S = await W.eval("import('/src/features/design/scriptfonts.js')");
    const samples = { hangul: '한글', kana: 'ひらがなカタカナ', han: '中文', thai: 'ไทย', lao: 'ລາວ', devanagari: 'हिन्दी', bengali: 'বাংলা', gurmukhi: 'ਪੰਜਾਬੀ',
      gujarati: 'ગુજરાતી', oriya: 'ଓଡ଼ିଆ', tamil: 'தமிழ்', telugu: 'తెలుగు', kannada: 'ಕನ್ನಡ', malayalam: 'മലയാളം', sinhala: 'සිංහල', myanmar: 'မြန်မာ', georgian: 'ქართული',
      armenian: 'Հայերեն', hebrew: 'עברית', arabic: 'العربية', ethiopic: 'አማርኛ', khmer: 'ខ្មែរ' };
    for (const [k, text] of Object.entries(samples)) {
      eq(S.scriptsOf('Abc ' + text).join(), k, 'detecta ' + k);
      const f = S.fallbackFamilies([k]); eq(f.sans.length, 1, 'una familia para ' + k); assert(/^Noto Sans /.test(f.sans[0]) && /^Noto (Serif|Naskh) /.test(f.serif[0]), f.sans + ' / ' + f.serif);
    }
    eq(S.scriptsOf('Año, façade, Ελληνικά, Кириллица, tiếng Việt ẞ — «€» • → 😀 ﻿ ½').join(), '', 'latín, griego, cirílico, signos y emoji: nada');
    // Los caracteres chinos, según el idioma; si no lo dice, por las otras letras.
    const han = (extra, lang) => S.fallbackFamilies(['han', ...extra], lang).sans[0];
    eq([han([], ''), han([], 'zh-CN'), han([], 'zh-TW'), han([], 'zh-Hant'), han([], 'ja-JP'), han([], 'ko'), han(['kana'], ''), han(['hangul'], '')].map(f => f.slice(-2)).join(),
      'SC,SC,TC,TC,JP,KR,JP,KR', 'región de los caracteres chinos');
    const M = R.model, d = M.emptyDeck(); d.slides[0].blocks[0].html = 'Solo latín: ¿qué tal?';
    eq(S.deckScripts(d).scripts.size, 0, 'una presentación latina');
    const F = await W.eval("import('/src/features/design/fonts.js')"), plain = R.io.buildHTML(d, { inApp: false });
    eq(F.scriptFontsTag(d), '', 'sin guion'); assert(!/Noto|rv-fb|data-rv-script/.test(plain), 'su página no cambia ni pide nada');
    // Se vuelve a mirar cuando cambia el texto (se recuerda mientras no cambie), también en notas, tablas y patrón.
    d.slides[0].blocks[0].html = '안녕'; eq([...S.deckScripts(d).scripts].join(), 'hangul', 'al escribir');
    d.slides[0].blocks[0].html = 'hola'; eq(S.deckScripts(d).scripts.size, 0, 'al borrar');
    d.slides[0].notes = 'ไทย'; d.slides[0].blocks.push({ id: 't1', type: 'table', rows: [['עברית']] });
    eq([...S.deckScripts(d).scripts].sort().join(), 'hebrew,thai', 'tabla y notas');
  });

  await test('letras sin fuente: la fuente elegida sigue primera; Noto de reserva (antes de la genérica solo con fuentes web)', async () => {
    const W = frame.contentWindow, S = await W.eval("import('/src/features/design/scriptfonts.js')");
    const box = D.createElement('iframe'); box.style.display = 'none'; D.body.appendChild(box);
    try {
      const doc = box.contentDocument;
      doc.body.innerHTML = `<style>.s{font-family:Lora,serif}</style><div id="a" style="font-family:Montserrat,sans-serif"><b>한글</b></div><div id="b" style="font-family:Arial,sans-serif">한글</div>
        <div id="c" class="s">한글</div><div id="d" style="font-family:Montserrat,sans-serif">latín <span id="e" style="font-family:Lobster,cursive">한</span></div><div id="f" style="font-family:Oswald,sans-serif">solo latín</div>`;
      const cfg = S.runtimeConfig(S.fallbackFamilies(['hangul']), ['montserrat', 'lora', 'lobster', 'oswald'], true);
      const rt = S.scriptFontsRuntime(cfg, doc); rt.apply(doc.body);
      const of = id => box.contentWindow.getComputedStyle(doc.getElementById(id)).fontFamily.replace(/"/g, '');
      eq(of('a'), 'Montserrat, rv-fb, Noto Sans KR, sans-serif', 'fuente web');
      eq(of('b'), 'Arial, sans-serif, rv-fb, Noto Sans KR', 'fuente del sistema: al final, el latín no cambia');
      eq(of('c'), 'Lora, rv-fbi, Noto Serif KR, serif', 'con serifa, la Noto con serifa');
      eq(of('e'), 'Lobster, rv-fb, Noto Sans KR, cursive', 'un trozo con su propia fuente');
      eq(of('f'), 'Oswald, sans-serif', 'lo que no tiene esas letras, igual');
      rt.apply(doc.body); eq(of('a'), 'Montserrat, rv-fb, Noto Sans KR, sans-serif', 'dos veces no repite');
      // Lo escrito se limpia al leer el HTML: la fuente propia se queda, lo añadido no.
      eq(S.stripFallback(doc.getElementById('d').innerHTML).replace(/"|&quot;/g, ''), 'latín <span id=e style=font-family: Lobster, cursive;>한</span>', 'sin lo añadido');
      doc.body.innerHTML = '<div id="r" style="font-family:Montserrat,sans-serif"><div><span style="color:red">x</span></div></div>';
      const inner = doc.querySelector('span'); inner.textContent = '한';
      inner.style.fontFamily = 'Montserrat, rv-fbi, "Noto Sans KR", sans-serif';
      eq(S.stripFallback(doc.getElementById('r').innerHTML), '<div><span style="color: red; ">x</span></div>'.replace('x', '한'), 'una declaración heredada, fuera entera');
      eq(S.stripFallback('<font style="font-family: &quot;Malgun Gothic&quot;, &quot;Noto Sans KR&quot;, sans-serif;">a</font>'), '<font style="font-family: &quot;Malgun Gothic&quot;, &quot;Noto Sans KR&quot;, sans-serif;">a</font>', 'una Noto elegida por la persona se queda');
    } finally { box.remove(); }
  });

  await test('letras sin fuente en el editor: el lienzo y las miniaturas llevan la reserva, el modelo queda limpio, y «Reducir si no cabe» se recalcula al llegar la fuente', async () => {
    reset(); const W = frame.contentWindow, b = newText();
    R.store.commit(() => { const x = slide().blocks.find(y => y.id === b.id); x.fontFamily = "'Montserrat', sans-serif"; x.html = '한글 <span style="font-family: Lobster, cursive;">테스트</span>'; }); R.render();
    await waitFor(() => /Noto Sans KR/.test(W.getComputedStyle(richOf(b)).fontFamily), 3000);
    assert(/^Montserrat, rv-fb, "Noto Sans KR".*sans-serif$/.test(W.getComputedStyle(richOf(b)).fontFamily), 'lienzo: ' + W.getComputedStyle(richOf(b)).fontFamily);
    assert(/Noto Sans KR/.test(W.getComputedStyle(richOf(b).querySelector('span')).fontFamily), 'el trozo con otra fuente');
    assert(D.querySelector('link[data-rv-script][href*="Noto+Sans+KR"]'), 'pide su hoja de estilos');
    await waitFor(() => [...D.querySelectorAll('#navigator .thumb-inner *')].some(e => /한/.test(e.textContent) && /Noto Sans KR/.test(W.getComputedStyle(e).fontFamily)), 3000);
    assert([...D.querySelectorAll('#navigator .thumb-inner *')].some(e => /한/.test(e.textContent) && /Noto Sans KR/.test(W.getComputedStyle(e).fontFamily)), 'miniatura');
    // Lo que se lee del lienzo (al escribir) no se queda en la presentación.
    R.store.commit(() => { const x = slide().blocks.find(y => y.id === b.id); x.html = richOf(b).innerHTML; }); R.render(); await sleep(30);
    assert(!/rv-fb|Noto/.test(slide().blocks.find(y => y.id === b.id).html), 'modelo limpio: ' + slide().blocks.find(y => y.id === b.id).html);
    // Al llegar la fuente: la caja que ya no cabe se reduce.
    R.store.commit(() => { Object.assign(slide().blocks.find(y => y.id === b.id), { shrink: true, fontSize: 60, w: 300, h: 100, html: '한글 테스트 '.repeat(12) }); }); R.render(); await sleep(30);
    const T = await W.eval("import('/src/ui/shell/textaids.js')");
    eq(T.refitForFonts([{ family: 'Otra' }]), false, 'otra fuente: nada');
    T.refitForFonts([{ family: 'Noto Sans KR' }]); await sleep(30);
    assert(slide().blocks.find(y => y.id === b.id).fontSize < 60, 'más pequeña: ' + slide().blocks.find(y => y.id === b.id).fontSize);
  });

  await test('letras sin fuente al exportar: HTML, impresión, sin conexión (solo los trozos usados) y PowerPoint', async () => {
    reset(); const W = frame.contentWindow, M = R.model, d = M.emptyDeck();
    d.bodyFont = "'Montserrat', sans-serif"; d.slides[0].blocks[0].html = '한글 테스트';
    const html = R.io.buildHTML(d, { inApp: false });
    assert(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Sans\+KR:wght@400;700&display=swap" data-rv-script>/.test(html), 'su hoja de estilos');
    assert(!/Noto\+Serif|Noto\+Sans\+Thai|[?&]text=/.test(html), 'solo lo que usa, y el texto no va en la petición');
    assert(html.includes('scriptFontsRuntime(cfg, doc)') && html.includes('"Noto Sans KR"'), 'el guion que completa las pilas va dentro');
    const P = await W.eval("import('/src/io/export/print.js')");
    for (const p of [P.buildPrintHTML(d), P.buildHandoutHTML(d, 'notes')]) assert(/Noto\+Sans\+KR/.test(p) && p.includes('scriptFontsRuntime') && p.includes('document.fonts.ready'), 'imprimir');
    assert(!P.buildPrintHTML(M.emptyDeck()).includes('scriptFontsRuntime'), 'imprimir en latín: como antes');
    // La página exportada, abierta: el texto lleva la reserva.
    const f = D.createElement('iframe'); f.style.cssText = 'position:fixed;left:0;top:0;width:960px;height:540px;visibility:hidden'; D.body.appendChild(f);
    try {
      f.src = URL.createObjectURL(new Blob([html.replace('hash:true', 'hash:false')], { type: 'text/html' }));
      const found = () => { const doc = f.contentDocument; return doc && [...doc.querySelectorAll('.stage *')].find(e => /Noto Sans KR/.test(f.contentWindow.getComputedStyle(e).fontFamily) && /한/.test(e.textContent)); };
      assert(await waitFor(found, 15000), 'en la presentación exportada');
    } finally { f.remove(); }
    // Sin conexión: solo los trozos con esas letras (ni el latino de Noto), y los dos grosores en uno.
    const O = await W.eval("import('/src/io/formats/offline-libs.js')"), real = W.fetch;
    const face = (w, name, range) => `@font-face {\n  font-family: 'Noto Sans KR';\n  font-weight: ${w};\n  src: url(https://fonts.gstatic.com/s/prueba/${name}.woff2) format('woff2');\n  unicode-range: ${range};\n}\n`;
    const css = [400, 700].map(w => face(w, 'usado', 'U+d55c-d55c, U+ae00') + face(w, 'otro', 'U+ac00-ac10') + face(w, 'latino', 'U+0000-00FF')).join('');
    const asked = [];
    W.fetch = async u => { asked.push(String(u)); return new W.Response(/css2/.test(u) ? css : new Uint8Array([1, 2, 3])); };
    try {
      const r = await O.inlineLibs('<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:prueba" data-rv-script></head><body>abc 한글</body></html>');
      eq((r.html.match(/@font-face/g) || []).length, 1, 'una sola cara'); assert(/font-weight: 400 700/.test(r.html) && /data:font\/woff2;base64,AQID/.test(r.html), 'los dos grosores, dentro');
      eq(asked.filter(u => /gstatic/.test(u)).join(), 'https://fonts.gstatic.com/s/prueba/usado.woff2', 'no baja los demás trozos');
    } finally { W.fetch = real; }
    // PowerPoint: la fuente para asiático o complejo.
    const S = await W.eval("import('/src/features/design/scriptfonts.js')");
    const run = (t, face) => `<a:r><a:rPr lang="es"><a:latin typeface="${face}"/><a:ea typeface="${face}" charset="-122"/><a:cs typeface="${face}"/></a:rPr><a:t>${t}</a:t></a:r>`;
    const out = (t, face) => [...S.officeScriptFaces(run(t, face), { latinOnly: x => x !== 'Calibri' }).matchAll(/typeface="([^"]+)"/g)].map(m => m[1]).join('|');
    eq(out('한글', 'Montserrat'), 'Montserrat|Noto Sans KR|Montserrat', 'asiático');
    eq(out('ไทย', 'Lora'), 'Lora|Lora|Noto Serif Thai', 'complejo, con serifa');
    eq(out('שלום', 'Arial'), 'Arial|Arial|Arial', 'Arial ya tiene hebreo'); eq(out('한글', 'Calibri'), 'Calibri|Calibri|Calibri', 'una fuente de Office: como estaba');
    eq(out('latín', 'Montserrat'), 'Montserrat|Montserrat|Montserrat', 'latín: como estaba');
  });

  await test('letras sin fuente en las páginas del móvil (voto y mando): el texto que llega pide su fuente', async () => {
    const W = frame.contentWindow, S = await W.eval("import('/src/features/design/scriptfonts.js')");
    const box = D.createElement('iframe'); box.style.display = 'none'; D.body.appendChild(box);
    try {
      const doc = box.contentDocument; doc.body.innerHTML = '<div id="q" style="font-family:sans-serif">hola</div>';
      S.followScriptFonts(doc.getElementById('q'));
      eq(doc.querySelectorAll('link').length, 0, 'en latín no pide nada');
      doc.getElementById('q').textContent = 'ქართული';
      await waitFor(() => doc.querySelector('link[href*="Noto+Sans+Georgian"]') && /Georgian/.test(doc.getElementById('q').style.fontFamily), 3000);
      assert(/sans-serif, rv-fbi?, "Noto Sans Georgian"/.test(doc.getElementById('q').style.fontFamily), doc.getElementById('q').style.fontFamily);
    } finally { box.remove(); }
    for (const p of ['vote', 'remote']) assert((await (await fetch(`/src/apps/${p}/main.js`)).text()).includes('followScriptFonts('), p);
  });

  await test('deshacer con una caja de texto en edición no falla (el «blur» al quitar el elemento lo movía: replaceWith)', async () => {
    reset(); R.blocks.addText(); const b = last(); R.store.commit(() => { b.html = 'Uno'; }); R.render(); select(b); await sleep(30);
    const rich = richOf(b); rich.contentEditable = 'true'; rich.closest('.block').classList.add('editing'); rich.focus(); rich.innerHTML = 'Uno dos'; await sleep(10);
    R.store.commit(() => { b.html = 'Uno dos'; }); R.render(); await sleep(20);
    let err = ''; try { R.store.undo(); } catch (e) { err = String(e); }
    await sleep(40);
    eq(err, '', 'deshacer sin error');
    assert(slide().blocks.some(x => x.id === b.id) && D.querySelector(`.block[data-id="${b.id}"]`), 'la caja sigue en el lienzo');
  });
}
