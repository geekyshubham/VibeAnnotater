import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Exercise the real worker without touching the browser's annotations or server.
const data = { annotations: [], vibeEnabledSites: [] };
const errors = [];
const requests = [];
let online = false;
let failSync = false;
let serverAnnotations = [];
let monitor;
const event = () => ({ addListener() {} });
const context = vm.createContext({
  URL, AbortSignal, setInterval: fn => { monitor = fn; },
  console: { log() {}, info() {}, warn: (...args) => errors.push(args), error: (...args) => errors.push(args) },
  fetch: async (url, options = {}) => {
    requests.push(url);
    if (!online) throw new TypeError('Failed to fetch');
    if (url.endsWith('/health')) return { ok: true, json: async () => ({ version: '1.0.0' }) };
    if (url.endsWith('/sync')) {
      if (failSync) return { ok: false, status: 503 };
      serverAnnotations = JSON.parse(options.body).annotations;
      return { ok: true, json: async () => ({ success: true }) };
    }
    if (options.method === 'POST') return { ok: true, json: async () => ({ success: true }) };
    return { ok: true, json: async () => ({ annotations: serverAnnotations }) };
  },
  chrome: {
    runtime: { onInstalled: event(), onMessage: event(), getManifest: () => ({ version: '1.0.0' }) },
    commands: { onCommand: event() },
    storage: {
      local: {
        get: async keys => Object.fromEntries(keys.map(key => [key, structuredClone(data[key])])),
        set: async values => Object.assign(data, structuredClone(values))
      },
      onChanged: event()
    },
    tabs: { onActivated: event(), onUpdated: event(), query: async () => [], sendMessage: async () => {} },
    action: { setBadgeText: async () => {}, setTitle: async () => {} }
  }
});
vm.runInContext(fs.readFileSync(new URL('../../extension/background/background.js', import.meta.url), 'utf8'), context);
const bg = vm.runInContext('bg', context);
await new Promise(resolve => setImmediate(resolve));
await bg.handleFirstInstall();
await bg.onAnnotationsChanged([]);
const annotation = { id: 'offline', url: 'http://localhost:5179/', comment: 'Keep this', status: 'pending' };
await bg.saveAnnotation(annotation);
await bg.onAnnotationsChanged(data.annotations);
assert.equal((await bg.getAnnotations(annotation.url))[0].comment, 'Keep this');
await bg.updateAnnotation('offline', { comment: 'Updated offline' });
assert.match(await bg.exportAnnotations(), /Updated offline/);
await bg.deleteAnnotation('offline');
assert.equal((await bg.getAnnotations()).length, 0);
assert(data.deletedAnnotationIds.includes('offline'));
assert(requests.every(url => url.endsWith('/health')), 'offline CRUD must not contact annotation API');
assert.equal(data.apiSyncPending, true);
await assert.rejects(bg.forceAPISync(), /MCP server is offline/);

// A stale health result must still fall back safely when the server disappears.
bg.apiConnected = true;
await bg.getAnnotations();
assert.equal(bg.apiConnected, false);
bg.apiConnected = true;
await bg.saveAnnotationToAPI(annotation);
assert.equal(data.apiSyncPending, true);
bg.apiConnected = true;
await bg.onAnnotationsChanged([]);
await new Promise(resolve => setImmediate(resolve));
assert.equal(data.apiSyncPending, true);
assert.match(data.apiSyncError, /Failed to fetch/);

// Reconnecting merges local and server data and acknowledges a successful push.
await bg.saveAnnotation({ ...annotation, id: 'reconnect' });
online = true;
serverAnnotations = [{ ...annotation, id: 'server-only' }];
await monitor();
assert.equal(bg.apiConnected, true);
assert.equal(data.annotations.length, 2);
assert.equal(serverAnnotations.length, 2);
assert.equal(data.apiSyncPending, false);
assert.equal(data.apiSyncError, null);
assert.equal(data.apiSyncCount, 2);

// HTTP failures must retain pending state rather than report a completed sync.
failSync = true;
await bg.saveAnnotation({ ...annotation, id: 'retry' });
await bg.smartSyncAnnotations();
assert.equal(data.apiSyncPending, true);
assert.equal(bg.apiConnected, false);
assert.match(data.apiSyncError, /503/);
failSync = false;
await monitor();
assert.equal(data.apiSyncPending, false);
assert.equal(serverAnnotations.length, 3);
assert.deepEqual(errors, [], 'expected offline operation must not produce extension errors');
console.log('PASS: offline CRUD, outage fallback, explicit sync feedback, reconnect merge, and failed-sync retry');
