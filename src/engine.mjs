import { HEART, GIFT_SECONDS, CHARACTERS, JOBS, CLASS_NAMES, OUTFITS, QUIZZES, cleanName, keyOf, parseCommand, giftInfo, validGiftName, tidy, DEMO_NAMES, clamp, hash, ease, short } from './rules.mjs'
import {SHUTTER,CAUGHT,STAND as SWAN_STAND,RELEASE as SWAN_RELEASE} from './ceremony.mjs'
import {SWISH} from './basketball.mjs'
import {validAvatar} from './avatar.mjs'
import {guestCast,availableName} from './guests.mjs'
// Three banks of five double desks. Number from the back, left to right.
import {GROUPS, ROWS, COLS, SEATS, GROUP_PITCH, PAIR_GAP, ROW_PITCH, PUPIL_SCALE, AISLES} from './seat-metrics.mjs'
export {GROUPS, ROWS, COLS, SEATS, GROUP_PITCH, PAIR_GAP, ROW_PITCH, PUPIL_SCALE, AISLES}
export const groupOf=i=>Math.floor(i%COLS/2)
export function place(i){
  return {x:450+GROUP_PITCH*(groupOf(i)-(GROUPS-1)/2)+(i%2?1:-1)*PAIR_GAP/2,y:390+ROW_PITCH*Math.floor(i/COLS)}
}
const aisleIndex=i=>groupOf(i)+i%2
export const aisle=i=>AISLES[aisleIndex(i)]
const PAIR=(a,b)=>JSON.stringify([a.key,b.key].sort())
const phases={board:'课前准备',lesson:'课堂',award:'颁奖',photo:'合影',exit:'离场'}
const durations={board:20,lesson:240,award:9,photo:4,exit:4}
const ENCORE_SECONDS=30, CANDY_SPEED=500
const pairGift=kind=>kind==='rose'||kind==='love'
const frontGift=kind=>kind==='duck'||kind==='glasses'||kind==='swan'||kind==='principal'
const giftCues={duck:SWISH,love:5.8,swan:CAUGHT,principal:SHUTTER}

const danger={chips:'偷吃薯片',nap:'趴桌打盹',plane:'放纸飞机',pot:'同桌暖锅'}
const cycle=['board','lesson','award','photo','exit']
const positive=['认真听讲','把字写得很工整','帮同桌收好课本','第一个打开课本']
export class SchoolClass{
  constructor({live=false,seed=live?Math.floor(Math.random()*4294967295)||1:73219,demo=false,sample=false,fullDemo=false,notify=()=>{},onReceipt=null,now=0}={}){
    this.seed=seed;this.notify=notify;this.onReceipt=onReceipt;this.time=now;this.demo=demo;this.route=0
    this.next=new Map();this.receipts=new Map();this.giftLog=[];this.history=[];this.serial=0;this.giftTotal=0
    this.prefs=new Map();this.toGreet=[];this.greetAt=0;this.applause=0;this.ovations=0;this.teach=true;this.sample=sample
    this.live=live&&!demo&&!sample;this.guests=[];this.guestSeed=seed
    this.startRound(demo,fullDemo)
  }
  rnd(){let x=this.seed|0;x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x>>>0;return this.seed/4294967296}
  pick(arr){return arr[Math.floor(this.rnd()*arr.length)]}
  list(){return [...this.players.values()]}
  get count(){return this.players.size}
  get remaining(){return Math.max(0,durations[this.phase]-this.age)}
  get active(){return this.phase==='lesson'||this.phase==='board'}
  get standby(){return !this.demo&&this.phase==='board'&&!this.count}
  get label(){return this.standby?'等待入座':this.phase==='lesson'&&this.remaining<=1e-6?'加演':phases[this.phase]}
  get title(){return CLASS_NAMES[(this.route-1)%CLASS_NAMES.length]}
  get accepting(){return this.count<SEATS&&(this.phase==='board'||this.phase==='lesson'&&this.remaining>=6)}
  log(text,kind='info',detail=''){
    this.history.unshift({text,kind,t:this.time,id:++this.serial,detail});this.history.length=Math.min(120,this.history.length)
  }
  emit(type,data={}){this.notify({type,time:this.time,...data})}
  say(text,kind='info',priority=0,ttl=3.8){
    this.log(text,kind)
    if(!this.notice||this.notice.until<=this.time||priority>=this.notice.priority){
      this.notice={text,kind,priority,until:this.time+ttl,at:this.time}
    }
  }
  spotlight(p,reason,d=3.0){
    if(!p||!this.active)return
    if(this.check&&this.check.id!==p.key&&this.focus?.id===this.check.id&&this.time<this.focus.until)return
    this.focus={id:p.key,reason,at:this.time,until:this.time+d}
  }
  speak(who,text,priority=1,duration=3.45,canRead=true){
    if(this.dialog&&this.dialog.until>this.time&&this.dialog.priority>priority)return
    this.dialog={who,text,at:this.time,until:this.time+duration,priority}
    this.emit('host',{who,text,canRead,priority})
  }
  burst(p,kind='star',text=''){this.emit('burst',{x:p.x,y:p.y-66,kind,text,id:p.key})}
  act(p,action,d=2.6){p.act=action;p.actEnd=this.time+d;p.actStart=this.time}
  mark(p,text,d=2.8){p.tag=text;p.tagEnd=this.time+d}
  welcome(name,category='new'){
    if(this.demo||this.sample)return
    if(this.toGreet.length===0)this.greetAt=this.time+1.75
    if(this.toGreet.some(e=>e.name===name&&e.category===category))return
    if(this.toGreet.length>=SEATS+8)this.toGreet.shift()
    this.toGreet.push({name,category,at:this.time})
  }
  greet(){
    if(!this.toGreet.length||this.time<this.greetAt||this.dialog||this.check||!this.active)return
    this.toGreet=this.toGreet.filter(e=>this.time-e.at<22)
    if(!this.toGreet.length)return
    const kind=this.toGreet[0].category,batch=this.toGreet.filter(e=>e.category===kind).slice(0,4)
    this.toGreet=this.toGreet.filter(e=>!batch.includes(e))
    const names=batch.slice(0,2).map(e=>short(e.name,5)).join('、')+(batch.length>2?'等 '+batch.length+' 位':'')
    const suffix=kind==='wait'?'，有空位就带你进教室！':'，请找好自己的课桌！'
    this.speak(this.serial%2?'布布':'一二',(kind==='wait'?'收到啦，':'欢迎')+names+suffix,1,3.4,false)
    this.greetAt=this.time+4
  }
  startRound(prefill=false,fullDemo=false){
    this.giftFx=null;this.giftQueue=[]
    this.doors=[this.time,this.time];this.toGreet.length=0;this.players=new Map();this.spots=Array(SEATS).fill(null);this.invitations=new Map()
    this.bonds=new Map();this.honors=null;this.quiz=null;this.check=null;this.notice=null
    this.winterAt=-20;this.winterUntil=-20
    this.route++;this.applause=0;this.ovations=0;this.ambient=null;this.focus=null;this.dialog=null
    this.nextRisk=0;this.idleSpeakAt=this.time+15;this.endingSoon=false
    this.guide={x:587,y:1150,angle:0,path:[],act:'stand',actEnd:0,actStart:0}
    this.teacher={x:313,y:1150,angle:0,path:[],act:'stand',actEnd:0,actStart:0}
    this.phase='board';this.age=0;this.roundStart=this.time;this.nextDemo=this.time+1.5;this.demoN=0
    this.nextPatrol=28;this.nextAmbient=25;this.nextShow=this.time+6;this.lastQuiz=-1;this.stackQuizzes=[]
    this.demoList=DEMO_NAMES.slice()
    if(this.live){
      const cast=guestCast(hash(this.guestSeed+'/'+this.route),this.guests,this.next,COLS,ROWS)
      this.guests=cast.map(guest=>this.#seat({name:guest.name,hearts:0},guest.seat,guest))
      this.nextGuest=this.nextGesture=this.time+1.6;this.guestTurn=0
    }
    this.#fillSeats()
    if(prefill&&this.demo){
      const seats=Array.from({length:SEATS},(_,i)=>i).filter(i=>fullDemo||![11,17,19,25].includes(i))
      for(let i=0;i<seats.length;i++)this.#admit(this.demoList[i],HEART,1,'',seats[i])
      this.demoN=seats.length
      this.lesson();this.age=12;this.lastQuiz=0;this.startQuiz(0)
      let ps=this.list()
      for(const [i,n,m] of [[1,3,0],[16,2,0],[8,1,0],[6,0,2],[12,0,1],[2,0,1]]){ps[i].stars=n;ps[i].mischief=m}
      this.applause=3
      for(const [i,a] of [[2,'nap'],[9,'chips'],[22,'pot']])this.trouble(ps[i],a)
      this.focus=null;this.dialog=null
      this.say('首位猜中水果的同学获得一朵小红花','quiz',3,5)
    }else{
      if(this.live)this.say('欢迎来到'+this.title+'，发弹幕「圣诞快乐」一起看雪','join',0,4)
      if(this.route>1)this.speak('一二','上课铃快响了，快找好座位！')
      this.emit('bell')
    }
  }
  lesson(){
    this.age=0;this.phase='lesson';this.nextDemo=this.time+2
    this.say('上课啦！今天和'+this.title+'一起猜水果','join',1)
    this.emit('bell')
  }
  transition(){
    if(this.phase==='board'){this.lesson();return}
    if(this.phase==='exit'){this.startRound();return}
    this.phase=cycle[cycle.indexOf(this.phase)+1];this.age=0;this.notice=null;this.focus=null;this.dialog=null
    if(this.phase==='award'){
      this.giftFx=null;this.giftQueue.length=0
      this.quiz=null;this.check=null;this.ambient=null;this.invitations.clear()
      const best=this.rank('stars')[0],naughty=this.rank('mischief')[0],pair=this.topPair()
      this.honors={best,naughty,pair,count:this.count,ovations:this.ovations}
      this.move(this.guide,[{x:690,y:1150}],240);this.move(this.teacher,[{x:210,y:1150}],240)
      const winners=[...new Set([best,naughty].filter(Boolean))]
      for(const p of this.players.values()){
        p.act='idle';p.actEnd=0;p.trouble=null;p.penalty=null;p.tagEnd=0
        const wi=winners.indexOf(p)
        if(wi>=0)this.front(p,{x:winners.length===1?450:386+128*wi,y:1124},295)
        else if(!this.atSeat(p))this.toSeat(p)
      }
      this.say(this.title+'下课啦！'+(winners.length===2?'请两位代表到前面来':winners.length?'请本班代表到前面来':'一起拍张纪念照吧'),'win',4,5)
      this.speak('一二','收好课本，咱们拍张全班照！',3,4)
      this.emit('win')
    }else if(this.phase==='photo'){
      this.emit('photo')
    }else if(this.phase==='exit'){
      this.emit('departure')
      // Stagger exits along both inner aisles and both outer lanes.
      const nextAt=AISLES.map(()=>0),speed=492
      for(const p of this.list().sort((a,b)=>a.y-b.y||a.seat-b.seat)){
        const lane=aisle(p.seat),j=aisleIndex(p.seat),edge=j===0||j===GROUPS
        const y=edge?279:245,dx=Math.abs(p.x-lane)
        const arrival=(dx+Math.max(0,p.y-y))/speed
        const wait=Math.max(0,nextAt[j]-arrival)
        nextAt[j]=arrival+wait+.175
        const path=[{x:lane,y:p.y},{x:lane,y}]
        if(edge)path.push({x:j===0?-80:980,y})
        else path.push({x:lane,y:95})
        this.move(p,path,speed,-wait)
      }
    }
  }
  endLesson(){if(this.phase==='lesson')this.transition();else if(this.phase==='board')this.lesson()}
  advance(){this.transition()}
  pref(p){
    if(this.prefs.size>500)this.prefs.delete(this.prefs.keys().next().value)
    this.prefs.set(p.key,{look:p.look,suit:p.suit})
  }
  // One place per viewer, even across different gifts or combo increments.
  // Keep the actual number of hearts independent of the admission gift.
  #admit(name,title,count,avatar='',demoSeat=-1){
    const key=keyOf(name),active=this.active&&this.players.get(key),waiting=this.next.get(key)
    const hearts=title===HEART?count:0
    if(active||waiting){
      const record=active||waiting
      if(avatar&&!record.avatar)record.avatar=avatar
      record.hearts+=hearts
      if(hearts)this.log(name+' · 小心心 ×'+count+(active?' · 已有小熊':' · 已在等候'),'done')
      return true
    }
    const ticket={name,avatar,hearts,entryGift:title,entryCount:count}
    if(this.accepting){this.#seat(ticket,demoSeat);return true}
    if(this.next.size>=600){this.log('等候人数已达上限，请核对 '+name+' 的'+title,'warn');return false}
    this.next.set(key,ticket)
    this.welcome(name,'wait')
    this.say(name+' · '+title+'已收到 · 等候入场第 '+this.next.size+' 位','queue',1,2.8)
    return true
  }
  #fillSeats(){
    while(this.accepting&&this.next.size){
      const [id,ticket]=this.next.entries().next().value
      this.next.delete(id)
      this.#seat(ticket)
    }
  }
  #seat({name,avatar='',hearts,entryGift,entryCount},index=-1,guest=null){
    // Viewer keys are sanitized names. Guest keys never match an incoming
    // nickname, including a viewer with exactly the same display name.
    const key=guest?'\0guest'+index:keyOf(name),quiet=!!guest||this.demo&&index>=0
    const twin=!guest&&this.guests.find(p=>keyOf(p.name)===key)
    if(twin){
      const old=twin.name
      twin.name=availableName(new Set([key,...this.next.keys(),...this.list().map(p=>keyOf(p.name))]))
      for(const bond of this.bonds.values())for(const side of ['a','b'])if(bond[side]===old)bond[side]=twin.name
      if(this.quiz?.winner===old)this.quiz.winner=twin.name
    }
    let free=this.spots.map((v,i)=>v?-1:i).filter(i=>i>=0)
    let seat=free.includes(index)?index:this.sample&&this.count<2&&free.includes(26+this.count)?26+this.count:this.pick(free)
    let h=hash(key),pref=this.prefs.get(key)
    const pos=place(seat)
    let p={key,name,avatar,hearts,seat,look:pref?.look??((h>>>4)%CHARACTERS.length),suit:pref?.suit??0,job:(h>>>5)%JOBS.length,seed:h%113,
      x:quiet?pos.x:(pos.x<450?-65:965),y:quiet?pos.y:1054,angle:0,path:[],walk:0,
      stars:0,mischief:0,starsAt:0,mischiefAt:0,likes:0,tag:'',tagEnd:0,act:'idle',actEnd:0,actStart:0,penalty:null,
      trouble:null,cool:{},joined:this.time,glasses:false,bossSuit:false,principal:false}
    if(guest)Object.assign(p,guest,{guest:true})
    this.spots[seat]=p;this.players.set(key,p)
    if(!quiet){
      this.toSeat(p)
      const gate=p.x<0?0:1
      p.wait=Math.max(0,this.doors[gate]-this.time)
      this.doors[gate]=this.time+p.wait+.33
      this.mark(p,'#'+(seat+1),3+p.wait)
      this.welcome(p.name)
      if(!this.focus||this.focus.until<this.time+.5)this.spotlight(p,JOBS[p.job],3.2)
      this.say(name+' · '+entryGift+' ×'+entryCount+' · '+(seat+1)+' 号小熊入座','join',1,3)
      this.emit('join',{id:key})
    }
    return p
  }
  leave(p){
    this.spots[p.seat]=null;this.players.delete(p.key);this.cancelInvites(p.key)
    this.giftQueue=this.giftQueue.filter(show=>show.id!==p.key)
    const fx=this.giftFx
    if(fx?.id===p.key)this.giftFx=null
    if(fx?.mate===p.key)fx.mate=null
    if(fx?.target===p.key)fx.target=null
    if(this.check?.id===p.key){this.check=null;this.move(this.guide,[{x:this.guide.x,y:1069},{x:587,y:1150}],244)}
    if(this.focus?.id===p.key)this.focus=null
    this.clearTrouble(p)
    this.toGreet=this.toGreet.filter(e=>e.name!==p.name)
    this.say(p.name+' 已离座','info',0)
    this.#fillSeats()
  }
  buddy(p){return this.spots[p.seat^1]||null}
  match(target){
    let n=keyOf(target)
    if(!n)return null
    let exact=this.players.get(n)||this.guests.find(p=>keyOf(p.name)===n)
    if(exact)return exact
    let number=n.match(/^#?(\d{1,2})号?$/)
    if(number)return this.spots[+number[1]-1]||null
    let matches=this.list().filter(p=>keyOf(p.name).startsWith(n))
    return matches.length===1?matches[0]:null
  }
  atSeat(p){let s=place(p.seat);return !p.path.length&&Math.hypot(p.x-s.x,p.y-s.y)<2}
  move(p,path,speed=210,offset=0){
    let x=p.x,y=p.y;p.path=[];p.wait=Math.max(0,-offset)
    for(let dst of path){
      let len=Math.hypot(dst.x-x,dst.y-y)
      if(len>1)p.path.push({x,y,tx:dst.x,ty:dst.y,dur:len/speed,t:0})
      x=dst.x;y=dst.y
    }
  }
  walk(p,dt){
    p.walk=0
    if(p.wait>0){p.wait-=dt;return}
    let a=p.path[0]
    if(!a){
      if(p===this.teacher||p===this.guide){
        const leader=p===this.teacher
        const calling=(this.speaker??this.dialog?.who)===(leader?'一二':'布布')
        const idle=p.actEnd<=this.time&&this.time-this.roundStart>4
        const surveying=this.teach&&idle&&!calling&&this.phase==='lesson'&&!this.check
        const side=leader?1:-1
        const gaze=surveying?side*(Math.PI-.14+.17*Math.sin(this.time*.61+side)):0
        const d=gaze-p.angle
        p.angle+=Math.atan2(Math.sin(d),Math.cos(d))*(1-Math.exp(-dt*6.5))
        if(p.angle>Math.PI)p.angle-=2*Math.PI
        if(p.angle<-Math.PI)p.angle+=2*Math.PI
      }else p.angle*=Math.exp(-dt*11)
      return
    }
    a.t=Math.min(a.dur,a.t+dt);let f=a.t/a.dur
    p.x=a.x+(a.tx-a.x)*f;p.y=a.y+(a.ty-a.y)*f
    let angle=Math.atan2(a.tx-a.x,(a.ty-a.y)*1.5)
    let delta=angle-p.angle;p.angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*18))
    if(p.angle>Math.PI)p.angle-=2*Math.PI
    if(p.angle<-Math.PI)p.angle+=2*Math.PI
    p.walk=1
    if(f>=.99999)p.path.shift()
  }
  front(p,dest,speed=245){
    let lane=aisle(p.seat)
    this.move(p,[{x:lane,y:p.y},{x:lane,y:1055},{x:dest.x,y:1055},dest],speed)
  }
  toSeat(p,old=-1,speed=252){
    const dest=place(p.seat),entry=aisle(p.seat)
    let path=[]
    const atDoor=p.x<0||p.x>900,delay=atDoor?(p.wait||0):0
    if(atDoor)old=-1
    if(old<0&&p.y>1070)path.push({x:p.x,y:1055})
    if(old>=0&&(old^1)===p.seat&&!p.path.length&&Math.hypot(p.x-place(old).x,p.y-place(old).y)<2){
      // Two partners can step around each other without circling every row.
      const x=(p.x+dest.x)/2,dir=old%2?-1:1
      const y=dest.y+dir*29
      this.move(p,[{x:p.x+dir*10,y},{x:x+dir*29,y},dest],155)
      return
    }
    if(old>=0){
      let from=aisle(old)
      if(Math.abs(entry-from)>2){
        const via=p.y+dest.y<1340?279:1052
        path.push({x:from,y:p.y},{x:from,y:via},{x:entry,y:via})
      }
    }
    path.push({x:entry,y:path.length?path.at(-1).y:p.y},{x:entry,y:dest.y},dest)
    this.move(p,path,old<0?speed:327,-delay)
  }
  swap(p,index){
    const other=this.spots[index],old=p.seat
    if(index===old||index<0||index>=SEATS)return false
    if(this.#onStage(p)||this.#onStage(other)){this.say('表演结束再换座吧','info');return false}
    if(p.penalty||other?.penalty||this.check?.id===p.key||other&&this.check?.id===other.key){this.say('检查结束再换座吧','info');return false}
    for(const mover of [p,other])if(mover?.trouble?.linked){
      if(this.check?.id===mover.trouble.linked){this.say('先等同桌通过巡查','info');return false}
    }
    for(const mover of [p,other])if(mover?.trouble?.linked)this.clearTrouble(mover)
    this.spots[old]=other||null;this.spots[index]=p;p.seat=index
    if(other){other.seat=old;this.toSeat(other,index)}
    this.toSeat(p,old);this.mark(p,'#'+(index+1))
    this.say(p.name+' 换到 '+(index+1)+' 号座'+(other?' · '+other.name+' 到 '+(old+1)+' 号':''),'join',1)
    this.spotlight(p,'换座');this.emit('step');return true
  }
  cancelInvites(key){for(let [k,i] of this.invitations)if(k===key||i.from===key)this.invitations.delete(k)}
  invite(p,q,swap=false){
    if(!q||p===q){this.say('未找到唯一的同学，请用昵称或座号','info');return false}
    if(!swap&&this.buddy(p)===q){this.say('你们已经是同桌啦','ok');return false}
    if(!swap&&this.buddy(p)&&this.buddy(q)){this.say('两边都有同桌，先找一处空座吧','info',2);return false}
    if(this.invitations.get(p.key)?.from===q.key&&this.invitations.get(p.key).swap===swap)return this.reply(p,true)
    if(this.invitations.has(q.key)){this.say(q.name+' 还有一份邀请待回复','info');return false}
    this.cancelInvites(p.key)
    this.invitations.set(q.key,{from:p.key,end:this.time+60,swap})
    this.mark(q,swap?'换位邀请':'同桌邀请',5)
    this.say(p.name+' 邀请 '+q.name+(swap?' 换位':' 做同桌')+' · 发弹幕「同意」或「拒绝」','bond',3,6)
    this.emit('glint',{x:p.x,y:p.y-64,tx:q.x,ty:q.y-68})
    return true
  }
  reply(p,yes){
    const req=this.invitations.get(p.key),q=this.players.get(req?.from)
    if(!req||!q||req.end<=this.time){this.log(p.name+' 暂无有效邀请');return false}
    if(yes){
      if(req.swap){if(!this.swap(p,q.seat))return false}
      else if(this.buddy(q)!==p){
        if(!this.buddy(q)){if(!this.swap(p,q.seat^1))return false}
        else if(!this.buddy(p)){if(!this.swap(q,p.seat^1))return false}
        else{this.say('邻座刚刚有人了，请先找一个空座','warn',2);this.invitations.delete(p.key);return false}
      }
    }
    this.invitations.delete(p.key)
    if(yes){this.say(p.name+' 和 '+q.name+(req.swap?' 交换了座位':' 成为同桌'),'bond',3);this.burst(p,'heart')}
    else this.say(p.name+' 婉拒了邀请','info',1)
    return true
  }
  together(p,q){
    const k=PAIR(p,q),rec=this.bonds.get(k)||{a:p.name,b:q.name,n:0}
    rec.n++;rec.at=this.time;this.bonds.set(k,rec)
    this.burst(q,'heart','+1')
  }
  rank(field){return this.list().filter(p=>p[field]>0).sort((a,b)=>b[field]-a[field]||a[field+'At']-b[field+'At']||a.seat-b.seat)}
  topPair(){return [...this.bonds.values()].sort((a,b)=>b.n-a.n||a.at-b.at)[0]||null}
  score(p,n,why){
    p.stars+=n;p.starsAt=this.time;this.act(p,'happy',2.8);this.mark(p,'★ +'+n)
    this.burst(p,'flower','+'+n)
    this.say(p.name+' · '+why+' · 红花 +'+n,'ok',2)
    this.spotlight(p,'红花 +'+n,3.3)
  }
  clap(p,n=1){
    this.applause+=n
    if(p)this.emit('glint',{x:p.x,y:p.y-60,tx:753,ty:1226})
    if(this.applause>=8){let bursts=Math.floor(this.applause/8);this.applause%=8;this.ovations+=bursts
      this.speak('一二','掌声送给认真听课的你们！',2)
      this.emit('celebrate',{n:bursts});this.say('全班一起鼓掌！'+this.title+'的同学们真棒！','win',3)
      for(let q of this.players.values())if(!q.penalty&&!q.trouble)this.act(q,'clap',2.7)
    }
  }
  startQuiz(index=null){
    if(this.phase!=='lesson'||this.remaining<25)return false
    if(!this.stackQuizzes.length)this.stackQuizzes=QUIZZES.map((_,i)=>i)
    if(index===null)index=this.pick(this.stackQuizzes)
    this.stackQuizzes=this.stackQuizzes.filter(i=>i!==index)
    const [clue,...answers]=QUIZZES[index]
    this.quiz={clue,answers,open:this.time,end:this.time+25,resolved:false}
    this.say('猜水果，发弹幕说出水果名','quiz',1,2.6);this.emit('quiz',{clue});return true
  }
  answer(p,a){
    let q=this.quiz
    if(!q||q.resolved||this.time>=q.end)return false
    if(!q.answers.includes(a)){this.mark(p,'再想想',1.2);return false}
    q.resolved=true;q.winner=p.name;q.hide=this.time+5
    this.score(p,1,'答对了 '+q.answers[0]);this.clap(p);this.emit('correct')
    this.speak('一二','是'+q.answers[0]+'！这一朵小红花归你啦。',2)
    return true
  }
  trouble(p,kind){
    if(p.penalty||p.trouble||this.#onStage(p))return false
    const q=this.buddy(p)
    let until=this.time+({nap:18,chips:15,plane:11,pot:22}[kind]||12)
    const seek=this.time+(kind==='plane'?2.05:4.15+(p.seed%7)*.47)
    p.trouble={kind,start:this.time,until,owner:p.key,linked:null,seek}
    this.act(p,kind,until-this.time)
    if(q&&(kind==='nap'||kind==='pot')&&!q.penalty&&!q.trouble&&!this.#onStage(q)){
      q.trouble={kind,start:this.time,until,owner:p.key,linked:p.key,seek}
      p.trouble.linked=q.key
      this.act(q,kind,until-this.time)
      this.together(p,q)
    }
    if(kind==='plane')this.emit('paper',{x:p.x,y:p.y-79,tx:this.guide.x,ty:this.guide.y-80})
    this.say(p.name+' · '+danger[kind],'play',1,2.8)
    this.spotlight(p,kind==='nap'?'打盹中':kind==='pot'?'开锅啦':kind==='chips'?'咔嚓咔嚓':'小淘气')
    if(this.time>1)this.speak('布布',({nap:'有人梦见云朵棉花糖了。',chips:'这阵咔嚓声，是谁的呀？',pot:'教室里怎么有番茄汤的香味？',plane:'谁把作业纸折成小飞机啦？'})[kind],1,2.9)
    return true
  }
  clearTrouble(p,both=true){
    if(!p?.trouble)return
    const t=p.trouble,q=this.players.get(t.linked)
    if(p.act===t.kind)p.actEnd=0
    p.trouble=null
    if(q?.trouble?.linked===p.key){
      q.trouble.linked=null;q.trouble.owner=q.key
      if(both)this.clearTrouble(q,false)
    }
  }
  startCheck(p=null){
    if(this.phase!=='lesson'||this.remaining<12||this.check||this.giftFx||this.giftQueue.length)return false
    const risks=this.list().filter(v=>v.trouble&&!v.penalty&&this.atSeat(v))
    p=p||this.pick(risks)
    if(!p||this.players.get(p.key)!==p||p.penalty||!this.atSeat(p)||this.list().filter(v=>v.penalty).length>=3)return false
    if(!p.trouble)this.trouble(p,'chips')
    let end=this.time+7
    p.trouble.until=Math.max(p.trouble.until,end+1)
    let linked=this.players.get(p.trouble.linked)
    if(linked?.trouble)linked.trouble.until=p.trouble.until
    this.check={id:p.key,start:this.time,end,kind:p.trouble.kind}
    this.spotlight(p,'快坐好',3.3)
    this.speak('布布','被点名的同学，快发弹幕「坐好」！',3)
    let side=aisle(p.seat)
    const gy=this.guide.y,gyExit=gy>1035?1078:gy<365?279:(gy+p.y<1380?279:1078)
    let path=Math.abs(this.guide.x-side)<18?[]:[{x:this.guide.x,y:gyExit},{x:side,y:gyExit}]
    path.push({x:side,y:p.y+16})
    this.move(this.guide,path,310)
    this.act(this.teacher,'watch',7)
    this.emit('warn');this.say(p.name+' 发弹幕「坐好」，通过巡查得一朵红花','warn',4,4.3)
    return true
  }
  sit(p){
    if(!p)return false
    if(this.giftFx?.kind==='candy'&&this.giftFx.id===p.key)return false
    if(p.penalty){this.mark(p,'稍等一下');return false}
    let target=this.players.get(this.check?.id)
    if(target===p){
      this.check=null;this.clearTrouble(p);this.nextRisk=this.time+2.5
      this.speak('布布','坐得真端正，检查通过。',3)
      this.notice=null;this.score(p,1,'及时坐好');this.emit('correct')
      this.move(this.guide,[{x:this.guide.x,y:1115},{x:587,y:1150}],232)
      return true
    }
    this.clearTrouble(p,!target||p.trouble?.linked!==target.key)
    this.act(p,'sit',2);this.mark(p,'坐好啦',1.8);return true
  }
  catch(p,direct=false,candy=false){
    let t=direct?{kind:'plane'}:this.check
    if(!direct)this.check=null
    if(!p||!t)return
    this.clearTrouble(p)
    p.mischief++;p.mischiefAt=this.time
    const busy=this.list().filter(o=>o.penalty).map(o=>o.penalty.x)
    // An independent paper plane still sends the guide to 693. The second
    // catch frees 327 as usual. A third pupil stands to the left of the red carpet.
    const frontBusy=frontGift(this.giftFx?.kind)
    const sideSpot=222
    const slots=frontBusy?[573,327,sideSpot]:[450,573,327,689,211]
    const x=slots.find(v=>!busy.includes(v))
    const y=x===sideSpot?1055:1120
    p.penalty={x,end:0,kind:t.kind}
    // Allow a complete eight-second stand, even from the two rear corners.
    if(candy)p.penalty.candy=true
    this.front(p,{x,y},candy?CANDY_SPEED:270)
    if(busy.length>=1)this.move(this.teacher,[{x:205,y:1150}],195)
    this.mark(p,'!',1.2);this.burst(p,'alert')
    this.nextRisk=this.time+3.8
    this.spotlight(p,'前排 8 秒')
    this.speak('布布',({nap:'该起床喽，来前排醒醒神！',chips:'薯片先由我保管，课后再来领。',plane:'纸飞机碰到耳朵了，来前排反省一下。',pot:'这锅汤我先收走。下课再开饭！'})[t.kind],3)
    if(!direct||!this.check){
      this.act(this.guide,'caught',4.2);this.guide.evidence=t.kind
      if(!direct)this.move(this.guide,[{x:aisle(p.seat),y:1048},{x:693,y:1150}],220)
      else if(!this.check)this.move(this.guide,[{x:693,y:1150}],220)
    }
    this.say(p.name+' · '+danger[t.kind]+'被发现，前排站 8 秒','warn',3,4)
    this.emit('caught')
  }
  patrol(){
    const risky=this.list().filter(p=>p.trouble&&this.atSeat(p)&&!p.penalty)
    if(risky.length&&this.startCheck(this.pick(risky)))return
    const lane=this.pick(AISLES.slice(1,-1)),via=this.pick(AISLES.slice(1,-1).filter(x=>x!==lane))
    this.move(this.guide,[{x:lane,y:1052},{x:lane,y:279},{x:via,y:279},{x:via,y:1070},{x:587,y:1150}],148)
    this.act(this.teacher,'watch',4)
    this.say('巡查开始，看看谁在认真听讲','info',0)
    this.speak('布布','我去两条过道转一圈，课本都打开了吗？',1,3.3)
  }
  // A receipt names a person, never a seat. Resolve the neighbour only when
  // the show starts, then hold that pair steady throughout the hand-off.
  #onStage(p){
    if(!p)return false
    const fx=this.giftFx
    if(fx)return fx.id===p.key||fx.mate===p.key||fx.target===p.key
    const next=this.giftQueue[0]
    return !!next&&(next.id===p.key||pairGift(next.kind)&&this.buddy(p)?.key===next.id)
  }
  #scheduleGift(id,[,kind,title],count){
    const duration=GIFT_SECONDS[kind]
    if(!duration)return '仅记录'
    if(!this.active||this.phase==='lesson'&&this.remaining<=1e-6)return '仅记录，本班已结束'
    if(!this.players.has(id))return this.next.has(id)?'仅记录，尚在等候':'仅记录，尚未领取小熊'
    const fx=this.giftFx
    const same=item=>item.id===id&&item.kind===kind
    const combo=fx&&same(fx)?fx:this.giftQueue.find(same)
    if(combo){
      combo.count+=count
      return title+' · 合并连击'
    }
    // Account for class time *after* the board phase. Never add new shows
    // once the bell rings. Already booked shows finish before the awards.
    const budget=this.remaining+(this.phase==='board'?durations.lesson:0)+ENCORE_SECONDS
    const booked=this.giftQueue.reduce((n,x)=>n+x.duration,fx?fx.at+fx.duration-this.time:0)
    if(booked+duration>budget+1e-6)return '仅记录，本班演出已排满'
    const show={kind,id,title,duration,count}
    this.giftQueue.push(show)
    this.#startGift()
    return (this.giftFx===show?'开演 · ':'排队 · ')+title
  }
  #startGift(){
    if(this.giftFx||!this.giftQueue.length||this.check)return
    const next=this.giftQueue[0],p=this.players.get(next.id)
    const mate=pairGift(next.kind)?this.buddy(p):null
    const ready=q=>this.atSeat(q)&&!q.penalty&&
      !(q.trouble?.kind==='plane'&&this.phase==='lesson'&&this.remaining>4)
    if(!ready(p)||mate&&!ready(mate))return
    if(frontGift(next.kind)&&this.list().some(v=>v.penalty?.x===450))return
    if(next.kind==='candy'&&this.list().some(v=>v.penalty?.x===573))return
    const targets=next.kind==='bouquet'?this.list().filter(q=>q!==p&&ready(q)):[]
    const target=targets.length?this.pick(targets):null
    this.clearTrouble(p);this.clearTrouble(mate)
    this.giftFx=this.giftQueue.shift()
    Object.assign(next,{at:this.time,mate:mate?.key??null,target:target?.key??null,cued:false})
    // Accessories belong to this admission, never to saved outfit preferences.
    if(next.kind==='glasses'){p.glasses=true;p.bossSuit=true;p.principal=false}
    if(next.kind==='principal'){p.principal=true;p.bossSuit=false}
    // Never stack a delayed random classroom award onto the last frame.
    this.nextShow=Math.max(this.nextShow,this.time+next.duration+2)
    if(next.kind==='candy'){
      // The paper plane flies forward to the same spot every time. Bring
      // the patrol back via the nearest aisle before the plane arrives.
      const {x,y}=this.guide
      const lane=AISLES.reduce((a,b)=>Math.abs(a-x)<Math.abs(b-x)?a:b)
      const path=y<1055?[{x:lane,y},{x:lane,y:1055}]:[]
      path.push({x:587,y:1150})
      const distance=Math.abs(x-587)+Math.abs(y-1150)+(y<1055?2*Math.abs(lane-x):0)
      this.move(this.guide,path,Math.max(220,distance/1.8))
      this.act(this.guide,'watch',2.1)
    }
    this.say(p.name+' · '+next.title,'play',2,Math.min(3.3,next.duration))
    this.emit('giftFx',{kind:next.kind})
  }
  #playGift(){
    const fx=this.giftFx
    if(fx){
      const elapsed=this.time-fx.at+1e-6
      const cueAt=giftCues[fx.kind]??2.1
      if(fx.kind==='principal'&&!fx.welcomed&&elapsed>=4.6){
        fx.welcomed=true
        this.emit('celebrate')
      }
      if(!fx.cued&&elapsed>=cueAt){
        fx.cued=true
        const p=this.players.get(fx.id)
        if(fx.kind==='candy')this.catch(p,true,true)
        if(fx.kind==='flowers'){
          this.score(p,1,'班主任表扬')
          for(const q of this.players.values()){
            if(q!==p&&this.atSeat(q)&&!q.penalty&&!q.trouble&&Math.hypot(p.x-q.x,p.y-q.y)<=225)this.act(q,'clap',2.5)
          }
        }
        if(fx.kind==='principal')this.emit('giftSnap')
        if(fx.kind==='swan'){
          p.mischief++;p.mischiefAt=this.time
          this.say(p.name+' · 偷袭老师被发现，前排站 4 秒','warn',3,4)
          this.emit('caught')
        }
        if(fx.kind==='duck')this.emit('basket')
        if(fx.kind==='love'&&fx.mate){
          const mate=this.players.get(fx.mate)
          if(mate&&mate===this.buddy(p)&&this.atSeat(mate)&&!mate.penalty)this.emit('celebrate')
        }
      }
      // The swan scene handles walking to the front and back in the renderer.
      // Its four-second stand starts only once the pupil has arrived.
      if(fx.kind==='swan'&&!fx.standEnd&&elapsed>=SWAN_STAND){
        fx.standEnd=fx.at+SWAN_RELEASE
        this.mark(this.players.get(fx.id),'罚站',fx.standEnd-this.time)
      }
      if(elapsed>=fx.duration)this.giftFx=null
    }
    this.#startGift()
  }
  skipGift(){
    // Rehearsal jumps must not strand the previous actor at the front.
    const fx=this.giftFx,p=this.players.get(fx?.id)
    if(p&&fx.kind==='swan'&&fx.standEnd&&p.tag==='罚站')p.tagEnd=0
    if(this.demo&&p&&fx.kind==='candy'&&fx.cued){
      Object.assign(p,place(p.seat),{penalty:null,path:[],wait:0,walk:0,angle:0,tagEnd:0})
      if(this.guide.act==='caught')this.guide.actEnd=0
      if(this.focus?.id===p.key)this.focus=null
    }
    this.giftFx=null;this.giftQueue.length=0
  }
  gift(name,gift,count=1,avatar='',thanksID=null){
    name=cleanName(name)
    if(typeof gift!=='string')return false
    const info=giftInfo(gift) || (validGiftName(gift)?[tidy(gift),'other']:null)
    count=Number(count)
    if(!name||!keyOf(name)||!info||!Number.isInteger(count)||count<1||count>9999)return false
    const title=info[0]
    const key=keyOf(name),owned=this.active&&this.players.has(key)
    if(!this.#admit(name,title,count,validAvatar(avatar)?avatar:''))return false
    const wait=this.next.has(key)
    const admission=wait?'等候入场':owned?'已领小熊':'入座 '+(this.players.get(key).seat+1)+' 号'
    const effect=GIFT_SECONDS[info[1]]?(wait?'仅记录，尚在等候':this.#scheduleGift(key,info,count)):''
    const status=effect?(owned?'':admission+' · ')+effect:admission
    if(title!==HEART)this.log(name+' · '+title+' ×'+count+' · '+status,'receipt')
    this.giftLog.unshift({text:name+' · '+title+' ×'+count+' · '+status,kind:title===HEART?'ok':'receipt',t:this.time})
    this.giftLog.length=Math.min(12,this.giftLog.length)
    this.giftTotal+=count
    this.receipts.set(title,(this.receipts.get(title)||0)+count)
    this.onReceipt?.({type:'receipt',name,kind:info[1],title,wait,owned,only:effect.startsWith('仅记录')},thanksID)
    return true
  }
  dress(p,n=1){
    p.bossSuit=false;p.principal=false
    p.suit=(p.suit+n)%OUTFITS.length;this.pref(p)
    this.spotlight(p,'新制服');this.burst(p,'shine');this.mark(p,'新装');this.act(p,'turn',1.8);this.say(p.name+' 换上了「'+OUTFITS[p.suit]+'」','ok',1)
  }
  handle(e={}){
    let name=cleanName(e.name);if(!name||!keyOf(name))return false
    if(e.type==='gift')return (!e.source||e.source==='gift')&&this.gift(name,e.gift,e.count,e.avatar,e.source==='gift'?e.thanksID:null)
    let a=e.type==='chat'||!e.type?parseCommand(e.text):{type:e.type}
    if(!a)return false
    const key=keyOf(name);let type=a.type
    let p=this.players.get(key)
    if(type==='holiday'){
      // A greeting never spends a gift, claims a seat, changes the score or
      // interrupts a check. Keep one short snowfall even for a busy chat.
      if(!this.active||this.time-this.winterAt<8)return false
      this.winterAt=this.time;this.winterUntil=this.time+4.6
      if(p&&!p.penalty&&!p.trouble&&!p.path.length&&p.actEnd<=this.time&&this.check?.id!==p.key){
        this.act(p,'cheer',2.6);this.mark(p,'圣诞快乐',2.5)
      }
      if(!this.check){
        if(this.teacher.actEnd<=this.time)this.act(this.teacher,'cheer',2.6)
        if(this.guide.actEnd<=this.time&&!this.guide.path.length)this.act(this.guide,'raise',2.6)
        this.speak('一二','圣诞快乐！看，教室里下雪啦！',1,3.7)
      }
      this.say(short(name,8)+' 送来祝福，圣诞快乐！','ok',1,3.8)
      this.emit('snow');return true
    }
    if(!this.active)return false
    if(!p){
      if(type==='like'){this.emit('like');return true}
      if(type==='clap'){this.clap(null);return true}
      return false
    }
    const cd=({clap:4,move:1.8,swap:2,shape:1.2,like:3,dress:1.2})[type]||0
    if(cd&&p.cool[type]>this.time)return false
    if(cd)p.cool[type]=this.time+cd
    if(p.penalty&&!['answer','find','follow','like','no'].includes(type)){this.mark(p,'等一下哦');return false}
    switch(type){
      case 'follow':case 'find':
        this.mark(p,'#'+(p.seat+1),3);this.spotlight(p,'#'+(p.seat+1),3);this.emit('like');return true
      case 'shape':
        p.look=(p.look+1)%CHARACTERS.length;this.pref(p);this.act(p,'turn',1.6);this.burst(p,'shine')
        this.spotlight(p,CHARACTERS[p.look]);this.say(p.name+' 变身 '+CHARACTERS[p.look],'ok',1);return true
      case 'dress':this.dress(p);return true
      case 'move':{
        const free=this.spots.map((v,i)=>v?-1:i).filter(i=>i>=0)
        if(!free.length){this.say('本班满座，可发「换位 昵称」','info');return false}
        return this.swap(p,this.pick(free))
      }
      case 'swap':{
        let q=this.match(a.target)
        if(!q||q===p){this.say('请指定另一名同学的昵称或座号','info');return false}
        return this.invite(p,q,true)
      }
      case 'invite':return this.invite(p,this.match(a.target))
      case 'yes':case 'no':return this.reply(p,type==='yes')
      case 'sit':return this.sit(p)
      case 'like':this.emit('like');p.likes++;if(p.likes%3===0)this.clap(p);return true
      case 'answer':return this.answer(p,a.answer)
      case 'clap':this.act(p,'clap',1.8);this.clap(p);this.mark(p,'鼓掌');return true
      case 'chips':case 'nap':case 'pot':return this.trouble(p,type)
      default:return false
    }
  }
  ambientEvent(){
    const t=this.pick(['butterfly','doze','wind'])
    this.ambient={kind:t,at:this.time,until:this.time+6}
    this.say(({butterfly:'找一找，哪一排有星星在飞？',doze:'老师打了个盹，轻一点哦',wind:'窗外的雪花飘进来啦！'})[t],'ambient',0,4)
    if(t==='doze')this.act(this.guide,'nap',6)
    this.emit(t)
  }
  bots(){
    if(this.time<this.nextDemo||!this.active)return
    this.nextDemo=this.time+(this.phase==='board'?.78:2.85)+this.rnd()*.55
    if(this.phase==='board'||this.count<SEATS-8){
      let name=this.demoList.find(n=>!this.players.has(keyOf(n)))
      if(name&&this.count<SEATS-4){this.gift(name,HEART);return}
    }
    const ps=this.list().filter(p=>this.atSeat(p)&&!p.penalty)
    let p=this.pick(ps)
    if(!p)return
    let m=this.demoN++%14
    if(this.check&&this.time-this.check.start>2.4&&this.rnd()>.54){this.sit(this.players.get(this.check.id));return}
    if(this.quiz&&!this.quiz.resolved&&this.time-this.quiz.open>12&&this.rnd()>.3){this.answer(p,this.quiz.answers[0]);return}
    if(m===2)this.score(p,1,this.pick(positive))
    else{
      const words=['点赞','换颜色','鼓掌','薯片','坐好','圣诞快乐','我在哪','换装','换座','火锅','鼓掌','午睡','点赞','换装']
      if(!p.trouble)this.handle({name:p.name,text:words[m]})
    }
  }
  #guestActions(){
    if(this.time<this.nextGuest||this.giftFx||this.giftQueue.length)return
    this.nextGuest=this.time+1
    for(const p of this.guests){
      if(!this.atSeat(p)||p.penalty)continue
      const request=this.invitations.get(p.key)
      if(request&&request.end-this.time<58&&!this.check&&!p.trouble){
        this.reply(p,true);return
      }
      if(this.check?.id===p.key&&this.time-this.check.start>3&&!this.check.decided){
        this.check.decided=true
        if(this.rnd()<.65)this.sit(p)
        return
      }
    }
    if(this.check||this.time<this.nextGesture)return
    const ready=this.guests.filter(p=>this.atSeat(p)&&!p.trouble&&!p.penalty&&p.actEnd<=this.time)
    if(!ready.length)return
    const p=this.pick(ready),turn=this.guestTurn++
    this.nextGesture=this.time+3+this.rnd()*2
    // Give viewers the first part of each quiz before a bear tries to answer.
    if(this.quiz&&!this.quiz.resolved&&this.time-this.quiz.open>17){
      this.answer(p,this.quiz.answers[0]);return
    }
    if(this.phase==='lesson'&&this.remaining>18&&turn%5===3){
      this.trouble(p,this.pick(this.buddy(p)?.guest?['chips','nap','pot']:['chips','nap']))
    }else{
      this.act(p,this.pick(['raise','write','wiggle','cheer','nod','clap']),2.4)
    }
  }
  step(dt){
    this.time+=dt
    if(this.standby)this.age=0;else this.age+=dt
    const encore=this.phase==='lesson'&&this.remaining<=1e-6
    if(this.remaining<=1e-6&&!(encore&&(this.giftFx||this.giftQueue.length))){
      this.transition()
      if(this.phase!=='lesson')return
    }
    if(this.notice&&this.time>=this.notice.until)this.notice=null
    if(this.focus&&this.time>=this.focus.until)this.focus=null
    if(this.dialog&&this.time>=this.dialog.until)this.dialog=null
    if(this.ambient&&this.time>=this.ambient.until)this.ambient=null
    this.walk(this.guide,dt);this.walk(this.teacher,dt)
    for(let p of this.players.values()){
      this.walk(p,dt)
      if(!this.active)continue
      if(p.trouble&&p.trouble.until<=this.time&&this.check?.id!==p.key)this.clearTrouble(p)
      if(p.penalty&&!p.path.length){
        if(!p.penalty.end){p.penalty.end=this.time+8;this.mark(p,'罚站',1)}
        else if(this.time>=p.penalty.end){
          const speed=p.penalty.candy?CANDY_SPEED:252
          p.penalty=null;this.toSeat(p,-1,speed)
          if(!this.list().some(v=>v.penalty))this.move(this.teacher,[{x:313,y:1150}],195)
        }
      }
    }
    if(!this.active)return
    this.#playGift()
    if(this.live&&!encore)this.#guestActions()
    if(encore&&!this.giftFx&&!this.giftQueue.length){this.transition();return}
    for(let [k,i] of this.invitations){
      if(i.end<=this.time){this.invitations.delete(k);this.say((this.players.get(i.from)?.name||'同学')+' 的邀请已过期','info',0,1.7)}
    }
    if(this.phase==='lesson'){
      if(this.quiz?.resolved&&this.time>=this.quiz.hide)this.quiz=null
      if(this.quiz&&!this.quiz.resolved&&this.time>=this.quiz.end){
        this.quiz.resolved=true;this.quiz.hide=this.time+5;this.say('谜底揭晓 · '+this.quiz.answers[0],'quiz',1)
      }
      if(!this.quiz&&this.lastQuiz<3&&this.age>=[10,75,140,205][this.lastQuiz+1]){
        this.lastQuiz++;this.startQuiz()
      }
      if(this.check&&this.time>=this.check.end)this.catch(this.players.get(this.check.id))
      if(this.remaining<=30&&!this.endingSoon){
        this.endingSoon=true;this.speak('一二','还有半分钟下课，坚持一下哦！',2)
      }
      if(!this.giftFx&&this.time>=this.idleSpeakAt){
        this.idleSpeakAt=this.time+21+this.rnd()*12
        if(!this.check&&!this.dialog&&this.remaining>12)this.speak(this.rnd()>.5?'一二':'布布',this.pick([
          '看看黑板，这道题谁会呀？','发鼓掌，凑满八次就能一起拍手！','想找自己的座位，就发「我在哪」吧！','发「圣诞快乐」，一起点亮彩灯吧！','两边都有同桌时，可以先商量换位。','谁还没戴好圣诞帽呀？'
        ]),0)
      }
      if(this.remaining>4&&!(this.giftFx?.kind==='candy'&&!this.giftFx.cued)){
        for(let p of this.players.values()){
          let tr=p.trouble
          if(tr?.kind==='plane'&&tr.seek<=this.time&&this.check?.id!==p.key&&this.atSeat(p)&&this.list().filter(v=>v.penalty).length<3)this.catch(p,true)
        }
      }
      if(this.giftFx||this.giftQueue.length){
        if(!this.demo)this.greet()
        return
      }
      if(!this.check&&this.ambient?.kind!=='doze'&&this.time>=this.nextRisk&&this.remaining>13){
        let due=this.list().filter(p=>p.trouble&&p.trouble.kind!=='plane'&&p.trouble.seek<=this.time&&this.atSeat(p)&&!p.penalty)
        if(due.length){this.startCheck(this.pick(due));this.nextPatrol=this.age+19}
      }
      if(!this.check&&this.ambient?.kind!=='doze'&&this.age>=this.nextPatrol&&this.remaining>14){this.patrol();this.nextPatrol=this.age+18+this.rnd()*13}
      if(this.age>=this.nextAmbient&&this.remaining>12&&!this.check&&!this.guide.path.length){this.ambientEvent();this.nextAmbient=this.age+37+this.rnd()*21}
      if(this.time>=this.nextShow){
        this.nextShow=this.time+8+this.rnd()*9
        let p=this.pick(this.list().filter(p=>this.atSeat(p)&&!p.trouble&&!p.penalty&&p.actEnd<this.time))
        if(p){
          const action=this.pick(['wiggle','raise','look','write','cheer'])
          this.act(p,action,2.5)
          if(!this.check&&this.rnd()<.35)this.score(p,1,this.pick(positive))
        }
      }
    }
    if(this.demo)this.bots()
    else this.greet()
  }
  tick(seconds){
    if(!Number.isFinite(seconds)||seconds<=0)return
    while(seconds>.000001){let dt=Math.min(.05,seconds);this.step(dt);seconds-=dt}
  }
  snapshot(){
    const standing=this.giftFx?.standEnd>this.time+1e-6?this.giftFx.id:null
    return {phase:this.phase,teach:this.teach,sample:this.sample,standby:this.standby,label:this.label,seconds:this.remaining,time:this.time,route:this.route,title:this.title,demo:this.demo,
      guests:this.guests.length,
      people:this.list().sort((a,b)=>a.seat-b.seat).map(p=>[p.name,p.seat,p.stars,p.mischief,p.look,p.suit,p.penalty||p.key===standing?'罚站':p.trouble?danger[p.trouble.kind]:p.path.length?'移动中':JOBS[p.job],p.hearts,!!p.avatar,!!p.guest]),
      receipts:Object.fromEntries(this.receipts),giftLog:this.giftLog.slice(),giftTotal:this.giftTotal,queue:[...this.next.values()].map(x=>x.name),applause:this.applause,ovations:this.ovations,
      playingGift:this.giftFx?.title||'',pendingGifts:this.giftQueue.length,
      check:this.players.get(this.check?.id)?.name||'',answer:!this.quiz||this.quiz.resolved?'':this.quiz.answers[0],
      log:this.history.slice(0,32),pair:this.topPair(),invitations:this.invitations.size}
  }
}
