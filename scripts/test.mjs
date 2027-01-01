import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const ts = require('typescript');

// Compile lib/* and theme/* into a temporary folder inside node_modules/.cache
// so Node's normal module resolution finds zustand, @tanstack/react-query, etc.
const CACHE_PARENT = path.join(ROOT, 'node_modules', '.cache');
fs.mkdirSync(CACHE_PARENT, { recursive: true });
const OUT_DIR = fs.mkdtempSync(path.join(CACHE_PARENT, 'vns-app-tests-'));

function compileDir(relDir) {
  const srcRoot = path.join(ROOT, relDir);
  for (const entry of fs.readdirSync(srcRoot, { withFileTypes: true })) {
    const srcPath = path.join(srcRoot, entry.name);
    const relPath = path.join(relDir, entry.name);
    if (entry.isDirectory()) {
      compileDir(relPath);
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      const source = fs.readFileSync(srcPath, 'utf8');
      const { outputText } = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
        fileName: srcPath,
      });
      const destPath = path.join(OUT_DIR, relPath.replace(/\.ts$/, '.js'));
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.writeFileSync(destPath, outputText, 'utf8');
    }
  }
}

compileDir('lib');
compileDir('theme');

// Controllable expo-secure-store stub injected via Module._load
const Module = require('node:module');
const origLoad = Module._load;

const secureStoreMock = {
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
  store: new Map(),
  lastOptions: [],
  available: true,
  failSetKey: null,
  failDeleteKey: null,
  reset() {
    this.store.clear();
    this.lastOptions = [];
    this.available = true;
    this.failSetKey = null;
    this.failDeleteKey = null;
  },
  async isAvailableAsync() {
    return this.available;
  },
  async setItemAsync(key, value, options) {
    this.lastOptions.push({ key, options });
    if (this.failSetKey === key || this.failSetKey === '*') {
      throw new Error(`Simulated SecureStore write failure for ${key}`);
    }
    this.store.set(key, value);
  },
  async getItemAsync(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  },
  async deleteItemAsync(key) {
    if (this.failDeleteKey === key || this.failDeleteKey === '*') {
      throw new Error(`Simulated SecureStore delete failure for ${key}`);
    }
    this.store.delete(key);
  },
};

Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'expo-secure-store') {
    return secureStoreMock;
  }
  return origLoad.call(this, request, parent, isMain);
};

function loadCompiled(relModule) {
  const resolved = require.resolve(path.join(OUT_DIR, relModule));
  delete require.cache[resolved];
  return require(resolved);
}

function clearCompiledCache() {
  for (const key of Object.keys(require.cache)) {
    if (key.startsWith(OUT_DIR)) delete require.cache[key];
  }
}

function makeVipNumber(over) {
  return {
    productid: 100,
    number: '9876543210',
    productname: '98765 43210',
    seller_type: 'premium',
    seller_status: 'active',
    product_status: 'active',
    star_status: 'Normal',
    unit_price: '24,999.00',
    price_with_gst: '29,498.82',
    gst_price: '4,499.82',
    compare_at_price: '39,999.00',
    discount_expiry: null,
    total: 45,
    sum: 9,
    rtp: 'no',
    comingsoon: 'YES',
    comingsoon_date: null,
    rtp_date: null,
    category: 'Sequential Numbers',
    sub_category: 'Descending |##| **10-9-8-7**',
    speciality: '',
    created_at: '2026-01-01 00:00:00',
    updated_at: '2026-01-01 00:00:00',
    ...over,
  };
}

// ============================================================================
// APP-1: Security Tests (33e6b99b, ba60894b, d0f912d8)
// ============================================================================

test('APP-1 [33e6b99b]: blocks off-origin, protocol-relative, and HTTP downgrade URLs before fetch/auth', async () => {
  clearCompiledCache();
  globalThis.__DEV__ = false;
  delete process.env.EXPO_PUBLIC_USE_MOCKS;
  delete process.env.EXPO_PUBLIC_API_BASE_URL;

  const { useAuthStore } = loadCompiled('lib/store/auth.js');
  const { apiFetch, buildUrl } = loadCompiled('lib/api/client.js');
  const { getCategoryPage, searchNumbersPage } = loadCompiled('lib/api/numbers.js');

  let loopbackHits = 0;
  const server = http.createServer((_req, res) => {
    loopbackHits += 1;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ leaked: true }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    useAuthStore.setState({ token: 'inert-canary-token', user: null, hydrated: true });

    // Valid relative & same-origin HTTPS URLs pass buildUrl
    assert.equal(
      buildUrl('/web/categories'),
      'https://admin.fancymobilenumber.in/web/categories',
    );
    assert.equal(
      buildUrl('https://admin.fancymobilenumber.in/web/platinum/search?page=2'),
      'https://admin.fancymobilenumber.in/web/platinum/search?page=2',
    );

    // Off-origin, protocol-relative, and cleartext HTTP downgrades must throw
    await assert.rejects(() => apiFetch(`http://127.0.0.1:${port}/probe-auth`));
    await assert.rejects(() => apiFetch('//evil.example/probe'));
    await assert.rejects(() => apiFetch('http://admin.fancymobilenumber.in/web/categories'));
    await assert.rejects(() => apiFetch('https://evil.example/steal'));

    // Pagination helpers must also fail closed without hitting loopback
    await assert.rejects(() =>
      getCategoryPage({
        category: 'Penta Numbers',
        id: 155,
        url: `http://127.0.0.1:${port}/probe-category-next`,
      }),
    );
    await assert.rejects(() =>
      searchNumbersPage({}, [`http://127.0.0.1:${port}/probe-search-next`]),
    );

    assert.equal(loopbackHits, 0, 'Loopback server must receive 0 requests');

    // Same-origin HTTPS attaches Bearer when skipAuth is false
    const origFetch = globalThis.fetch;
    let seenHeaders = null;
    globalThis.fetch = async (_url, init) => {
      seenHeaders = init.headers;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    try {
      await apiFetch('/web/test-auth');
      assert.equal(seenHeaders.Authorization, 'Bearer inert-canary-token');
    } finally {
      globalThis.fetch = origFetch;
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('APP-1 [ba60894b]: synchronizes auth store with SecureStore and sets WHEN_UNLOCKED_THIS_DEVICE_ONLY', async () => {
  clearCompiledCache();
  secureStoreMock.reset();

  const { useAuthStore } = loadCompiled('lib/store/auth.js');

  // Scenario A: failed login() must not retain token in memory & rolls back partial write
  secureStoreMock.failSetKey = 'vns.auth.user';
  await assert.rejects(() =>
    useAuthStore
      .getState()
      .login('inert-session-marker-01', { id: 'u1', phone: '9000000000' }),
  );
  assert.equal(useAuthStore.getState().token, null);
  assert.equal(secureStoreMock.store.has('vns.auth.token'), false);

  // Scenario A2: unavailable SecureStore (e.g., web) fails closed without leaving token in memory
  secureStoreMock.reset();
  secureStoreMock.available = false;
  await assert.rejects(() =>
    useAuthStore
      .getState()
      .login('inert-session-marker-web', { id: 'u1', phone: '9000000000' }),
  );
  assert.equal(useAuthStore.getState().token, null);

  // Scenario B: successful login persists with WHEN_UNLOCKED_THIS_DEVICE_ONLY
  secureStoreMock.reset();
  await useAuthStore
    .getState()
    .login('inert-session-marker-02', { id: 'u1', phone: '9000000000' });
  assert.equal(useAuthStore.getState().token, 'inert-session-marker-02');
  assert.equal(secureStoreMock.lastOptions.length, 2);
  for (const call of secureStoreMock.lastOptions) {
    assert.deepEqual(call.options, {
      keychainAccessible: secureStoreMock.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  }

  // Scenario C: failed TOKEN_KEY deletion keeps UI consistent & surfaces error
  secureStoreMock.failDeleteKey = 'vns.auth.token';
  await assert.rejects(() => useAuthStore.getState().logout());
  assert.equal(useAuthStore.getState().token, 'inert-session-marker-02');
  await useAuthStore.getState().hydrate();
  assert.equal(useAuthStore.getState().token, 'inert-session-marker-02');

  // Scenario D: successful logout clears both storage and memory
  secureStoreMock.failDeleteKey = null;
  await useAuthStore.getState().logout();
  assert.equal(useAuthStore.getState().token, null);
  await useAuthStore.getState().hydrate();
  assert.equal(useAuthStore.getState().token, null);
});

test('APP-1 [d0f912d8]: gates USE_MOCKS and mock OTP bypass on __DEV__ in production', async () => {
  clearCompiledCache();
  globalThis.__DEV__ = false;
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  process.env.EXPO_PUBLIC_USE_MOCKS = 'true';

  const origFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method });
    if (String(url).endsWith('/auth/otp/request')) {
      return new Response(JSON.stringify({ phone: '9000000000' }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: 'Invalid OTP' }), { status: 401 });
  };

  try {
    const config = loadCompiled('lib/api/config.js');
    const auth = loadCompiled('lib/api/auth.js');

    assert.equal(config.USE_MOCKS, false);

    const reqRes = await auth.requestOtp('9000000000');
    assert.equal(reqRes.devOtp, undefined);

    await assert.rejects(
      () => auth.verifyOtp('9000000000', '1234'),
      (err) => err.name === 'ApiError' && err.status === 401,
    );

    assert.equal(calls.length, 2);
    assert.ok(calls[0].url.endsWith('/auth/otp/request'));
    assert.ok(calls[1].url.endsWith('/auth/otp/verify'));
  } finally {
    globalThis.fetch = origFetch;
    delete process.env.EXPO_PUBLIC_USE_MOCKS;
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});

// ============================================================================
// APP-2: Performance Tests (0d98b80b, fc9bbee3, 7f3718c1, 03a705c2, f74edda4, 3591a26c)
// ============================================================================

test('APP-2 [fc9bbee3 & 0d98b80b]: Hermes-safe timeout, AbortSignal propagation, and partial tier fanout', async () => {
  clearCompiledCache();
  globalThis.__DEV__ = false;
  delete process.env.EXPO_PUBLIC_USE_MOCKS;

  const { apiFetch, ApiTimeoutError } = loadCompiled('lib/api/client.js');
  const { searchNumbersPage } = loadCompiled('lib/api/numbers.js');

  const origFetch = globalThis.fetch;

  // 1. Timeout bounds stalled fetch
  globalThis.fetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

  try {
    const t0 = performance.now();
    await assert.rejects(
      () => apiFetch('/web/categories', { skipAuth: true, timeoutMs: 40 }),
      (err) => err instanceof ApiTimeoutError,
    );
    const elapsed = performance.now() - t0;
    assert.ok(elapsed < 400, `Expected quick timeout settlement, got ${elapsed}ms`);

    // 2. Caller AbortSignal aborts in-flight searchNumbersPage and rethrows AbortError
    const ac = new AbortController();
    let abortedSignals = 0;
    globalThis.fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          abortedSignals += 1;
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });

    const pending = searchNumbersPage({ number: '786' }, undefined, ac.signal);
    setTimeout(() => ac.abort(), 15);
    await assert.rejects(() => pending, (err) => err.name === 'AbortError');
    assert.equal(abortedSignals, 5, 'All 5 tier fetches should abort');

    // 3. Partial tier failure returns healthy 4 tiers & nulls failed nextURL
    globalThis.fetch = async (url) => {
      const s = String(url);
      if (s.includes('/web/gold/search')) {
        throw new Error('gold tier down');
      }
      const id = s.includes('platinum') ? 1 : s.includes('silver') ? 2 : s.includes('bronze') ? 3 : 4;
      return new Response(
        JSON.stringify({
          status: 'success',
          message: null,
          data: [makeVipNumber({ productid: id, number: `900000000${id}` })],
          nextURL: `https://admin.fancymobilenumber.in/next/${id}`,
          previousURL: null,
        }),
        { status: 200 },
      );
    };
    const partial = await searchNumbersPage({ number: '900' });
    assert.equal(partial.data.length, 4);
    assert.equal(partial.nextURLs[1], null);
    assert.ok(partial.nextURLs[0]?.includes('/next/1'));

    // 4. Total failure across all 5 tiers throws so SearchScreen shows error state
    globalThis.fetch = async () => {
      throw new Error('network offline');
    };
    await assert.rejects(() => searchNumbersPage({ number: '900' }), /network offline/);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('APP-2 [7f3718c1]: getFeaturedNumbers issues 1 bounded platinum request and falls back only when needed', async () => {
  clearCompiledCache();
  globalThis.__DEV__ = false;
  delete process.env.EXPO_PUBLIC_USE_MOCKS;

  const { getFeaturedNumbers } = loadCompiled('lib/api/numbers.js');
  const origFetch = globalThis.fetch;

  try {
    // 1. Single-tier platinum success -> exactly 1 HTTP request with paginate=3
    const urls1 = [];
    globalThis.fetch = async (url) => {
      urls1.push(String(url));
      return new Response(
        JSON.stringify({
          status: 'success',
          message: null,
          data: [
            makeVipNumber({ productid: 1, number: '9876543210' }),
            makeVipNumber({ productid: 2, number: '9999978600' }),
            makeVipNumber({ productid: 3, number: '9000090000' }),
          ],
          nextURL: null,
          previousURL: null,
        }),
        { status: 200 },
      );
    };
    const res1 = await getFeaturedNumbers(3);
    assert.equal(res1.length, 3);
    assert.equal(urls1.length, 1);
    assert.ok(urls1[0].includes('/web/platinum/search'));
    assert.ok(urls1[0].includes('paginate=3'));
    assert.equal(typeof res1[0].unitPriceNum, 'number');

    // 2. Fallback when platinum returns 1 item + duplicate across gold
    const urls2 = [];
    globalThis.fetch = async (url) => {
      const s = String(url);
      urls2.push(s);
      if (s.includes('platinum')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: [makeVipNumber({ productid: 1, number: '9876543210' })],
            nextURL: null,
            previousURL: null,
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          status: 'success',
          data: [
            makeVipNumber({ productid: 1, number: '9876543210' }), // duplicate
            makeVipNumber({ productid: 2, number: '9999978600' }),
            makeVipNumber({ productid: 3, number: '9000090000' }),
          ],
          nextURL: null,
          previousURL: null,
        }),
        { status: 200 },
      );
    };
    const res2 = await getFeaturedNumbers(3);
    assert.deepEqual(
      res2.map((n) => n.productid),
      [1, 2, 3],
    );
    assert.equal(urls2.length, 2);

    // 3. Tier error fallback when platinum fails
    const urls3 = [];
    globalThis.fetch = async (url) => {
      const s = String(url);
      urls3.push(s);
      if (s.includes('platinum')) throw new Error('platinum 500');
      return new Response(
        JSON.stringify({
          status: 'success',
          data: [
            makeVipNumber({ productid: 11 }),
            makeVipNumber({ productid: 12 }),
            makeVipNumber({ productid: 13 }),
          ],
          nextURL: null,
          previousURL: null,
        }),
        { status: 200 },
      );
    };
    const res3 = await getFeaturedNumbers(3);
    assert.equal(res3.length, 3);
    assert.equal(urls3.length, 2);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('APP-2 [03a705c2 & f74edda4]: WeakMap display cache parity + benchmark + incremental page dedupe', () => {
  clearCompiledCache();
  const format = loadCompiled('lib/api/format.js');
  const { dedupePagesIncremental } = loadCompiled('lib/api/dedupePages.js');

  const edgeItems = [
    makeVipNumber({ productid: 1 }),
    makeVipNumber({
      productid: 2,
      price_with_gst: '',
      unit_price: '3,820.50',
      compare_at_price: '3,820.50',
      seller_type: 'BASIC',
      category: '',
      sub_category: '',
      speciality: 'Mirror |##| **Lucky 786**',
    }),
    makeVipNumber({
      productid: 3,
      productname: '  ',
      star_status: 'Sponsored',
      compare_at_price: '0',
      category: 'A |##| B |##| C |##| D |##| E',
      sub_category: 'A',
    }),
  ];

  for (const item of edgeItems) {
    const d1 = format.getNumberDisplay(item);
    const d2 = format.getNumberDisplay(item);
    // Exact WeakMap cached reference
    assert.strictEqual(d1, d2);
    // Exact output parity with legacy helpers
    const expectedGst = format.parsePrice(item.price_with_gst) || format.parsePrice(item.unit_price);
    assert.equal(d1.gstPrice, expectedGst);
    assert.equal(d1.formattedGstPrice, format.formatINR(expectedGst));
    assert.equal(d1.showDiscount, format.hasDiscount(item));
    assert.equal(d1.discountPercent, format.discountPercent(item));
    assert.equal(d1.tier, format.sellerTier(item));
    assert.deepEqual(d1.tags, format.patternTags(item));
  }

  // Benchmark: 1,000 recycled card reads via WeakMap
  const fixtures = Array.from({ length: 1000 }, (_, i) =>
    makeVipNumber({
      productid: i + 1,
      number: String(9000000000 + i),
      unit_price: `${1000 + i * 17}.00`,
      unitPriceNum: 1000 + i * 17,
    }),
  );
  // Warm up cache once (initial render)
  for (const f of fixtures) format.getNumberDisplay(f);
  const t0 = performance.now();
  for (const f of fixtures) {
    const d = format.getNumberDisplay(f);
    assert.ok(d.formattedGstPrice.startsWith('₹'));
  }
  const recycledMs = performance.now() - t0;
  assert.ok(recycledMs < 5, `Expected fast WeakMap reads, got ${recycledMs.toFixed(3)}ms`);

  // Incremental page deduplication across 10 pages with cross-page duplicates
  const pages = [];
  let lastResult = [];
  for (let p = 0; p < 10; p += 1) {
    const pageData = Array.from({ length: 300 }, (_, idx) => {
      const id = p * 250 + idx; // 50 overlapping IDs per page
      return makeVipNumber({
        productid: id,
        number: String(8000000000 + id),
        unit_price: `${500 + (id % 97) * 100}.00`,
        unitPriceNum: 500 + (id % 97) * 100,
      });
    });
    pages.push({ data: pageData });
    lastResult = dedupePagesIncremental([...pages]);
  }
  // 10 pages * 250 unique + 50 on last page = 2550 unique items
  assert.equal(lastResult.length, 2550);
  // Calling again with same pages returns exact cached array reference in O(1)
  assert.strictEqual(dedupePagesIncremental([...pages]), lastResult);

  // Sorting 2550 items by pre-parsed unitPriceNum without regex
  const ts0 = performance.now();
  const sorted = [...lastResult].sort((a, b) => a.unitPriceNum - b.unitPriceNum);
  const sortMs = performance.now() - ts0;
  assert.ok(sorted[0].unitPriceNum <= sorted[sorted.length - 1].unitPriceNum);
  assert.ok(sortMs < 15, `Pre-parsed sort should be fast, got ${sortMs.toFixed(2)}ms`);
});

test('APP-2 [3591a26c]: detail cache seeding preserves dataUpdatedAt and list-cache fallback finds all 3 families', () => {
  clearCompiledCache();
  const { QueryClient } = require('@tanstack/react-query');
  const {
    detailQueryKey,
    findCachedNumber,
    seedNumberDetailCache,
  } = loadCompiled('lib/query/numberCache.js');

  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
  const itemA = makeVipNumber({ productid: 42, number: '9876543210' });
  const itemB = makeVipNumber({ productid: 77, number: '9999978600' });
  const itemC = makeVipNumber({ productid: 99, number: '8888812345' });

  const oldTs = Date.now() - 120_000;
  const freshTs = Date.now() - 5_000;

  // Seed directly with preserved timestamp
  seedNumberDetailCache(qc, itemA, oldTs);
  const detailState = qc.getQueryState(detailQueryKey('42'));
  assert.equal(detailState?.data?.productid, 42);
  assert.equal(detailState?.dataUpdatedAt, oldTs);

  // List-cache fallback across featured, search, and category families
  qc.setQueryData(['numbers', 'featured'], [itemA], { updatedAt: freshTs });
  qc.setQueryData(
    ['search', { number: '786' }],
    { pages: [{ data: [itemB], nextURLs: [null] }], pageParams: [undefined] },
    { updatedAt: oldTs },
  );
  qc.setQueryData(
    ['category', 155, 'ALL'],
    { pages: [{ data: [itemC], nextURL: null }], pageParams: [undefined] },
    { updatedAt: freshTs },
  );

  assert.equal(findCachedNumber(qc, '42')?.updatedAt, freshTs);
  assert.equal(findCachedNumber(qc, '9876543210')?.data.productid, 42);
  assert.equal(findCachedNumber(qc, '77')?.updatedAt, oldTs);
  assert.equal(findCachedNumber(qc, '9999978600')?.data.productid, 77);
  assert.equal(findCachedNumber(qc, '99')?.data.productid, 99);
  assert.equal(findCachedNumber(qc, '999999'), undefined);
});

// ============================================================================
// APP-3: Accessibility Contrast & Manifest Audit (543a7286, 35789ce4, 44c9dfd8, 79aead33)
// ============================================================================

test('APP-3 [543a7286 & 35789ce4]: all light & dark theme color pairs satisfy WCAG 2.2 AA', () => {
  clearCompiledCache();
  const { lightColors, darkColors } = loadCompiled('theme/colors.js');

  const hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  };
  const lum = ([r, g, b]) => {
    const ch = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  };
  const blend = (fg, bg, alpha) => fg.map((v, i) => v * alpha + bg[i] * (1 - alpha));
  const ratio = (c1, c2) => {
    const l1 = lum(c1);
    const l2 = lum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  for (const [mode, pal] of [
    ['light', lightColors],
    ['dark', darkColors],
  ]) {
    const checks = [
      ['textPrimary/background', pal.textPrimary, pal.background, 4.5],
      ['textPrimary/surface', pal.textPrimary, pal.surface, 4.5],
      ['textSecondary/background', pal.textSecondary, pal.background, 4.5],
      ['textSecondary/surface', pal.textSecondary, pal.surface, 4.5],
      ['onPrimary/primary', pal.onPrimary, pal.primary, 4.5],
      ['onAccent/accent', pal.onAccent, pal.accent, 4.5],
      ['accentText/background', pal.accentText, pal.background, 4.5],
      ['accentText/surface', pal.accentText, pal.surface, 4.5],
      ['success/background', pal.success, pal.background, 4.5],
      ['success/surface', pal.success, pal.surface, 4.5],
      ['danger/background', pal.danger, pal.background, 4.5],
      ['danger/surface', pal.danger, pal.surface, 4.5],
      ['onBadgeNeutral/badgeNeutralBg', pal.onBadgeNeutral, pal.badgeNeutralBg, 4.5],
      ['textPrimary/border (BASIC badge)', pal.textPrimary, pal.border, 4.5],
      ['inputBorder/background', pal.inputBorder, pal.background, 3.0],
      ['inputBorder/surface', pal.inputBorder, pal.surface, 3.0],
      ['primary/background (outline border)', pal.primary, pal.background, 3.0],
      ['focusRing/background', pal.focusRing, pal.background, 3.0],
      ['focusRing/surface', pal.focusRing, pal.surface, 3.0],
    ];
    for (const [label, fg, bg, min] of checks) {
      const r = ratio(hexToRgb(fg), hexToRgb(bg));
      assert.ok(r >= min, `${mode} ${label} contrast ${r.toFixed(2)}:1 < ${min}:1`);
    }
    const tagBg = blend(hexToRgb(pal.accent), hexToRgb(pal.surface), 0x22 / 255);
    assert.ok(ratio(hexToRgb(pal.accentText), tagBg) >= 4.5, `${mode} pattern tag contrast < 4.5`);
    const heroFg = blend(hexToRgb(pal.onPrimary), hexToRgb(pal.primary), 0.9);
    assert.ok(ratio(heroFg, hexToRgb(pal.primary)) >= 4.5, `${mode} hero subtitle contrast < 4.5`);
  }
});

test('APP-3 [44c9dfd8 & 79aead33]: app.json allows rotation and screens use TextField (no raw TextInput)', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
  assert.equal(appJson.expo.orientation, 'default');

  for (const rel of [
    'app/(auth)/login.tsx',
    'app/(tabs)/search.tsx',
    'app/numerology.tsx',
    'app/chat.tsx',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(
      /\bTextInput\b/.test(src),
      false,
      `${rel} must use shared TextField instead of raw TextInput`,
    );
  }
});

test('R7-11 [lazy-display & hasPatternTags]: zero-alloc tag check & lazy getter parity on getNumberDisplay', () => {
  clearCompiledCache();
  const format = loadCompiled('lib/api/format.js');

  const withTag = makeVipNumber({ productid: 501, category: 'Mirror', sub_category: '', speciality: '' });
  const emptyTag = makeVipNumber({ productid: 502, category: '', sub_category: '  |##| ** ** ', speciality: '' });
  const rawOnly = makeVipNumber({ productid: 503, category: '', sub_category: '', speciality: '**Lucky 786**' });

  assert.equal(format.hasPatternTags(withTag), true);
  assert.equal(format.hasPatternTags(emptyTag), false);
  assert.equal(format.hasPatternTags(rawOnly), true);

  for (const item of [withTag, emptyTag, rawOnly]) {
    assert.equal(format.hasPatternTags(item), format.patternTags(item).length > 0);
  }

  // Verify lazy getters exist on getNumberDisplay and cache on read
  const fresh = makeVipNumber({
    productid: 504,
    unit_price: '18,500.00',
    gst_price: '3,330.00',
    compare_at_price: '25,000.00',
    unitPriceNum: 18500,
  });
  const display = format.getNumberDisplay(fresh);
  for (const prop of ['formattedUnitPrice', 'formattedGstAmount', 'formattedCompareAtPrice']) {
    const desc = Object.getOwnPropertyDescriptor(display, prop);
    assert.equal(typeof desc?.get, 'function', `${prop} should be a lazy getter`);
  }
  assert.equal(display.formattedUnitPrice, format.formatINR(18500));
  assert.equal(display.formattedGstAmount, format.formatINR(3330));
  assert.equal(display.formattedCompareAtPrice, format.formatINR(25000));

  // Verify search.tsx uses hasPatternTags instead of getNumberDisplay in getItemType/items memo
  const searchSrc = fs.readFileSync(path.join(ROOT, 'app/(tabs)/search.tsx'), 'utf8');
  assert.equal(/\bgetNumberDisplay\b/.test(searchSrc), false);
  assert.equal(/\bhasPatternTags\b/.test(searchSrc), true);
});

test.after(() => {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
});
