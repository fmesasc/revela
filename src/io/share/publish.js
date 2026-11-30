// Share the current presentation: seal it (see seal.js) and put it where the
// user chose. Returns what to hand out: the link (with its key after "#" unless
// it is password-protected) and the code to embed it in an iframe.

import { state } from '../../core/store.js';
import { buildHTML, offlineHTML, htmlParts, partsBlob } from '../formats/html.js';
import { download, slug } from '../files.js';
import { seal, openerPageHTML } from './seal.js';
import { addShare, viewLink, iframeCode } from './shares.js';
import { driveShareSealed, gdriveConfig } from '../cloud/gdrive.js';
import { serverShare, serverSealedURL } from '../cloud/shareserver.js';
import { t, currentLang } from '../../i18n/index.js';
import { portable } from '../../core/mediastore.js';
import { milestone } from '../../core/milestones.js';

const OPENER_TEXTS = () => ({ locked: t('Presentación protegida'), ask: t('Escribe la contraseña para verla.'), open: t('Abrir'),
  wrong: t('Contraseña incorrecta.'), nokey: t('Falta la clave del enlace: cópialo entero, con lo que va detrás de «#».'),
  loading: t('Abriendo…'), failed: t('No se pudo abrir la presentación: puede que ya no se comparta.'),
  signin: t('Esta presentación es solo para cuentas de {d}. Inicia sesión con Google para verla.') });

// where: 'file' | 'drive' | 'server'. password: null → secret link.
export async function publish({ where = 'file', password = null, days = 0, domain = '', deck = state.deck } = {}) {
  deck = await portable(deck);                             // (its files by address, as data: core/mediastore.js)
  const name = deck.name || t('Presentación');
  // A file without a password: the presentation itself, which opens anywhere (also offline). (Sealed with a
  // key in its address, it wouldn't open from where it is uploaded — Moodle, a school site — without it.)
  if (where === 'file' && !password) {
    const p = htmlParts(deck), { html } = await offlineHTML(p.html), file = `${slug(name)}.html`;
    download(partsBlob(html, p.files), file); milestone('exported');
    return { where, file, key: null, suffix: '' };
  }
  const { env, key } = await seal(buildHTML(deck), { password });
  if (where === 'file') {
    // A single page that opens itself: upload it anywhere (a school site, Moodle…).
    const page = openerPageHTML({ env, lang: currentLang(), texts: OPENER_TEXTS() });
    const file = `${slug(name)}-${t('protegida')}.html`;
    download(new Blob([page], { type: 'text/html' }), file); milestone('exported');
    return { where, file, key, suffix: key ? `#k=${key}` : '' };
  }
  if (where === 'drive') {
    const { id, apiKey } = await driveShareSealed(env, `revela-${t('compartida')}-${slug(name)}.json`);
    const link = viewLink({ d: id, a: apiKey }, key);
    addShare({ where, id, name, link, password: !!password });
    return { where, id, link, iframe: iframeCode(link) };
  }
  if (domain && !gdriveConfig().clientId) throw new Error(t('Para limitar a un dominio hace falta el ID de cliente de Google (Archivo ▸ Google Drive ▸ Configurar).'));
  const { id, token } = await serverShare(env, { days, domain, clientId: domain ? gdriveConfig().clientId : '' });
  const link = viewLink({ u: serverSealedURL(id) }, key);
  addShare({ where, id, name, link, token, url: serverSealedURL(id), password: !!password, ...(domain && { domain }), ...(days && { expires: Date.now() + days * 864e5 }) });
  return { where, id, link, iframe: iframeCode(link) };
}
