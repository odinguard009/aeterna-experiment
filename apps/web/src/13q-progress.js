/* ---------------------------------------------------------------------
   PROGRESS (v0.134.0, U15): rank, daily missions and achievements (the avatar: 13qa-avatar.js). Everything is derived from the saved match history on this
   device (no server, no rewards that touch the rules); Display only.
   --------------------------------------------------------------------- */
const RANKS = [{ n: 'Rookie', w: 0 }, { n: 'Apprentice', w: 3 }, { n: 'Adept', w: 10 }, { n: 'Veteran', w: 25 }, { n: 'Master', w: 50 }, { n: 'Legend', w: 100 }];   // by wins
const dayNo = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);   // local calendar day
const MISSIONS = [
  { id: 'play2', txt: 'Play 2 matches', goal: 2, val: t => t.length },
  { id: 'win1', txt: 'Win a match', goal: 1, val: t => t.filter(x => x.won).length },
  { id: 'win2', txt: 'Win 2 matches', goal: 2, val: t => t.filter(x => x.won).length },
  { id: 'std', txt: 'Play a Standard match', goal: 1, val: t => t.filter(x => x.fmt === 'standard').length },
  { id: 'fast', txt: 'Win a match in 8 turns or fewer', goal: 1, val: t => t.filter(x => x.won && x.turns <= 8).length },
  { id: 'eternal', txt: 'Play an Eternal match', goal: 1, val: t => t.filter(x => x.fmt === 'eternal').length },
];
/** @type {{n: string, f: (s: any) => boolean, c?: string}[]} */
const ACHIEVEMENTS = [
  { n: 'First win', f: s => s.won >= 1 }, { n: '10 wins', f: s => s.won >= 10 }, { n: '50 wins', f: s => s.won >= 50 }, { n: '25 matches', f: s => s.n >= 25 },
  { n: '3 wins in a row', f: s => s.best >= 3 }, { n: '5 wins in a row', f: s => s.best >= 5 }, { n: 'Played both formats', f: s => !!(s.byFmt.eternal && s.byFmt.standard) },
  { n: '100 wins', f: s => Math.max(s.won, s.life.won) >= 100 }, { n: '200 wins', f: s => Math.max(s.won, s.life.won) >= 200 }, { n: 'Won in 6 turns', f: s => s.fast >= 1 },
  { n: '10 wins with one colour', f: s => Object.values(s.life.col).some(n => n >= 10) }, { n: 'Won with all six colours', f: s => STAT_COLORS.every(c => s.life.col[c] >= 1) },
  { n: 'Tag Battle won', f: s => s.life.tag >= 1 }, { n: 'Guided match done', f: s => !!s.life.flags.guided }, { n: 'Perfect quiz round', f: s => !!s.life.flags.quiz },
  { n: '10 cores on one Spirit', f: s => !!s.life.flags.cores10 }, ...['red', 'purple', 'green', 'white', 'yellow', 'blue'].map(c => ({ n: `First ${c} win`, c, f: s => s.life.col[c] >= 1 })),
];
function rankOf(wins) {
  let i = 0; RANKS.forEach((r, k) => { if (wins >= r.w) i = k; });
  const next = RANKS[i + 1];
  return { i, name: RANKS[i].n, next: next ? next.n : '', left: next ? next.w - wins : 0, pct: next ? Math.round((wins - RANKS[i].w) * 100 / (next.w - RANKS[i].w)) : 100 };
}
function dailyMissions(h = HISTORY, d = new Date()) {
  const day = dayNo(d), today = h.filter(x => dayNo(new Date(x.t)) === day);
  return [0, 1, 2].map(k => { const m = MISSIONS[(day + k) % MISSIONS.length], v = Math.min(m.goal, m.val(today)); return { id: m.id, txt: m.txt, goal: m.goal, v, done: v >= m.goal }; });
}
/** The last n finished matches as tidy rows (owner review 2026-12-25: the table was wider than the phone). */
function matchRowsHTML(n) {
  const rows = HISTORY.slice(-n).map((h, i, a) => ({ h, k: HISTORY.length - a.length + i })).reverse().map(({ h, k }) => `<li><span class="tag ${h.won ? '' : 'cpu'}">${h.won ? 'Win' : 'Loss'}</span><span class="mh-d"><b>${esc(h.you || '?')}</b><span>${h.turns ? `${h.turns} turn${h.turns === 1 ? '' : 's'} · ` : ''}vs ${esc(h.cpu || '?')}</span></span>${h.port ? `<button class="btn sm" data-a="rv-watch" data-v="${k}">Replay</button>` : '<span></span>'}</li>`).join('');
  return rows ? `<ul class="mh">${rows}</ul>` : '';
}
function historyDialog() {
  const rows = matchRowsHTML(8);
  return modal({ uiOnly: true, title: 'Match history', html: rows || '<div class="empty-note">No finished matches yet.</div>', buttons: [{ label: 'All matches', cls: 'primary', value: 'all' }, { label: 'Close', cls: 'cancel', value: null }] }).then(v => { if (v === 'all') navHistory(); });
}
/* your name (owner 2026-12-28): a tap on it turns it into a field; Enter or leaving the field saves, Escape keeps the old one. On this device only (settings), shown here and on the opening screen of a match */
const pfClean = v => String(v || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24), pfName = () => pfClean(SETTINGS.name) || 'Player';
const pfNameHTML = () => `<h2 class="hd pf-h2"><button type="button" class="pf-name" id="pf-name" data-a="pf-name" aria-label="Your name: ${esc(pfName())}. Change it"><span translate="no">${esc(pfName())}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg></button></h2>`;
function pfNameEdit() {
  const b = $('pf-name'); if (!b) return; const i = document.createElement('input'); i.id = 'pf-namein'; i.className = 'in'; i.maxLength = 24; i.value = pfClean(SETTINGS.name); i.placeholder = 'Player'; i.setAttribute('aria-label', 'Your name'); i.autocomplete = 'off'; i.spellcheck = false; b.replaceWith(i); i.focus(); i.select();
  let done = false; const end = keep => { if (done) return; done = true; if (keep) { const n = pfClean(i.value); if (n) SETTINGS.name = n; else delete SETTINGS.name; saveSettings(); avatarSync(); } const h = i.closest('h2'); if (h) h.outerHTML = pfNameHTML(); };
  i.addEventListener('blur', () => end(true)); i.addEventListener('keydown', e => { if (e.isComposing) return; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(e.key === 'Enter'); const n = $('pf-name'); if (n) n.focus(); } });
}
// v0.137.0 (mockup parity): the Profile page (header card with rank, KPIs, win-rate chart, achievements, recent matches, missions)
function renderProfilePage() {
  const el = $('pf-page'); if (!el) return;
  const s = profileStats(), r = rankOf(s.won), ms = dailyMissions();
  const last = HISTORY.slice(-20);
  let w = 0; const pts = last.map((x, i) => { if (x.won) w++; return [last.length > 1 ? Math.round(i * 400 / (last.length - 1)) : 0, Math.round(110 - 100 * w / (i + 1))]; });
  const line = pts.map(p => p.join(',')).join(' ');
  const fav = (() => { const c = {}; HISTORY.forEach(x => { if (x.you) c[x.you] = (c[x.you] || 0) + 1; }); const k = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; return k || '-'; })();
  const kpi = [['Matches', s.n], ['Win rate', s.rate + '%'], ['Best streak', s.best], ['Favourite deck', fav]];
  const rows = matchRowsHTML(8);
  el.innerHTML = `<div class="card hdcard"><button class="av-btn" data-a="pf-avatars" aria-label="Change avatar">${avatarHTML(76)}</button><div class="grow"><span class="eyebrow">Profile · offline</span>${pfNameHTML()}<span class="sub">Rank ${esc(r.name)} · ${r.next ? r.left + ' more win' + (r.left === 1 ? '' : 's') + ' to ' + esc(r.next) : 'top rank reached'}</span><div class="bar" style="margin-top:8px;max-width:340px"><i style="width:${r.pct}%"></i></div><span class="mut" style="font-size:.74em">${s.won} wins</span></div><button class="btn" data-a="pf-avatars">Change avatar</button><button class="btn pri" data-a="online">Sign in · online</button></div>
  <div class="kpi">${kpi.map(k => { const deck = k[0] === 'Favourite deck' && fav !== '-', t = deck ? 'button' : 'div', full = esc(String(k[1])); return `<${t} class="card${deck ? ' kp-deck' : ''}"${deck ? ` data-a="go-decks" title="${full}" aria-label="Favourite deck: ${full}. Open My Decks"` : ''}><span class="mut" style="font-size:.7em;letter-spacing:.14em;text-transform:uppercase;font-weight:800">${k[0]}</span><b ${String(k[1]).length > 6 ? 'style="font-size:1.1em;line-height:1.6"' : ''}>${full}</b></${t}>`; }).join('')}</div>
  <div class="steps3" style="grid-template-columns:1.4fr 1fr"><div class="card" style="padding:14px 16px"><div class="sec" style="margin:0 0 8px">Win rate · last 20 matches</div>${pts.length > 1 ? `<svg viewBox="0 0 400 120" style="width:100%;height:auto" role="img" aria-label="Win rate chart"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--you)" stop-opacity=".5"/><stop offset="1" stop-color="var(--you)" stop-opacity="0"/></linearGradient></defs><path d="M${pts.map(p => p.join(' ')).join(' L')} L400 120 L0 120Z" fill="url(#wg)"/><polyline points="${line}" fill="none" stroke="var(--you)" stroke-width="2.5" stroke-linejoin="round"/><line x1="0" y1="60" x2="400" y2="60" stroke="var(--line2)" stroke-dasharray="4 4"/></svg>` : '<span class="mut">Play two matches to draw the chart.</span>'}</div>
   <div class="card" style="padding:14px 16px"><div class="sec" style="margin:0 0 8px">Achievements</div><div class="row" style="gap:10px;flex-wrap:wrap">${ACHIEVEMENTS.map(a => { const n = a.n, ok = badgeOn(a, s); return `<div style="width:70px;text-align:center;opacity:${ok ? 1 : .35}"><span class="av" style="width:44px;height:44px;margin:0 auto;${ok ? (a.c ? `color:var(--color-${a.c})` : '') : 'filter:grayscale(1)'}">${ok ? '★' : '🔒'}</span><span style="font-size:.7em">${esc(n)}</span></div>`; }).join('')}</div></div></div>
  <div class="card" style="padding:12px 16px"><div class="sec" style="margin:0 0 6px">Today's missions</div>${ms.map(m => `<div class="mission"><span class="grow">${esc(m.txt)}</span><b>${m.v}/${m.goal}</b></div>`).join('')}</div>
  <div class="card" style="padding:12px 16px"><div class="sec" style="margin:0 0 6px">Recent matches</div>${rows || '<span class="mut">No finished matches yet.</span>'}</div>`;
}
