// Node 20+. All lesson data are inert JSON. Never evaluate code delivered by a lesson.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {dirname,join} from 'node:path'
import {createHash} from 'node:crypto'
import {plan,inspectLesson,evidenceStatus} from './workflow.mjs'
import {review} from './review.mjs'
import {inspectGame,repairGraph,playThrough} from './screen.mjs'
import {compareQuote,client} from './sources.mjs'
import {validate} from './studio-core.mjs'
const folder=dirname(fileURLToPath(import.meta.url))
const read=path=>readFileSync(path,'utf8').replace(/\r\n/g,'\n').trim()
const lib=name=>read(join(folder,name))
const parse=path=>JSON.parse(read(path))
const print=x=>JSON.stringify(x,null,2)
const sha=s=>createHash('sha256').update(s).digest('hex')
const digest=x=>sha(JSON.stringify(x))
const safe=x=>JSON.stringify(x).replaceAll('<','\\u003c')
const escape=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const emit=(dir,name,body)=>writeFileSync(join(dir,name),body.trim()+'\n','utf8')
const check=(ok,message)=>{if(!ok)throw Error(message)}
export const db=JSON.parse(lib('registry.json'))
export const fixture=JSON.parse(lib('screen.json'))
const snapshots=[fixture.sourceRecord,...JSON.parse(lib('verified.json'))]
// Only an explicit public citation may leave the workspace. Client validates the ref.
async function extendSources(lesson){
  if(!lesson.source||verifyQuote(lesson))return
  const {ref,quote,edition,url,date}=lesson.source
  const result=await client({signal:AbortSignal.timeout(45000)}).ask({ref,quote,lang:'he'})
  if(result.ok&&result.ref===ref&&result.url===url&&result.original.title===edition&&result.at.slice(0,10)===date&&
      ['exact','normalized'].includes(result.check.status)){
    snapshots.push({ref,edition,fragment:quote,url,checked:date})
  }
}
export function lock(brief){
  const {revision,...index}=db
  check(digest(index)===revision,'Повреждён индекс')
  for(const [name,hash] of Object.entries(db.local))check(sha(lib('../'+name))===hash,'Обновите сборку · '+name)
  const p=plan(brief,db)
  const content=p.files.map(({path})=>{
    if(path.startsWith('paths/')||path.startsWith('activities/'))return db.packs[path]
    if(path==='art/route.txt')return db.route
    if(path.startsWith('art/'))return lib('../visual/'+path.slice(4).replace('.svg.txt','.svg'))
    return lib('../references/'+path.replace('.txt','.md'))
  })
  const intent={brief,plan:p,loaded:content.map(sha)}
  return {...intent,id:digest(intent),reading:content}
}
function verifyQuote(l){
  const s=l.source
  const r=snapshots.find(x=>x.ref===s?.ref&&x.edition===s.edition&&x.url===s.url&&x.checked.slice(0,10)===s.date&&
    ['exact','normalized'].includes(compareQuote(s.quote,[x.fragment]).status))
  return !!r
}
function guide(l,p){
  const out=[],html=[]
  function add(tag,x){
    out.push(x)
    const str=escape(x).replace(/https:\/\/www\.sefaria\.org\/[\w.]+/g,u=>'<a href="'+u+'">'+u+'</a>')
    html.push('<'+tag+'>'+str+'</'+tag+'>')
  }
  const line=x=>add('p',x)
  add('h2',l.title+' · '+p.timing+' мин')
  line(l.level);line(l.goal);line(l.methodUse)
  line('Выберите один из трёх путей. Время вариантов не складывается.')
  for(const path of l.paths){
    add('h3',path.kind+' · '+p.timing+' мин')
    line(path.when+' '+path.materials)
    line('Первая реплика · «'+path.line+'»')
    line(path.action+' '+path.consequence)
    let t=0
    for(const s of path.steps){
      const start=t;t+=s.min
      line(String(start).padStart(2,'0')+'–'+String(t).padStart(2,'0')+' · '+s.text)
    }
  }
  add('h3','Работа с источником')
  if(p.modules.includes('sources')){
    const s=l.source
    line(s.ref+' · '+s.edition+' · '+s.date+' · '+s.url)
    add('bdi',s.quote);line(s.translation);line(s.comment);line(s.parallel)
    if(s.edition==='Torat Emet 357')line('Torat Emet · CC BY-NC · toratemetfreeware.com')
  }
  line(l.sourceAction)
  if(l.extension)line(l.extension)
  add('h3','Проверка без подсказки')
  line(l.transfer);if(l.key)line(l.key)
  for(const g of l.goals){
    line([g.action,g.sign,g.probe,g.question].filter(Boolean).join(' '))
    line('Первая попытка ____   Финал ____   Самостоятельно / с помощью / пока не получилось / вне наблюдения.')
  }
  if(l.cards?.length){
    html.push('<div class="printcards">')
    add('h2','Карточки')
    for(const c of l.cards)add('section',c)
    html.push('</div>')
  }
  for(const id of l.activities??[]){
    check(p.activities.choices.includes(id),'Проверь соответствие практикума замыслу')
    const activity=db.activities.find(a=>a.id===id)
    add('h3','К подготовке · '+activity.name)
    line(activity.video[2])
    for(const [label,url] of activity.links){
      out.push(label+' · '+url)
      html.push('<p><a href="'+escape(url)+'">'+escape(label)+'</a></p>')
    }
  }
  add('h3','Источники и авторство')
  line('Методика · Gareth Manning, CC BY-SA 4.0. Адаптация JES · '+db.methods.find(m=>m.id===p.method).url)
  if(p.modes.length)line('Игровые механики · https://rnekhoda.github.io/jes/library/play.txt')
  return {html:html.join('\n'),text:out.join('\n\n')}
}
function checkStudio(d){
  validate(d)
  if(d.mode==='story'){
    const seen=new Set([0])
    for(const [i,row] of d.items.entries()){
      check(seen.has(i),'Недостижимая сцена '+i)
      check(new Set(row[2]).size===row[2].length||row[2].every(k=>k===-1),'Ложная развилка')
      for(const to of row[2])seen.add(to)
    }
    check(seen.size>2&&new Set(d.items[0][2]).size>1,'Нет развилки')
  }
}
export function compile(record,data){
  const fresh=lock(record.brief)
  check(digest(record)===digest(fresh),'Замысел или прочитанные карточки изменились. Пересоберите план.')
  const p=fresh.plan,l=data.lesson
  check(p.kind==='lesson'&&l,'Нужно пособие')
  if(data.brief)check(digest(data.brief)===digest(record.brief),'Другой бриф')
  const problems=inspectLesson(p,l).fixes
  check(!problems.length,problems.join('\n'))
  const media=p.modules.includes('visual-qa')?'visual':'text'
  const pre=review({...data.preflight,phase:'plan',medium:media},record.brief.artDirection)
  check(!pre.fix.length,pre.fix.join(', '))
  if(p.modules.includes('sources'))check(verifyQuote(l),'Нет совпадения цитаты, ссылки, сверки и издания в сохранённых источниках')
  const manual=guide(l,p)
  const files={'guide.txt':manual.text}
  const repairs=[],pending=[...pre.pending]
  let game,expected=['guide'],runs=0
  if(p.modules.includes('studio')){
    game=data.game
    check(game,'Нет игровых данных')
    if(p.profile==='chat'){
      check(l.cards?.length===3&&l.cards[0].includes(' · ')&&l.cards[1].includes(' · '),'Для этой сцены нужны три карточки')
      const before=inspectGame(game)
      if(before.length){
        game=repairGraph(game)
        const after=inspectGame(game)
        check(!after.length,'После исправления · '+after.join(', '))
        repairs.push({was:before,rechecked:after})
      }
      check(l.cards[0].includes(game.sort.items[0][1][game.sort.items[0][2]]),'Ключ не совпадает с исходной репликой')
      const report=playThrough(game);runs=report.runs;expected=report.views
      const core=[lib('studio-core.mjs'),lib('screen.mjs').replace(/^import .*$/gm,'')].join('\n').replaceAll('export ','')
      const values={CORE:core,GUIDE:manual.html,DATA:safe({lesson:{cards:l.cards},game})}
      files['index.html']=lib('screen.html').replace(/@@(CORE|GUIDE|DATA)@@/g,(_,k)=>values[k])
      if(p.style!=='27'){
        const [ink,first,second]=db.styles.find(s=>s.id===p.style).palette.split(' ')
        const theme='body{--ink:color-mix(in srgb,#'+ink+' 55%,black);--lime:color-mix(in srgb,#'+first+' 35%,white);--pink:color-mix(in srgb,#'+second+' 45%,white)}'
        files['index.html']=files['index.html'].replace('</style>',theme+'</style>')
      }
      check(!files['index.html'].includes('@@')&&files['index.html'].includes(values.DATA)&&files['index.html'].includes(core),'Сбой сборки игры')
      // Supply the exact on-screen contract to text-only clients from the same data as the player.
      const ui=files['index.html']
      const times=[...ui.matchAll(/bubble\('([^']+)',L\.cards\[(\d+)\][^\n]*?,'(\d\d:\d\d)'/g)]
      check(times.length===2&&times.every(([,who,i])=>l.cards[i].startsWith(who+' · ')||i==='1'&&l.cards[i].startsWith('За минуту до этого · ')),'Сверьте авторов реплик')
      const [previous,current]=times.map(([,who,i,time])=>[time,who,l.cards[i].split(' · ')[1]].join(' · '))
      const sort=game.sort.items[0],story=game.story.items
      files['guide.txt']=[
        l.title+' · памятка ведущему',
        'Мика, Лёва и Даня участвуют в вымышленной переписке. Сначала покажите только сообщение Мики.',
        current,sort[0]+' '+sort[1].join(' / '),
        story[0][0]+' '+story[0][1].join(' / '),
        'В обоих случаях над сообщением Мики появляется прежняя строка. '+previous,
        ...[1,2].map(i=>story[i][3]+' '+story[i][0]+' '+story[i][1].join(' / ')),
        'Сначала свой ответ про ключ. Затем для сравнения · '+game.final.map(r=>r[0]).join(' / '),
        'Два признака, без числового порога. '+l.goals.map(g=>g.sign).join(' '),
        'Пособие для проведения занятия',manual.text
      ].join('\n\n')
    }else{
      checkStudio(game)
      check(p.modes.includes(game.mode),'Нужен режим из замысла')
      const style=db.styles.find(s=>s.id===p.style)
      const [ink,accent,bg]=style.palette.split(' ')
      const skin='<style>body{border-top:8px solid #'+accent+'}#title{border-left:10px solid #'+bg+';padding-left:.5em}#progress{background:#'+ink+';color:white;padding:.35em}</style>'
      files['index.html']=lib('studio.html').replace('</head>',()=>skin+'</head>').replace('id="custom">null',()=>'id="custom">'+safe(game)).replaceAll('href="../','href="https://rnekhoda.github.io/jes/')
      check(files['index.html'].includes(safe(game))&&files['index.html'].includes(skin),'Не загружены данные или палитра')
      expected.push(...game.items.map((_,i)=>'item'+i),'end')
      expected.push('reset','style')
    }
  }
  for(const name of record.brief.outputs??[])if(!Object.hasOwn(files,name))pending.push('Требуется отдельный экспорт и проверка · '+name)
  for(const f of p.formats)if(['comic','slides','image','stickers','video','print'].includes(f))pending.push('Проверить отдельный носитель · '+f)
  const hash=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,sha(v.trim()+'\n')]))
  const report={plan:record.id,hash,digest:digest({plan:record.id,hash}),expected,runs,repairs,pending}
  return {report,files}
}
export function inspectOutput(record,product,dir,observations){
  const r=product.report,p=record.plan
  for(const [k,v] of Object.entries(r.hash))check(sha(readFileSync(join(dir,k)))===v,'Изменившийся или неполный экспорт · '+k)
  const seen=Object.keys(observations?.views??{}).filter(k=>typeof observations.views[k]==='string'&&observations.views[k].trim().length>5)
  const post=review({...observations?.scene,phase:'export',medium:p.modules.includes('visual-qa')?'visual':'text',
    checkedId:observations?.digest,exportId:r.digest,expected:r.expected,seen},record.brief.artDirection)
  const evidence={digest:observations?.digest,seen,quote:'matched',planReview:!r.pending.length,
    finalReview:post.state==='reported'&&seen.includes('guide'),visual:post.state==='reported',game:r.runs>0||seen.includes('reset')&&seen.includes('end')}
  const pending=[...new Set([...r.pending,...post.pending,...post.fix,...evidenceStatus(p,r.digest,evidence,r.expected)])]
  return {...r,pending,state:post.fix.length?'revise':pending.length?'unverified':'reported'}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [cmd,a,b,c,d]=process.argv.slice(2)
  if(cmd==='plan'){
    const result=lock(parse(a));writeFileSync(b,print(result)+'\n',{flag:'wx'})
    console.log(result.id,result.plan.profile,result.plan.modules)
  }else if(['make','check','demo'].includes(cmd)){
    const demo=cmd==='demo',dest=demo?a:c
    const record=demo?lock(fixture.brief):parse(a)
    const data=demo?fixture:parse(b)
    if(!demo&&record.plan.modules.includes('sources')&&data.lesson?.source)await extendSources(data.lesson)
    const product=compile(record,data)
    if(cmd!=='check'){
      mkdirSync(dest,{recursive:true})
      for(const [k,v] of Object.entries(product.files)){
        if(!demo&&existsSync(join(dest,k)))throw Error('Для новой версии выберите пустой каталог')
        emit(dest,k,v)
      }
    }
    const result=inspectOutput(record,product,dest,d?parse(d):null)
    if(!demo&&cmd!=='check')emit(dest,'report.json',print(result))
    console.log(result.state,result.runs,'paths',result.digest,result.pending)
    if(cmd==='check'&&result.state!=='reported')process.exitCode=2
  }else throw Error('plan brief.json plan.json | make plan.json lesson.json directory | check plan.json lesson.json directory observations.json')
}
