// Run from the repository root. No network, external scripts or credentials.
import {strict as assert} from 'node:assert'
import {readFileSync as file} from 'node:fs'
import {createHash} from 'node:crypto'
import vm from 'node:vm'
import {db,lock,compile,fixture,inspectOutput} from '../plugins/jes/skills/jes/scripts/run.mjs'
import {plan} from '../plugins/jes/skills/jes/scripts/workflow.mjs'
const read=p=>file(p,'utf8').replace(/\r\n/g,'\n').trim()
const root='docs/v/'+db.version+'/'
assert.equal(db.methods.length,165);assert.equal(db.games.length,475)
assert.equal(db.styles.length,34)
for(const [path,h] of Object.entries(db.hashes))assert.equal(createHash('sha256').update(read(root+path)).digest('hex'),h,path)
for(const name of ['studio','screen'])assert.ok(read('docs/'+name+'/index.html').includes(read('plugins/jes/skills/jes/scripts/studio-core.mjs').replaceAll('export ','')))
const cases=[
 ['chat','Скрин переписки в чате',13,{},'studio','27'],
 ['evidence','Проверить фейк про праздник',15,{},'opengame','11'],
 ['guest','Гостеприимство, неожиданный гость',9,{formats:['comic']},'characters','13'],
 ['memory','Хронология по архиву',16,{formats:['slides']},'slides','09'],
 ['team','Тимбилдинг на Шаббат',12,{},'sources',null],
 ['hebrew','Иврит. Две огласовки',8,{},'hebrew','10'],
 ['debate','Дискуссия, поменять аргумент',14,{formats:['discussion','oral']},'discussion',null],
 ['workshop','Научиться вырезать',10,{formats:['workshop']},'workshop',null],
 ['schedule','Распределить бюджет в лагере',14,{},'event','01'],
 ['recall','Повторить материал про Хануку',10,{formats:['game','screen'],objects:['02']},'objects','16'],
 ['transfer','Дать цдаку',15,{formats:['video'],style:'34'},'characters','34'],
 ['team','История о клубе',13,{goal:'научиться сотрудничать',formats:['stickers']},'stickers','22']
]
for(const [profile,topic,age,extra,skill,style] of cases){
 for(const minutes of [15,45,75]){
  const brief={age,minutes,topic,...extra}
  const a=lock(brief),p=a.plan
  assert.equal(p.profile,profile,topic);assert.ok(p.modules.includes(skill),topic)
  assert.equal(p.style,style,topic);assert.equal(p.options,3);assert.equal(p.timing,minutes)
  assert.ok(p.methodCandidates.includes(p.method)&&a.reading.every(s=>s.length>60))
  assert.equal(p.files.length,a.reading.length)
  if(extra.objects)assert.ok(a.reading.some(s=>s.includes('<svg')))
  if(p.shabbat)assert.ok(!p.modules.includes('studio'))
 }
}
const edit=plan({kind:'edit',topic:'Правка письма',jewish:false},db)
assert.deepEqual(edit.modules,['rebbe-review','de-ai']);assert.equal(edit.method,null)
assert.throws(()=>plan({...fixture.brief,shabbat:true},db))
assert.throws(()=>plan({...fixture.brief,style:'99'},db))
assert.equal(plan({...fixture.brief,style:'28'},db).style,'28')
assert.throws(()=>plan({...fixture.brief,objects:['99']},db))
assert.throws(()=>plan(fixture.brief,{...db,hashes:{}}))
assert.ok(plan({...fixture.brief,formats:['text'],outputs:['x.pptx']},db).modules.includes('slides'))
const record=lock(fixture.brief)
const choose=(topic,other={})=>lock({topic,age:13,minutes:45,...other}).plan.activities
const trials=[
 ['Скрин переписки и проверка слуха','flip'],
 ['Мастер-класс. Книга о семейной истории из бумаги','zine'],
 ['До Шаббата делаем покрытие для халы','cover'],
 ['Мастер-класс. Цепная реакция помощи','chain'],
 ['Мастер-класс. Картонный механизм для Пурима','cams'],
 ['Подвижная игра. Хронология событий без слов','line'],
 ['Тимбилдинг на Шаббат','mirror'],
 ['Подвижная эстафета в лагере','relay'],
 ['Разминка. Передаём ритм','pulse'],
 ['Командная игра. Учимся не перебивать','pause']
]
for(const [topic,id] of trials){
 const result=lock({topic,age:13,minutes:45})
 assert.ok(result.plan.activities.choices.includes(id),topic+' '+JSON.stringify(result.plan.activities))
 assert.ok(result.reading.some(x=>x===db.packs['activities/'+id+'.txt']&&x.includes('youtube.com/watch?v=')))
}
assert.equal(db.activities.length,trials.length)
assert.deepEqual(choose('Мастер-класс по выпечке халы',{shabbat:false}).search,['workshop'])
assert.deepEqual(choose('Мастер-класс по гончарному делу').search,['workshop'])
assert.ok(choose('Подготовка к Шаббату. Узор на ткани').choices.includes('cover'))
assert.deepEqual(choose('Подвижная игра',{activityMinutes:3}).search,['movement'])
assert.deepEqual(choose('Игра на знакомство',{activities:false}).choices,[])
assert.deepEqual(choose('Картонный механизм',{formats:['workshop'],age:7,activityMinutes:10}).choices,[])
assert.ok(!choose('Командная игра без инвентаря').choices.includes('relay'))
assert.ok(!choose('Тимбилдинг на Шаббат').choices.some(id=>!db.activities.find(a=>a.id===id).quiet))
assert.ok(!choose('Гостеприимство без мастер-классов').choices.includes('cover'))
const fixed=lock({...fixture.brief,commitment:{signs:['Обещанный критерий']}})
assert.throws(()=>compile(fixed,{...fixture,brief:fixed.brief}),/критерий/)
const demo=compile(record,fixture)
const linked=compile(record,{...fixture,lesson:{...fixture.lesson,activities:['flip']}})
for(const file of Object.values(linked.files))assert.ok(file.includes('youtube.com/watch?v=6VwmkDnfWm8')&&file.includes('think-maths.co.uk'))
assert.throws(()=>compile(record,{...fixture,lesson:{...fixture.lesson,activities:['unknown']}}))
const preferred=lock({...fixture.brief,style:'28'})
const variant=compile(preferred,{...fixture,brief:preferred.brief,lesson:{...fixture.lesson,style:'28',visualUse:'PRIVATE NOTE'}})
assert.ok(variant.files['index.html'].includes('color-mix(in srgb,#25213F'))
for(const file of [...Object.values(demo.files),...Object.values(variant.files)]){
 assert.doesNotMatch(file,/PRIVATE NOTE|Стиль \d+|Режимы JES|Как собран материал|№27|visualUse|artDirection/)
 assert.match(file,/Gareth Manning, CC BY-SA 4.0/)
}
const official={details:{banner:'Флаг Израиля'}}
const withRequest=lock({...fixture.brief,artDirection:official})
const explicitData={...fixture,brief:withRequest.brief,preflight:{...fixture.preflight,details:official.details}}
assert.throws(()=>compile(withRequest,{...explicitData,preflight:{...fixture.preflight,details:{banner:'другая эмблема'}}}),/сверить деталь/)
assert.equal(compile(withRequest,explicitData).report.pending.length,0)
assert.ok(compile(withRequest,{...explicitData,preflight:fixture.preflight}).report.pending.length>0)
assert.equal(demo.report.runs,24)
assert.equal(read('docs/screen/index.html'),demo.files['index.html'])
assert.equal(read('docs/screen/guide.txt'),demo.files['guide.txt'])
for(const line of [...fixture.game.story.items.flatMap(row=>row[1]),'18:42 · Мика','18:41 · Даня','Два признака, без числового порога'])assert.ok(demo.files['guide.txt'].includes(line),line)
assert.throws(()=>compile(record,{...fixture,lesson:{...fixture.lesson,cards:['Другой автор · Лёве пока ни слова.',...fixture.lesson.cards.slice(1)]}}))
function trial(change){
 const data=structuredClone(fixture)
 change(data.lesson,data.game,data)
 return compile(record,data)
}
const failures=[
 l=>l.paths.pop(),l=>l.paths[2].action=l.paths[0].action,l=>l.paths[0].steps[0].min++,
 l=>delete l.goals[0].sign,l=>l.style='11',l=>l.modes.pop(),l=>l.method='other',
 l=>l.source.quote='אמת',l=>l.source.edition='Test',l=>l.paths[2].equipment='paper',
 (l,g)=>g.actions[2]=g.actions[1],(l,g)=>g.final[1][1]=g.final[0][1],
 (l,g)=>g.story.items[2][1]=g.story.items[1][1],(l,g)=>g.sort.items[0][2]=0,
 (l,g,d)=>d.preflight.people=[{role:'rebbe',view:'invented'}],
 (l,g,d)=>d.brief.minutes=30,(l,g,d)=>delete d.game
]
failures.forEach(change=>assert.throws(()=>trial(change),undefined,String(change)))
const broken=structuredClone(record)
broken.reading[0]='вместо карточки'
assert.throws(()=>compile(broken,fixture))
const repaired=trial((l,g)=>g.story.items[0][2]=[1,1])
assert.equal(repaired.report.repairs.length,1);assert.deepEqual(repaired.report.repairs[0].rechecked,[])
assert.deepEqual(repaired.files,demo.files)
const audit=(r,ob)=>inspectOutput(record,r,'docs/screen',ob)
assert.equal(audit(demo).state,'unverified')
const simulated={digest:demo.report.digest,scene:{...fixture.preflight,visualOK:true,rebbeOK:true},
 views:Object.fromEntries(demo.report.expected.map(k=>[k,'TEST ONLY '+k]))}
assert.equal(audit(demo,simulated).state,'reported')
assert.equal(audit(demo,{...simulated,digest:'stale'}).state,'unverified')
assert.equal(audit(demo,{...simulated,views:{}}).state,'unverified')
assert.equal(audit(demo,{...simulated,scene:{...simulated.scene,legible:false}}).state,'revise')
assert.throws(()=>audit(trial(l=>l.title='Другая игра'),simulated))
const r2=lock({...fixture.brief,topic:'Иврит, буквы',goal:'выбрать букву',age:10})
const data=structuredClone(fixture)
delete data.brief;Object.assign(data.lesson,{style:r2.plan.style,method:r2.plan.method,modes:r2.plan.modes})
data.game={mode:'fix-the-typo',title:'</script>$$',items:[['Выбери алеф',['א','ג'],0,'Ищи диагональ.']]}
const gameHTML=compile(r2,data).files['index.html']
assert.equal(JSON.parse(gameHTML.split('id="custom">')[1].split('</script>')[0]).title,data.game.title)
// Drive the actual embedded UI for each input path, including the reset after feedback.
class El{
 constructor(){this.children=[];this.dataset={}}
 append(...v){this.children.push(...v)}
 replaceChildren(){this.children=[]}
 focus(){}
 showModal(){this.open=true}
}
const els={},by=id=>els[id]??=new El()
const document={getElementById:by,createElement:()=>new El()}
const ctx=vm.createContext({document,structuredClone})
vm.runInContext(read('docs/screen/index.html').split('<script>')[1].split('</script>')[0],ctx,{timeout:1000})
const pick=i=>{const b=by('options').children[i];assert.ok(b&&!b.disabled);b.onclick()}
const results=new Set(),ends=new Set()
let plays=0
for(const retry of [true,false])for(let a of [0,1])for(let b of [0,1])for(let c of [0,1,2]){
 if(retry){pick(0);assert.ok(by('options').children[0].disabled)}
 pick(1);pick(a);assert.ok(by('chat').children[0].className.includes('before'))
 assert.equal(by('options').children[0].textContent,fixture.game.story.items[a+1][1][0])
 pick(b);results.add(by('note').textContent);pick(0);pick(0);pick(c);ends.add(by('note').textContent)
 pick(0);assert.equal(by('step').textContent,'Ход 1 / 6');plays++
}
by('guide').onclick();assert.ok(by('manual').open)
assert.equal(results.size,4);assert.equal(ends.size,3)
console.log('OK',cases.length,'briefs x 3 durations + edit,',failures.length,'negative edits, repair + recheck, stale report, 2 renderers,',plays,'exported UI runs')
