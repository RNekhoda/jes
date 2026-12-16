// Use Studio's validator, category retry and next-scene logic. Never execute submitted game code.
import {validate,attempt,nextStep} from './studio-core.mjs'
const flow=[['share','ask'],['correct','delete'],['consent','spoil']]
export function inspectGame(game) {
  const issues=[]
  try{
    validate(game.sort);validate(game.story)
    const s=game.story.items
    if(game.sort.mode!=='word-card-sort'||game.story.mode!=='story'||game.sort.items.length!==1||s.length!==3)issues.push('режим')
    if(JSON.stringify(flow)!==JSON.stringify(game.actions))issues.push('последствия')
    if(s.some((item,i)=>item[1].length!==2||item[2].some((to,j)=>to!==(i===0?j+1:-1))))issues.push('переходы')
    if(new Set(s.flatMap(x=>x[1]).map(x=>x.toLowerCase().trim())).size!==6)issues.push('повтор кнопок')
    const answers=flow.slice(1).flat().map(x=>game.results[x])
    if(answers.some(s=>!s?.trim())||new Set(answers).size!==4)issues.push('одинаковый итог')
    if(!Array.isArray(game.final)||game.final.length<2||game.final.some(r=>r.length!==2||r.some(t=>!t.trim()))||
      [0,1].some(i=>new Set(game.final.map(r=>r[i].trim())).size!==game.final.length))issues.push('обратная связь')
  }catch(e){issues.push(e.message)}
  return issues
}
export function repairGraph(game) {
  // Restore only the known transitions. Never invent content, evidence or an action label.
  const g=structuredClone(game)
  if(JSON.stringify(flow)===JSON.stringify(g.actions)&&Array.isArray(g.story?.items)&&g.story.items.length===3&&
     g.story.items.every(x=>Array.isArray(x)&&x[1]?.length===2)){
    g.story.items.forEach((v,i)=>{v[2]=i===0?[1,2]:[-1,-1]})
  }
  return g
}
export function turn(g,state,index){
  if(index==='reset')return {at:'sort'}
  const {at}=state
  if(at==='sort'){
    const a=attempt(g.sort.items[0],index,state.retry)
    return a.ok?{at:'channel',first:a.first}:{at:'sort',retry:true}
  }
  if(at==='channel'){
    const scene=nextStep(g.story.items[0],index)
    return {...state,at:'context',scene,route:g.actions[0][index]}
  }
  if(at==='context'){
    if(nextStep(g.story.items[state.scene],index)!==-1)throw Error('Незавершённое дело')
    return {...state,at:'impact',result:g.actions[state.scene][index]}
  }
  if(at==='impact')return {...state,at:'transfer'}
  if(at==='transfer')return {...state,at:'choose'}
  if(at==='choose')return {...state,at:'end',note:g.final[index][1]}
  throw Error('Начните заново')
}
export function playThrough(g){
  const paths=new Set(), views=new Set()
  for(let wrong of [false,true])for(let i of [0,1])for(let j of [0,1])for(let k=0;k<g.final.length;k++){
    let s=turn(g,{},'reset')
    views.add('sort')
    const key=g.sort.items[0][2]
    if(wrong){s=turn(g,s,key?0:1);if(!s.retry)throw Error('нет повтора');views.add('retry')}
    s=turn(g,s,key)
    if(s.first===wrong)throw Error('попытка')
    views.add('channel')
    s=turn(g,s,i);views.add(s.route)
    s=turn(g,s,j);views.add(s.result)
    if(flow[i+1][j]!==s.result)throw Error('недоступное действие')
    s=turn(g,s,0);views.add(s.at)
    s=turn(g,s,0);views.add(s.at)
    s=turn(g,s,k);views.add('end'+k)
    if(s.note!==g.final[k][1]||turn(g,s,'reset').at!=='sort')throw Error('финал')
    paths.add([wrong,i,j,k].join('/'))
  }
  return {runs:paths.size,views:[...views,'guide']}
}
