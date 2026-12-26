// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { engines } from '../keyed.js';

const query = 'Node.js streams';
const key = 'synthetic';
const hit = { title: 'Streams', url: 'https://example.org/streams' };
const cases = {
  parallel: {
    endpoint: 'https://api.parallel.ai/v1beta/search',
    body: { objective: query, search_queries: [query], max_results: 1 },
    fields: { excerpts: ['A', 'B'] },
    wrap: results => ({ results }),
  },
  exa: {
    endpoint: 'https://api.exa.ai/search',
    body: { query, numResults: 1, contents: { highlights: true } },
    fields: { highlights: ['A', 'B'] },
    wrap: results => ({ results }),
  },
  firecrawl: {
    endpoint: 'https://api.firecrawl.dev/v2/search',
    body: { query, limit: 1, sources: ['web'] },
    fields: { description: 'A B' },
    wrap: web => ({ success: true, data: { web } }),
  },
};

for (const [name, fixture] of Object.entries(cases)) {
  const { search, env } = engines[name];
  const run = fetch => search({ query, key, limit: 1, fetch });
  test(`${name}: request, normalization and limit`, async () => {
    assert.equal(env, `${name.toUpperCase()}_API_KEY`);
    const rows = await run(async (endpoint, init) => {
      assert.equal(endpoint, fixture.endpoint);
      assert.equal(init.method, 'POST');
      assert.equal(init.redirect, 'error');
      assert.ok(init.signal instanceof AbortSignal);
      const headers = new Headers(init.headers);
      assert.equal(headers.get('content-type'), 'application/json');
      if (name === 'firecrawl') assert.equal(headers.get('authorization'), `Bearer ${key}`);
      else assert.equal(headers.get('x-api-key'), key);
      assert.deepEqual(JSON.parse(init.body), fixture.body);
      return Response.json(fixture.wrap([{ ...hit, ...fixture.fields }, hit]));
    });
    assert.deepEqual(rows, [{ ...hit, snippet: 'A B' }]);
  });

  test(`${name}: empty results differ from challenge or malformed payload`, async () => {
    assert.deepEqual(await run(async () => Response.json(fixture.wrap([]))), []);
    for (const payload of [{}, fixture.wrap([{}]), { ...fixture.wrap([]), captcha: true },
      { ...fixture.wrap([]), error: key }, { ...fixture.wrap([]), success: false }]) {
      await assert.rejects(run(async () => Response.json(payload)), /Invalid search response/);
    }
    await assert.rejects(run(async () => new Response('<html>captcha</html>')), /Invalid search response/);
  });

  test(`${name}: HTTP status and retry delay without response body`, async () => {
    for (const [status, retry, delay] of [[429, '3', 3000], [503, 'Sun, 06 Nov 1994 08:49:37 GMT', 0], [401, 'invalid', undefined]]) {
      await assert.rejects(run(async () => new Response(key, { status, headers: { 'Retry-After': retry } })), error => {
        assert.equal(error.status, status);
        assert.equal(error.retryAfterMs, delay);
        assert.ok(!error.message.includes(key));
        return true;
      });
    }
  });

  test(`${name}: cancellation reaches fetch and missing key prevents requests`, async () => {
    const controller = new AbortController();
    const signal = controller.signal;
    await assert.rejects(search({ query, key, signal, fetch: async (_, init) => {
      controller.abort();
      init.signal.throwIfAborted();
    } }), { name: 'AbortError' });
    await assert.rejects(search({ query, key, signal, fetch: assert.fail }), { name: 'AbortError' });
    await assert.rejects(search({ query, fetch: assert.fail }), /Missing/);
  });
}
