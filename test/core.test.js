import test from 'node:test'
import assert from 'node:assert/strict'
import {createSearch,order} from '../core.js'
const good={search:async()=>[{url:'https://www.example.org/doc'}]}
const empty={search:async()=>[]}, bad={search:async()=>{throw Error('sensitive fixture')}}
const pair=(a,b,opts={})=>createSearch({parallel:a,exa:b},{priority:['parallel','exa'],env:{},...opts})
test('seven defaults and missing key',async()=>{
  assert.equal(order.join(','),'parallel,exa,public,firecrawl,keenable,startpage,duckduckgo')
  const r=await pair({...good,env:'ABSENT'},good)('demo')
  assert.deepEqual(r.attempts.map(a=>a.reason),['missing_key','hit']);assert.equal(r.sources[0].engine,'exa')
})
test('failure and timeout fall through without exposing errors',async()=>{
  for (const first of [bad,{search:()=>new Promise(()=>{})}]) {
    const r=await pair(first,good,{timeoutMs:20})('demo');assert.equal(r.stage,'exa');assert.ok(!JSON.stringify(r).includes('sensitive'))
  }
})
test('429 cooldown is per engine and expires',async()=>{
  let clock=0,calls=0;const s=pair({search(){calls++;throw Object.assign(Error(),{status:429,retryAfterMs:50})}},good,{now:()=>clock})
  assert.equal((await s('q')).attempts[0].reason,'rate_limited');assert.equal((await s('q')).attempts[0].reason,'cooldown');assert.equal(calls,1)
  clock=51;assert.equal((await s('q')).stage,'exa');assert.equal(calls,2)
})
test('cancel immediately even if upstream ignores abort',async()=>{
  let next=false;const ctrl=new AbortController();const s=pair({search:()=>new Promise(()=>{})},{search(){next=true}})
  const p=s('q',ctrl.signal);ctrl.abort();await assert.rejects(p,{name:'AbortError'});assert.equal(next,false)
})
test('scope miss, empty, and outage are distinct',async()=>{
  assert.equal((await pair(empty,empty)('test')).status,'empty');assert.equal((await pair(bad,bad)('test')).status,'failed')
  const miss=await pair(good,bad)('test site:notexample.org');assert.equal(miss.status,'empty');assert.equal(miss.attempts[0].reason,'outside_scope')
  assert.equal((await pair(empty,good)('test site:example.org')).stage,'exa')
})
test('public group deduplicates URLs, preserves actual source and skips repeated engines',async()=>{
  const r=await createSearch({google:good,duckduckgo:good})('q');assert.equal(r.sources.length,1);assert.equal(r.sources[0].engine,'google')
  let n=0;await createSearch({startpage:{search(){n++;return []}}})('q');assert.equal(n,1)
})
test('public failures and timeouts cool independently across queries, then recover',async()=>{
  let clock=0, calls=0
  const fail={search(){calls++;throw Error('unavailable')}}
  const slow={search(){calls++;return new Promise(()=>{})}}
  const s=createSearch({google:fail,mojeek:slow,startpage:good,duckduckgo:empty},{priority:['public'],timeoutMs:15,now:()=>clock})
  assert.deepEqual((await s('one')).attempts.map(a=>a.reason),['hit','failed','empty','unavailable','timeout'])
  clock=29999
  assert.deepEqual((await s('two')).attempts.map(a=>a.reason),['hit','cooldown','empty','unavailable','cooldown'])
  assert.equal(calls,2); clock=30000; await s('three'); assert.equal(calls,4)
})
test('public cancellation and scope misses do not cool; 429 keeps its own deadline',async()=>{
  let clock=0, calls=0
  const first={search(){if(!calls++)return new Promise(()=>{});return good.search()}}
  const limited={search(){throw Object.assign(Error(),{status:429,retryAfterMs:1000})}}
  const s=createSearch({startpage:first,duckduckgo:limited},{priority:['startpage','duckduckgo'],now:()=>clock})
  const c=new AbortController(), p=s('one',c.signal); c.abort(); await assert.rejects(p,{name:'AbortError'})
  assert.equal((await s('two site:invalid.example')).status,'empty')
  clock=1000;assert.equal((await s('three site:invalid.example')).attempts[1].reason,'rate_limited')
  assert.equal((await s('four')).stage,'startpage')
})
