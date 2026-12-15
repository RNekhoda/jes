// No network by default. Pass --live to test official MCP and API.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {anchor,client,compareQuote,normalizeRef,parseText} from '../plugins/jes/skills/jes/scripts/sources.mjs'
import {topics,topicFor} from '../plugins/jes/skills/jes/scripts/topics.mjs'
const ref='Pirkei Avot 1:6',quote='וקנה לך חבר'
const original='עֲשֵׂה לְךָ רַב, וּקְנֵה לְךָ חָבֵר'
assert.equal(compareQuote(quote,[original]).status,'normalized')
assert.equal(compareQuote('לְךָ חָבֵר',[original]).status,'exact')
for(const x of ['קנה לך חבר','וקנה לו חבר','וקנה לך חב','וקנה חבר','חבר לך וקנה'])
  assert.equal(compareQuote(x,[original]).status,'mismatch')
assert.equal(compareQuote(quote,['וקנה לך','חבר']).status,'mismatch')
assert.equal(compareQuote('…',[original]).status,'unverified')
assert.equal(compareQuote(' ',[original]).status,'unverified')
assert.equal(anchor(ref),'https://www.sefaria.org/Pirkei_Avot.1.6')
assert.equal(normalizeRef('Шмот 20:8'),'Exodus 20:8')
assert.equal(normalizeRef('Пиркей Авот 1:6'),ref)
assert.throws(()=>normalizeRef('https://example.org/Pirkei_Avot.1.6'))
const v={versionTitle:'test',actualLanguage:'he',isSource:true,text:original}
const ru={versionTitle:'test ru',actualLanguage:'ru',language:'en',isSource:false,text:'Русская строка'}
const example={ref,versions:[v,ru]}
const parsed=await parseText(example,ref)
assert.equal(parsed.translations[0].lang,'ru')
assert.equal(parsed.original.sha256.length,64)
for(const other of [{ref:'Pirkei Avot 1:7'},{versions:[{...v,text:''}]},{versions:[{...v,text:['слово','']}]},{warnings:[{source:{}}]},{versions:[ru]}])
  await assert.rejects(parseText({...example,...other},ref))
const data=JSON.parse(await readFile(new URL('../docs/sources/verified.json',import.meta.url)))
for(const t of topics) {
  const match=data.find(d=>d.id===t.id)
  assert.equal(match.ref,t.ref)
  assert.equal(match.comment.ref,t.comment)
  assert.equal(match.parallel.ref,t.parallel)
  assert.equal(topicFor(t.title).ref,t.ref)
  for(const item of [match,match.comment,match.parallel]){
    assert.equal(item.url,anchor(item.ref))
    assert.match(item.sha256,/^[a-f0-9]{64}$/)
  }
}
const json=value=>Response.json(value)
let calls=[]
const simulate=async(url,settings)=>{
  calls.push([url,settings.body])
  assert.equal(settings.credentials,'omit')
  if(url.includes('chat.sefaria.org'))throw Error('MCP offline')
  if(url.includes('/ref/'))return json({is_ref:true,normalized:ref})
  if(url.includes('search-wrapper'))return json({hits:{hits:[{_source:{ref}},{_source:{ref}}]}})
  if(url.includes('/links/'))return json([])
  if(url.includes('/v3/texts/'))return json(example)
  throw Error('unexpected URL')
}
const got=await client({fetcher:simulate}).ask({query:quote,quote:'не передавать эту фразу'})
assert.equal(got.ok,true)
assert.equal(got.check.status,'mismatch')
assert.ok(got.trace.includes('API search-wrapper'))
assert.equal(got.queryResults.length,1)
assert.ok(!JSON.stringify(calls).includes('передавать'))
const invalid=await client({fetcher:()=>new Response('<html></html>'),useMcp:false}).ask({ref,quote})
assert.equal(invalid.ok,false)
assert.equal(invalid.check.status,'unverified')
assert.equal((await client({fetcher:simulate}).ask({ref,lang:'en',quote:'wrong edition'})).check.status,'unverified')
for(const phrase of ['abc@example.org','+7 123 0000000','https://example.org'])
  await assert.rejects(client({fetcher:simulate}).search(phrase))
console.log('OK · Hebrew, ranges, boundary and negative cases, missing translations, MCP fallback, privacy, 12 snapshots')
if(process.argv.includes('--live')){
  const result=await client().ask({query:quote,quote})
  console.log(result.trace,result.ref,result.check.status,result.comment?.ref,result.parallel?.ref,result.issues)
  assert.ok(result.trace.includes('MCP specific_keyword_search'))
  assert.equal(result.ref,ref)
  assert.equal(result.check.status,'normalized')
  assert.equal(result.comment?.ref,topics[0].comment)
  assert.equal(result.parallel?.ref,topics[0].parallel)
  assert.equal(compareQuote('וקנה לך ספר',result.original.segments).status,'mismatch')
  await new Promise(resolve=>setTimeout(resolve,18000))
  const only=client({useMcp:false})
  const matches=await only.search(quote)
  assert.ok(matches.some(x=>x.ref===ref))
  const second=await only.ask({ref:'Шмот 20:8',quote:'Помни день субботний',lang:'ru'})
  console.log(second.trace,second.ref,second.check.status,second.comment?.ref,second.parallel?.ref,second.issues)
  assert.equal(second.check.status,'exact')
  assert.equal(second.translations[0].lang,'ru')
  assert.equal(second.original.lang,'he')
  console.log('OK · Sefaria live')
}
