// Replays an Aeterna report package (Report button, v0.226.0) in the headless engine up to its last step and prints the state.
// Usage: node tools/replay_report.mjs <report.json>   (exit 0 = replayed and the board equals the one in the report)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { replayPort } from '../packages/engine/headless.mjs';

export async function replayReport(R) {
  if (!R || R.kind !== 'aeterna-report' || !R.port) return { ok: false, reason: 'not a report package with a replay record' };
  const r = await replayPort(R.port, { viewer: true });
  const last = r.frames && r.frames[r.frames.length - 1];
  const same = !!last && JSON.stringify(last) === JSON.stringify(R.board);
  return { ok: !!r.ok, reason: r.reason, same, atAnswer: r.at, total: r.total, over: r.over, sameCut: r.sameCut, build: r.build, reportBuild: R.build, turn: last && last.t, step: last && last.sn, lives: last && [last.p.player.life, last.p.opponent.life], last: last && last.last };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const f = process.argv[2];
  if (!f) { console.error('usage: node tools/replay_report.mjs <report.json>'); process.exit(2); }
  const out = await replayReport(JSON.parse(readFileSync(f, 'utf8')));
  console.log(JSON.stringify(out, null, 1));
  process.exit(out.ok && out.same ? 0 : 1);
}
