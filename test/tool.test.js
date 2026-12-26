import test from 'node:test'
import assert from 'node:assert/strict'
import {apply} from '../index.js'
test('DSH tool: rate limit then hit, skip cooled engine and redact error',async t=>{
  let tool, calls=0
  t.mock.method(globalThis,'fetch',async url=>{
    if(String(url).includes('startpage.com')){calls++;return new Response('private diagnostic',{status:429})}
    return Response.json({results:[{url:'https://example.org/doc',title:'ok'}]})
  })
  apply({tools:{register:x=>tool=x}},{priority:['startpage','keenable']})
  for(const reason of ['rate_limited','cooldown']){
    const v=await tool.execute({query:'example'}, {})
    assert.equal(v.attempts[0].reason,reason);assert.equal(v.sources[0].engine,'keenable')
    assert.ok(!JSON.stringify(v).includes('private diagnostic'));assert.ok(tool.output.presentationMeta({},v)['dsh-go/view'])
  }
  assert.equal(calls,1)
})
