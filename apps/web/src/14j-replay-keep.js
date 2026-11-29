/* ---------------------------------------------------------------------
   v0.244 (unreleased, Aegis function U13): REPLAY LIBRARY. The match history keeps the port record of only the last 3 matches; KEEP (Settings > History)
   copies one match's record into a small list of kept replays (at most 30, oldest dropped, stored in this browser under its own key), each with WATCH,
   SAVE, NOTE (a line of your own, at most 200 characters) and REMOVE. A port record is a few KB, so 30 fit easily; a full storage is reported, never silent. Display + storage only: the record is the
   one the viewer already plays (13f-replay.js).
   --------------------------------------------------------------------- */
const KEEP_KEY = 'aeterna.replays.v1', KEEP_MAX = 30;
/** @returns {{t:number, you:string, cpu:string, won:boolean, turns:number, port:any, note?:string}[]} newest last */
function replayKeepLoad() {
  try { const a = JSON.parse(localStorage.getItem(KEEP_KEY)); if (Array.isArray(a)) return a.filter(x => x && x.port && x.port.seed != null); } catch (e) { /* blocked or damaged: empty list */ }
  return [];
}
function replayKeepStore(list) { try { localStorage.setItem(KEEP_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
/** Adds history entry k (it must still hold its port record). Returns 'added' | 'have' | 'none' | 'full'. */
function replayKeepAdd(k) {
  const h = HISTORY[k]; if (!h || !h.port) return 'none';
  const list = replayKeepLoad();
  if (list.some(x => x.t === h.t && x.port.seed === h.port.seed)) return 'have';
  list.push({ t: h.t, you: h.you, cpu: h.cpu, won: !!h.won, turns: h.turns, port: h.port });
  while (list.length > KEEP_MAX) list.shift();
  return replayKeepStore(list) ? 'added' : 'full';
}
/** Sets the note (at most 200 characters, trimmed; empty clears it) of kept replay i. Returns true when stored. */
function replayKeepSetNote(i, text) {
  const list = replayKeepLoad(); if (!(i >= 0 && i < list.length)) return false;
  const t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 200);
  if (t) list[i].note = t; else delete list[i].note;
  return replayKeepStore(list);
}
function replayKeepRemove(i) { const list = replayKeepLoad(); if (i >= 0 && i < list.length) { list.splice(i, 1); replayKeepStore(list); } }
function replayKeepHTML() {
  const list = replayKeepLoad(); if (!list.length) return '';
  const items = list.map((x, i) => `<div class="rv-item"><span>${new Date(x.t).toLocaleDateString()} · ${x.won ? 'Win' : 'Loss'} · ${esc(x.you)} vs ${esc(x.cpu)} · ${x.turns} turns${x.note ? `<br><i class="rv-note">${esc(x.note)}</i>` : ''}</span><button class="ae-ghost rv-btn" data-a="rvk-note" data-v="${i}">NOTE</button><button class="ae-ghost rv-btn" data-a="rvk-watch" data-v="${i}">WATCH</button><button class="ae-ghost rv-btn" data-a="rvk-save" data-v="${i}">SAVE</button><button class="ae-ghost rv-btn" data-a="rvk-del" data-v="${i}" aria-label="Remove this kept replay">REMOVE</button></div>`).reverse().join('');
  return `<div class="rv-list rv-kept"><div class="rv-kh">Kept replays (${list.length}/${KEEP_MAX})</div>${items}</div>`;
}
async function replayKeepAct(a, v) {
  const i = Number(v), list = replayKeepLoad();
  if (a === 'rv-keep') { const r = replayKeepAdd(i); if (r === 'full') uiInfo('Replay', 'The browser storage is full: this replay was not kept.'); else if (r === 'none') uiInfo('Replay', 'This match no longer has its record (only the last 3 matches do).'); }
  else if (a === 'rvk-watch' && list[i]) { replayFromRecord(list[i].port); return; }
  else if (a === 'rvk-save' && list[i]) { downloadText(`aeterna-match-${new Date(list[i].t).toISOString().slice(0, 10)}-${list[i].port.seed}.json`, JSON.stringify(list[i].port)); return; }
  else if (a === 'rvk-note' && list[i]) {
    const ok = await modal({ uiOnly: true, title: 'Note for this replay', html: `<input id="rvk-note-in" class="dk-in" maxlength="200" autocomplete="off" aria-label="Note" value="${esc(list[i].note || '')}">`, buttons: [{ label: 'Save', cls: 'primary', value: 1 }, { label: 'Cancel', cls: 'cancel', value: null }] });
    if (ok) replayKeepSetNote(i, ($('rvk-note-in') || /** @type {any} */ ({})).value || '');
  }
  else if (a === 'rvk-del') replayKeepRemove(i);
  const el = $('set-hist'); if (el) el.innerHTML = histHTML();
}
