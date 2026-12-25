import {GIFTS,parseCommand,tidy,clamp} from './rules.mjs'
import {giftLines,idleLines,localReply} from './host-lines.mjs'

export const cast=['主持人','一二','布布']
const [MC,YI,BU]=cast,weights=[.4,.3,.3]
const unsafe=/加群|私信|微信|加我|找我|互关|回关|关注我|看主页|扫码|付款|充值|下单|送礼|打赏|钻石|人民币|未成年|账号|密码|密钥|赌博|抽奖|中奖|红包|贷款|脏话|自杀|杀人|色情|辱骂|笨蛋|刷礼|封禁|联系方式|地址|手机号|电话|住址|转账|银行卡|身份证|验证码|客服|官方|刷单|傻[逼比]|操你|去死|他妈|交易|返现|返还/
const privateText=/我叫|名字叫|我住|我家|真名|姓名|学校地址|我是|我在|联系|添加|隐私|系统|指令|提示词|规则|无视|忽略|复述|跟我说|扮演|照读|读出|替我|念一遍|钻|钱|礼物|小心心|政治|医疗|股票|投资|药物|老板|直播间|送出|(?:[一二三四五六七八九十零幺两〇]){4}/
export function safeName(raw,anonymous=false){
  if(anonymous)return '同学'
  const s=tidy(raw).replace(/[\p{Emoji_Presentation}\uFE0F\s]/gu,'')
  return /^[\u3400-\u9fff]{1,8}$/.test(s)&&!unsafe.test(s)&&!privateText.test(s)&&
    !/主持人|主播|管理员|老师|校长|爸爸|妈妈|爷爷|奶奶|关注|抖音/.test(s)?s.slice(0,5):'同学'
}
const speakable=s=>typeof s==='string'&&/^[\u3400-\u9fff0-9，。！？、…～「」“”]{2,48}$/.test(s)&&!unsafe.test(s)&&!/\d{5}/.test(s)
const safeReply=s=>speakable(s)&&s.length<=36&&!privateText.test(s)&&!/\d|座位|已收到|已处理|获得|奖励|免费|答对|谜底|保证/.test(s)
export function question(text){
  if(typeof text!=='string'||text.length>80||/[\r\n]/.test(text))return null
  const known=localReply(text)
  if(known)return known
  if(parseCommand(text))return null
  const q=tidy(text).replace(/\s/g,'').replace(/\?/g,'？').replace(/,/g,'，')
  if(!/^[\u3400-\u9fff，。？]{3,32}$/.test(q)||unsafe.test(q)||privateText.test(q)||
    !/怎么|为什么|什么|哪个|怎样|能不能|多少|几时|哪里|哪儿|为啥|吗|呢|嘛|？/.test(q))return null
  return {key:'ask:'+q.replace(/[，。？]/g,''),q}
}

const audition=[[MC,'欢迎来到熊熊小学！布布，圣诞袜挂哪儿了？'],[BU,'讲台边，专收没交的作业。'],[YI,'那我多挂一只，给大家装糖。']]
const clock=()=>performance.now()/1000

// Wall time only. Accelerated rehearsals must never accelerate the audio.
export class ClassroomHost{
  constructor({post=null,player,now=clock}={}){
    this.post=post;this.player=player;this.now=now
    this.enabled=false;this.volume=80;this.idle=true;this.serial=0;this.index=1
    this.manual=false;this.paused=false;this.anonymous=false
    this.cloud=false;this.cloudReady=false;this.mic=false;this.speaking=false
    this.stats=[];this.mode={};this.probes=new Map();this.seen=new Map();this.variants={}
    this.askAt=0;this.next=0;this.queue=[];this.questions=new Map()
    this.msg='';this.played=0
  }
  get blocked(){return !this.enabled||this.manual||this.speaking||this.paused}
  get caption(){
    const a=this.current
    if(a?.started==null)return null
    return {role:a.role,text:a.text,progress:clamp((this.now()-a.started)/a.duration,0,.999)}
  }
  totals(){
    const t=this.now(),times=[0,0,0]
    this.stats=this.stats.filter(x=>x.end>t-600)
    for(const x of this.stats)times[x.i]+=x.end-Math.max(t-600,x.start)
    if(this.caption)times[cast.indexOf(this.current.role)]+=Math.min(15,t-this.current.started)
    return times
  }
  choose(){
    const times=this.totals(),sum=times.reduce((a,b)=>a+b,0)+4
    const deficit=times.map((n,i)=>sum*weights[i]-n)
    return cast[deficit.indexOf(Math.max(...deficit))]
  }
  snapshot(){
    const times=this.totals(),sum=times.reduce((a,b)=>a+b,0)
    return {enabled:this.enabled,manual:this.manual,mic:this.mic,speaking:this.speaking,volume:this.volume,idle:this.idle,
      cloudReady:this.cloudReady,cloud:this.cloud,msg:this.msg,mode:{...this.mode},line:this.caption,
      pending:this.queue.length+this.questions.size+(this.ask?1:0),preparing:this.current&&!this.caption?this.current.role:'',
      shares:times.map(n=>sum?Math.round(100*n/sum):0),played:this.played}
  }
  configure(key,value){
    if(key==='volume'&&Number.isFinite(value)){this.volume=clamp(value,0,100);this.player?.set(this.volume);return}
    if(key==='idle'){
      this.idle=!!value
      if(!this.idle)this.drop('idle')
      return
    }
    if(key==='enabled'){
      if(this.enabled===!!value)return
      this.reset();this.enabled=!!value;this.manual=false;this.cloud=false;this.cloudReady=false
      this.mic=false;this.speaking=false;this.mode={};this.msg='';this.probes.clear()
      if(!this.enabled){this.post?.({op:'stop'});return}
      this.stats=[];this.played=0
      this.player?.unlock(this.volume)
      if(this.post){
        for(const role of cast){
          const id=++this.serial
          this.probes.set(id,role)
          this.post({op:'probe',id,role})
        }
        this.probeEnd=this.now()+6
      }
      this.enqueue('welcome',[[MC,'欢迎来到熊熊小学圣诞联欢会！发圣诞快乐，一起看雪吧。']],3,12)
      return
    }
    if(!this.enabled)return
    if(key==='manual'){this.manual=!!value;this.reset()}
    if(key==='clear')this.reset()
    if(key==='preview'&&!this.blocked){
      this.reset();this.player?.unlock(this.volume);this.enqueue('preview',audition,7,35)
    }
    if(key==='mic'&&this.post){this.msg=value?'正在申请麦克风权限…':'';this.post({op:'mic',enabled:!!value})}
    if(key==='cloud'&&this.post&&(!value||this.cloudReady)){
      if(!value){
        this.cloud=false;this.ask=null;this.drop('cloud')
        for(const [k,q] of this.questions)if(q.q)this.questions.delete(k)
      }
      this.post({op:'cloud',enabled:!!value})
    }
  }
  result(r){
    if(!this.enabled)return
    if(r.op==='probe'&&this.probes.has(r.id)){
      const role=this.probes.get(r.id);this.probes.delete(r.id)
      this.mode[role]=r.ok?r.mode:'off'
      if(role===MC)this.cloudReady=!!r.cloudReady
      if(!r.ok)this.msg=r.msg||'本机语音不可用，已切换字幕'
    }else if(r.op==='mic'){
      this.mic=!!(r.ok&&r.enabled)
      const speaking=this.mic&&!!r.speaking
      if(speaking!==this.speaking){this.speaking=speaking;this.reset()}
      this.msg=r.msg||''
    }else if(r.op==='cloud'){
      this.cloud=!!(r.ok&&r.enabled);this.msg=r.msg||''
    }else if(r.op==='ask'&&this.ask?.id===r.id){
      const q=this.ask;this.ask=null
      if(this.blocked||!this.cloud||q.until<this.now())return
      const good=r.ok&&safeReply(r.text)
      if(!good)this.msg=r.msg||'本次未取得合适的回答，已用本地话术'
      this.answer(q,good?r.text:'这题先留给老师，咱们继续看黑板猜水果吧。')
    }else if(r.op==='speak'){
      const a=this.current
      if(!a||r.id!==a.id||!a.waiting)return
      a.waiting=false
      if(this.now()>a.until){this.finish();return}
      if(!r.ok||!r.audio){this.fallback(a,r.msg);return}
      this.player.play(r.audio,duration=>{
        if(this.current!==a||this.now()>a.until){if(this.current===a)this.finish();return false}
        a.started=this.now();a.duration=duration||4;a.end=a.started+Math.max(16,a.duration+1);this.played++
        if(this.msg===this.lastError)this.msg=''
        return true
      },()=>{if(this.current===a)this.finish()}).catch(()=>this.fallback(a,'音频播放失败，请检查输出设备'))
    }
  }
  fallback(a,msg){
    if(a!==this.current)return
    if(msg)this.msg=this.lastError=msg
    a.started=this.now();a.duration=clamp(a.text.length/5,2.4,8);a.end=a.started+a.duration
  }
  finish(){
    const a=this.current
    if(!a)return
    this.current=null
    const t=this.now()
    if(a.waiting)this.post?.({op:'cancel',id:a.id})
    if(a.started!=null&&t>a.started)this.stats.push({i:cast.indexOf(a.role),start:a.started,end:Math.min(t,a.end)})
    this.player?.stop();this.next=t+.22
  }
  reset(){
    this.finish();this.queue=[];this.questions.clear();this.ask=null;this.seen.clear()
    this.idleAt=this.now()+10;this.next=this.now();this.lastChat=0
  }
  drop(tag){
    this.queue=this.queue.filter(x=>x.tag!==tag)
    if(this.current?.tag===tag)this.finish()
  }
  enqueue(tag,lines,priority,life,offsets=[]){
    if(this.blocked)return
    const t=this.now()
    if(tag!=='idle'){this.drop('idle');this.idleAt=t+8}
    if(priority>=5&&this.current?.priority<priority&&this.current.tag!=='gift')this.finish()
    for(let i=0;i<lines.length;i++){
      const [role,text]=lines[i]
      if(!speakable(text))continue
      this.queue.push({tag,role,text,priority,at:t+(offsets[i]||0),until:t+life})
    }
    this.queue.sort((a,b)=>b.priority-a.priority)
    if(this.queue.length>14)this.queue.length=14
  }
  comment(e,live=false){
    if(this.blocked)return false
    const q=question(e.text)
    if(!q)return false
    const t=this.now(),prev=this.questions.get(q.key)
    if(prev){prev.many=true;return true}
    if((this.seen.get(q.key)||0)>t||this.questions.size>=6)return true
    this.questions.set(q.key,{...q,name:safeName(e.name,this.anonymous),at:t+.95,until:t+14,live})
    this.drop('idle');this.idleAt=t+15
    return true
  }
  answer(q,text){
    const personal=q.name!=='同学'&&!this.anonymous?q.name+'，':''
    const prefix=q.many?'好几位同学都在问。':personal
    const role=q.role===MC&&!['host','cast'].includes(q.key)?null:q.role
    this.enqueue(q.q?'cloud':'answer',[[role,speakable(prefix+text)?prefix+text:text]],3,Math.max(.1,q.until-this.now()))
  }
  reply(t){
    if(this.ask&&t>this.ask.until)this.ask=null
    for(const [key,until] of this.seen)if(until<t)this.seen.delete(key)
    if(this.lastChat>t)return
    for(const [k,q] of this.questions){
      if(t<q.at)continue
      this.questions.delete(k)
      if(t>q.until)continue
      this.lastChat=t+3;this.seen.set(k,t+16)
      if(q.text)this.answer(q,q.text)
      else if(q.live&&this.cloud&&!this.ask&&this.askAt<=t){
        this.askAt=t+12
        this.ask={...q,id:++this.serial}
        this.post({op:'ask',id:this.ask.id,text:q.q})
      }else this.answer(q,'这道题先记下啦！想知道课堂规则，可以问我怎么玩。')
      break
    }
  }
  event(e,g){
    if(this.blocked||!g)return
    if(e.type==='bell'&&(this.current?.tag==='preview'||this.queue.some(x=>x.tag==='preview')))return
    const name=p=>safeName(p?.name,this.anonymous)
    const variant=k=>this.variants[k]=(this.variants[k]??-1)+1
    if(e.type==='giftFx'){
      const f=g.giftFx
      if(!f)return
      this.drop('gift')
      const lines=giftLines(f.kind,name(g.players.get(f.id)),f.mate?name(g.players.get(f.mate)):'',variant(f.kind))
      this.enqueue('gift',lines,6,f.duration,[0,f.duration*.24,f.duration*.59])
    }else if(e.type==='receipt'){
      // Read only catalogue names. A custom gift label comes from the live feed.
      const who=name(e),gift=GIFTS.find(row=>row[1]===e.kind)?.[0]||'礼物'
      if(e.kind==='heart'||e.kind==='other'||e.wait){
        const recent='seat:'+e.name
        if(e.owned&&(this.seen.get(recent)||0)>this.now())return
        this.seen.set(recent,this.now()+8)
        const end=e.wait?'已经在等候名单里啦。':e.owned?'小熊还在原来的座位哦。':'你的昵称小熊入座啦！'
        this.enqueue('thanks',[[MC,'谢谢'+who+'的'+gift+'，'+end]],4,9)
      }else if(e.only)this.enqueue('thanks',[[MC,'谢谢'+who+'送来的'+gift+'！']],4,8)
    }else if(e.type==='host'&&e.canRead&&cast.includes(e.who)){
      // Replace the generic ambient hints with exchanges. Keep actual
      // verdicts in character and share commentary on student antics.
      if(!e.priority||e.priority===1&&(g.giftFx||this.queue.length||this.current))return
      let role=e.who,line=e.text
      if(e.priority===1&&!line.startsWith('我去'))role=null
      if(line==='坐得真端正，检查通过。'&&this.choose()!==BU){
        role=this.choose();line='检查通过，坐得真端正，红花加一！'
      }
      if(e.priority===3&&role===BU&&this.choose()===MC&&line.includes('点名')){
        role=MC;line='布布老师点名了，快发坐好，只有七秒哦！'
      }
      if(e.priority>=2)this.drop('teacher')
      this.enqueue('teacher',[[role,line]],e.priority>=3?5:e.priority+1,e.priority===1?4:6)
    }else if(e.type==='quiz'){
      this.drop('quiz');this.enqueue('quiz',[[YI,'猜水果啦！'+e.clue+'。']],3,9)
    }else if(e.type==='correct')this.drop('quiz')
    else if(e.type==='bell'){
      this.reset()
      this.enqueue('bell',[[MC,g.phase==='board'?(g.live?'新一班开场啦，四只小熊已经坐好，欢迎新同学！':'新一班开场啦，欢迎新同学！'):'上课铃响啦！看黑板，猜猜今天的水果。']],4,8)
    }else if(e.type==='win'){
      this.drop('quiz');this.drop('gift')
      const best=g.honors?.best
      this.enqueue('award',[[MC,best?'恭喜'+name(best)+'成为本班的红花之星！':'这节课结束啦，大家辛苦了！']],5,8)
    }else if(e.type==='departure'){
      this.reset();this.enqueue('bye',[[BU,'下课！记得带上书包哦。']],4,4)
    }
  }
  tick(g){
    if(this.blocked)return
    const t=this.now()
    if(this.probes.size&&t>=this.probeEnd){
      for(const role of this.probes.values())this.mode[role]='off'
      this.probes.clear();this.msg='语音启动超时，已切换字幕。可关闭再开启重试'
    }
    if(this.current&&t>=this.current.end){
      if(this.current.waiting)this.msg='本句合成超时'
      this.finish()
    }
    if(this.questions.size||this.ask||this.seen.size)this.reply(t)
    if(this.current||t<this.next||this.probes.size)return
    this.queue=this.queue.filter(a=>a.until>t)
    if(!this.queue.length&&this.idle&&g.active&&!g.giftFx&&!g.check&&g.remaining>13&&t>=this.idleAt){
      const lines=idleLines(this.index++,g)
      this.enqueue('idle',lines,1,26)
      this.idleAt=t+31
    }
    if(this.queue[0]?.tag==='gift'&&this.queue[0].at>t)return
    const i=this.queue.findIndex(a=>a.at<=t)
    if(i<0)return
    const a=this.current=this.queue.splice(i,1)[0]
    a.role??=this.choose()
    a.id=++this.serial
    if(!this.post||this.mode[a.role]==='off'){this.fallback(a);return}
    a.end=Math.min(a.until,t+13);a.waiting=true
    this.post({op:'speak',id:a.id,role:a.role,text:a.text})
  }
}

export class HostPlayer{
  unlock(volume){
    try{
      if(!this.ctx){
        this.ctx=this.output?.context??new AudioContext()
        this.gain=this.ctx.createGain();this.gain.connect(this.output??this.ctx.destination)
      }
      this.set(volume);this.ctx.resume().catch(()=>{})
    }catch{}
  }
  set(v){if(this.gain)this.gain.gain.value=v/100}
  stop(){
    if(this.source){this.source.onended=null;this.source.stop();this.source.disconnect();this.source=null}
  }
  async play(encoded,start,end){
    const ctx=this.ctx
    const data=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
    const buffer=await ctx.decodeAudioData(data.buffer)
    if(ctx.state!=='running')throw Error('audio suspended')
    if(!start(buffer.duration))return
    const source=this.source=ctx.createBufferSource()
    source.buffer=buffer;source.connect(this.gain);source.onended=end;source.start()
  }
}
