// Online pick prompts arrive from the server as engine markup. Only <b>, <br>, <span class> and the like survive;
// script/img/onerror/links and other attributes are dropped, while the legitimate markup still renders.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);

test('safePickHtml keeps engine markup and neutralizes script payloads', async () => {
  const ctx = await (await getBrowser()).newContext(), page = await ctx.newPage();
  await page.goto(GAME_URL); await page.waitForFunction(() => !!window.BS && !!BS.safePickHtml);
  const r = await page.evaluate(() => ({
    ok: BS.safePickHtml('🛡 <b>Block?</b><br><span class="pk-l" onclick="x()">hi</span>'),
    bad: BS.safePickHtml('<img src=x onerror="window.__x=1"><script>window.__x=1</script><a href="javascript:1">l</a><b onmouseover="1">t</b>'),
    cls: BS.safePickHtml('<span class="modal-btn pk-l">a</span><span class="modal-btn">b</span>'),
    x: window.__x
  }));
  assert.equal(r.ok, '🛡 <b>Block?</b><br><span class="pk-l">hi</span>');
  assert.equal(r.bad, '<b>t</b>');
  assert.equal(r.cls, '<span class="pk-l">a</span><span>b</span>');
  assert.equal(r.x, undefined);
  await ctx.close();
});
