// Same rules in the plugin, the offline workbench and the public edition.
export const ruleSets = {
  manual:['brief','goals','feedback','ideas','adapt','methods','review'],
  jewish:['sources'], game:['game'], digitalGame:['studio','opengame'],
  visual:['visual','styles','identity','visual-qa'], cast:['characters'], objects:['objects'],
  comic:['comic','characters'], video:['video'], slides:['slides'], image:['images'], stickers:['stickers'],
  discussion:['discussion'], workshop:['workshop'], event:['event'], hebrew:['hebrew'],
  recall:['recall'], editing:['de-ai']
}
export function normalize(value) {
  return String(value??'').normalize('NFC').toLowerCase().replace(/ё/g,'е').replace(/[\p{P}\p{Z}\s]+/gu,' ').trim()
}
const words=s=>new Set(normalize(s).split(' ').filter(x=>x.length>2&&!['для','как','что','без','его','это','при','или','все','она','чем','лет','минут','нужен','детей'].includes(x)).map(x=>x.slice(0,5)))
function overlap(query,s){
  const pool=words(s)
  return [...query].filter(w=>pool.has(w)).length
}
const top=(rows,score,n=3)=>rows.map(r=>[r,score(r)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0])
const media=['game','slides','comic','video','image','stickers','screen','text','print','oral','workshop','movement','discussion','event','hebrew','recall']
const mapped={html:'screen',htm:'screen',svg:'image',png:'image',jpg:'image',jpeg:'image',webp:'image',pptx:'slides',mp4:'video',webm:'video',pdf:'print'}
// Offer up to one useful match per format. A missing technique needs a fresh search.
function practice(job,db,types,holy,q){
  const choices=[],requested=[],search=[]
  const available=Math.min(job.minutes,job.activityMinutes??job.minutes)
  if(!Number.isInteger(available)||available<1)throw Error('Проверь время блока')
  const hands=/мастер класс|мастерск|руками|изготов|поделк|вырез|смастер|сплести|роспис/.test(q)
  const move=/подвижн|двигательн|энердж|разминк|эстафет|залип|сплочен|тимбилд|командн.{0,4} игр/.test(q)
  const limits=normalize(job.constraints||'')+' '+q
  const oneMedium=types.size&&[...types].every(t=>['image','stickers','video','slides','comic','print','text'].includes(t))
  for(const kind of ['workshop','movement']){
    const craft=kind==='workshop'
    if(craft&&(holy||/без (мастер|подел|материал|реквизит|инвентар)|не (надо |нужен )?мастер/.test(limits)))continue
    if(!craft&&/без (игр|движен|активн|подвижн)|не (надо |нужны )?(подвижн|игр)/.test(limits))continue
    const direct=types.has(kind)||(craft?hands:move)
    if(direct)requested.push(kind)
    if(!direct&&(oneMedium||types.has('movement')||types.has('workshop')||hands||move))continue
    const ranked=top(db.activities.filter(a=>a.kind===kind&&a.age<=job.age&&a.minutes<=available&&
       (!holy||a.quiet)&&(!/без инвентар|без реквизит/.test(limits)||a.id!=='relay')),a=>{
      if(craft&&/кулинар|выпеч|готовить|вышив|вязани|керамик|гончар|глин[уыа]|бисер/.test(q))return 0
      const hits=t=>new Set(normalize(t).match(new RegExp(a.match,'gu'))||[]).size
      const score=hits(job.topic)*3+hits(job.goal)*5
      if(score)return score
      if(!direct)return 0
      if(craft&&/бумаг|поделк/.test(q)&&a.id==='zine')return 1
      return !craft&&(a.id==='mirror'||a.id==='pause')?1:0
    },1)
    if(ranked.length)choices.push(ranked[0].id)
    else if(direct)search.push(kind)
  }
  return {choices,requested,search}
}
export function plan(job,db){
  if(typeof job.topic!=='string'||!job.topic.trim()||job.topic.length>2000)throw Error('Нужна короткая тема без персональных данных')
  const q=normalize(job.topic+' '+(job.goal||''))
  const manual=job.kind!=='edit'
  if(job.kind&& !['lesson','edit'].includes(job.kind))throw Error('Неизвестный тип работы')
  if(manual&&(!Number.isInteger(job.age)||job.age<1||job.age>120||!Number.isInteger(job.minutes)||job.minutes<1))throw Error('Проверь младший возраст и минуты')
  const output=job.outputs??[]
  if(!Array.isArray(output)||!output.every(x=>typeof x==='string'))throw Error('Ожидался перечень файлов')
  const formats=job.formats??[]
  if(!Array.isArray(formats)||formats.some(k=>!media.includes(k)))throw Error('Неизвестный формат')
  const types=new Set(formats)
  for(const name of output){
    const type=mapped[name.split('.').at(-1).toLowerCase()]
    if(type)types.add(type)
  }
  const holy=job.shabbat===true||job.shabbat!==false&&/шаббат|суббот|йом тов/.test(q)&&!(/до начала шаббат|будн|заранее к шаббат|до шаббат|подготовк.{1,2} к шаббат|в пятницу до/.test(q))
  if(holy&&[...types].some(t=>['screen','slides','video'].includes(t)))throw Error('На Шаббат перенеси цифровую часть в подготовку и собери устные варианты')
  if(holy)types.add('oral')
  if(manual&&!types.size&&job.activities!==false){
    if(/мастер класс|мастерск|поделк/.test(q)&&!/без мастер|без подел|не нужен мастер/.test(q))types.add('workshop')
    if(/подвижн|двигательн|эстафет|разминк/.test(q)&&!/без подвиж|без игр|без движен/.test(q))types.add('movement')
  }
  if(manual&&!types.size){types.add('game');types.add('screen')}
  if(manual&&types.has('game')&&!holy&&![...types].some(t=>['oral','print','workshop','movement','discussion'].includes(t)))types.add('screen')
  if((job.cast||job.objects?.length)&&![...types].some(t=>['comic','slides','image','stickers','video','screen','print'].includes(t)))types.add('image')
  const visual=[...types].some(k=>['slides','comic','video','image','stickers','screen','print'].includes(k))
  const candidates=top(db.profiles,r=>{
    if(!r.match)return 0
    const hits=s=>new Set(normalize(s).match(new RegExp(r.match,'giu'))||[]).size
    return 3*hits(job.goal)+hits(job.topic)
  })
  const picked=job.profile?db.profiles.find(r=>r.id===job.profile):candidates[0]||db.profiles.at(-1)
  if(!picked)throw Error('Неизвестное действие')
  const keys=new Set(['rebbe-review'])
  const activities=manual&&job.activities!==false ? practice(job,db,types,holy,q) : {choices:[],requested:[],search:[]}
  if(activities.choices.length||activities.requested.length){
    keys.add('activities')
    for(const id of activities.choices)keys.add(db.activities.find(a=>a.id===id).kind)
    for(const kind of activities.requested)keys.add(kind)
  }
  const add=kind=>ruleSets[kind]?.forEach(k=>keys.add(k))
  add(manual?'manual':'editing')
  if(job.jewish!==false||holy||/(?:^| )тор[ауые](?: |$)|евре|пиркей|сефари|мицв|цдак|иврит/.test(q))add('jewish')
  for(const type of types)add(type)
  if(manual){
    for(const c of candidates)if(['hebrew','workshop','recall'].includes(c.id))add(c.id)
    if(picked.id==='debate')add('discussion')
    if(/шаббатон|лагер|праздник/.test(q))add('event')
  }
  if(visual)add('visual')
  if(job.cast||types.has('video'))add('cast')
  if(job.objects?.length)add('objects')
  const digital=types.has('game')&&types.has('screen')&&!holy
  if(digital)add('digitalGame')
  const ageMatch=s=>s.age==='Все'||s.age.split('–').map(Number).every((n,i)=>i?job.age<=n:job.age>=n)
  const terms=words([q,picked.when,picked.effect].join(' '))
  const styles=visual?top(db.styles.filter(ageMatch),s=>{
    const i=picked.styles.indexOf(s.id)
    const field=types.has('comic')?s.panels:types.has('slides')?s.slide:types.has('video')?s.camera:s.game
    return (i<0?0:30-i*6)+overlap(terms,[s.name,s.task,s.setting,s.game,s.panels].join(' '))+3*overlap(terms,field)
  }):[]
  if(visual&&job.style){
    const explicit=db.styles.find(s=>s.id===job.style)
    if(!explicit)throw Error('Неизвестный номер карточки')
    styles.unshift(explicit)
  }
  const style=visual?styles[0]||db.styles.find(s=>s.id==='10'):null
  const method=manual?db.methods.find(m=>m.id===picked.method):null
  if(manual&&!method)throw Error('Метод недоступен')
  const modes=digital?picked.modes:[]
  const assets=(job.objects??[]).map(id=>{
    if(!db.objects.includes(id))throw Error('Нет эталона '+id)
    return 'art/o'+id+'.txt'
  })
  const paths=[...keys].map(id=>id+'.txt')
  for(const id of activities.choices)paths.push('activities/'+id+'.txt')
  if(style)paths.push('art/route.txt','art/s'+style.id+'.txt',...assets,...assets.map(a=>a.replace('.txt','.svg.txt')))
  if(manual)paths.push('paths/'+picked.id+'.txt')
  const files=paths.map(path=>{
    if(!db.hashes[path])throw Error('Нет обязательного материала '+path)
    return {path,sha256:db.hashes[path]}
  })
  return {version:db.version,revision:db.revision,kind:manual?'lesson':'edit',timing:job.minutes,commitment:job.commitment??null,
    formats:[...types],shabbat:holy,profile:manual?picked.id:null,action:manual?picked.effect:'Сохранить смысл исходника',method:method?.id??null,
    style:style?.id??null,styleEffect:style?(types.has('comic')?style.panels:types.has('slides')?style.slide:types.has('video')?style.camera:style.game):null,
    modes,activities,options:manual?3:0,files,modules:[...keys],possibleStyles:[...new Set(styles.map(s=>s.id))].slice(0,3),
    methodCandidates:method?[method.id,...top(db.methods.filter(m=>m.id!==method.id),m=>overlap(terms,m.info+' '+m.tags.join(' '))+(method.related.includes(m.id)?1:0)+(candidates.some(x=>x.method===m.id)?2:0),2).map(m=>m.id)]:[],
    gameCandidates:digital?top(db.games,g=>overlap(terms,g.info)).map(g=>g.id):[]}
}

// Structural checks only. An absent observation never turns into a positive result.
export function inspectLesson(p,lesson){
  const fixes=[], repaired=[]
  const fail=m=>fixes.push(m)
  const filled=x=>typeof x==='string'&&x.trim().length>0
  const has=(x,fields)=>fields.every(f=>filled(x?.[f]))
  if(!Array.isArray(lesson.paths)||lesson.paths.length!==3)fail('Нужны основной путь, А и Б')
  if(!Array.isArray(lesson.goals)||!lesson.goals.length)fail('Нет задач')
  const goals=Array.isArray(lesson.goals)?lesson.goals:[]
  const observable=g=>has(g,['action','sign','probe','question'])
  if(goals.filter(observable).length<=goals.length/2||goals.some(g=>g?.key!==false&&!observable(g)))fail('Проверь большинство задач и каждую ключевую')
  if(!has(lesson,['title','goal','transfer','sourceAction']))fail('Нужны название, цель, самостоятельная проба и применение источника или материала')
  const kinds=new Set(), actions=new Set()
  for(const [i,path] of (Array.isArray(lesson.paths)?lesson.paths:[]).entries()){
    const n=['Основной','А','Б'][i]
    if(!has(path,['kind','when','materials','line','action','consequence']))fail(n+' · допиши условия, материалы, реплику, действие и последствие')
    kinds.add(normalize(path?.kind));actions.add(normalize(path?.action))
    if(!Array.isArray(path?.steps)||!path.steps.length||path.steps.some(s=>!Number.isInteger(s?.min)||s.min<=0||!filled(s.text))||path.steps.reduce((a,s)=>a+s.min,0)!==p.timing)fail(n+' · проверь длительность и шаги')
    if(p.shabbat&&path?.equipment==='screen')fail(n+' · проверь субботние ограничения')
    if(!['none','paper','screen'].includes(path?.equipment))fail(n+' · укажи оборудование')
  }
  if(kinds.size!==3||actions.size!==3)fail('Варианты повторяют друг друга')
  if(!Array.isArray(lesson.paths)||!lesson.paths.some(x=>x?.equipment==='none'))fail('Нет пути без техники и печати')
  if(!has(lesson,['level','methodUse'])||lesson.method!==p.method)fail('Не зафиксированы уровень и применение выбранного метода')
  if(p.modules.includes('studio')&&lesson.paths?.[0]?.equipment!=='screen')fail('Потерян экран')
  if(p.style&&(lesson.style!==p.style||!has(lesson,['visualUse'])))fail('Потеряно визуальное решение')
  if(p.modes.some(m=>!lesson.modes?.includes(m)))fail('Потеряна механика')
  if(p.commitment){
    for(const k of ['goal','transfer','visualUse','methodUse'])if(p.commitment[k]&&normalize(lesson[k])!==normalize(p.commitment[k]))fail('Изменилось согласованное поле '+k)
    if(p.commitment.actions?.some((a,i)=>normalize(a)!==normalize(lesson.paths?.[i]?.action)))fail('Потеряно согласованное действие')
    if(p.commitment.signs?.some((s,i)=>normalize(s)!==normalize(goals[i]?.sign)))fail('Изменился критерий')
  }
  if(p.modules.includes('sources')&&!has(lesson.source,['edition','ref','quote','comment','parallel','translation','date','url']))fail('Неполный источник')
  return {fixes,repaired}
}

export function evidenceStatus(p,outputDigest,evidence,expected){
  const pending=[]
  if(!evidence||evidence.digest!==outputDigest||!outputDigest)return ['Сверить текущий экспорт']
  if(!evidence.planReview||!evidence.finalReview)pending.push('JES Rebbe Review до и после')
  if(p.modules.includes('sources')&&evidence.quote!=='matched')pending.push('Сверить текст и атрибуцию')
  if(p.modules.includes('visual-qa')){
    if(!expected?.length||!expected.every(id=>evidence.seen?.includes(id)))pending.push('Осмотреть все состояния')
    if(!evidence.visual)pending.push('Visual QA')
  }
  if(p.modules.includes('studio')&&!evidence.game)pending.push('Запустить игру')
  return pending
}
