/* ---------------------------------------------------------------------
   v0.244 (unreleased, Aegis function U22, local part): BACK UP AND RESTORE MY DATA. Settings > Back up: "Save backup" downloads one JSON file with this
   browser's Aeterna data (settings, decks and slots, history, kept replays, stats, learn / quiz / gauntlet progress, theme, avatar); "Restore" reads such
   a file and writes it back, then reloads the page. Not in the file: the imported card pack and card images (large; import them again), login tokens, and
   the unfinished-match slot. Keys outside the allow-list are ignored on restore, values must be strings, the whole file is capped at 4 MB. No server involved.
   --------------------------------------------------------------------- */
const BACKUP_SKIP = /^(bse\.cards\.v4|aeterna\.resume\.v1)$|token|session|login|auth|secret|password/i;
const BACKUP_KEY = /^(bse|aeterna)\.[A-Za-z0-9_.-]{1,60}$/;
const BACKUP_MAX = 4e6;
/** @param {Storage|{length:number,key(i:number):string|null,getItem(k:string):string|null}} [st] */
function backupBuild(st) {
  st = st || localStorage; const data = {};
  for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k && BACKUP_KEY.test(k) && !BACKUP_SKIP.test(k)) { const v = st.getItem(k); if (typeof v === 'string') data[k] = v; } }
  return { kind: 'aeterna-backup', v: 1, build: VERSION, t: Date.now(), data };
}
/** Writes a backup object into storage. Returns { ok, n, skipped, reason? }. */
function backupApply(o, st) {
  st = st || localStorage;
  if (!o || o.kind !== 'aeterna-backup' || o.v !== 1 || !o.data || typeof o.data !== 'object') return { ok: false, n: 0, skipped: 0, reason: 'This is not an Aeterna backup file.' };
  const keys = Object.keys(o.data); let size = 0; for (const k of keys) size += k.length + String(o.data[k]).length;
  if (size > BACKUP_MAX) return { ok: false, n: 0, skipped: 0, reason: 'This backup is larger than 4 MB.' };
  let n = 0, skipped = 0;
  for (const k of keys) {
    const v = o.data[k];
    if (!BACKUP_KEY.test(k) || BACKUP_SKIP.test(k) || typeof v !== 'string') { skipped++; continue; }
    try { st.setItem(k, v); n++; } catch (e) { skipped++; }
  }
  return { ok: n > 0, n, skipped, reason: n > 0 ? undefined : 'Nothing could be restored.' };
}
function backupSave() { const o = backupBuild(); downloadText(`aeterna-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(o)); return Object.keys(o.data).length; }
async function backupRestoreFile(file) {
  let o = null;
  try { o = JSON.parse(await readFileText(file)); } catch (e) { await uiInfo('Restore', 'Could not read that file.'); return false; }
  const r = backupApply(o);
  if (!r.ok) { await uiInfo('Restore', esc(r.reason || 'Nothing was restored.')); return false; }
  await uiInfo('Restore', `${r.n} item${r.n === 1 ? '' : 's'} restored${r.skipped ? `, ${r.skipped} skipped` : ''}. The page reloads now.`);
  location.reload(); return true;
}
document.addEventListener('change', e => { const t = /** @type {HTMLInputElement} */ (e.target); if (t && t.id === 'in-backup' && t.files && t.files[0]) { const f = t.files[0]; t.value = ''; backupRestoreFile(f); } });
