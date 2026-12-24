import {thanksLines} from './thanks-lines.mjs'
import {parseCommand, tidy, cleanName, keyOf, giftInfo, GIFTS, GIFT_ALIASES, HEART, QUIZZES, ACTIONS, clamp} from './rules.mjs'
const suffixes=[...Object.keys(ACTIONS),...QUIZZES.flatMap(q=>q.slice(1))].sort((a,b)=>b.length-a.length)
const giftNames=GIFTS.map(g=>g[0])
const giftSuffixes=[...giftNames,...Object.keys(GIFT_ALIASES)].sort((a,b)=>b.length-a.length)
const compact=s=>tidy(s).replace(/\s+/g,'')
const tagStrip=s=>tidy(s)
  .replace(/^(?:[◆◇●★☆✧•·|⟡♥✿℗#\s]+|[\[【(](?:粉丝|铁粉|粉丝团|主播|管理员|嘉宾|守护|新粉|房管|钻石|Lv\.?\d{1,3}|\d{1,3})[\]】)]\s*|(?:Lv\.?\s*\d{1,3}|管理员|房管)\s+)/gi,'')
  .replace(/^\s*\d{1,2}\s+(?=\D)/,'')
  .replace(/^[|:：·\s#]+|[,·:：|\s]*$/g,'')
const person=s=>cleanName(tagStrip(s))
const noise=/展示本场|互动消息|观众榜|说点什么|发送评论|(?:^| )直播伴侣|欢迎来到|粉丝团等级|连麦邀请|已退出直播|系统公告|暂无消息|^高级消息|进入直播间|加入了直播间|^礼物消息$|^评论互动|^无消息|^发送$|^暂时没有/
const probableName=n=>n&&n.length<=40&&!/[<>：:]/.test(n)&&!/^(?:你|送出|x|×|送给主播|主播|观众|系统消息|抖音直播伴侣|感谢)$/i.test(n)
const presentRE=/\s*(?:赠送了?|送给(?:了)?主播|送出了?|送来(?:了)?|送了|送岀了?|投喂了?|打赏(?:了)?)\s*/
const countRE=/\s*(?:[xX×✕✖＊*]|[xX×]\s*[xX×])\s*([0-9OoIlL|]{1,5})(?:个|份|连击|次|[!！])?\s*$/u
function amount(s){return Number(s.replace(/[Oo]/g,'0').replace(/[IlL|]/g,'1'))}
export function rowsFromWords(words,regions={top:.055,split:.329,bottom:.914,left:.025,right:.975}){
  let rows=[]
  if(!Array.isArray(words)||!regions)return rows
  const valid=words.filter(w=>typeof w?.s==='string'&&[w.x,w.y,w.h,w.w].every(Number.isFinite)&&w.w>0&&w.h>0)
  for(let w of valid.sort((a,b)=>a.y+a.h/2-b.y-b.h/2)){
    let mid=w.y+w.h/2,cx=w.x+w.w/2
    if(!w.s||cx<(regions.left??0)||cx>(regions.right??1)||mid<regions.top||mid>=regions.bottom)continue
    const zone=mid<regions.split?'gift':'chat'
    let last=rows.at(-1)
    if(!last||last.zone!==zone||Math.abs(last.mid-mid)>.55*Math.max(last.h,w.h)){
      last={zone,mid,h:w.h,items:[]};rows.push(last)
    }
    last.items.push(w)
  }
  return rows.map(row=>{
    let ws=row.items.sort((a,b)=>a.x-b.x)
    return {zone:row.zone,text:ws.map(w=>w.s).join(' '),q:Math.min(...ws.map(w=>w.q??1)),mid:row.mid,h:row.h,items:ws}
  })
}
// A public reply can return in either OCR lane. Match the compiled phrases
// even if the sender prefix, spaces, or punctuation were joined or dropped.
const letters=text=>text.replace(/[^\u4e00-\u9fffA-Za-z0-9]/gu,'')
const nickname='[一-鿿A-Za-z0-9]{1,10}'
const echoes=new RegExp('(?:'+Object.values(thanksLines).flat()
  .map(line=>line.split('#').map(letters).join(nickname))
  .concat('谢谢'+nickname+'送的[一-鿿]{1,10}').join('|')+')$','u')
const isThanksEcho=text=>text.includes('谢')&&echoes.test(letters(text))

export function parseRow(text,zone='chat',icon=null,acceptQuestion=null){
  const raw=tidy(text).replace(/[﹕︰∶;；]/g,':').replace(/\uFFFD/g,'').trim()
    .replace(/送\s*出\s*(了)?/g,(_,v)=>v?'送出了':'送出')
    .replace(/赠\s*送\s*(了)?/g,(_,v)=>v?'赠送了':'赠送')
    .replace(/关\s*注\s*了\s*(主\s*播|你)/g,(_,v)=>'关注了'+v.replace(/\s/g,''))
  if(!raw||raw.length>140||noise.test(raw))return null
  // A copied or echoed public thanks must not trigger the voice host or OCR.
  if(isThanksEcho(raw))return null
  if(zone==='chat'){
    const colon=raw.indexOf(':')
    if(colon>=1){
      const name=person(raw.slice(0,colon)),m=raw.slice(colon+1).trim()
      // A comment never gets routed to the gift channel, even if it is written like a receipt.
      if(!probableName(name)||presentRE.test(m))return null
      if(!parseCommand(m))return acceptQuestion?.(m)?{name,type:'chat',text:m,uncertain:true}:null
      return {name,type:'chat',text:m}
    }
    if(presentRE.test(raw)||/[×✖]\s*\d+$/.test(raw))return null
    let special=raw.match(/^(.{1,36}?)(关注了(?:主播|你|本直播间)|为主播点赞了?|为你点赞了?|给主播点了赞|点亮了小红心|关注主播)$/)
    if(special&&probableName(person(special[1])))return {name:person(special[1]),type:special[2].startsWith('关注')?'follow':'like'}
    let spaces=raw.match(/^(.{1,38}?)\s+(.+)$/)
    if(spaces&&parseCommand(spaces[2])&&probableName(person(spaces[1])))return {name:person(spaces[1]),type:'chat',text:spaces[2]}
    // If Vision merged the name and command, avoid guessing a one-character name or a number.
    let joined=compact(raw)
    if(/(?:一二|布布)加油[。!！]?$/.test(joined))return null
    for(let word of suffixes){
      if(word.length<2||!joined.endsWith(word))continue
      let name=person(joined.slice(0,-word.length))
      if(!probableName(name)||name.length<2||name.length>12||/^(我想|请你|请让|大家|为什么|今天|我也|那个|怎么|可以|你快|我要)/.test(name))continue
      return {name,type:'chat',text:word,uncertain:true}
    }
    return null
  }
  if(zone!=='gift')return null
  if(/[:：]/.test(raw))return null
  let md=raw.match(countRE),count=md?amount(md[1]):1
  let body=(md?raw.slice(0,md.index):raw).replace(/[·.。!！\s]+$/,'')
  let found=body.match(presentRE)
  let n='',g='',ambiguous=false
  if(found){
    n=person(body.slice(0,found.index))
    const source=compact(body.slice(found.index+found[0].length)).replace(/^(?:给主播|主播|了|一份|一朵|一个)/,'')
    g=source.replace(/[【】[\]「」()·❤️🌹🍺🎁🍭]/gu,'')
    if((g===HEART||!g&&icon===HEART)&&/[🌹🍺🍭]/u.test(source))ambiguous=true
  }else{
    if(!md&&!icon)return null
    let simple=compact(body)
    let name=giftSuffixes.find(s=>simple.toLowerCase().endsWith(s.toLowerCase()))
    if(name){
      n=person(simple.slice(0,-name.length));g=name
      // A merged suffix alone may be part of a longer, unrelated gift name.
      // With neither a receipt verb nor a separator, ask the host to verify.
      if(g===HEART&&(!md||!/\s小\s*心\s*心$/.test(body)))ambiguous=true
    }
    else if(icon){
      n=person(body.replace(/[^\p{L}\p{N}_ -]+$/gu,''))
      if(icon===HEART&&(!md||/\s/u.test(n)||/[🌹🍺🍭]/u.test(body)))ambiguous=true
    }
    else if(md){n=person(body.split(/\s+/)[0]);g=''}
  }
  if(!probableName(n))return null
  const known=giftInfo(g)||(icon===HEART&&/[\p{L}\p{N}]/u.test(g)?null:giftInfo(icon||''))
  if(ambiguous||!known||!Number.isFinite(count)||count<1||count>9999)return {type:'review',name:n,gift:g||'图标未识别',count:clamp(count||1,1,9999),raw}
  return {type:'gift',name:n,gift:known[0],count,icon:!!icon&&!giftInfo(g)}
}
export function readPanel(words,regions,matchIcon=()=>null,acceptQuestion=null){
  const rows=rowsFromWords(words,regions),out=[]
  for(let i=0;i<rows.length;i++){
    let row=rows[i],next=rows[i+1]
    const left=row.items[0].x
    // A wrapped message may have the sender and text on adjacent visual lines.
    const join=next&&row.zone===next.zone&&next.mid-row.mid<2.15*Math.max(row.h,next.h)
    // Only consume both rows if the reply actually spans them. An unrelated
    // receipt immediately above a complete reply still belongs to the game.
    if(join&&!isThanksEcho(tidy(row.text))&&!isThanksEcho(tidy(next.text))&&isThanksEcho(tidy(row.text+next.text))){i++;continue}
    if(join&&(row.zone==='chat'&&/[:：]\s*$/.test(row.text)&&(parseCommand(next.text)||acceptQuestion?.(next.text))
      || row.zone==='gift'&&/送出[了]?\s*$/.test(row.text)&&!presentRE.test(next.text)&&(countRE.test(next.text)||giftInfo(compact(next.text))))){
      row={...row,text:row.text+' '+next.text,q:Math.min(row.q,next.q),items:[...row.items,...next.items]};i++
    }
    let icon=null
    let e=parseRow(row.text,row.zone,null,acceptQuestion)
    if(row.zone==='gift'&&(!e||e.type==='review')){
      icon=matchIcon(row);if(icon)e=parseRow(row.text,row.zone,icon)
    }
    if(!e)continue
    if(e.type==='gift'&&!(row.q>=.25))e.type='review'
    else if(e.type==='chat'&&!(row.q>=.25))continue
    out.push({...e,source:row.zone,q:row.q,raw:row.text,mid:row.mid,h:row.h,left})
  }
  return out
}
export function signature(e){
  // Confidence may oscillate as an item scrolls. A known receipt and the same
  // receipt sent for manual review have one incremental counter between them.
  const kind=e.type==='review'&&giftInfo(e.gift)?'gift':e.type
  return JSON.stringify([e.source||'',kind,keyOf(e.name),e.gift||'',kind==='chat'?compact(e.text):''])
}
// Visible occurrence tracking is per lane. A baseline frame is never played.
// Stable name + gift + occurrence matches a combo. Only the positive delta can be emitted.
export class WatchList{
  constructor(){this.reset()}
  reset(){this.table=new Map();this.warm=false;this.frame=0;this.prevTime=null}
  observe(events,now=performance.now()/1000,thanksFrame=null){
    if(!Number.isFinite(now))return []
    if(this.prevTime!==null&&(now-this.prevTime>5||now<this.prevTime))this.reset()
    this.prevTime=now
    ++this.frame
    let emitted=[],groups=new Map()
    const rows=events.map(e=>({e,k:signature(e),n:e.count||1}))
    for(const row of rows){
      if(!groups.has(row.k))groups.set(row.k,[])
      groups.get(row.k).push(row)
    }
    // Bind identical cumulative totals first, independently of screen order.
    // Retain a short grace period for a temporarily obscured row. Once a large
    // combo scrolls off, a smaller remaining one still owns its own counter.
    for(const [key,list] of groups){
      const gift=['gift','review'].includes(list[0].e.type),gap=gift?3.2:1.8
      const records=(this.table.get(key)||[]).filter(r=>r.seq+1===this.frame||now-r.last<=gap)
      const pool=records.slice().sort((a,b)=>b.seq-a.seq)
      const bind=(row,index)=>{row.track=pool.splice(index,1)[0]}
      for(const row of list){
        const i=pool.findIndex(r=>r.candidate===row.n)
        if(i>=0)bind(row,i)
      }
      for(const row of list.filter(x=>!x.track).sort((a,b)=>b.n-a.n)){
        if(pool.length){
          // Prefer the most recent row with a nondecreasing total. If the
          // number fell due to OCR jitter, keep that row's original high water mark.
          let best=0,score=Infinity
          for(let i=0;i<pool.length;i++){
            const r=pool[i],d=row.n-r.candidate
            const cost=(this.frame-1-r.seq)*30000+(d<0?10000:0)+Math.abs(d)
            if(cost<score){best=i;score=cost}
          }
          bind(row,best)
        }else{
          row.track={last:now,seq:-1,paid:0,candidate:0,hits:0}
          // Only a row first seen after explicit confirmation can be thanked.
          // Never upgrade a baseline, a manual review or a combo increment.
          if(this.warm&&thanksFrame&&row.e.type==='gift'&&row.e.source==='gift')row.track.grant=thanksFrame
          records.push(row.track)
        }
      }
      this.table.set(key,records)
    }
    // Process the original row order so unrelated senders keep their turn.
    for(const {e,n,track:r} of rows){
      if(r.candidate!==n||r.seq+1!==this.frame){r.candidate=n;r.hits=1}
      else r.hits++
      r.last=now;r.seq=this.frame
      if(!this.warm)r.paid=n
      const needed=e.type==='gift'||e.type==='review'||e.uncertain||e.q<.45?2:1
      if(r.hits>=needed&&n>r.paid){
        const delta=n-r.paid
        const event={...e,count:delta,total:n}
        if(!r.paid&&r.grant&&e.type==='gift')event.thanksFrame=r.grant
        r.grant=null;r.paid=n;emitted.push(event)
      }
    }
    for(let [k,pool] of this.table)if(pool.every(r=>now-r.last>10))this.table.delete(k)
    this.warm=true
    return emitted
  }
}
// Local template comparison only. Descriptors contain a tiny normalized grid, never the full list.
export function sampleGrid(img,x,y,size,n=12){
  const {width:w,height:h,data:d}=img
  let grid=[]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    let xx=clamp(Math.floor(x+size*(i+.5)/n),0,w-1),yy=clamp(Math.floor(y+size*(j+.5)/n),0,h-1),p=4*(yy*w+xx)
    grid.push(d[p],d[p+1],d[p+2])
  }
  return grid
}
export function templateFrom(img,x,y,size){
  let rgb=sampleGrid(img,x,y,size)
  let avg=rgb.reduce((a,b)=>a+b,0)/rgb.length
  if(Math.sqrt(rgb.reduce((a,b)=>a+(b-avg)**2,0)/rgb.length)<24)return null
  return {v:1,r:Math.min(.32,size/img.width),rgb}
}
export function findIcon(img,row,templates){
  if(!img||!templates||!Number.isFinite(row?.mid)||!Object.keys(templates).length)return null
  const {width:w,height:h}=img
  let positions=[]
  for(const [name,tm] of Object.entries(templates)){
    if(!giftNames.includes(name)||tm?.v!==1||tm.rgb?.length!==432||!(tm.r>.008&&tm.r<=.32))continue
    const cy=row.mid*h
    let best=1e8
    for(let f of [.9,1,1.1]){
      const size=Math.max(8,tm.r*w*f),step=Math.max(1.5,size*.065)
      for(let y=cy-size*.73;y<=cy-size*.24;y+=step){
        // Never match a portrait or level badge on the left as a gift icon.
        const start=Math.max(w*.115,(row.items?.[0]?.x??0)*w)
        for(let x=start;x<=w-size;x+=step){
          let err=0,i=0
          scan: for(let v=0;v<12;v++){
            let yy=Math.floor(y+size*(v+.5)/12)
            if(yy<0||yy>=h){err=1e9;break}
            for(let u=0;u<12;u++){
              let xx=Math.floor(x+size*(u+.5)/12),p=4*(yy*w+xx)
              err+=Math.abs(img.data[p]-tm.rgb[i++])+Math.abs(img.data[p+1]-tm.rgb[i++])+Math.abs(img.data[p+2]-tm.rgb[i++])
              if(err>best||err>432*34)break scan
            }
          }
          if(i===432)best=Math.min(best,err)
        }
      }
    }
    positions.push([name,best/432])
  }
  positions.sort((a,b)=>a[1]-b[1])
  return positions.length&&positions[0][1]<24&&(!positions[1]||positions[1][1]-positions[0][1]>4)?positions[0][0]:null
}
