// The milestones of an account — it made something, presented, exported or downloaded — and where it saved: said here by
// whatever does it (io and features can't know about the account), and told to the server by io/cloud/milestones.js
// (official edition and desktop, signed in, each one once). Without a listener — the open edition, no account — nothing.

let sink = null;
export const onMilestone = fn => { const was = sink; sink = fn; return () => { sink = was; }; };
// kind: 'made' | 'presented' | 'exported' | 'onedrive' | 'dropbox' (saved there)
export const milestone = kind => { try { sink?.(kind); } catch (e) { console.warn(e); } };
