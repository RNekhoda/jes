// Run from the repository root with node tools/test.mjs.
// Drives the handlers in a minimal DOM and clock. Visual checks are separate.
import { readFileSync as file } from 'node:fs'
import { strict as assert } from 'node:assert'
import vm from 'node:vm'
const read = p => file(new URL('../docs/'+p,import.meta.url),'utf8')
function run(name){
 const html=read(name+'/index.html')
 const handlers={},elements={},timers=new Map()
 class El{
  constructor(){this.textContent='';this.children=[];this.value='';this.dataset={};this.style={}}
  add(v){this.children.push(v)}
  append(...v){this.children.push(...v)}
  setAttribute(){}
  replaceChildren(...v){this.children=v}
  querySelectorAll(){return this.children}
  closest(){return this}
  showModal(){}
  close(){}
 }
 const by=id=>elements[id]??=new El()
 by('custom').textContent='null'
 const document={addEventListener:(k,fn)=>handlers[k]=fn,getElementById:by,createElement:()=>new El(),querySelector:()=>by('tick')}
 const w={document,window:{scrollTo(){},addEventListener(){}},location:{hash:''},Option:El,console,Date,
 fetch:async p=>({ok:true,json:async()=>JSON.parse(read(name+'/'+p))}),
 setInterval(fn){const id=timers.size+1;timers.set(id,fn);return id},clearInterval(i){timers.delete(i)}}
 const ctx=vm.createContext(w),ev=src=>vm.runInContext(src,ctx)
 ev(html.split('<script>').at(-1).split('</script>')[0])
 return {ev,by,timers,click:a=>handlers.click({target:{closest:()=>({dataset:{do:a}})}})}
}
const {ev,click,by,timers}=run('season')
click('play')
for(let i=0;i<5;i++)Array.from(timers.values())[0]()
assert.equal(ev('s.page'),1)
for(let n of [8,9,10]){
 for(let v of [0,Math.floor(n/2),n]){
  by('yes').onclick()
  click('go:1');click('n:'+n);by('votes').value=v;click('vote');click('undo')
  for(let j=0;j<4;j++){by('votes').value=v;click('vote')}
  assert.equal(ev('choice(0)'),v*2>=n?0:1)
  assert.equal(ev('choice(1)'),v*2>n?0:1)
  click('go:2');click('pic:2');click('edit:1');click('edit:2');click('win:2')
  click('go:3');click('tick');ev('started-=21000');Array.from(timers.values())[0]()
  assert.ok(by('twist').textContent)
  click('tick');assert.equal(timers.size,0);click('cut');click('cut')
  click('time:2');click('go:5');click('team:1');click('team:2')
  assert.equal(ev('s.posters[0].when'),ev('times[2]'))
  assert.ok(ev('s.posters[0].title').includes(v*2>=n?'дубль':'Город'))
  assert.ok(ev('poster(0,true)').includes('МИССИЯ'))
  assert.ok(!ev('s.caps[0]="<script";poster(0)').includes('<script'))
 }
}
const st=run('studio')
for(const mode of st.ev('Object.keys(presets)')){
 st.ev('start(presets['+JSON.stringify(mode)+'])')
 if(mode==='memory-cards-2pg'){
  for(let i=0;i<4;i++){
    const [a,b]=st.ev('deck.map((c,j)=>c.i==='+i+'?j:-1).filter(j=>j>=0)')
    st.by('choices').children[a].onclick();st.by('choices').children[b].onclick()
    st.by('actions').children[0].onclick()
  }
  assert.equal(st.ev('pairs'),4)
 }else{
  let guard=6
  while(st.by('progress').textContent!=='Финал'&&guard--){
   const key=st.ev('model.items[pos][2]')
   const j=Array.isArray(key)?0:key
   if(!Array.isArray(key))st.by('choices').children[(j+1)%st.by('choices').children.length].onclick()
   st.by('choices').children[j].onclick()
   st.by('actions').children[0].onclick()
  }
  assert.ok(guard>=0)
  if(mode==='gate-legion')assert.equal(st.ev('remaining'),-5)
  if(mode==='daily-meme-quiz')assert.equal(st.ev('score'),0)
 }
 assert.equal(st.by('progress').textContent,'Финал')
}
assert.throws(()=>st.ev('validate({mode:"story",title:"A",items:[["A",["B","C"],[0,-1],"why"]]})'))
let lib=run('library')
await new Promise(ok=>setImmediate(ok))
assert.deepEqual(Array.from(lib.ev('Object.values(all).map(list=>list.length)')),[475,14,165,150])
lib.by('q').value='memory-cards-2pg';lib.by('q').oninput()
assert.equal(lib.by('grid').children.length,1)
console.log('OK · 9 season routes, 6 editable modes, source registries and search')
