// Node 22+, no installation, tokens or local state. Pass only public keywords.
import {client} from './sources.mjs'
import {topicFor} from './topics.mjs'
import {readFile} from 'node:fs/promises'
const args=process.argv.slice(2)
function read(key){let i=args.indexOf('--'+key);return i<0?undefined:args[i+1]}
const job={ref:read('ref'),topic:read('topic'),query:read('query'),quote:read('quote'),lang:read('lang')}
const source=client({useMcp:!args.includes('--api-only'),signal:AbortSignal.timeout(60000)})
async function fallback(result){
  const theme=job.ref?topicFor(job.ref):topicFor(job.topic||'')
  if(theme&&(!job.ref||job.ref===theme.ref)){
    const records=JSON.parse(await readFile(new URL('verified.json',import.meta.url),'utf8'))
    const saved=records.find(r=>r.id===theme.id)
    if(saved)result.snapshot=saved
  }
  return result
}
try{
  const result=await source.ask(job)
  if(!result.ok||!result.comment||!result.parallel)await fallback(result)
  if(!args.includes('--full'))for(const item of [result.comment,result.parallel]){
    if(item){item.preview=item.original.segments[0].slice(0,300);delete item.original.segments}
  }
  console.log(JSON.stringify(result,null,2))
  if(!result.ok)process.exitCode=2
  else if(job.quote&&!['exact','normalized'].includes(result.check.status))process.exitCode=3
}catch{console.log(JSON.stringify(await fallback({ok:false,check:{status:'unverified'},issues:['Проверка не завершена']})));process.exitCode=2}
