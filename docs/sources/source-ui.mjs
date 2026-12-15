import {client,normalizeRef} from './sources.mjs'
import {topics,topicFor} from './topics.mjs'
const $=id=>document.getElementById(id)
const out=$('out')
const el=(tag,txt,cls='')=>{let e=document.createElement(tag);e.className=cls;if(txt)e.textContent=txt;return e}
function link(t,url){const a=el('a',t+' ↗');a.href=url;a.rel='noopener noreferrer';a.target='_blank';return a}
function button(t,action){const b=el('button',t);b.type='button';b.onclick=action;return b}
const meta=v=>[v.title,v.license||'Лицензия не указана'].join(' · ')
const labels={exact:'Точное совпадение',normalized:'Совпадают слова. Огласовки, регистр и пунктуация не проверены',
  mismatch:'Нет совпадения в этом издании',unverified:'Цитата не подтверждена'}
const snapshots=fetch('verified.json').then(r=>r.json()).catch(()=>[])
let controller
function save(data){
  const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  const a=el('a');a.href=u;a.download='JES-Sefaria.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)
}
function render(result,topic,cache=false){
  out.replaceChildren()
  const main=el('article','','sheet'),bar=el('div','','bar')
  bar.append(link(result.ref,result.url),button('Печать',()=>window.print()),button('Скачать данные',()=>save(result)))
  main.append(el('small',cache?'Сохранённая сверка · '+result.checked.slice(0,10):'Sefaria · Текст издания'),bar)
  if(cache) {
    const excerpt=el('blockquote',result.fragment);excerpt.dir='rtl';excerpt.lang='he'
    main.append(excerpt,el('p',result.edition+' · '+(result.license||'Условия у издателя'),'fine'))
    main.append(el('p','На дату выпуска проверен только этот фрагмент. Живой запрос не выполнен.'))
    if($('quote').value)main.append(el('p','Новая цитата по снимку не проверялась.','badge no'))
  }else{
    const original=result.original
    for(const text of original.segments){let b=el('blockquote',text);b.dir='auto';b.lang=original.lang;main.append(b)}
    main.append(el('p',meta(original),'fine'))
    if(result.check.fragment){
      const tag=el('p',labels[result.check.status],'badge '+(['exact','normalized'].includes(result.check.status)?'':'no'))
      main.append(tag,el('p','Фрагмент для сверки · '+result.check.fragment,'fine'))
    }
    const tr=result.translations[0]
    if(tr){
      main.append(el('small',tr.lang==='ru'?'Русский перевод':'Английский перевод · русский не получен'),
        el('blockquote',tr.segments.join(' '),'translation'),el('p',meta(tr),'fine'))
    }else main.append(el('p','Перевод издания не получен.'))
    const details=el('details')
    details.append(el('summary','Сведения о сверке'),el('p',result.at+' · '+result.trace.join(' → '),'fine'),
     el('p','SHA-256 · '+original.sha256,'fine'),el('p',original.source||'','fine'))
    if(result.issues.length)details.append(el('p',result.issues.join(' · ')))
    main.append(details)
  }
  out.append(main)
  const grid=el('div','','grid')
  for(const [key,head] of [['comment','Комментарий'],['parallel','Связанный текст']]){
    const x=result[key],box=el('article')
    box.append(el('small',head))
    if(x){
      const title=el('p');title.append(link(x.ref,x.url));box.append(title)
      if(x.savedAt)box.append(el('p','Связь сверена '+x.savedAt.slice(0,10)+' · '+x.edition,'fine'))
      else if(!cache){
        const text=x.original.segments[0]
        const excerpt=el('p',text.length>220?text.slice(0,218)+'…':text)
        excerpt.dir='auto';box.append(excerpt,el('p',meta(x.original),'fine'))
      } else box.append(el('p',x.edition,'fine'))
    }else box.append(el('p','Проверенную связь получить не удалось.'))
    grid.append(box)
  }
  out.append(grid)
  if(topic){const b=el('article','','sheet');b.append(el('small','Вопрос JES · педагогическая интерпретация'),el('h2',topic.prompt));out.append(b)}
  if(result.queryResults?.length>1){
    const row=el('div','','chips')
    for(const hit of result.queryResults.slice(1))row.append(button(hit.ref,()=>{ $('query').value=hit.ref;run() }))
    out.append(el('h3','Другие результаты'),row)
  }
}
async function run(){
  controller?.abort()
  const ctl=controller=new AbortController()
  const q=$('query').value.trim(), quote=$('quote').value.trim()
  const source=client({useMcp:false,signal:ctl.signal})
  let ref
  try{ref=normalizeRef(q)}catch{}
  const theme=topicFor(ref||q)
  const status=$('status')
  if(!ref&&!theme&&/[а-яё]/i.test(q)){
    out.replaceChildren()
    status.textContent='В указателе тем совпадений нет. Полнотекстовый поиск доступен на иврите и английском.'
    return
  }
  status.textContent='Сверяем издание и связанные тексты…'
  out.replaceChildren()
  const lang=/[а-яё]/i.test(quote)?'ru':/[a-z]/i.test(quote)?'en':undefined
  try{
    const result=await source.ask({ref,topic:theme?.id,query:ref||theme?undefined:q,quote:quote||undefined,lang})
    if(ctl.signal.aborted)return
    if(!result.ok)throw Error(result.issues.at(-1))
    if(!result.comment||!result.parallel){
      const pack=await snapshots
      if(ctl.signal.aborted)return
      const item=pack.find(x=>x.ref===result.ref)
      for(const key of ['comment','parallel']){
        if(!result[key]&&item?.[key])result[key]={...item[key],savedAt:item.checked}
      }
    }
    render(result,topics.find(t=>t.id===result.topic))
    status.textContent='Получено из Sefaria · '+result.ref
  }catch(e){
    const pack=await snapshots
    if(ctl.signal.aborted)return
    const item=pack.find(x=>x.id===theme?.id)
    if(item&&(!ref||ref===item.ref)){status.textContent='Открыта проверенная копия JES.';render(item,theme,true)}
    else status.textContent='Источник не подтверждён. '+e.message
  }
}
for(const t of topics)$('chips').append(button(t.title,()=>{ $('query').value=t.title;$('quote').value='';run()}))
document.querySelector('form').onsubmit=e=>{e.preventDefault();run()}
function init(){
  const raw=location.hash.slice(1)
  const params=new URLSearchParams(raw)
  const t=topics.find(x=>x.id===raw)
  // An incoming link may contain a public reference or topic, never a free-form prompt.
  let ref
  try{if(params.has('ref'))ref=normalizeRef(params.get('ref'))}catch{$('status').textContent='Некорректная ссылка';return}
  $('query').value=ref||t?.title||'Дружба';$('quote').value=''
  run()
}
window.addEventListener('hashchange',init)
init()
