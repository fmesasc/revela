// Telling Revela's server, signed in, the first time an account does each thing (server/cloudflare/api.js /milestone and
// /saved/seen; privacy.html #uso): only that it happened, never what is in a presentation or how it is called. /api/me
// says which are noted already (marks, saved; null or missing: nothing is to be said), so nothing is said twice.

import { account, api } from './account.js';
import { onMilestone, milestone } from '../../core/milestones.js';
import { onEdit } from '../../core/store.js';
import { isBlankDeck } from '../../core/model.js';

const SAVED = ['onedrive', 'dropbox'];
// (Asked once per page, whether it works or not: a refusal isn't retried at every edit.)
const asked = new Set();
export function tell(kind, { me = account(), send = api } = {}) {
  const saved = SAVED.includes(kind), noted = me?.[saved ? 'saved' : 'marks'];
  if (!me || me.impersonation || !Array.isArray(noted) || noted.includes(kind)) return null;
  const id = me.email + '|' + kind; if (asked.has(id)) return null; asked.add(id);
  return send(saved ? 'saved/seen' : 'milestone', saved ? { where: kind } : { k: kind }).then(() => { noted.push(kind); }).catch(() => {});
}
// «Made something»: an edit of the person's own (not another presentation taking this one's place, not what arrives from
// others, not a change made before they touched anything) that leaves a presentation with something in it.
export const touched = () => globalThis.navigator?.userActivation?.hasBeenActive ?? true;
export const watchMade = (active = touched) => onEdit((before, after, o) => { if (!o?.replace && active() && !isBlankDeck(after)) milestone('made'); });
export function mountMilestones() { onMilestone(tell); return watchMade(); }
