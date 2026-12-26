export const order = ['parallel','exa','public','firecrawl','keenable','startpage','duckduckgo']
const group = ['startpage','google','duckduckgo','ecosia','mojeek']
const publicFailureMs = 30_000
function scopeOf(query) {
  return [...query.matchAll(/(?:^|\s)site:([^\s]+)/gi)].map(m => {
    const url = new URL('https://' + m[1])
    if (url.username || url.password || url.port) throw Error('Invalid site scope')
    return url
  })
}
function clean(rows, scopes, engine) {
  if (!Array.isArray(rows)) throw Error('protocol')
  const hits = [], seen = new Set()
  for (const row of rows) {
    let u; try { u = new URL(row.url) } catch { continue }
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || u.href.length > 4096) continue
    u.hash = ''
    if (seen.has(u.href)) continue
    seen.add(u.href)
    if (scopes.length && !scopes.some(s => (u.hostname === s.hostname || u.hostname.endsWith('.'+s.hostname)) && u.pathname.startsWith(s.pathname))) continue
    hits.push({engine, url:u.href, title:String(row.title || u.hostname).slice(0,240), snippet:String(row.snippet || '').slice(0,600)})
  }
  if (rows.length && !seen.size) throw Error('protocol')
  return hits
}
export function createSearch(engines, {priority=order, timeoutMs=4500, cooldownMs=60000, env=process.env, fetch=globalThis.fetch, now=Date.now}={}) {
  if (!Array.isArray(priority) || !priority.length || priority.some(id => !order.includes(id))) throw Error('Invalid search priority')
  if (![timeoutMs,cooldownMs].every(n => Number.isSafeInteger(n) && n > 0 && n <= 3600000)) throw Error('Invalid search timing')
  const until = new Map()
  return async function search(query, signal) {
    signal?.throwIfAborted()
    if (typeof query !== 'string' || !query.trim() || query.length > 512) throw Error('Expected a public query of 1–512 characters')
    const start = now(), scopes = scopeOf(query), attempted = new Set(), attempts = []
    async function run(engine) {
      signal?.throwIfAborted()
      const service = engines[engine], begin = now()
      const done = (reason,hits=[]) => ({hits,trace:{engine,reason,ms:now()-begin}})
      if (attempted.has(engine)) return done('already_tried')
      attempted.add(engine)
      if (!service) return done('unavailable')
      if (until.get(engine) > now()) return done('cooldown')
      const key = service.env ? env[service.env]?.trim() : engine === 'keenable' ? env.KEENABLE_API_KEY?.trim() : undefined
      if (service.env && !key) return done('missing_key')
      const stop = new AbortController()
      const timer = setTimeout(() => stop.abort(), timeoutMs)
      const abort = () => stop.abort()
      signal?.addEventListener('abort',abort,{once:true})
      try {
        const cancelled = new Promise((_,reject)=>stop.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}))
        const rows = await Promise.race([service.search({query,key,signal:stop.signal,limit:8,fetch}),cancelled])
        signal?.throwIfAborted()
        const hits = clean(rows,scopes,engine)
        return done(hits.length ? 'hit' : rows.length ? 'outside_scope' : 'empty',hits)
      } catch (e) {
        signal?.throwIfAborted()
        if (e?.status === 429) {
          const delay = Number.isFinite(e.retryAfterMs) && e.retryAfterMs > 0 ? e.retryAfterMs : cooldownMs
          until.set(engine,Math.max(until.get(engine)||0,now()+delay))
          return done('rate_limited')
        }
        // Do not penalize healthy siblings, legitimate empty results or caller cancellation.
        if (group.includes(engine)) until.set(engine,Math.max(until.get(engine)||0,now()+publicFailureMs))
        if (stop.signal.aborted || e?.name === 'TimeoutError') return done('timeout')
        return done(Number.isInteger(e?.status) && e.status>=400 && e.status<600 ? `http_${e.status}` : 'failed')
      } finally { clearTimeout(timer); signal?.removeEventListener('abort',abort) }
    }
    for (const stage of priority) {
      const pages = await Promise.all((stage==='public'? group : [stage]).map(run))
      signal?.throwIfAborted()
      attempts.push(...pages.map(p=>p.trace))
      const unique = new Map()
      for(let i=0;i<8;i++) for(const {hits} of pages) {
        const hit=hits[i]; if(hit && !unique.has(hit.url) && unique.size<8) unique.set(hit.url,hit)
      }
      if (unique.size) return {status:'ok',stage,sources:[...unique.values()],attempts,elapsedMs:now()-start}
    }
    const empty = attempts.some(a=>['empty','outside_scope'].includes(a.reason))
    return {status:empty?'empty':'failed',stage:'',sources:[],attempts,elapsedMs:now()-start}
  }
}
