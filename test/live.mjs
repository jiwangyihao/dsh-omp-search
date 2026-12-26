import {apply} from '../index.js'
let tool;apply({tools:{register:t=>tool=t}})
const result=await tool.execute({query:'Node.js releases site:nodejs.org'}, {})
console.log(result.status,result.elapsedMs,result.attempts,result.sources.map(s=>[s.engine,s.url]))
if(!result.sources.length)process.exitCode=1
