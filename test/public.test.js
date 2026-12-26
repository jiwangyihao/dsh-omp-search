// SPDX-License-Identifier: MPL-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { engines } from "../public.js";

const fixtures = {
  duckduckgo: ["html.duckduckgo.com", `<a href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.org%2Fx&amp;rut=0" class="result__a">A &amp; B</a><span class="result__snippet">&#x4e2d;</span>`],
  startpage: ["www.startpage.com", `<div class="result"><a class="result-link" href="https://example.org/x">site<h2>A &amp; B</h2></a><p class="description">中</p></div>`],
  google: ["www.google.com", `<a href="/url?q=https%3A%2F%2Fexample.org%2Fx"><h3>A &amp; B</h3></a><div class="VwiC3b"><em>中</em></div>`],
  ecosia: ["www.ecosia.org", `<article data-test-id="organic-result"><a href="https://example.org/x"><h2 data-test-id="result-title">A &amp; B</h2></a><p data-test-id="web-result-description">中</p></article>`],
  mojeek: ["www.mojeek.de", `<ul class="results-standard"><li><h2><a class="title" href="https://example.org/x">A &amp; B</a></h2><p class="s">中</p></li></ul>`],
};

for (const [name, [host, html]] of Object.entries(fixtures)) {
  test(`${name}: fixed HTTPS, encoded query, limit and normalized results`, async () => {
    const query = "a & b=中文";
    const rows = await engines[name].search({ query, limit: 1, fetch: async (input, init) => {
      const url = new URL(input);
      assert.equal(url.origin, `https://${host}`);
      assert.deepEqual([...url.searchParams.values()], [query]);
      assert.equal(init.redirect, "error");
      assert.ok(init.signal instanceof AbortSignal);
      return new Response(html.repeat(2));
    } });
    assert.deepEqual(rows, [{ title: "A & B", url: "https://example.org/x", snippet: "中" }]);
  });
}

function respond(body, init, name = "duckduckgo") {
  return engines[name].search({ query: "example", fetch: async () => new Response(body, init) });
}

test("distinguish explicit empty results from site failures", async () => {
  assert.deepEqual(await respond(`<div class="no-results">No results found</div>`), []);
  await assert.rejects(respond(`<form id="challenge-form"></form>`, { status: 202 }), /verification/);
  await assert.rejects(respond(`<script id="anubis_challenge"></script>`, {}, "startpage"), /verification/);
  await assert.rejects(respond(`<noscript>enable JavaScript</noscript>`, {}, "google"), /JavaScript/);
  await assert.rejects(respond("Not available in your region"), /region restricted/);
  await assert.rejects(respond("<html></html>"), /unexpected/);
  await assert.rejects(respond(`<a class="result__a" href="javascript:void(0)">bad</a>`), /unexpected/);
  await assert.rejects(respond("{}", { headers: { "content-type": "application/json" } }), /expected HTML/);
});

test("HTTP status, Retry-After, caller cancellation", async () => {
  await assert.rejects(respond("", { status: 429, headers: { "Retry-After": "8" } }), { status: 429, retryAfterMs: 8000 });
  await assert.rejects(respond("", { status: 451 }), { status: 451 });
  await assert.rejects(engines.google.search({ query: "example", signal: AbortSignal.abort(), fetch: assert.fail }), { name: "AbortError" });
});
