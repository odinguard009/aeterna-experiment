/* ---------------------------------------------------------------------
   REPORT A BUG (v0.134.0, U14i): a form on every page that opens a pre-filled "new issue" page of the repository. The player sends it
   with their own GitHub login, or (v0.269) saves / shares a Report file, which needs no login; no token or server is involved. Display only: nothing touches the rules.
   --------------------------------------------------------------------- */
const BUG_REPO = 'https://github.com/odinguard009/aeterna-experiment/issues/new';
const BUG_LABEL = { bug: 'bug', display: 'bug', card: 'card data', idea: 'idea' };
function bugURL(kind, title, text, withInfo, view, steps, log) {
  const info = withInfo ? `

---
Version: v${VERSION}
Page: ${view || '?'}
Screen: ${innerWidth}x${innerHeight}` : '';
  const q = new URLSearchParams({ title: String(title).trim().slice(0, 100), body: (String(text).trim().slice(0, 1500) + (steps && String(steps).trim() ? '\n\nSteps to reproduce:\n' + String(steps).trim().slice(0, 800) : '') + (log ? '\n\nRecent match log:\n' + String(log).slice(0, 700) : '') + info).slice(0, 4000), labels: BUG_LABEL[kind] || 'bug' });
  return BUG_REPO + '?' + q.toString();
}
function bugOpen(on) {
  const o = $('bug-overlay'); if (!o) return;
  o.hidden = !on;
  if (on) { $('bug-done').textContent = ''; $('bug-title').focus(); }
}
/** The words of the form as one note for the Report file. */
function bugNote() { return ['bug-kind', 'bug-title', 'bug-text', 'bug-steps'].map(id => $(id).value.trim()).filter(Boolean).join('\n'); }
/** Saves the Report file, or on a phone opens the share sheet. The file is .txt because browsers refuse to share .json; the content is the JSON package. */
async function bugFile() {
  const R = onlineReport(bugNote(), reportDevice()) || reportPackage(bugNote(), reportDevice()) || { v: 1, kind: 'aeterna-report', build: VERSION, format: FORMAT, device: reportDevice(), note: bugNote() };
  const name = `aeterna-report-${reportId(R)}.txt`, txt = JSON.stringify(R), f = new File([txt], name, { type: 'text/plain' }), nav = /** @type {any} */ (navigator);
  let how = 'saved to your downloads';
  try {
    if (!('ontouchstart' in window) || !nav.canShare || !nav.canShare({ files: [f] })) throw new Error('no share sheet');
    await nav.share({ files: [f], title: 'Aeterna report' }); how = 'shared';
  } catch (e) {
    if (e && /** @type {any} */ (e).name === 'AbortError') return;      // the player closed the share sheet
    downloadText(name, txt);
  }
  $('bug-done').textContent = `Report file ${how}: ${name}`;
}
function bugSend() {   // the three fields below are inputs of the form
  const view = (document.querySelector('.app-view.active') || {}).id || '';
  const hist = ON.frame ? ON.frame.log : G && G.history, log = $('bug-log').checked && hist ? hist.slice(-8).map(h => '- ' + String(h && h.text || h).replace(/<[^>]*>/g, '')).join('\n') : '';
  const url = bugURL($('bug-kind').value, $('bug-title').value, $('bug-text').value, $('bug-info').checked, view, $('bug-steps').value, log);
  window.open(url, '_blank', 'noopener'); bugOpen(false); /** @type {any} */ ($("bug-form")).reset();
}
/* ---------------------------------------------------------------------
   REPORT BUTTON (v0.226.0, task A; v0.269 one form): in a match (log drawer) or on the result screen it opens the form above. The Report file holds the
   replay record, last 30 log lines, board, version / format / pay mode / device and the note. `node tools/replay_report.mjs <file>` replays it headless.
   --------------------------------------------------------------------- */
function reportDevice() { return { w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1, touch: 'ontouchstart' in window, boot: BOOT_MS, ua: String(navigator.userAgent || '').slice(0, 160) }; }
const reportId = R => R.port ? `${R.port.seed}-t${R.turn}` : 'app';
/** The Report button of a match: the form opens with the match named; the Report file holds the whole match. */
function reportOpen() {
  if (!G && !ON.frame) return;
  toggleLog(false);      // the log drawer lies above the form
  bugOpen(true); $('bug-log').checked = true;
  if (!$('bug-title').value) $('bug-title').value = `Match report v${VERSION} turn ${ON.frame ? ON.frame.t : G.turnNo}`;
}
