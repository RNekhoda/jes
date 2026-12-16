const modes={'daily-meme-quiz':'Выбор ответа','memory-cards-2pg':'Парные карточки','word-card-sort':'Сортировка','gate-legion':'Развилки с бюджетом','fix-the-typo':'Иврит · различение','story':'Ветвящаяся история'};
const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=350;
export function validate(d){
 if(!d||!Object.hasOwn(modes,d.mode)||!text(d.title)||!Array.isArray(d.items)||!d.items.length||d.items.length>30)throw Error('Проверьте режим, название и число заданий (1–30).');
 let gate=d.mode==='gate-legion',mem=d.mode==='memory-cards-2pg',story=d.mode==='story';
 if(mem&&(d.items.length<2||d.items.length>8||new Set(d.items.flat()).size!==d.items.length*2))throw Error('Нужно от двух до восьми пар с разными подписями.');
 if(gate&&(!Number.isSafeInteger(d.budget)||d.budget<1||d.budget>10000))throw Error('Проверьте начальный бюджет.');
 d.items.forEach((v,j)=>{
  let ok=Array.isArray(v)&&text(v[0]);
  if(mem)ok=ok&&v.length===2&&text(v[1]);
  else{
   ok=ok&&v.length===4&&Array.isArray(v[1])&&v[1].length>=2&&v[1].length<=5&&v[1].every(text)&&new Set(v[1]).size===v[1].length&&text(v[3]);
   if(gate||story)ok=ok&&Array.isArray(v[2])&&v[1].length===v[2].length&&v[2].every(n=>Number.isSafeInteger(n)&&(gate?n>=0&&n<=10000:n===-1||n>j&&n<d.items.length));
   else ok=ok&&Number.isInteger(v[2])&&v[2]>=0&&v[2]<v[1].length
  }
  if(!ok)throw Error('Задание '+(j+1)+' не соответствует образцу. Проверьте варианты и ключ.')
 });return d
}
export function attempt(item,choice,assisted=false){
 const ok=choice===item[2]
 return {ok,first:ok&&!assisted,message:(ok?assisted?'После подсказки. ':'Верно. ':'Попробуйте ещё. ')+item[3]}
}
export function nextStep(item,choice){return item[2][choice]}
