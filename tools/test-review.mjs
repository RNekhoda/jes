import {strict as assert} from 'node:assert'
import {review,registerPortrait} from '../plugins/jes/skills/jes/scripts/review.mjs'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const draft={medium:'comic',phase:'plan',lessonOK:true,sourcesOK:true,
 identityOK:true,continuityOK:true,legible:true}
const test=(data,state='revise')=>assert.equal(review({...draft,...data}).state,state,JSON.stringify(data))
const person=(p,state)=>test({people:[p]},state)
const photo={role:'rebbe',view:'original',source:'archive',authentic:true,rights:true,unchanged:true}
person(photo,'planned')
for(const d of [{view:'invented'},{view:'profile'},{authentic:false},{rights:false},{unchanged:false},{source:null}])person({...photo,...d})
for (const role of ['moshe','prophet','patriarch','matriarch']){
 person({role,view:'actor'})
 person({role,view:'context'},'planned')
}
for(const role of ['tanna','amora','unknown-tzaddik']){
 person({name:'Рабби Акива',role,view:'portrait'})
 person({role,view:'profile'})
 person({role,view:'back',illustrationLabel:true},'planned')
}
const cast=new Map()
for(let i=0;i<10;i++) registerPortrait(cast,i+1,{role:'married',hair:'chestnut'},()=>i)
assert.equal([...cast.values()].filter(x=>x.cover==='natural-wig').length,9)
assert.equal(registerPortrait(cast,1,{hair:'changed'},()=>{throw Error('reroll')}).hair,'chestnut')
const boy={role:'boy',kippah:true,tzitzit:true},girl={role:'girl',skirt:true,elbows:true,neckline:true}
test({people:[boy,girl,{...girl,...cast.get(1)}, {role:'man',kippah:true}]},'planned')
person({...boy,tzitzit:false})
person({...girl,skirt:false})
person({...girl,grotesque:true})
person({...girl,elbows:false})
const request={details:{palette:'бело-голубая',banner:'Флаг Израиля'},people:{d:{skirt:false}}}
const chosen={...draft,details:request.details,people:[{...girl,id:'d',skirt:false}]}
assert.equal(review(chosen,request).state,'planned')
assert.equal(review(chosen).state,'revise')
assert.equal(review({...chosen,people:[{...girl,id:'d'}]},request).state,'revise')
assert.equal(review({...chosen,people:[{...chosen.people[0],id:'e'}]},request).state,'revise')
assert.equal(review({...chosen,details:{}},request).state,'unverified')
assert.equal(review({...chosen,sourcesOK:false},request).state,'revise')
assert.equal(review({...chosen,people:[{...chosen.people[0],grotesque:true}]},request).state,'revise')
test({animals:[{kosher:false,use:'decor'}]})
for(const use of ['torah-study','traditional-symbol'])test({animals:[{kosher:false,use,justified:true}]},'planned')
const m={id:'01',lamps:7,left:3,right:3,central:true,level:true,straight:true}
test({objects:[m]},'planned')
for(const o of [{straight:false},{lamps:9},{left:2}])test({objects:[{...m,...o}]})
test({objects:[{id:'02',slots:8,separate:true,level:true,night:5,lit:5}]},'planned')
test({objects:[{id:'02',slots:7,separate:false}]})
test({objects:[{id:'09',squares:2,flat:false}]})
test({medium:'text',fabricatedSpeech:true})
test({medium:'game',lessonOK:false})
const frames=Array.from({length:8},(_,i)=>'p'+(i+1))
const result={phase:'export',exportId:'v2',checkedId:'v2',expected:frames,seen:frames,visualOK:true,rebbeOK:true}
test(result,'reported')
assert.equal(review({...chosen,...result},request).state,'reported')
assert.equal(review({...chosen,...result,details:{...request.details,banner:'другое'}},request).state,'revise')
assert.equal(review({...chosen,...result,seen:[]},request).state,'unverified')
test({...result,medium:'video',seen:frames.slice(1)},'unverified')
test({...result,seen:[]},'unverified')
test({...result,exportId:'v3'},'unverified')
test({...result,rebbeOK:false})
test({...result,visualOK:false})
const html=readFileSync(new URL('../docs/visual/chair.html',import.meta.url),'utf8')
const choices=[0,1].map(choice=>({dataset:{choice},setAttribute(){}}))
const ids={ending:{},answer:{},show:{},restart:{},p6:{scrollIntoView(){}}}
vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],{document:{getElementById:k=>ids[k],querySelectorAll:()=>choices},window:{scrollTo(){}}})
assert.ok(ids.ending.hidden)
choices[0].onclick()
assert.match(ids.answer.textContent,/окна/)
choices[1].onclick()
assert.match(ids.answer.textContent,/выбрал/)
ids.show.onclick()
assert.equal(ids.ending.hidden,false)
ids.restart.onclick()
assert.ok(ids.ending.hidden && !ids.answer.textContent)
console.log('OK Rebbe Review, character continuity, mandatory recheck and both choices in the comic')
