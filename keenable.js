export const keenable = {
  async search({query, signal, limit, fetch, key}) {
    const res = await fetch('https://api.keenable.ai/v1/search' + (key ? '' : '/public'), {
      method: 'POST', redirect: 'error', signal,
      headers: {'content-type':'application/json','x-keenable-title':'dsh-search-fallback',
        ...(key ? {'x-api-key':key} : {})},
      body: JSON.stringify({query, max_results:limit, snippet_max_length:600}),
    })
    if (!res.ok) {
      await res.body?.cancel()
      throw Object.assign(Error('provider rejected'), {status:res.status, retryAfterMs:Number(res.headers.get('retry-after')) * 1000})
    }
    const {results} = await res.json()
    if (!Array.isArray(results)) throw Error('invalid response')
    return results.map(r => ({url:r.url, title:r.title, snippet:r.snippet || r.description}))
  },
}
