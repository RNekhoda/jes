// Run when refreshing the curated starting points. No conversation data or full editions in the output.
import {client} from '../plugins/jes/skills/jes/scripts/sources.mjs'
import {topics} from '../plugins/jes/skills/jes/scripts/topics.mjs'
import {writeFile, mkdir} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
const result=[]
// Only this maintenance task batches requests. Pace them and honour 429.
let queue=Promise.resolve()
const cache=new Map()
function paced(url,options){
  if(cache.has(url))return Promise.resolve(cache.get(url).clone())
  const task=queue.then(async()=>{
    await delay(4000)
    const r=await fetch(url,{...options,signal:AbortSignal.timeout(20000)})
    if(r.status===429)await delay(Math.max(32000,(Number(r.headers.get('retry-after'))||0)*1000))
    if(r.ok)cache.set(url,r.clone())
    return r
  })
  queue=task.catch(()=>{})
  return task
}
const target=new URL('../plugins/jes/skills/jes/scripts/',import.meta.url)
for(const topic of topics) {
  let res
  for(let n=0;n<3;n++) {
    if(n)await delay(900*n)
    res=await client({useMcp:false,fetcher:paced}).ask({ref:topic.ref,quote:topic.fragment})
    if(res.ok&&res.comment?.ref===topic.comment&&res.parallel?.ref===topic.parallel)break
  }
  const ok=res.ok&&['exact','normalized'].includes(res.check.status)&&res.ref===topic.ref&&
      res.comment?.ref===topic.comment&&res.parallel?.ref===topic.parallel
  console.log(topic.id, res.check.status,res.comment?.ref,res.parallel?.ref,ok?'OK':JSON.stringify(res.issues))
  if(!ok){process.exitCode=1;continue}
  const trim=x=>({ref:x.ref,url:x.url,edition:x.original.title,sha256:x.original.sha256})
  result.push({id:topic.id,...trim(res),fragment:topic.fragment,match:res.check.status,
     checked:res.at,license:res.original.license,versionSource:res.original.source,
     translations:res.translations.map(x=>({lang:x.lang,edition:x.title})),
     comment:trim(res.comment),parallel:trim(res.parallel)})
}
if(!process.exitCode){
  await mkdir(target,{recursive:true})
  await writeFile(new URL('verified.json',target),JSON.stringify(result,null,2)+'\n')
}
