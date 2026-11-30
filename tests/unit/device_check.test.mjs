// U7/U15: emulated phone and gamepad checks (tools/device_check.mjs). Chromium emulation only: a pass is not a check on a real phone or pad.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser } from './lib/game.mjs';
import { phoneChecks, padChecks } from '../../tools/device_check.mjs';

after(closeBrowser);
test('DV01 no phone width scrolls sideways on the six main screens, and none throws', async () => {
  const r = await phoneChecks(await getBrowser());
  assert.equal(r.length, 18);
  assert.deepEqual(r.filter((x) => x.overflowX > 0 || x.pageErrors.length), []);
});
test('DV02 the gamepad buttons drive the match, and ignore the match when a dialog is open', async () => {
  const r = await padChecks(await getBrowser());
  assert.deepEqual(Object.entries(r).filter(([k, v]) => k !== 'pageErrors' && !v).map(([k]) => k), []);
  assert.deepEqual(r.pageErrors, []);
});
