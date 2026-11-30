// The account client (src/io/cloud/account.js) against a simulated server: what the AI
// spends shows on the credits button at once, and the server's figure follows.
// Run by tests/run.sh when Node.js is available.
globalThis.document = { querySelector: s => (s.includes('revela-edition') ? { content: 'cloud' } : null) };
globalThis.location = { origin: 'https://revelaslides.com' };
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
let bal = 100, meCalls = 0, use = {}; const told = [];
globalThis.fetch = async (url, init) => {
  const p = String(url).split('/api/')[1];
  if (p === 'me') { meCalls++; return Response.json({ email: 'ana@example.com', credits: bal, ...use }); }
  if (p === 'milestone' || p === 'saved/seen') { told.push(p + ' ' + init.body); return Response.json({ ok: true }); }
  if (p === 'ai/chat') { bal -= 3; return Response.json({ choices: [], charged: 3 }); }
  if (p === 'ai/image') return Response.json({ error: 'no credits', credits: bal }, { status: 402 });
  if (p === '3d/jobs/x') return Response.json({ status: 'running', charged: 10 });
  return Response.json({}, { status: 404 });
};
const A = await import('../src/io/cloud/account.js');
const seen = []; A.onAccount(m => seen.push(m?.credits));
await A.refreshAccount();
await A.cloudAi.chat({}); await A.cloudAi.chat({});
ok(A.account().credits === 94 && seen.join() === '100,97,94', 'créditos: cada llamada a la IA se descuenta al momento');
await A.api('3d/jobs/x'); await A.api('3d/jobs/x');
ok(A.account().credits === 94, 'créditos: el total de un trabajo 3D no se descuenta en cada consulta');
bal = 80; await new Promise(r => setTimeout(r, 1700));
ok(A.account().credits === 80 && meCalls === 2, 'créditos: después, una sola consulta al servidor con la cifra real');
await A.cloudAi.image({}).catch(() => {}); bal = 0; await new Promise(r => setTimeout(r, 1700));
ok(A.account().credits === 0, 'créditos: sin créditos (402), se vuelve a preguntar');
// The milestones (io/cloud/milestones.js): each said once, only what /api/me says is missing.
const M = await import('../src/io/cloud/milestones.js'), { milestone } = await import('../src/core/milestones.js');
const S = await import('../src/core/store.js');
M.mountMilestones();
milestone('exported'); ok(!told.length, 'hitos: sin nada de /me (servidor antiguo, objeción), no se dice nada');
use = { marks: ['presented'], saved: [] }; await A.refreshAccount();
milestone('presented'); milestone('exported'); milestone('exported'); milestone('onedrive'); milestone('onedrive');
await new Promise(r => setTimeout(r, 20)); milestone('exported');
ok(told.join('|') === 'milestone {"k":"exported"}|saved/seen {"where":"onedrive"}', 'hitos: cada uno una sola vez, y no los ya anotados: ' + told.join('|'));
told.length = 0;
const { newDeck } = await import('../src/core/model.js');
S.replaceDeck({ ...newDeck(), name: 'Otra', slides: [{ id: 's1', blocks: [{ id: 'b', type: 'text', html: 'Hola' }] }] });
ok(!told.length, 'hitos: abrir otra presentación no es crear');
S.commit(() => { S.state.deck.slides[0].blocks[0].html = 'Hola a todos'; });
S.commit(() => { S.state.deck.slides[0].blocks[0].html = 'Adiós'; });
ok(told.join() === 'milestone {"k":"made"}', 'hitos: la primera edición de verdad, una vez: ' + told.join());
// A new day with the app left open: asked again, once.
{ const before = meCalls, real = Date;
  ok(A.newDayCheck() === null && meCalls === before, 'día nuevo: el mismo día no se vuelve a preguntar');
  globalThis.Date = class extends real { constructor(...x) { super(...(x.length ? x : [real.now() + 864e5])); } };
  const a = A.newDayCheck(), b = A.newDayCheck(); await a; globalThis.Date = real;
  ok(a && b === null && meCalls === before + 1, 'día nuevo: se pregunta una vez al usarla otro día'); }
console.log(fails ? `CLIENT FAIL ${n - fails}/${n}` : `CLIENT OK ${n}/${n}`);
process.exit(fails ? 1 : 0);
