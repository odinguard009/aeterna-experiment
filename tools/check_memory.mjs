// Memory of the match server (CI job `db` runs it in a container of 512 MB, the size of the free host): fills every room, then replaces rooms one by one.
// Prints how long a room takes to its first question, too: the free host has 0.1 CPU. Usage: node tools/check_memory.mjs [rooms] [replacements]
import WebSocket from 'ws';
import { serve } from '../apps/server/src/serve.mjs';

const N = Number(process.argv[2]) || 8, MORE = Number(process.argv[3] ?? 16), mb = (x) => Math.round(x / 1048576);
const t0 = Date.now(), s = await serve({ port: 0, maxRooms: N }), open = [];
let id = 0, peak = 0, first = 0;
const show = (label) => { const u = process.memoryUsage(); peak = Math.max(peak, u.rss); console.log(`${label}: rss ${mb(u.rss)} MB, heap ${mb(u.heapUsed)} MB, rooms ${s.ws.rooms.rooms.size}, last room ready after ${first} ms`); };
const room = () => new Promise((res, rej) => {
  const sock = new WebSocket(s.ws.url), at = Date.now(); let n = 0; const name = 'M' + ++id;
  sock.on('error', rej);
  sock.on('open', () => sock.send(JSON.stringify({ t: 'join', room: name, seat: 'player', deck: 'std01', seed: id })));
  sock.on('message', (raw) => {
    const m = JSON.parse(String(raw));
    if (m.t === 'error') return rej(new Error(m.message));
    if (m.t === 'decide' && n === 0) first = Date.now() - at;
    if (m.t === 'decide' && ++n <= 12) sock.send(JSON.stringify({ t: 'answer', cpu: true }));
    if ((m.t === 'decide' && n > 12) || m.t === 'over') { open.push(sock); res(); }      // 12 moves in, then it waits like a thinking player
  });
});
show(`start (${Date.now() - t0} ms)`);
for (let i = 0; i < N; i++) { await room(); show(`${i + 1} rooms`); }
for (let i = 0; i < MORE; i++) { const old = open.shift(); old.send('{"t":"leave"}'); await new Promise((r) => setTimeout(r, 100)); old.close(); await room(); if (i % 4 === 3) show(`replaced ${i + 1}`); }
console.log(`peak seen ${mb(peak)} MB`);
process.exit(0);
