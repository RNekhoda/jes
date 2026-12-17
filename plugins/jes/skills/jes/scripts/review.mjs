// Optional structured preflight. The caller must inspect the actual export.
// A passing fixture is never evidence that pixels were inspected.
import {randomInt} from 'node:crypto'

export function registerPortrait(cast, id, facts, draw = () => randomInt(10)) {
  if (!id) throw Error('missing character id')
  if (!cast.has(id)) {
    const record = {...facts,id}
    if (facts.role === 'married' && !facts.cover)
      record.cover = draw() < 9 ? 'natural-wig' : 'scarf'
    cast.set(id,Object.freeze(record))
  }
  return cast.get(id)
}

export function review(scene, artDirection = {}) {
  const fix = new Set(), pending = new Set()
  const check = (val, action) => {
    if (val === false) fix.add(action)
    else if (val !== true) pending.add(action)
  }
  check(scene.lessonOK,'проверить поступок, награды и достоинство участника')
  check(scene.sourcesOK,'сверить текст и атрибуцию')
  if (scene.fabricatedSpeech) fix.add('заменить реплику пересказом ведущего')
  const visual = scene.medium !== 'text'
  if (visual) {
    check(scene.identityOK,'сверить сцену с замыслом автора')
    for (const [key,value] of Object.entries(artDirection.details ?? {})) {
      const actual=scene.details?.[key]
      check(actual==null ? undefined : actual===value,'сверить деталь сцены с заданием')
    }
    check(scene.continuityOK,'сверить постоянство героев')
    check(scene.legible,'сверить набор и иврит')
  }
  for (const person of scene.people ?? []) {
    const {role,view} = person
    if (role === 'rebbe' && view !== 'context' &&
        !(view === 'original' && person.source && person.authentic && person.rights && person.unchanged))
      fix.add('заменить портрет Ребе местом или документом')
    if (['moshe','prophet','patriarch','matriarch'].includes(role) && view !== 'context')
      fix.add('показать событие глазами свидетеля')
    if (['tanna','amora','unknown-tzaddik'].includes(role) &&
        !(view === 'context' || (['back','profile'].includes(view) && person.illustrationLabel)))
      fix.add('показать урок со спины и подписать иллюстрацию')
    if (!visual || view === 'context' || view === 'original') continue
    // Only the matching character and the fields explicitly set in the brief change.
    const requested=person.id!=null && Object.hasOwn(artDirection.people??{},person.id)
      ? artDirection.people[person.id] : {}
    const detail=(key,defaultMatch=person[key])=>{
      const match=Object.hasOwn(requested,key)
        ? (person[key]==null ? undefined : person[key]===requested[key]) : defaultMatch
      check(match,'сверить образ героя с заданием')
    }
    if (['boy','man'].includes(role)) detail('kippah')
    if (role === 'boy') detail('tzitzit')
    if (['girl','married','woman'].includes(role))
      for (const key of ['skirt','elbows','neckline']) detail(key)
    if (role === 'married') detail('cover', person.cover==null ? undefined : ['natural-wig','scarf','other-cover'].includes(person.cover))
    if (person.grotesque) fix.add('перенести комизм в действие')
  }
  if(visual)for(const id of Object.keys(artDirection.people??{}))
    if(!scene.people?.some(p=>String(p.id)===id)) pending.add('сверить героя с заданием')
  for (const a of scene.animals ?? [])
    if (scene.childAudience !== false && !a.kosher && !(a.justified && ['torah-study','traditional-symbol'].includes(a.use)))
      fix.add('заменить декоративное животное')
  for (const o of scene.objects ?? []) {
    const action = 'исправить по схеме '+o.id+(o.optional?' или убрать':'')
    if (o.id === '01') check(o.lamps===7 && o.left===3 && o.right===3 && o.straight && o.central && o.level,action)
    else if (o.id === '02') check(o.slots===8 && o.separate && o.level && o.lit===o.night && o.night>=1 && o.night<=8,action)
    else if (o.id === '09') check(o.squares===2 && o.flat,action)
    else check(o.matchesGuide,action)
  }
  if (scene.phase !== 'plan') {
    if (!scene.exportId || scene.checkedId !== scene.exportId) pending.add('проверить последнюю версию')
    check(scene.rebbeOK,'повторить JES Rebbe Review')
    if (visual) {
      check(scene.visualOK,'повторить Visual QA')
      if (!scene.expected?.length || scene.expected.some(id=>!scene.seen?.includes(id)))
        pending.add('просмотреть все материалы')
    }
  }
  return {state:fix.size?'revise':pending.size?'unverified':scene.phase==='plan'?'planned':'reported',
          fix:[...fix],pending:[...pending]}
}
