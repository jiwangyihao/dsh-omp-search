// SPDX-License-Identifier: MPL-2.0
const entities = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", ndash: "–", mdash: "—", hellip: "…" };
function decode(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (raw, name) => {
    if (!name.startsWith("#")) return entities[name.toLowerCase()] ?? raw;
    const n = Number(name.slice(1).replace(/^x/i, "0x"));
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "�";
  });
}

function text(html) {
  return decode(html.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

function destination(href, name) {
  try {
    const raw = decode(href).trim();
    const ddg = name === "duckduckgo";
    const google = name === "google";
    const relative = (ddg && raw.startsWith("/l/?")) || (google && raw.startsWith("/url?"));
    if (!/^(?:https?:)?\/\//i.test(raw) && !relative) return;
    let url = new URL(raw, google ? "https://www.google.com" : "https://duckduckgo.com");
    if (google && /(^|\.)google\.com$/.test(url.hostname)) {
      if (url.pathname !== "/url") return;
      url = new URL(url.searchParams.get("q") ?? url.searchParams.get("url"));
    }
    if (ddg && /(^|\.)duckduckgo\.com$/.test(url.hostname) && url.pathname === "/l/") {
      url = new URL(url.searchParams.get("uddg"));
    }
    if (/^https?:$/.test(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* Ignore malformed result links, never visit them. */ }
}

const selectors = {
  duckduckgo: { linkClass: "result__a", snippets: ["result__snippet"] },
  startpage: { linkClass: "result-link", snippets: ["description"] },
  mojeek: { linkClass: "title", snippets: ["s"] },
  google: { snippets: ["VwiC3b", "IsZvec", "s3v9rd"] },
  ecosia: { snippets: [] },
};

function parse(name, html, limit) {
  const { linkClass, snippets } = selectors[name];
  if (/altcha-widget|Ecosia Firewall|_cf_chl_opt|unusual traffic from your|g-recaptcha|anubis_challenge|anomaly-modal|challenge-form|component---src-pages-captcha|<title[^>]*>[^<]*(?:captcha|verify you are human)|(?:id|class)=["'][^"']*captcha/i.test(html)) {
    throw new Error(`${name}: verification challenge`);
  }
  const body = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, "");
  const results = [];
  let current;
  for (const tag of body.matchAll(/<(a|p|span|div|h[23])\b([^>]*)>/gi)) {
    const classes = /\sclass\s*=\s*["']([^"']*)["']/i.exec(tag[2])?.[1].split(/\s+/) ?? [];
    if (classes.includes("result")) current = undefined;
    const link = tag[1].toLowerCase() === "a" && (!linkClass || classes.includes(linkClass));
    const description = snippets.some(c => classes.includes(c)) ||
      (name === "ecosia" && /data-test-id=["'](?:web-)?result-description["']/i.test(tag[2]));
    if (!link && !(current && description)) continue;
    const start = tag.index + tag[0].length;
    const end = body.indexOf(`</${tag[1]}>`, start);
    if (end < 0) continue;
    const content = body.slice(start, end);
    if (link) {
      if (name === "google" && !/<h3\b/i.test(content)) continue;
      if (name === "ecosia" && !/data-test-id=["']result-title["']/i.test(tag[2] + content)) continue;
      const href = /\shref\s*=\s*["']([^"']*)["']/i.exec(tag[2])?.[1];
      const url = href && destination(href, name);
      const title = text(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/i.exec(content)?.[1] ?? content);
      current = title && url ? { title, url, snippet: "" } : undefined;
      if (current) results.push(current);
    } else {
      current.snippet = text(content);
      current = undefined;
    }
  }
  if (results.length) return results.slice(0, limit);
  if (/not (?:available|supported) in (?:your|this) (?:country|region|location)|geo[- ]blocked/i.test(body)) throw new Error(`${name}: region restricted`);
  if (/(?:class|id)=["'][^"']*\bno[-_]results(?:["' _-])|>\s*no results (?:found|for)\b/i.test(body)) return [];
  if (/enablejs|enable javascript/i.test(html)) throw new Error(`${name}: JavaScript required`);
  throw new Error(`${name}: unexpected search page`);
}

function site(name, endpoint, parameter) {
  return {
    async search({ query, signal, limit = 10, fetch }) {
      const url = new URL(endpoint);
      url.searchParams.set(parameter, query);
      const timeout = AbortSignal.timeout(10000);
      const active = signal ? AbortSignal.any([signal, timeout]) : timeout;
      active.throwIfAborted();
      const response = await fetch(url.href, { redirect: "error", signal: active });
      if (!response.ok) {
        const status = response.status;
        const error = new Error(`${name}: HTTP ${status}${status === 451 ? " (legal or regional restriction)" : ""}`);
        error.status = status;
        const retry = response.headers.get("retry-after");
        if (retry) {
          const ms = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now();
          if (Number.isFinite(ms)) error.retryAfterMs = Math.max(0, ms);
        }
        throw error;
      }
      const type = response.headers.get("content-type");
      if (type && !/^(?:text\/html|application\/xhtml\+xml|text\/plain)\b/i.test(type)) throw new Error(`${name}: expected HTML`);
      const html = await response.text();
      active.throwIfAborted();
      return parse(name, html, limit);
    },
  };
}

export const engines = {
  startpage: site("startpage", "https://www.startpage.com/sp/search", "query"),
  google: site("google", "https://www.google.com/search", "q"),
  duckduckgo: site("duckduckgo", "https://html.duckduckgo.com/html/", "q"),
  ecosia: site("ecosia", "https://www.ecosia.org/search", "q"),
  mojeek: site("mojeek", "https://www.mojeek.de/search", "q"),
};
