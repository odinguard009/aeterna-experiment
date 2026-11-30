// B1 (next-update plan): delta debugging for a failing action list (idea from Aegis' testkit minimizeSequence, written here from its description).
// minimizeSequence(items, reproduces, maxAttempts) removes chunks of `items` while `reproduces(candidate)` stays true and returns the shortest list found.
// `reproduces` is async and must be deterministic; at most `maxAttempts` candidates are tried, so the result is a small list, not always the smallest.
export async function minimizeSequence(items, reproduces, maxAttempts = 64) {
  let current = [...items], chunks = 2, attempts = 0;
  while (current.length > 0 && attempts < maxAttempts) {
    const size = Math.ceil(current.length / chunks);
    let reduced = false;
    for (let start = 0; start < current.length && attempts < maxAttempts; start += size) {
      const candidate = [...current.slice(0, start), ...current.slice(start + size)];
      attempts++;
      if (await reproduces(candidate)) { current = candidate; chunks = Math.max(2, chunks - 1); reduced = true; break; }
    }
    if (reduced) continue;
    if (chunks >= current.length) break;
    chunks = Math.min(current.length, chunks * 2);
  }
  return current;
}
