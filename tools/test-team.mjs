import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
const html=readFileSync(new URL('../docs/team/index.html',import.meta.url),'utf8')
const control=(key,index)=>({dataset:{[key]:index},selectedIndex:0,style:{},setAttribute(k,v){this[k]=v}})
const els=Object.fromEntries(Array.from(html.matchAll(/ id="([^"]+)"/g),x=>[x[1],control()]))
const group=key=>Array.from(html.matchAll(new RegExp('data-'+key+'="([0-9])"','g')),x=>control(key,x[1]))
const ways=group('way'),genres=group('genre')
assert.equal(ways.length,3)
assert.equal(genres.length,2)
const document={getElementById(id){assert.ok(els[id],id);return els[id]},
  querySelectorAll(sel){assert.ok(['[data-way]','[data-genre]'].includes(sel));return sel==='[data-way]'?ways:genres}}
let printed=false
vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],{document,window:{print(){printed=true}}})
const sections=['mainway','radio','silent']
for(const [i,b] of ways.entries()){
  b.onclick()
  assert.deepEqual(sections.filter(k=>!els[k].hidden),[sections[i]])
  assert.equal(ways.filter(x=>x['aria-pressed']==='true').length,1)
}
ways[0].onclick()
const steps=new Set()
for(const button of genres){
  button.onclick()
  steps.add(els.task.textContent)
  els.next.onclick()
  assert.match(els.line.textContent,/выступать/)
  steps.add(els.task.textContent)
  els.next.onclick()
  assert.ok(els.next.hidden)
  assert.match(els.round.textContent,/РАЗБОР/)
  els.restart.onclick()
  assert.ok(!els.next.hidden)
}
assert.equal(steps.size,4)
for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  els.first.selectedIndex=i
  els.second.selectedIndex=j
  els.second.onchange()
  assert.equal(els.takeaway.textContent.includes('сделать нельзя'),j===0)
  assert.equal(els.takeaway.textContent.includes('самостоятельно соединила'),j===3)
  assert.equal(els.takeaway.textContent.includes('динамику оценить нельзя'),i===0&&j!==0)
}
els.clear.onclick()
assert.equal(els.first.selectedIndex+els.second.selectedIndex,0)
els.print.onclick()
assert.ok(printed&&els.guide.open)
const periods=[...html.matchAll(/<b>(\d+)–(\d+) мин\./g)].map(m=>m.slice(1).map(Number))
assert.deepEqual(periods,[[0,2],[2,6],[6,8],[8,12],[12,15]])
assert.doesNotMatch(html,/fetch\(|localStorage|<script src=/)
console.log('OK team guide, three paths, 15 minutes, two genres, 16 observation combinations, reset and print trigger')
