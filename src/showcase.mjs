import {GIFTS,HEART,GIFT_SECONDS} from './rules.mjs'
// Deterministic, one-minute example using normal game commands and clocks.
// All demo names are invented. This path is never used with live recognition.
export function showcase(g){
  if(!g.demo||g.route!==1)throw Error('演示需要新的虚拟课堂')
  g.age=198;g.lastQuiz=3;g.nextRisk=Infinity;g.nextDemo=Infinity
  g.nextPatrol=Infinity;g.nextShow=Infinity;g.nextAmbient=Infinity;g.idleSpeakAt=Infinity
  g.notice=null
  g.say('课堂还有 42 秒，谁能猜中这个水果？','quiz',2,2.4)
  const p=g.spots.slice()
  function cmd(id,text){return g.handle({type:'chat',name:p[id].name,text})}
  const cues=[
    [2.2,()=>cmd(4,'香蕉')],
    [4.35,()=>cmd(16,'圣诞快乐')],
    [5.2,()=>cmd(12,'点赞')],
    [6.7,()=>g.gift('桃酥',HEART,1)],
    [8.9,()=>g.startCheck(p[9])],
    [11.7,()=>{cmd(9,'坐好');g.nextRisk=Infinity}],
    [12.2,()=>g.gift('银杏',HEART,1)],
    [13.6,()=>cmd(6,'换位 '+p[7].name)],
    [15.7,()=>cmd(7,'同意')],
    [17.4,()=>g.gift('铃铛',HEART,2)],
    [18.1,()=>cmd(23,'换装')],
    [19.7,()=>g.gift('小木马',HEART,1)],
    [20.1,()=>cmd(28,'点赞')],
    [22.3,()=>cmd(14,'我在哪')],
    [22.9,()=>cmd(12,'薯片')],
    [24.5,()=>cmd(21,'鼓掌')],
    [26.2,()=>cmd(14,'换颜色')],
    [28.4,()=>cmd(4,'火锅')],
    [28.9,()=>cmd(6,'点赞')],
    [30,()=>g.handle({type:'chat',name:'桃酥',text:'薯片'})],
    [30.8,()=>cmd(2,'鼓掌')],
    [31.25,()=>cmd(15,'午睡')],
    [33.25,()=>cmd(18,'换装')],
    [37.4,()=>cmd(5,'圣诞快乐')],
    [40,()=>g.say('快下课啦，准备拍班级合影','win',3,2.4)]
  ]
  for(const [i,id] of [8,6,4,13,26,28,16,9,22,3,18,14,24].entries()){
    cues.push([3+i*2.23,()=>cmd(id,[1,4,7].includes(i)?'点赞':'鼓掌')])
  }
  cues.sort((a,b)=>a[0]-b[0])
  let next=0
  return seconds=>{
    const goal=g.time+seconds
    while(next<cues.length&&cues[next][0]<=goal+1e-7){
      const [t,apply]=cues[next++];g.tick(Math.max(0,t-g.time));apply()
    }
    g.tick(goal-g.time)
    return g.time<60
  }
}

// Receipts are simulated only here, visibly marked as rehearsal on stage.
export const lessonOrder=GIFTS.map(row=>row[1])
const lengths=lessonOrder.map(id=>GIFT_SECONDS[id]??(id==='heart'?4:2))
export const lessonStarts=lengths.map((_,i)=>lengths.slice(0,i).reduce((sum,n)=>sum+n,0))
export const lessonDuration=lengths.reduce((sum,n)=>sum+n,0)
export function lessons(g,first=0){
  if(!g.demo)throw Error('请先切到演练')
  g.quiz=null;g.lastQuiz=3;g.age=4;g.notice=null;g.focus=null
  g.nextDemo=g.nextShow=g.nextPatrol=g.nextAmbient=g.nextRisk=g.idleSpeakAt=Infinity
  for(let p of g.list()){g.clearTrouble(p);p.act='idle';p.actEnd=0;p.tagEnd=0}
  let index=-1,next=0,done=false
  function begin(i){
    index=(Number.isInteger(i)?i%GIFTS.length+GIFTS.length:0)%GIFTS.length
    const [gift,id,desc]=GIFTS[index]
    // Simulate a real receipt from someone already seated. Reserve a different
    // sender for the paper plane so its walk back never holds up the next cue.
    const performer=g.spots[id==='candy'?21:id==='principal'?20:26]||g.list().find(p=>g.atSeat(p)&&!p.penalty)
    const name=index&&performer?performer.name:'桃酥'
    g.skipGift()
    g.notice=null;g.dialog=null;g.focus=null;g.tour=index
    g.gift(name,gift,1)
    g.say('演练 '+(index+1)+'/12 · '+gift+' · '+desc,'join',3,lengths[index])
    next=g.time+lengths[index]
  }
  begin(first)
  const play=seconds=>{
    while(seconds>.000001){
      let dt=Math.min(.05,seconds);g.tick(dt);seconds-=dt
      if(done)continue
      if(g.time>=next-1e-6){
        if(index+1<GIFTS.length)begin(index+1)
        else{
          g.tour=null;g.nextDemo=g.time+2;g.nextShow=g.time+5;g.nextRisk=g.time
          g.nextPatrol=g.age+12;g.lastQuiz=0;g.nextAmbient=g.age+20;g.idleSpeakAt=g.time+10;done=true
        }
      }
    }
    return !done
  }
  play.jump=key=>{
    if(key&&!lessonOrder.includes(key))return
    // Repeated jumps through the rehearsal shouldn't run into the award scene.
    if(g.age>140)g.age=4
    begin(key?lessonOrder.indexOf(key):index+1)
  }
  return play
}
