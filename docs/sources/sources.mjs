// One engine for the portable skill, CLI, editorial builds and GitHub Pages.
// Only the two public Sefaria origins below are ever contacted.
import { topics, topicFor } from './topics.mjs'
const API = 'https://www.sefaria.org/api/'
const MCP = 'https://chat.sefaria.org/mcp'
const clean = s => String(s ?? '').normalize('NFC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').trim().replace(/\s+/g,' ')
const plain = s => clean(s).replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/(?:&apos;|&#39;)/gi,"'").replace(/\s+/g,' ').trim()
const noMarks = s => s.replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/gu,'')
const lexical = s => noMarks(clean(s)).toLowerCase().replace(/[\p{P}\p{Z}]+/gu,' ').trim()
const safeTerm = s => !!s && s.length<=150 && !/[@<>{}\/\\#?]|\d[\d ().+-]{6,}\d|https?:|www\./iu.test(s)
const cleanRef = s => clean(s).replace(/_/g,' ').replace(/[–—]/g,'-')
const validRef = s => safeTerm(s) && /[\p{L}]/u.test(s) && /\d/.test(s) && /^[\p{L}\p{M}\d ,.:׳״'“”"()־–—-]+$/u.test(s)
const boundary = c => !c || !/[\p{L}\p{M}\p{N}]/u.test(c)
function contains(haystack,needle) {
  if(!needle) return false
  let i=-1
  while((i=haystack.indexOf(needle,i+1))!==-1) {
    if((boundary(needle[0])||boundary(haystack[i-1])) &&
       (boundary(needle.at(-1))||boundary(haystack[i+needle.length])))return true
  }
  return false
}
// Do not join across verse boundaries or silently "fix" a different word.
export function compareQuote(fragment,segments) {
  const quote=clean(fragment)
  if(!quote || !/[\p{L}\p{N}]/u.test(quote) || quote.length>750 || !segments?.length)
    return {status:'unverified'}
  for(const [kind,norm] of [['exact',clean],['normalized',lexical]]) {
    const n=norm(quote)
    if(!n)continue
    for(const [i,segment] of segments.entries()){
      if(contains(norm(segment),n))return {status:kind,segment:i+1}
    }
  }
  return {status:'mismatch'}
}
export async function digest(s) {
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}
export function normalizeRef(input) {
  let text=clean(input)
  if(/^https?:\/\//i.test(text)){
    const u=new URL(text)
    if(!['www.sefaria.org','sefaria.org'].includes(u.hostname))throw Error('Нужна ссылка на текст Sefaria')
    text=decodeURIComponent(u.pathname.slice(1))
  }
  text=cleanRef(text)
  const forms=[['Пиркей Авот|Пирке Авот|Авот','Pirkei Avot'],['Шмот|Исход','Exodus'],['Берешит|Бытие','Genesis'],['Ваикра|Вайикра|Левит','Leviticus'],['Бемидбар|Бамидбар|Числа','Numbers'],['Дварим|Деварим|Второзаконие','Deuteronomy'],['Эстер|Эсфирь','Esther'],['Мишлей|Притчи','Proverbs'],['Псалмы|Теилим','Psalms'],['Шаббат|Шабат','Shabbat']]
  for(const [aliases,to] of forms)text=text.replace(new RegExp('^(?:'+aliases+')(?=[ .]+[0-9])','iu'),to)
  if(!validRef(text))throw Error('Нужна точная ссылка на отрывок')
  return text
}
export const anchor = r => 'https://www.sefaria.org/'+encodeURIComponent(r.replace(/ (\d+[ab]?(?::\d+)*(?:-\d+[ab]?(?::\d+)*)?)$/i,'.$1').replaceAll(' ','_')).replaceAll('%3A','.').replaceAll('%2C',',')
const isEnglish = v => (v.actualLanguage||v.language)==='en' && (!v.languageFamilyName||v.languageFamilyName==='english')
function splitText(text) {
  const raw=Array.isArray(text)?text:[text]
  if(!raw.length||raw.length>100||raw.some(t=>typeof t!=='string'||!plain(t)||/<(?:i|sup|span|a)\b/i.test(t)))return []
  return raw.map(plain)
}
async function edition(v,role,lang) {
  const segments=splitText(v.text)
  if(!segments.length||!v.versionTitle)return null
  return {role,lang,title:v.versionTitle,source:v.versionSource||null,license:v.license||null,
          segments,sha256:await digest(segments.join('\n'))}
}
export async function parseText(data,expected) {
  if(!expected||data?.ref!==expected||!Array.isArray(data.versions))throw Error('Sefaria вернула другой отрывок')
  const warnings=data.warnings??[]
  if(!Array.isArray(warnings)||warnings.some(w=>!Object.keys(w).length||Object.keys(w).some(k=>!['english','russian'].includes(k))))
    throw Error('Sefaria предупредила о проблеме с оригиналом')
  const versions=data.versions
  const source=versions.find(v=>v.isSource===true)
  if(!source)throw Error('Нет издания оригинала')
  const original=await edition(source,'source',source.actualLanguage||source.language)
  if(!original)throw Error('Текст неполный или пустой')
  const translations=[]
  for(const [lang,family,pick] of [['ru','russian',v=>v.actualLanguage==='ru'||v.languageFamilyName==='russian'],['en','english',isEnglish]]) {
    if(warnings.some(w=>family in w))continue
    const v=versions.find(v=>!v.isSource && pick(v))
    const result=v&&await edition(v,'translation',lang)
    if(result&&result.segments.length===original.segments.length)translations.push(result)
  }
  return {original,translations,warnings:warnings.map(w=>Object.keys(w).join(' '))}
}

async function request(fetcher,url,payload,headers={},signal,timeout=12500) {
  const deadline=AbortSignal.timeout(timeout)
  const res=await fetcher(url,{method:payload?'POST':'GET',credentials:'omit',referrerPolicy:'no-referrer',
    signal:signal?AbortSignal.any([signal,deadline]):deadline,redirect:'error',
    headers:{Accept:'application/json',...(payload?{'Content-Type':'application/json'}:{}),...headers},
    body:payload?JSON.stringify(payload):undefined})
  if(!res.ok){
    const error=Error('Sefaria HTTP '+res.status)
    if(res.status===429)error.retryAfter=Number(res.headers.get('retry-after'))||12
    throw error
  }
  if(res.status===202||res.status===204)return null
  const mime=res.headers.get('content-type')||''
  if(!/application\/json|text\/event-stream/i.test(mime))throw Error('Получена оболочка вместо данных')
  const reader=res.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true})
  let text='',count=0
  try{
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      count+=value.byteLength
      if(count>6_000_000)throw Error('Слишком большой ответ')
      text+=dec.decode(value,{stream:true})
      if(mime.includes('event-stream')&&/\r?\n\r?\n/.test(text)&&text.includes('data:'))break
    }
    text+=dec.decode()
  } finally {await reader.cancel().catch(()=>{})}
  if(mime.includes('event-stream'))text=text.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5)).join('\n')
  const parsed=JSON.parse(text)
  if(parsed?.error)throw Error('Источник отклонил запрос')
  return parsed
}

// The official server is stateless and uses Streamable HTTP (JSON or SSE).
function textsMcp(fetcher,signal) {
  let sequence=0, init
  async function rpc(method,params,notify=false) {
    const id=++sequence
    const msg=await request(fetcher,MCP,{jsonrpc:'2.0',...(!notify?{id}:{}),method,params},
      {Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-03-26'},signal,8500)
    if(!notify&&(!msg?.result||msg.id!==id))throw Error('Нет ответа MCP')
    return msg?.result
  }
  async function connect(){
    await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'jes-sources',version:'0.4.0'}})
    await rpc('notifications/initialized',{},true)
    const {tools}=await rpc('tools/list',{})
    return new Set(tools.map(t=>t.name))
  }
  return async(name,args)=>{
    const allowed=await (init??=connect())
    if(!allowed.has(name))throw Error('Нет метода MCP')
    const result=await rpc('tools/call',{name,arguments:args})
    if(result.isError)throw Error('Запрос MCP не выполнен')
    return JSON.parse(result.content.find(v=>v.type==='text').text)
  }
}

function uniqueHits(rows) {
  const found=new Map()
  for(const item of rows) {
    const ref=cleanRef(item.ref)
    if(!validRef(ref)||found.has(ref))continue
    found.set(ref,{ref,url:anchor(ref),snippet:plain(item.text_snippet).slice(0,200)})
  }
  return [...found.values()].slice(0,8)
}
function rankedLinks(raw,ref,theme,type) {
  const wanted=type==='comment'?theme?.comment:theme?.parallel
  const score=x=>(x.ref===wanted?100:0)+(/^(Rashi on|Bartenura on|Ramban on)/.test(x.ref)?10:0)
    +(['Tanakh','Talmud','Mishnah','Midrash'].includes(x.category)?6:0)
    + (x.type==='parallel'?6:0) + (x.sourceHasEn?1:0)
  return raw.filter(x=>x.ref!==ref&&validRef(x.ref)&&(!x.anchorRef||x.anchorRef===ref||x.anchorRefExpanded?.includes(ref))
      && (type==='comment'?x.category==='Commentary':!['Commentary','Quoting Commentary','Reference'].includes(x.category)))
    .sort((a,b)=>score(b)-score(a)||a.ref.localeCompare(b.ref,'en',{numeric:true}))
}
const recent=new Map()
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let nextCall=0,blockedUntil=0
export function client({fetcher=globalThis.fetch, useMcp=typeof window==='undefined',signal}={}) {
  const trace=[],issues=[]
  const runMcp=textsMcp(fetcher,signal)
  const api=async(path,payload)=>{
    const key=typeof window==='undefined' && globalThis.process?.env?.SEFARIA_API_KEY
    const live=fetcher===globalThis.fetch
    const memo=live&&!payload&&!key
    if(memo&&recent.get(path)?.until>Date.now()){
      trace.push('Кеш API '+path.split('/')[0])
      return recent.get(path).data
    }
    if(live){
      if(blockedUntil>Date.now())throw Error('Sefaria HTTP 429')
      const start=Math.max(nextCall,Date.now())
      nextCall=start+680
      await sleep(start-Date.now())
    }
    const get=()=>request(fetcher,API+path,payload,key?{'x-api-key':key}:{},signal)
    let data
    try { data=await get() }catch(error){
      if(!live||!error.retryAfter)throw error
      blockedUntil=Date.now()+error.retryAfter*1000
      if(error.retryAfter>15)throw error
      await sleep(error.retryAfter*1000+100)
      if(signal?.aborted)throw error
      data=await get()
    }
    if(memo){
      if(recent.size>=20)recent.delete(recent.keys().next().value)
      recent.set(path,{until:Date.now()+90000,data})
    }
    trace.push('API '+(path.startsWith('v3/')?'v3/texts':path.split('/')[0]))
    return data
  }
  const mcp=async(name,args)=>{
    const data=await runMcp(name,args)
    trace.push('MCP '+name)
    return data
  }
  const maybe=async(fn,why)=>{
    try{return await fn()}catch(err){
      if(signal?.aborted)throw err
      issues.push(why+(/^Sefaria HTTP \d+$/.test(err.message)?' · '+err.message:''))
      return null
    }
  }
  async function search(query) {
    const q=clean(query)
    if(!safeTerm(q)||q.length<2)throw Error('Для поиска нужна короткая фраза из источника')
    if(useMcp) {
      const hits=await maybe(async()=>uniqueHits(await mcp('specific_keyword_search',{query:q,size:18})),'Недоступен поиск MCP')
      if(hits?.length)return hits
    }
    const raw=await api('search-wrapper',{query:q,type:'text',field:'exact',slop:0,size:18,
      sort_fields:['pagesheetrank'],sort_method:'score',source_proj:['ref','categories','lang']})
    if(raw.timed_out||!Array.isArray(raw.hits?.hits))throw Error('Поиск не завершён')
    return uniqueHits(raw.hits.hits.map(hit=>({ref:hit._source?.ref,text_snippet:hit.highlight?.exact?.[0]})))
  }
  async function resolve(input) {
    const q=normalizeRef(input)
    let ref
    if(useMcp) {
      const result=await maybe(()=>mcp('validate_refs',{refs:[q]}),'MCP не проверил ссылку')
      if(result?.[0]?.is_valid&&result[0].input===q)ref=result[0].normalized
    }
    if(!ref) {
      const data=await api('ref/'+encodeURIComponent(q))
      if(!data?.is_ref)throw Error('Ссылка не найдена')
      ref=data.normalized
    }
    if(!validRef(ref))throw Error('Ссылка не распознана')
    return ref
  }
  async function passage(ref,related=false) {
    const path='v3/texts/'+encodeURIComponent(ref)+'?version=source'+(related?'':'&version=russian&version=english')+
      '&fill_in_missing_segments=0&return_format=text_only'
    const raw=await maybe(()=>api(path),'Не получен текст через API')
    let work
    if(raw)work=await parseText(raw,ref)
    else if(useMcp) {
      const data=await mcp('get_text',{reference:ref})
      const v=data?.versions?.[0]
      if(data?.ref!==ref||v?.languageFamilyName!=='hebrew'||!v.versionTitle||data.warnings?.length)
        throw Error('Нет проверяемого оригинала MCP')
      const original=await edition(v,'source','he')
      if(!original)throw Error('Пустой текст MCP')
      const translations=[]
      if(!related){
        const en=await maybe(()=>mcp('get_english_translations',{reference:ref}),'Нет перевода MCP')
        const tr=en?.reference===ref&&en.englishTranslations?.[0]
        const translation=tr&&await edition(tr,'translation','en')
        if(translation&&translation.segments.length===original.segments.length)translations.push(translation)
      }
      work={original,translations,warnings:['Нет данных API об издании и лицензии']}
    } else throw Error('Текст не получен')
    return {ref,url:anchor(ref),...work}
  }
  async function connections(ref,theme){
    let raw=await maybe(()=>api('links/'+encodeURIComponent(ref)+'?with_text=0'),'Связи API недоступны')
    if(!Array.isArray(raw)&&useMcp)raw=await maybe(()=>mcp('get_links_between_texts',{reference:ref,with_text:'0'}),'Связи MCP недоступны')
    if(!Array.isArray(raw))return {comment:null,parallel:null}
    async function pick(type){
      const seen=new Set()
      for(const row of rankedLinks(raw,ref,theme,type)){
        if(seen.has(row.ref))continue
        if(seen.size===3)break
        seen.add(row.ref)
        const link=await maybe(()=>passage(row.ref,true),'Пропущен непроверенный связанный отрывок')
        if(link)return {...link,category:row.category,relation:row.type||'related'}
      }
      return null
    }
    const [comment,parallel]=await Promise.all([pick('comment'),pick('parallel')])
    return {comment,parallel}
  }
  async function ask(input) {
    const {ref,query,quote,lang,topic}=input
    let matches=[],theme=topicFor(clean(topic||''))
    try{
      let selection=ref||theme?.ref
      if(!selection){
        if(!query)throw Error('Нет поисковой фразы')
        matches=await search(query)
        selection=matches[0]?.ref
        if(!selection)throw Error('Совпадений нет')
      }
      const canonical=await resolve(selection)
      theme=topics.find(t=>t.ref===canonical)
      const main=await passage(canonical)
      const fragment=quote??(query||theme?.fragment||'')
      const language=lang||(/[а-яё]/i.test(fragment)?'ru':/[a-z]/i.test(fragment)?'en':main.original.lang)
      const selected=language!==main.original.lang?main.translations.find(t=>t.lang===language):main.original
      const check=compareQuote(fragment,selected?.segments)
      const links=await connections(canonical,theme)
      return {ok:true,ref:canonical,url:main.url,topic:theme?.id,at:new Date().toISOString(),
        original:main.original,translations:main.translations,warnings:main.warnings,queryResults:matches,
        check:{...check,fragment,edition:selected?.title??null,lang:language},
        ...links,trace,issues:[...new Set(issues)]}
    }catch(error){
      if(signal?.aborted)throw error
      return {ok:false,check:{status:'unverified'},issues:[...new Set([...issues,error.message])],queryResults:matches,trace}
    }
  }
  return {ask,search,resolve,passage,connections,trace}
}
