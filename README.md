# DSH OMP Search · `dsh-omp-search`

[简体中文](README.zh-CN.md) · MPL-2.0 · 0.1.0

> This independently developed plugin draws on OMP’s search fallback implementation. **It is not an official OMP product.**

> In DSH → Plugins → Add plugin, enter `dsh-omp-search@0.1.0`. Check that the [npm package](https://www.npmjs.com/package/dsh-omp-search/v/0.1.0) links to [this repository](https://github.com/jiwangyihao/dsh-omp-search).

## Install

```sh
dsh plugin --profile web add dsh-omp-search@0.1.0
```

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库，并在该站展示插件信息。

This project authorizes [DSH Plugin](https://dsh-plugin.org/) to list this repository and display its plugin information.

Node >=22.22 and a DSH host providing @deepseek-ai/dsh-tools (tested with 0.3.0-rc.4). In Plugins → Add plugin choose this checkout. For a local checkout install the peer dependency with npm install --ignore-scripts before loading. Disable the bundle to roll back. No daemon or browser required.

## Usage

Call search_fallback({query: "Node.js releases site:nodejs.org"}). Only send public queries. The query is shared with each attempted service, including five parallel requests in the public group. Results are untrusted. Cite the returned URLs. Existing web_fetch and web_search are not replaced.

## Configuration

Default: parallel → exa → public → firecrawl → keenable → startpage → duckduckgo. Set DSH_SEARCH_ORDER=exa,keenable or a priority array in plugin config. Host environment only: PARALLEL_API_KEY, EXA_API_KEY, FIRECRAWL_API_KEY, optional KEENABLE_API_KEY. Do not put credentials in prompts or the repository.

public fans out to Startpage, Google, DuckDuckGo, Ecosia and Mojeek, interleaves by rank and deduplicates URLs. Engines already tried are not requested twice. HTML challenges and unsupported markup can make these paths unavailable. Missing keys, errors, timeouts (timeoutMs: 4500), empty and out-of-scope responses fall through. HTTP 429 cools only that engine (cooldownMs: 60000 or Retry-After). Cancellation stops the chain. Public HTML engines that fail or time out are skipped for 30 seconds in this process. Empty results, scope misses and caller cancellation do not start cooldown.

## Output and checks

At most 8 links. status: ok, empty (at least one valid empty or scope miss), failed (no valid answer). stage, sources[].engine, attempts[].reason and elapsedMs show routing without raw errors. One site:hostname filter matches that host and its subdomains. npm test runs isolated fixtures. npm run test:live sends a real query and may incur cost. Keyed APIs are mock-tested; public endpoints depend on network conditions.

Independent implementation informed by the [OMP MIT reference](https://github.com/can1357/oh-my-pi/blob/v19.8.14/packages/coding-agent/src/web/search/index.ts#L404-L584). DSH Go plugin-kit card helper: MIT, see vendor/LICENSE. [Distribution](docs/MARKET.md).
