// SPDX-License-Identifier: MPL-2.0

function retryDelay(value) {
  if (!value) return undefined;
  if (/^[0-9]+$/.test(value)) {
    const ms = Number(value) * 1000;
    return Number.isSafeInteger(ms) ? ms : undefined;
  }
  if (!/^[A-Za-z]{3}, /.test(value)) return undefined;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : undefined;
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function join(parts) {
  return Array.isArray(parts) ? parts.map(text).filter(Boolean).join(' ') : '';
}

function engine(env, endpoint, request, results, snippet) {
  return {
    env,
    async search({ query, key, signal, limit = 5, fetch }) {
      if (!text(key)) throw new Error(`Missing ${env}`);
      const timeout = AbortSignal.timeout(15000);
      const active = signal ? AbortSignal.any([signal, timeout]) : timeout;
      active.throwIfAborted();
      const { headers, body } = request(query, key, limit);
      const response = await fetch(endpoint, {
        method: 'POST', redirect: 'error', signal: active,
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const error = new Error(`Search HTTP ${response.status}`);
        error.status = response.status;
        const delay = retryDelay(response.headers.get('retry-after'));
        if (delay !== undefined) error.retryAfterMs = delay;
        await response.body?.cancel().catch(() => {});
        throw error;
      }

      const invalid = new Error('Invalid search response or verification challenge');
      let data;
      try {
        data = await response.json();
      } catch {
        active.throwIfAborted();
        throw invalid;
      }
      if (!data || data.error || data.success === false || data.captcha || data.challenge) throw invalid;
      const rows = results(data);
      if (!Array.isArray(rows)) throw invalid;
      return rows.slice(0, limit).map(row => {
        const url = text(row?.url);
        const parsed = URL.parse(url);
        if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) throw invalid;
        return { title: text(row.title) || url, url, snippet: snippet(row) };
      });
    },
  };
}

export const engines = {
  parallel: engine(
    'PARALLEL_API_KEY', 'https://api.parallel.ai/v1beta/search',
    (query, key, limit) => ({
      headers: { 'x-api-key': key, 'parallel-beta': 'search-extract-2025-10-10' },
      body: { objective: query, search_queries: [query], max_results: limit },
    }),
    data => data.results,
    row => join(row.excerpts) || text(row.description),
  ),
  exa: engine(
    'EXA_API_KEY', 'https://api.exa.ai/search',
    (query, key, limit) => ({
      headers: { 'x-api-key': key },
      body: { query, numResults: limit, contents: { highlights: true } },
    }),
    data => data.results,
    row => join(row.highlights) || text(row.summary) || text(row.text),
  ),
  firecrawl: engine(
    'FIRECRAWL_API_KEY', 'https://api.firecrawl.dev/v2/search',
    (query, key, limit) => ({
      headers: { Authorization: `Bearer ${key}` },
      body: { query, limit, sources: ['web'] },
    }),
    data => data.success === true && data.data?.web,
    row => text(row.description) || text(row.markdown),
  ),
};
