/* ---------------------------------------------------------------------
   HOST PORT (v0.82.0, phase F2 = monorepo step M2; docs/ai/monorepo-plan.md "Design" 1)
   The engine talks to its host only through `io`: one engine, several hosts (browser UI, headless
   Node runner, later the server). Every record passed through the port is a plain, serializable object.
     io.view(ev)            the board or a screen changed; the host draws (web) or ignores it (headless)
     io.log(text)           one game log line was written (G.history keeps the text; hosts may react, e.g. sounds)
     io.decide(seat, d)     v0.83.0 (M3 part 1): every prompt of a seat as a decision record (kinds and answers:
                            packages/engine/src/state/05b-decide.js); resolves the answer; v0.84.0: board actions too (action -> intent records, packages/engine/src/state/05c-intent.js)
   View records (`type`):
     board                  redraw the playmat from G
     decks                  the format or the deck list changed (lobby + deck builder)
     screen  {id}           show an app screen ('view-playmat', 'view-deckbuilder', 'view-lobby')
     reset                  a new match starts: drop open prompts and field picks of the previous one
     matchEnd {winner}      the match is over (G.over, G.winner set; after the last board view)
     effect {side, id, text} v0.125.0 (U14d2): an effect of the card `id` (of seat `side`) starts resolving; display only (the Effect Active panel), hosts may ignore it
     core {side, kind, from, to}  v0.126.0 (U14d3): one core ('core' | 'soul') moved; from / to = a card uid or a zone ('reserve', 'void', 'trash'; v0.138.0 Core and Refresh Steps; nth = stagger index); sent just before the board is redrawn so a host can fly it; display only
     draw {side}            v0.138.0: the Draw Step of `side` is about to add a card (a host may fly one from the deck); display only
     burst {side, id}       v0.126.0 (U14d3): the set Burst of `side` is flipped to resolve; display only
     played {side, id}      2026-11-08: a card of `side` was played (summoned); display only (the centre preview queue), hosts may ignore it
     acted {seat, ok, why?} v0.84.0: the seat's intent (answer to an action decision) was applied (ok) or refused; why (C3) = a refusal code, REFUSALS in engine state/05f-refusal.js
     reveal {side, ids, src} 2026-11-08: cards an effect reveals (src = the effect's card name); display only
     strike {side, uid, foes, down, fall, life, last, guard} v0.285.0: a battle is decided and nothing has left yet (engine rules/08c-pictures.js); display only, followed by io.hold('anim')
     trigger {side, id, cost, need, hit, guard}  v0.285.0: the card an Ultimate Trigger sent to the Trash and what came of it; display only, followed by io.hold('anim')
     guard {side, uid}       v0.285.0: an effect did nothing to this card, it is unaffected; display only
   io.hold(kind)            2026-11-08: a promise the engine awaits after a display record ('reveal': until the player has seen it; 'start': the opening screen of a match), or null (no wait)
   --------------------------------------------------------------------- */
const VIEW_TYPES = ['board', 'decks', 'screen', 'reset', 'matchEnd', 'acted', 'effect', 'core', 'draw', 'burst', 'played', 'reveal', 'strike', 'guard', 'trigger'];      // reveal (2026-11-08): cards an effect reveals {side, ids, src}
/** @typedef {{ type: string, id?: string, winner?: string }} ViewRecord */
/** @typedef {{ name: string, view: (ev: ViewRecord) => void, log: (text: string) => void, decide: (p: any, d: any) => Promise<any>, hold?: (kind: string) => Promise<any> | null }} Host */
/** @type {Host} */
const HOST_NONE = { name: 'none', view: () => {}, log: () => {}, hold: () => null, decide: () => Promise.reject(new Error('io.decide: no host answers decisions (bind one with bindHost)')) };
const io = {
  host: HOST_NONE,
  view(ev) { this.host.view(ev); },
  log(text) { this.host.log(text); },
  decide(p, d) { return this.host.decide(p, d); },
  hold(kind) { return this.host.hold ? this.host.hold(kind) : null; }
};
/** Binds a host ({name, view, log, decide}); missing handlers fall back to the no-op host. Returns the previous host. */
function bindHost(h) {
  const prev = io.host;
  io.host = Object.assign({}, HOST_NONE, h || {});
  return prev;
}
