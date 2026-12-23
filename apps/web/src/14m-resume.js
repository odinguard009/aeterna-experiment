/* ---------------------------------------------------------------------
   v0.244 (unreleased, Aegis function U21): RESUME AN UNFINISHED MATCH. After every board action of a plain offline match against the CPU the match's port
   record is stored in this browser (one slot, overwritten each time, cleared when the match ends or you concede). The Home card "Last match" then offers
   "Resume": the engine replays the record from its seed (every answer of yours served from it, resumeMatch in 15b-replay.js) and you are asked the same
   question you had open. Not saved: the guided match, the Gauntlet, a Run, Tag Battles, replays, online rooms and watch mode (their extra state is not in the record).
   Honest limit: a record is only as good as the build that made it; a record from another version is refused and dropped.
   --------------------------------------------------------------------- */
const RESUME_KEY = 'aeterna.resume.v1';
function resumeSaveable() { return !!(G && !G.over && !G.watch && !G.practice && !SIM && G.prec && !TUT && !TAG && !(GAUNT && GAUNT.g === G) && !(RUNM && RUNM.g === G) && !(typeof ON !== 'undefined' && ON && ON.sock)); }
function resumeSave() {
  if (!resumeSaveable()) return false;
  const rec = portRecord(); if (!rec || rec.final) return false;
  try { localStorage.setItem(RESUME_KEY, JSON.stringify({ build: VERSION, t: Date.now(), turn: G.turnNo, meta: G.meta ? { fmt: G.meta.fmt, you: G.meta.you, cpu: G.meta.cpu } : null, rec })); return true; } catch (e) { return false; }
}
function resumeClear() { try { localStorage.removeItem(RESUME_KEY); } catch (e) { /* blocked */ } }
function resumeLoad() {
  try { const o = JSON.parse(localStorage.getItem(RESUME_KEY)); if (o && o.rec && o.build === VERSION) return o; if (o) resumeClear(); } catch (e) { /* damaged */ }
  return null;
}
async function resumeGo() {
  const o = resumeLoad(); if (!o) { uiInfo('Resume', 'There is no saved match for this version.'); return false; }
  if (G && !G.over) { uiInfo('Resume', 'Finish or leave the current match first.'); return false; }
  if (o.rec.format && o.rec.format !== FORMAT) setFormat(o.rec.format);
  const r = resumeMatch(o.rec, Object.assign({ fmt: o.rec.format }, o.meta || {}));
  if (!r.ok) { resumeClear(); uiInfo('Resume', esc(r.reason || 'This match cannot be resumed.')); return false; }
  switchView('view-playmat'); return true;
}
function resumeHomeHTML() {
  const o = resumeLoad(); if (!o) return '';
  return `<div style="flex:0 0 100%;display:flex;flex-direction:column;align-items:flex-start;gap:4px;margin-bottom:8px"><div class="row"><span class="tag">Unfinished</span><b>vs ${esc((o.meta && o.meta.cpu) || 'CPU')}</b></div><span class="sub" style="font-size:.84em">Turn ${o.turn} · ${new Date(o.t).toLocaleString()}</span><button class="btn sm" data-a="resume-go">▶ Resume</button></div>`;
}
