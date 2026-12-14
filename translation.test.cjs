const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(`${__dirname}/Translate.js`, 'utf8');
// Run the bundled service code without booting the page UI.
function setup() {
  const ctx = {
    TextEncoder, TextDecoder, URL, Headers, DOMException, AbortController, crypto,
    GM_getValue() {}, GM_setValue() {},
    GM_xmlhttpRequest(options) {
      ctx.request = options;
      return { abort() { ctx.aborted = true; } };
    },
    setTimeout(fn) { ctx.timeout = fn; }, clearTimeout() {},
    fetch: async () => new Response('native')
  };
  ctx.window = ctx;
  vm.runInNewContext(source.split('// userscript/src/entry.ts')[0] + `
    init_translationCache();
    Object.assign(globalThis, { gmStreamTranslateBatch, gmFetch, cacheKey,
      scope: translationScope, testOpenAICompatibleConnection, translateWithGoogle, getProviderMeta });
  })();`, ctx);
  ctx.output = [];
  ctx.start = signal => ctx.gmStreamTranslateBatch({ endpoint: 'https://example.org/v1',
    apiKey: 'dummy', model: 'test', paragraphs: ['one', 'two'], targetLanguage: '简体中文' },
    { onParagraph(i, text) { ctx.output.push([i, text]); }, onPartial() {} }, signal);
  return ctx;
}
const frame = (i, text) => 'data: ' + JSON.stringify({ choices: [{ delta: {
  content: `<paragraph_${i}>${text}</paragraph_${i}>` } }] });

test('HTTP errors reject the stream with the service status', async () => {
  const c = setup();
  const result = c.start();
  c.request.onload({ status: 400, responseText: 'bad model' });
  await assert.rejects(result, /400.*bad model/);
});
test('consume the final SSE fragment once, including an unterminated line', async () => {
  const c = setup();
  const result = c.start();
  const body = frame(1, '一') + '\n' + frame(2, '二');
  c.request.onprogress({ responseText: body.slice(0, -10) });
  c.request.onload({ status: 200, responseText: body });
  assert.equal((await result).completedCount, 2);
  assert.deepEqual(c.output, [[0, '一'], [1, '二']]);
});
test('pre-cancelled streams send nothing', async () => {
  const c = setup();
  const result = c.start(AbortSignal.abort());
  const check = assert.rejects(result, { name: 'AbortError' });
  assert.equal(!!c.request, false);
  await check;
});
test('deadline aborts unresponsive GM and ignores late data', async () => {
  const c = setup();
  const result = c.start();
  c.timeout();
  c.request.onprogress({ responseText: frame(1, 'late') + '\n' });
  await assert.rejects(result, /30/);
  assert.equal(c.aborted, true);
  assert.deepEqual(c.output, []);
});
test('ordinary cancellation works without a GM abort callback', async () => {
  const c = setup(), controller = new AbortController();
  const result = c.gmFetch('https://example.org', { signal: controller.signal });
  controller.abort();
  c.request.onload({status: 200});
  await assert.rejects(result, { name: 'AbortError' });
});
test('cache distinguishes model, provider and active prompts, excluding keys', () => {
  const c = setup();
  const key = changes => c.cacheKey(c.scope({targetLanguage:'English', providerId:'custom', model:'a', ...changes}), 'hello');
  for (const change of [{model:'b'}, {providerId:'google'}, {endpoint:'https://example.org'},
    {useCustomPrompt:true, customPrompt:'formal'}, {promptStyle:'literal'}]) assert.notEqual(key(change), key());
  assert.equal(key({apiKey:'private',customPrompt:'unused'}), key());
});
test('fallback preserves native fetch and response stream', async () => {
  const c = setup();
  delete c.GM_xmlhttpRequest;
  const native = c.fetch;
  assert.doesNotMatch(source, /scope.fetch = gmFetch/);
  assert.equal(c.fetch, native);
  assert.ok((await c.gmFetch('https://example.org')).body);
});
test('manual stream cancellation stays distinct from timeout', async () => {
  const c = setup(), controller = new AbortController();
  const result = c.start(controller.signal);
  controller.abort();
  c.request.onabort();
  await assert.rejects(result, {name:'AbortError'});
  assert.equal(c.aborted, true);
});
test('Go session is stable and scoped to the official API', async () => {
  const c = setup();
  const go = c.getProviderMeta('opencode-go');
  let session;
  for (const endpoint of [go.endpoint, go.endpoint + '/chat/completions/', 'https://example.org/v1']) {
    const result = c.testOpenAICompatibleConnection({endpoint, apiKey:'dummy', model:go.fallbackModels[0], targetLanguage:'简体中文'});
    const headers = c.request.headers;
    assert.equal(headers.authorization, 'Bearer dummy');
    session ??= headers['x-opencode-session'];
    assert.ok(session);
    assert.equal(headers['x-opencode-session'], endpoint.startsWith(go.endpoint) ? session : undefined);
    c.request.onload({status:200, responseText:JSON.stringify({choices:[{message:{content:'你好'}}]})});
    assert.equal(await result, '你好');
  }
});
test('Google escapes HTML and restores text without Go headers', async () => {
  const c = setup();
  const result = c.translateWithGoogle(['a & <b>'], c.getProviderMeta('google'));
  assert.equal(c.request.headers['x-opencode-session'], undefined);
  assert.match(c.request.data, /a &amp; &lt;b&gt;/);
  c.request.onload({status:200, responseText:'[["甲 &amp; &lt;乙&gt;"]]'});
  assert.equal((await result)[0], '甲 & <乙>');
});
