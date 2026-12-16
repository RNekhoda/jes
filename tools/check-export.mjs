// Release check. Never produce evidence by running the check itself.
import {readFileSync as file} from 'node:fs'
import {lock,compile,fixture,inspectOutput} from '../plugins/jes/skills/jes/scripts/run.mjs'
const record=lock(fixture.brief)
const product=compile(record,fixture)
const observations=JSON.parse(file('examples/screen-review.json','utf8'))
const result=inspectOutput(record,product,'docs/screen',observations)
if(result.state!=='reported')throw Error('Нужна новая сверка опубликованных материалов. '+result.pending.join(', '))
console.log('OK export',result.digest.slice(0,12),result.expected.length,'observations,',result.runs,'paths')
