const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const png = new Blob(['test png'], { type: 'image/png' });

function setup() {
  const nodes = {};
  for (const selector of ['#uidForm', '#reload', '#filterInput', '#detailModal',
    '#downloadBuildCard', '#shareBuildCard', '.detail-action-note', '#buildCardPreview']) {
    nodes[selector] = {
      addEventListener(type, callback) { this['on' + type] = callback; },
      setAttribute(key, value) { this[key] = value; },
      removeAttribute(key) { delete this[key]; },
      clicks: 0,
      click() { this.clicks++; return this.onclick(); }
    };
  }
  const app = {
    document: { querySelector: key => nodes[key], addEventListener() {} },
    window: { addEventListener() {} }, navigator: {}, location: new URL('https://example.org/'),
    URL, Blob, File, atob, console, setTimeout: () => 1, clearTimeout() {}
  };
  vm.runInNewContext(source, app);
  app.originalBuildCardPNG = app.buildCardPNG;
  app.buildCardPNG = async () => ({ blob: png, filename: 'statpaglu-test.png' });
  return { app, link: nodes['#downloadBuildCard'], share: nodes['#shareBuildCard'],
    preview: nodes['#buildCardPreview'] };
}

test('use the prepared PNG in the same tap for sharing and downloading', async () => {
  const { app, link, share, preview } = setup();
  let shared;
  app.navigator.share = data => { shared = data.files[0]; };
  const pending = app.prepareDetailCard(0);
  assert.equal(share.disabled, true);
  assert.equal(link.href, undefined);
  await pending;
  assert.equal(share.disabled, false);
  const done = share.click();
  assert.equal(shared.name, link.download);
  assert.equal(shared.type, 'image/png');
  await done;
  assert.equal(link.clicks, 0);
  link.click();
  assert.equal(preview.src, link.href);
  assert.equal(preview.hidden, false);
  assert.equal(await shared.text(), await (await fetch(link.href)).text());
});

test('cancel does not download, unsupported or refused Web Share falls back once', async () => {
  const { app, link, share } = setup();
  await app.prepareDetailCard(0);
  app.navigator.share = async () => { throw new DOMException('cancel', 'AbortError'); };
  await share.click();
  assert.equal(link.clicks, 0);
  app.navigator.canShare = () => false;
  await share.click();
  assert.equal(link.clicks, 1);
  app.navigator.canShare = () => true;
  app.navigator.share = async () => { throw new DOMException('blocked', 'NotAllowedError'); };
  await share.click();
  assert.equal(link.clicks, 2);
});

test('switching or closing a build discards late exports', async () => {
  const { app, link, preview } = setup();
  let resolve;
  const old = new Promise(done => { resolve = done; });
  app.buildCardPNG = index => index ? { blob: png, filename: 'second.png' } : old;
  const pending = app.prepareDetailCard(0);
  await app.prepareDetailCard(1);
  resolve({ blob: png, filename: 'first.png' });
  await pending;
  assert.equal(link.download, 'second.png');
  app.clearDetailCard();
  assert.equal(link.href, undefined);
  assert.equal(preview.hidden, true);
});

test('stalled artwork times out and an empty canvas blob gets a fresh PNG fallback', async () => {
  const { app } = setup();
  let expire;
  app.Image = class {};
  app.setTimeout = callback => { expire = callback; };
  const pending = app.loadCardImage('https://example.org/slow.png');
  expire();
  assert.equal(await pending, null);
  const calls = [];
  app.createBuildCard = async (_, withArtwork) => {
    calls.push(withArtwork);
    return { filename: 'retry.png', canvas: {
      toBlob: callback => callback(null), toDataURL: () => 'data:image/png;base64,iVBORw=='
    }};
  };
  const result = await app.originalBuildCardPNG(0);
  assert.deepEqual(calls, [true, false]);
  assert.equal(result.blob.type, 'image/png');
  assert.ok(result.blob.size > 0);
});
