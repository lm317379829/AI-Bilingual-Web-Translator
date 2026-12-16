const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { getEventListeners } = require('node:events');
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
      scope: translationScope, testOpenAICompatibleConnection, translateWithGoogle, getProviderMeta,
      translateBatchWithOpenAICompatible, streamTranslateBatch, installBusShim, installStorageShim, registerLocalBackground,
      loadTranslationCache, saveTranslationCache, clearTranslationCache, getConfig,
      listenForDisconnect(onDisconnect) { portListeners.add(port => port.onDisconnect.addListener(onDisconnect)); },
      initMainLifecycle() {
        installStorageShim();
        installBusShim();
        init_main();
        refreshConfig = async () => {};
        globalThis.floatingButtonMountCount = 0;
        mountFloatingButton = () => {
          globalThis.floatingButtonMountCount++;
          return () => globalThis.floatingButtonMountCount--;
        };
        main_exports.default.main();
      },
      initPage() {
        init_trans();
        findTranslationCandidates = () => globalThis.candidates;
        beginTranslation = () => ({generation: 1});
        renderTranslation = () => true;
        return { translatePage, stopTranslation, idle: () => activeScheduler.waitForIdle() };
      },
      initApi() { init_translateApi(); return { requestTranslation, requestBatchTranslation, streamBatchTranslation }; } });
  })();`, ctx);
  ctx.output = [];
  ctx.start = signal => ctx.gmStreamTranslateBatch({ endpoint: 'https://example.org/v1',
    apiKey: 'dummy', model: 'test', paragraphs: ['one', 'two'], targetLanguage: '简体中文' },
    { onParagraph(i, text) { ctx.output.push([i, text]); }, onPartial() {} }, signal);
  return ctx;
}

function lifecyclePage() {
  const c = setup();
  const events = new EventTarget();
  c.document = { body: {} };
  c.openPanel = () => {};
  c.observerDisconnectCount = 0;
  c.MutationObserver = class {
    observe() {}
    disconnect() { c.observerDisconnectCount++; }
  };
  c.addEventListener = events.addEventListener.bind(events);
  // Node needs the object form to remove capture-phase listeners reliably.
  c.removeEventListener = (type, listener, options) => events.removeEventListener(
    type, listener, typeof options === 'boolean' ? { capture: options } : options);
  c.dispatchWindowEvent = (type, properties) => events.dispatchEvent(Object.assign(new Event(type), properties));
  c.windowListenerCount = type => getEventListeners(events, type).length;
  c.initMainLifecycle();
  return c;
}

test('BFCache pagehide preserves UI until a later ordinary pagehide', () => {
  const c = lifecyclePage();
  c.dispatchWindowEvent('pagehide', { persisted: true });
  assert.equal(c.floatingButtonMountCount, 1);
  c.dispatchWindowEvent('pageshow', { persisted: true });
  c.dispatchWindowEvent('pageshow', { persisted: true });
  assert.equal(c.floatingButtonMountCount, 1);
  assert.equal(c.windowListenerCount('keydown'), 1);
  assert.equal(c.windowListenerCount('pagehide'), 1);
  assert.equal(c.observerDisconnectCount, 0);
  c.dispatchWindowEvent('pagehide', { persisted: false });
  assert.equal(c.floatingButtonMountCount, 0);
  assert.equal(c.windowListenerCount('keydown'), 0);
  assert.equal(c.windowListenerCount('pagehide'), 0);
  assert.equal(c.observerDisconnectCount, 1);
});

test('ordinary pagehide disposes page UI', () => {
  for (const properties of [{ persisted: false }, {}]) {
    const c = lifecyclePage();
    c.dispatchWindowEvent('pagehide', properties);
    assert.equal(c.floatingButtonMountCount, 0);
    assert.equal(c.windowListenerCount('keydown'), 0);
    assert.equal(c.windowListenerCount('pagehide'), 0);
    assert.equal(c.observerDisconnectCount, 1);
  }
});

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

const ai = { endpoint: 'https://example.org/v1', apiKey: 'dummy', model: 'test', paragraphs: ['one', 'two'] };
test('failed batch rejects instead of returning error messages as translations', async () => {
  const c = setup();
  const result = c.translateBatchWithOpenAICompatible(ai);
  c.request.onload({ status: 429, responseText: 'rate limited' });
  await assert.rejects(result, /429/);
});
test('invalid batch size cannot skip paragraphs', async () => {
  const c = setup();
  const result = c.translateBatchWithOpenAICompatible({ ...ai, maxBatchSize: NaN });
  c.request.onload({ status: 200, responseText: JSON.stringify({choices:[{message:{
    content:'<paragraph_1>一</paragraph_1><paragraph_2>二</paragraph_2>'}}]}) });
  assert.deepEqual(Array.from(await result), ['一', '二']);
});
test('escaped Google requests stay within 5000 bytes and round-trip Unicode', async () => {
  const c = setup(), sizes = [];
  const text = 'a'.repeat(4998) + '😄中文' + '&<>'.repeat(500) + '结尾';
  c.GM_xmlhttpRequest = options => {
    const part = JSON.parse(options.data)[0][0][0];
    assert.doesNotMatch(part, /&[^;]*$/);
    sizes.push(Buffer.byteLength(part));
    options.onload({status:200, responseText:JSON.stringify([[part]])});
  };
  const result = await c.translateWithGoogle([text, '', 'ok'], c.getProviderMeta('google'));
  assert.ok(sizes.every(n => n <= 5000), sizes.join(','));
  assert.deepEqual(Array.from(result), [text, '', 'ok']);
});
test('aborting a stream completes its caller exactly once', () => {
  const c = setup();
  let finished = 0, disconnected = 0;
  c.installBusShim();
  c.listenForDisconnect(() => disconnected++);
  const done = () => finished++;
  const stream = c.initApi().streamBatchTranslation(['one','two'], {onDone:done, onError:done});
  stream.abort();
  stream.abort();
  assert.equal(finished, 1);
  assert.equal(disconnected, 1);
});
test('already cancelled translations do not start network requests', async () => {
  const c = setup(), signal = AbortSignal.abort();
  let count = 0;
  c.GM_xmlhttpRequest = options => { count++; options.onabort(); };
  const results = await Promise.allSettled([
    c.testOpenAICompatibleConnection(ai, signal),
    c.streamTranslateBatch(ai, {}, signal),
    c.translateWithGoogle(['one'], c.getProviderMeta('google'), signal)
  ]);
  assert.equal(count, 0);
  for (const result of results) assert.equal(result.reason?.name, 'AbortError');
});
test('in-flight cancellation retains AbortError in every non-GM-stream transport', async () => {
  for (const start of [
    (c, signal) => c.testOpenAICompatibleConnection(ai, signal),
    (c, signal) => c.translateBatchWithOpenAICompatible(ai, signal),
    (c, signal) => c.streamTranslateBatch(ai, {}, signal),
    (c, signal) => c.translateWithGoogle(['one'], c.getProviderMeta('google'), signal)
  ]) {
    const c = setup(), controller = new AbortController();
    const result = start(c, controller.signal);
    controller.abort();
    await assert.rejects(result, {name:'AbortError'});
    assert.equal(c.aborted, true);
  }
});
test('cancelling Google after one response prevents the next chunk', async () => {
  const c = setup(), controller = new AbortController();
  let count = 0;
  c.GM_xmlhttpRequest = options => {
    count++;
    options.onload({status:200, responseText:'[["ok"]]'});
    controller.abort();
  };
  await assert.rejects(c.translateWithGoogle(['one','two'], c.getProviderMeta('google'), controller.signal), {name:'AbortError'});
  assert.equal(count, 1);
});
for (const providerId of ['google','opencode-go']) {
  test(`page cancellation reaches ${providerId} through the local message bus`, async () => {
    const c = setup(), controller = new AbortController();
    c.GM_getValue = key => key === 'personal-translator-config' ? {providerId,providers:{[providerId]:{apiKey:'dummy'}}} : undefined;
    c.installStorageShim();
    c.installBusShim();
    c.registerLocalBackground();
    const api = c.initApi();
    const result = providerId === 'google' ? api.requestBatchTranslation(['one','two'],2,'',controller.signal)
      : api.requestTranslation('one', controller.signal);
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(c.request);
    controller.abort();
    assert.equal(c.aborted, true);
    await assert.rejects(result, {name:'AbortError'});
  });
}

function cachePage(store = new Map()) {
  const c = setup();
  c.GM_getValue = key => structuredClone(store.get(key));
  c.GM_setValue = (key, value) => store.set(key, structuredClone(value));
  c.GM_deleteValue = key => store.delete(key);
  c.installStorageShim();
  return c;
}
test('userscript leaves Edge host APIs untouched', async () => {
  const c = setup();
  c.chrome = Object.freeze({storage:{},runtime:{}});
  c.installStorageShim();
  c.installBusShim();
  assert.equal((await c.getConfig()).providerId, 'opencode-go');
  assert.equal(c.chrome.runtime.sendMessage, undefined);
  assert.equal(c.chrome.storage.local, undefined);
});
const pair = text => ({ language:'en', text, translation:'translated ' + text });
test('stale tab snapshots preserve other translations and respect cache clearing', async () => {
  const store = new Map(), a = cachePage(store), b = cachePage(store);
  await a.loadTranslationCache();
  await b.loadTranslationCache();
  await a.saveTranslationCache([pair('first')]);
  await b.saveTranslationCache([pair('second')]);
  assert.equal(Object.keys(await a.loadTranslationCache()).length, 2);
  await a.clearTranslationCache();
  await b.saveTranslationCache([pair('third')]);
  assert.deepEqual(Object.keys(await a.loadTranslationCache()), [a.cacheKey('en', 'third')]);
});
test('damaged and expired entries do not prevent reading valid cache data', async () => {
  const valid = {t:'ok', at:Date.now()};
  const c = cachePage(new Map([['moyi-translation-cache', { valid, broken:null, missing:{t:'bad'}, old:{at:1,t:'old'} }]]));
  assert.deepEqual(Object.keys(await c.loadTranslationCache()), ['valid']);
});
test('translations triggered by scrolling are saved when the queue drains', async () => {
  const c = cachePage(new Map([['personal-translator-config', {providerId:'google'}]]));
  c.document = {body:{}, querySelector:()=>null};
  c.location = {href:'https://example.org'};
  c.innerHeight = 600;
  const element = {getBoundingClientRect:()=>({top:2000,bottom:2100})};
  c.candidates = [{text:'scroll for me', element}];
  c.IntersectionObserver = class {
    constructor(fn) { c.reveal = () => fn([{target:element,isIntersecting:true}]); }
    observe() {} unobserve() {} disconnect() {}
  };
  c.installBusShim();
  c.registerLocalBackground();
  c.GM_xmlhttpRequest = opts => opts.onload({status:200, responseText:'[["已翻译"]]'});
  const page = c.initPage();
  assert.equal((await page.translatePage()).deferred, 1);
  assert.equal(Object.keys(await c.loadTranslationCache()).length, 0);
  c.reveal();
  await page.idle();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(Object.values(await c.loadTranslationCache())[0]?.t, '已翻译');
});
