/* ---------------------------------------------------------------------
   REPORT A BUG (v0.134.0, U14i): a form on every page that opens a pre-filled "new issue" page of the repository. The player sends it
   with their own GitHub login; no token or server is involved and nothing is sent from here. Display only: nothing touches the rules.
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
  if (on) $('bug-title').focus();
}
function bugSend() {   // the three fields below are inputs of the form
  const view = (document.querySelector('.app-view.active') || {}).id || '';
  const log = $('bug-log').checked && typeof G !== 'undefined' && G && G.history ? G.history.slice(-8).map(h => '- ' + String(h && h.text || h).replace(/<[^>]*>/g, '')).join('\n') : '';
  const url = bugURL($('bug-kind').value, $('bug-title').value, $('bug-text').value, $('bug-info').checked, view, $('bug-steps').value, log);
  window.open(url, '_blank', 'noopener'); bugOpen(false); /** @type {any} */ ($("bug-form")).reset();
}
/* ---------------------------------------------------------------------
   REPORT BUTTON (v0.226.0, task A): one tap in a match (log drawer) or on the result screen saves a report package (.json: replay record, last 30
   log lines, board, version/format/pay mode/device, optional note) and a board picture (.png drawn from the board data, no personal data), then
   opens a pre-filled GitHub "new issue" page (online). `node tools/replay_report.mjs <file>` replays the package in the headless engine.
   --------------------------------------------------------------------- */
function reportDevice() { return { w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1, touch: 'ontouchstart' in window, ua: String(navigator.userAgent || '').slice(0, 160) }; }
/** A plain picture of the board (both sides, last log lines) as a PNG data URL. */
function reportPicture(R) {
  const c = document.createElement('canvas'), W = 900, side = s => [`${s.name}: Life ${s.life} · Reserve ${s.res} · Trash cores ${s.tc} · Count ${s.count} · Deck ${s.deck}`,
    'Spirits: ' + (s.spirits.map(f => `${rvName(f.id)} Lv${f.lv} ${f.bp}BP ${f.c}c${f.x ? ' (exh)' : ''}`).join(' | ') || '-'), 'Nexus: ' + (s.nexus.map(f => rvName(f.id)).join(' | ') || '-')];
  const lines = [`Aeterna v${R.build} · ${R.format} · pay ${R.payMode} · turn ${R.turn} · ${R.step}${R.over ? ' · match over' : ''}`, ...side(R.board.p.opponent), '', ...side(R.board.p.player), '', 'Log:', ...R.log.slice(-12).map(l => l.replace(/<[^>]*>/g, ''))];
  c.width = W; c.height = 24 + lines.length * 22; const x = c.getContext('2d');
  x.fillStyle = '#10141c'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#e8ecf4'; x.font = '15px sans-serif';
  lines.forEach((l, i) => x.fillText(l.slice(0, 120), 12, 28 + i * 22));
  return c.toDataURL('image/png');
}
function downloadURL(name, url) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
/** Builds, saves and (online) opens the report. note: the player's optional words. Returns the package. */
function reportMake(note) {
  const R = reportPackage(note, reportDevice()); if (!R) return null;
  const id = `${R.port ? R.port.seed : 'x'}-t${R.turn}`;
  downloadText(`aeterna-report-${id}.json`, JSON.stringify(R));
  try { downloadURL(`aeterna-report-${id}.png`, reportPicture(R)); } catch (e) { /* canvas blocked: the .json still holds the whole state */ }
  if (navigator.onLine !== false) window.open(bugURL('bug', `Match report v${R.build} turn ${R.turn}`, (R.note || 'Describe what went wrong here.') + `\n\nAttach the two downloaded files aeterna-report-${id}.json and .png.`, true, 'match', '', R.log.slice(-8).join('\n')), '_blank', 'noopener');
  return R;
}
