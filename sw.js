/* global SYNODAL_RELEASE */
// The generated import changes when any release byte changes. No date or manual version.
importScripts('./release-assets.js');

const release = SYNODAL_RELEASE;
const scope = new URL(self.registration.scope);
const namespace = 'synodal-pwa:' + encodeURIComponent(scope.pathname) + ':';
const shellPrefix = namespace + 'shell:';
const shellName = shellPrefix + release.version;
const packName = namespace + 'packages-v1';
const migratedKey = new URL('./__synodal_legacy_migration_v1', scope).href;
const shellByPath = new Map(release.shell.map(asset => [new URL(asset.path, scope).pathname, asset]));
const packByPath = new Map(release.packages.map(asset => [new URL(asset.path, scope).pathname, asset]));
const packById = new Map(release.packages.map(asset => [asset.id, asset]));
const indexAsset = release.shell.find(asset => asset.path === 'index.html');
const operations = new Map();

function assetUrl(asset) { return new URL(asset.path, scope); }
function immutableKey(asset) {
  const url = assetUrl(asset);
  url.searchParams.set('__synodal_sha256', asset.sha256);
  return url.href;
}

async function matches(response, asset) {
  if (!response?.ok || response.type === 'opaque') return false;
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== asset.bytes) return false;
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('') === asset.sha256;
}

async function verifiedNetwork(asset) {
  const response = await fetch(assetUrl(asset), {
    cache: 'no-store', credentials: 'same-origin', redirect: 'error'
  });
  if (!await matches(response.clone(), asset)) throw new Error('integrity');
  return response;
}

function packInfo(asset, stored) {
  return { id: asset.id, label: asset.label, bytes: asset.bytes, stored };
}

async function packTask(action, asset) {
  if (operations.has(asset.id)) return { busy: true };
  const task = (async () => {
    const cache = await caches.open(packName);
    const key = immutableKey(asset);
    if (action === 'remove') {
      await cache.delete(key);
      return packInfo(asset, false);
    }
    const current = await cache.match(key);
    if (current && await matches(current, asset)) return packInfo(asset, true);
    if (current) await cache.delete(key);
    if (action === 'verify') return { ...packInfo(asset, false), invalid: Boolean(current) };
    await cache.put(key, await verifiedNetwork(asset));
    return packInfo(asset, Boolean(await cache.match(key)));
  })();
  operations.set(asset.id, task);
  try { return await task; }
  finally { if (operations.get(asset.id) === task) operations.delete(asset.id); }
}

async function adoptLegacyVerified() {
  const fresh = await caches.open(packName);
  if (await fresh.match(migratedKey)) return;
  const names = (await caches.keys()).filter(name => /^synodal-bible-pwa-v\d+$/.test(name)).reverse();
  for (const asset of release.packages) {
    const key = immutableKey(asset);
    if (await fresh.match(key)) continue;
    for (const name of names) {
      const legacy = await caches.open(name);
      const response = await legacy.match(assetUrl(asset).href);
      if (response && await matches(response.clone(), asset)) {
        await fresh.put(key, response);
        break;
      }
    }
  }
  await fresh.put(migratedKey, new Response('migration complete'));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shellName);
    try {
      // Reuse only verified bytes from this app's previous release. Limit concurrent
      // reads so updates don't download all fonts and icons or spike memory on phones.
      const prior = (await caches.keys()).find(key => key.startsWith(shellPrefix) && key !== shellName);
      const previous = prior && await caches.open(prior);
      for (let i=0; i<release.shell.length; i+=4) {
        const batch = await Promise.allSettled(release.shell.slice(i,i+4).map(async asset => {
          const key = immutableKey(asset);
          const old = previous && await previous.match(key);
          const response = old && await matches(old.clone(),asset) ? old : await verifiedNetwork(asset);
          await cache.put(key,response);
        }));
        const failure = batch.find(result => result.status === 'rejected');
        if (failure) throw failure.reason;
      }
    } catch (error) {
      await caches.delete(shellName);
      throw error;
    }
    // Never block a shell installation on an optional package or storage quota.
    try {
      await adoptLegacyVerified();
      if (!self.registration.active) {
        // Keep the original reading, dictionary and songbook available on first install.
        for (const id of ['synodal', 'songs', 'dictionary']) {
          const asset = packById.get(id);
          if (!asset) continue;
          try { await packTask('download', asset); }
          catch { /* Runtime package settings report this one as missing. */ }
        }
      }
    } catch { /* Missing or old optional data can be downloaded explicitly. */ }
    // Already-open tabs keep their documents. Each tab reloads independently when safe.
    if (self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      const currentKeys = new Set([migratedKey, ...release.packages.map(immutableKey)]);
      const packages = await caches.open(packName);
      for (const request of await packages.keys()) {
        if (!currentKeys.has(request.url)) await packages.delete(request);
      }
      for (const name of await caches.keys()) {
        if (name.startsWith(shellPrefix) && name !== shellName) await caches.delete(name);
      }
    } finally {
      await self.clients.claim();
    }
  })());
});

function localURL(url) {
  return url.origin === scope.origin && url.pathname.startsWith(scope.pathname);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Range')) return;
  const url = new URL(request.url);
  if (!localURL(url)) return;
  const packageAsset = packByPath.get(url.pathname);
  let shellAsset = shellByPath.get(url.pathname);
  if (request.mode === 'navigate' && url.pathname === scope.pathname) shellAsset = indexAsset;
  if (packageAsset) {
    event.respondWith((async () => {
      const cache = await caches.open(packName);
      const cached = await cache.match(immutableKey(packageAsset));
      if (cached) return cached;
      try { return await verifiedNetwork(packageAsset); }
      catch { return new Response('Offline or release mismatch', { status: 503 }); }
    })());
  } else if (shellAsset) {
    event.respondWith((async () => {
      const cache = await caches.open(shellName);
      return await cache.match(immutableKey(shellAsset)) || fetch(request);
    })());
  }
});

self.addEventListener('message', event => {
  const port = event.ports[0];
  const message = event.data;
  if (!port || !message || message.protocol !== 'synodal-offline-v1' || !event.source?.url ||
      !localURL(new URL(event.source.url))) return;
  event.waitUntil((async () => {
    try {
      if (message.action === 'activate') {
        await self.skipWaiting();
        port.postMessage({ ok: true });
        return;
      }
      if (message.action === 'status') {
        const cache = await caches.open(packName);
        const packages = await Promise.all(release.packages.map(async asset =>
          packInfo(asset, Boolean(await cache.match(immutableKey(asset))))));
        port.postMessage({ ok: true, value: { version: release.version, packages } });
        return;
      }
      const asset = packById.get(message.id);
      if (!asset || !['download', 'verify', 'remove'].includes(message.action)) throw new Error('unknown');
      port.postMessage({ ok: true, value: await packTask(message.action, asset) });
    } catch (error) {
      port.postMessage({ ok: false, code: error?.name === 'QuotaExceededError' ? 'quota' :
        error?.message === 'integrity' ? 'integrity' : 'unavailable' });
    }
  })());
});
