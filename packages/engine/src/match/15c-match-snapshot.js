/* ---------------------------------------------------------------------
   MATCH SNAPSHOT (2026-12-21, CPU plan P2): a faithful copy of the live match state, and an in-place restore of it.
   What is saved: G (plain objects and arrays only; shared references are kept as shared), the random stream (RNG_STATE)
   and the uid counter (UID). Nothing else is part of a match: the port record and the log hash live in G.
   Encoding: every object or array gets a node id in first-visit order; a repeated object is a {$r: id} reference, a
   container is {$o: id} with its contents in nodes[id]. undefined, NaN and Infinity have their own tags. Functions,
   Maps, Sets and other classes are refused (throw), so a state that gains one cannot be copied silently.
   Restore is IN PLACE: each live object at the same place is refilled instead of replaced, so an async flow that still holds
   a reference to it keeps a valid one. Shared references are rebuilt as shared.
   --------------------------------------------------------------------- */
function matchSnapshot() {
  if (!G) return null;
  const nodes = [], ids = new Map(), refs = [];
  const enc = v => {
    if (v === undefined) return { $u: 1 };
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : { $n: String(v) };
    if (typeof v !== 'object') throw new Error('matchSnapshot: unsupported value of type ' + typeof v);
    if (ids.has(v)) return { $r: ids.get(v) };
    const proto = Object.getPrototypeOf(v);
    if (!Array.isArray(v) && proto !== Object.prototype && proto !== null) throw new Error('matchSnapshot: class instance ' + (v.constructor && v.constructor.name));
    const id = nodes.length; ids.set(v, id); nodes.push(null); refs[id] = v;
    nodes[id] = Array.isArray(v) ? v.map(enc) : Object.fromEntries(Object.keys(v).map(k => [k, enc(v[k])]));
    return { $o: id };
  };
  const root = enc(G);
  const snap = { v: 1, root, nodes, rng: RNG_STATE, uid: UID };
  // the live object of each node: a restore refills THIS object, so a card moved between zones keeps its identity (cause: P2 restored by position)
  Object.defineProperty(snap, 'refs', { value: refs, enumerable: false });
  return snap;
}

/** Restores a snapshot made by matchSnapshot() into the live G, in place. Returns the number of containers refilled. */
function matchRestore(snap) {
  if (!snap || snap.v !== 1) throw new Error('matchRestore: not a v1 snapshot');
  if (!G) throw new Error('matchRestore: no match is open');
  const made = new Map(); let count = 0;
  const dec = (spec, live) => {
    if (spec === null || typeof spec !== 'object') return spec;
    if ('$u' in spec) return undefined;
    if ('$n' in spec) return Number(spec.$n);
    if ('$r' in spec) { if (!made.has(spec.$r)) throw new Error('matchRestore: forward reference ' + spec.$r); return made.get(spec.$r); }
    const id = spec.$o, node = snap.nodes[id], isArr = Array.isArray(node);
    if (made.has(id)) return made.get(id);
    const known = snap.refs && snap.refs[id];
    const obj = known && Array.isArray(known) === isArr ? known : (live && typeof live === 'object' && Array.isArray(live) === isArr ? live : (isArr ? [] : {}));
    made.set(id, obj); count++;
    if (isArr) {
      const old = obj.slice();                       // elements keep their identity where the place matches
      obj.length = 0;
      for (let k = 0; k < node.length; k++) obj.push(dec(node[k], old[k]));
    } else {
      for (const k of Object.keys(obj)) if (!Object.prototype.hasOwnProperty.call(node, k)) delete obj[k];
      for (const k of Object.keys(node)) obj[k] = dec(node[k], obj[k]);
    }
    return obj;
  };
  const top = dec(snap.root, G);
  if (top !== G) throw new Error('matchRestore: root changed identity');
  RNG_STATE = snap.rng; UID = snap.uid;
  return count;
}
