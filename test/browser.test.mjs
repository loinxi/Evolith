import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { chromium } from 'playwright-core';
import { BrowserAdapter, connectLocalSdk } from '../dist/index.js';

const executable = process.env.AXION_TEST_BROWSER || [
  '/usr/bin/google-chrome', '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromium.executablePath(),
].find(p => existsSync(p));
const browserTest = { skip: !executable && 'Set AXION_TEST_BROWSER to a Chromium executable', timeout: 45000 };

const html = `<!doctype html><meta charset="utf-8">
<form action="/submit" method="post">
  <label>Reason<input name="reason"></label>
  <label>Cost<input name="cost" type="number"></label>
  <select aria-label="Currency" name="currency"><option>USD</option><option>CNY</option></select>
  <label>Confirm<input type="checkbox" name="confirm"></label>
  <button>Submit</button>
</form>
<button onclick="fetch('/ping',{method:'POST'}); document.querySelector('output').value='Saved'">Fake save</button>
<button onclick="document.querySelector('dialog').showModal()">Open dialog</button>
<button onclick="fetch('/danger',{method:'POST'})">Send email</button>
<button onclick="document.querySelector('#pass').hidden=false">Show credentials</button>
<button onclick="alert('stop')">Native alert</button>
<a href="https://outside.invalid/">Outside</a>
<a href="/next">Next</a>
<output>Draft</output><canvas aria-label="Chart"></canvas><dialog>Stop</dialog>
<input hidden id="pass" type="password" value="sensitive-test-value">
<script>
document.querySelector('form').onsubmit = async event => {
  event.preventDefault();
  const body = new URLSearchParams(new FormData(event.target));
  await fetch('/submit', {method:'POST', body});
};
</script>`;

async function fixture(t) {
  const writes = [];
  const server = createServer(async (req, res) => {
    if (req.method === 'POST') {
      let data = '';
      for await (const chunk of req) data += chunk;
      writes.push([req.url, data]);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: !data.includes('reject') }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(req.url === '/next' ? '<h1>Done</h1>' : html);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  return { url: 'http://127.0.0.1:' + server.address().port + '/', writes };
}

test('browser refuses unsupported targets and remote endpoints before connecting', async () => {
  await assert.rejects(BrowserAdapter.open({ url: 'file:///tmp/page' }), /HTTP/);
  await assert.rejects(BrowserAdapter.open({ url: 'https://example.test', cdp: 'http://outside.invalid:9222' }), /loopback/);
});

test('real Chromium via stdio MCP: form, scoped evidence, PNG, gates and dialog', browserTest, async t => {
  const { url, writes } = await fixture(t);
  const client = await connectLocalSdk({ args: ['dist/cli.js', 'mcp', '--browser', url, '--executable', executable] });
  t.after(() => client.close());
  const { snapshot } = await client.observe();
  const ref = name => {
    const target = snapshot.elements.find(el => el.name === name);
    assert.ok(target, name + ' missing in ' + snapshot.rendered);
    return target.ref;
  };
  const click = name => ({ op: 'click', ref: ref(name) });
  const fill = (name, value) => ({ op: 'fill', ref: ref(name), value });
  assert.equal((await client.observe()).snapshot.epoch, snapshot.epoch);
  const roi = await client.inspectRoi({ target_ref: ref('Chart'), query: 'chart' });
  assert.equal(roi.status, 'ROI_CAPTURED');
  const png = Buffer.from(roi.imageBase64, 'base64');
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.ok(Math.abs(png.readUInt32BE(16) - roi.roi.width) <= 1);
  const result = await client.actBatch([
    fill('Reason', 'Taxi'), fill('Cost', '18'),
    { op: 'select', ref: ref('Currency'), value: 'CNY' },
    { op: 'check', ref: ref('Confirm') }, click('Submit'),
  ], { expectedEpoch: snapshot.epoch });
  assert.equal(result.status, 'VERIFIED', JSON.stringify(result));
  assert.equal(result.completed, 5);
  assert.equal(result.receipts.at(-1).code, 'NETWORK_VERIFIED');
  assert.deepEqual(writes, [['/submit', 'reason=Taxi&cost=18&currency=CNY&confirm=on']]);
  assert.equal((await client.actBatch([click('Submit')], { expectedEpoch: snapshot.epoch })).code, 'STALE_REF');
  assert.equal((await client.actBatch([{ op: 'uncheck', ref: ref('Confirm') }])).status, 'VERIFIED');
  assert.equal((await client.actBatch([click('Fake save')])).code, 'NO_EFFECT');
  assert.equal((await client.actBatch([fill('Reason', 'reject'), click('Submit')])).code, 'NETWORK_ERROR');
  assert.equal((await client.actBatch([click('Send email')])).status, 'WAITING_FOR_HUMAN');
  assert.equal((await client.resumeHitl('resume')).status, 'RESUMED');
  assert.equal(writes.some(([path]) => path === '/danger'), false);
  assert.equal((await client.actBatch([click('Outside')])).status, 'ACTION_FAILED');
  assert.equal((await client.actBatch([click('Native alert')])).status, 'ACTION_FAILED');
  const interrupted = await client.actBatch([click('Open dialog'), click('Submit')]);
  assert.equal(interrupted.status, 'ABORTED_ON_MUTATION', JSON.stringify(interrupted));
  assert.equal(interrupted.completed, 1);
});

test('local CDP attaches to one matching tab, protects credentials and leaves the tab open', browserTest, async t => {
  const { url } = await fixture(t);
  const portServer = createServer().listen(0, '127.0.0.1');
  await once(portServer, 'listening');
  const port = portServer.address().port;
  portServer.close();
  await once(portServer, 'close');
  const browser = await chromium.launch({ executablePath: executable, chromiumSandbox: true,
    args: ['--remote-debugging-port=' + port] });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(url);
  const cdp = 'http://127.0.0.1:' + port;
  await assert.rejects(BrowserAdapter.open({ url: url + 'missing', cdp }), /exactly one/);
  const adapter = await BrowserAdapter.open({ url, cdp });
  try {
    const first = await adapter.observe();
    const next = first.elements.find(el => el.name === 'Next');
    const link = page.getByText('Next', { exact: true });
    await link.evaluate(el => { el.href = '/changed'; });
    await assert.rejects(adapter.perform({ op: 'click', ref: next.ref }), /Target changed/);
    assert.ok((await adapter.observe()).epoch > first.epoch);
    await link.evaluate(el => { el.href = '/next'; });
    await page.locator('#pass').evaluate(el => { el.hidden = false; });
    const secured = await adapter.observe();
    assert.ok(secured.elements.some(el => el.inputType === 'password'));
    assert.doesNotMatch(JSON.stringify(secured), /sensitive-test-value/);
    await assert.rejects(adapter.perform({ op: 'click', ref: next.ref }), /Manual/);
    await page.locator('#pass').evaluate(el => { el.hidden = true; });
    await adapter.observe();
    await adapter.perform({ op: 'click', ref: next.ref });
    const done = await adapter.observe();
    assert.equal(done.url, url + 'next');
    await assert.rejects(adapter.perform({ op: 'click', ref: next.ref }), /stale/);
  } finally {
    await adapter.close();
  }
  assert.equal(await page.locator('h1').innerText(), 'Done');
});
