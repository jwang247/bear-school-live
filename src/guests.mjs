import {hash,keyOf} from './rules.mjs'

// A separate shuffle keeps the guest avatars independent of viewer events.
const names=['雪团子','小松果','酥酥','姜饼仔','糯米糕','雪球儿','叮咚','糖霜','小围巾','栗子酥','奶糖包','小铃兰',
  '雪花酥','小鹿角','可颂仔','芝麻糊','摇摇铃','棉花糖','焦糖','小暖炉','冬青','橘子糖','星愿','小莓果']
export function availableName(used){
  const name=names.find(s=>!used.has(keyOf(s)))
  if(name)return name
  for(let i=1;;i++)if(!used.has('雪宝'+i))return '雪宝'+i
}

export function guestCast(seed,previous,queue,cols,rowCount){
  function take(items){
    seed=hash('guest-'+seed)
    return items.splice(seed%items.length,1)[0]
  }
  const used=new Set([...queue.keys(),...previous.map(p=>keyOf(p.name))])
  const nicknames=names.filter(name=>!used.has(keyOf(name)))
  const badges=Array.from({length:8},(_,i)=>i).filter(i=>!previous.some(p=>p.badge===i))
  const rows=Array.from({length:rowCount},(_,i)=>i)
  const columns=Array.from({length:cols/2},(_,i)=>i*2+take([0,1]))
  columns.push(take(columns.slice())^1)
  const bears=[0,0,1,1],suits=[0,1,2,3,4],jobs=[0,1,2,3,4,5]
  return columns.map(column=>{
    const name=nicknames.length?take(nicknames):availableName(used)
    used.add(keyOf(name))
    return {name,badge:take(badges),seat:take(rows)*cols+column,
      look:take(bears),suit:take(suits),job:take(jobs)}
  })
}
