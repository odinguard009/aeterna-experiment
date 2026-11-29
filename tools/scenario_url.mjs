// Prints a link that opens a scenario fixture of tests/scenarios on the board of the built page (E6, 2026-11-29).
//   node tools/scenario_url.mjs <name> [page]      name = file name without .json; page defaults to the repo's index.html (file URL)
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [name, page] = process.argv.slice(2);
if (!name) { console.error('usage: node tools/scenario_url.mjs <scenario name> [page url]'); process.exit(2); }
const file = join(root, 'tests/scenarios', name.replace(/\.json$/, '') + '.json');
if (!existsSync(file)) { console.error('no such scenario: ' + file); process.exit(1); }
const b64 = Buffer.from(JSON.stringify(JSON.parse(readFileSync(file, 'utf8')))).toString('base64url');
console.log((page || pathToFileURL(resolve(root, 'index.html')).href) + '#scenario=' + b64);
