/* ---------------------------------------------------------------------
   v0.244 (unreleased, Aegis function U12): MATCH HISTORY TOOLS. Per-deck results (matches, wins, win rate, average turns) and an export of the whole
   history as CSV. Pure functions on the HISTORY list (`{t, fmt, you, cpu, won, turns}`; the last 100 matches), so a test can call them without a match.
   Display + download only; nothing here touches the rules or the stored history.
   --------------------------------------------------------------------- */
/** @param {{you?:string, won?:boolean, turns?:number}[]} hist @returns {{deck:string, n:number, won:number, rate:number, turns:number}[]} most played first */
function histDeckStats(hist) {
  const by = new Map();
  for (const h of hist || []) {
    const k = String(h.you || '?'), r = by.get(k) || { deck: k, n: 0, won: 0, t: 0 };
    r.n++; if (h.won) r.won++; r.t += Number(h.turns) || 0; by.set(k, r);
  }
  return [...by.values()].sort((a, b) => b.n - a.n || a.deck.localeCompare(b.deck)).map(r => ({ deck: r.deck, n: r.n, won: r.won, rate: Math.round(100 * r.won / r.n), turns: Math.round(r.t / r.n * 10) / 10 }));
}
/** CSV text of the history, oldest first; a cell starting with = + - @ gets a leading apostrophe (spreadsheet formula guard). */
function histCSV(hist) {
  const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const rows = [['date', 'format', 'your deck', 'opponent deck', 'result', 'turns']];
  for (const h of hist || []) rows.push([new Date(h.t).toISOString(), h.fmt, h.you, h.cpu, h.won ? 'win' : 'loss', h.turns]);
  return rows.map(r => r.map(cell).join(',')).join('\n') + '\n';
}
function histDeckStatsHTML() {
  const rows = histDeckStats(HISTORY); if (rows.length < 1) return '';
  return `<table class="hist-table hist-decks"><tr><th>Your deck</th><th>Matches</th><th>Wins</th><th>Win rate</th><th>Avg turns</th></tr>${rows.slice(0, 12).map(r => `<tr><td>${esc(r.deck)}</td><td>${r.n}</td><td>${r.won}</td><td>${r.rate}%</td><td>${r.turns}</td></tr>`).join('')}</table>`
    + `<div class="hist-tools"><button class="ae-ghost rv-btn" data-a="hist-export" title="Save the whole match history as a CSV file">EXPORT CSV</button></div>`;
}
function histExport() { downloadText(`aeterna-history-${new Date().toISOString().slice(0, 10)}.csv`, histCSV(HISTORY)); }
