import {ClassroomHost,HostPlayer,question} from './host.mjs'
import {acceptedThanks} from './public-thanks.mjs'
import {SchoolClass} from './engine.mjs'
import {World} from './models.mjs'
import {HUD} from './paint.mjs'
import {SoundBoard,windowsOutput} from './sound.mjs'
import {showcase,lessons} from './showcase.mjs'
import {titleStyles,DEFAULT_TITLE_STYLE} from './title-styles.mjs'
export function createStage(root,report,embedded=false){
  const shell=document.createElement('div')
  shell.className='screen'
  root.append(shell)
  const layers=['sky','model','hud'].map(s=>{let cvs=document.createElement('canvas');cvs.className=s;shell.append(cvs);return cvs})
  const world=new World(layers[1])
  const hud=new HUD(layers[0],layers[2],layers[1]),sound=new SoundBoard()
  let events=[],game=null,paused=false,speed=1,last=0,lastReport=-1000,fps=0,frames=0,windowStart=performance.now()
  let lastPic=null,auto=false,quality=1.2,sequence=0,takePicAt=0,runNumber=0
  const presenter=new ClassroomHost({post:embedded?m=>report({type:'presenter',...m}):null,player:new HostPlayer()})
  if(window.SchoolWindows)windowsOutput(sound,presenter).catch(()=>report({type:'error',message:'无法连接课堂混音器，请检查 WebView2 和 pcm-worklet.js。'}))
  let reel=null,teach=true
  function incoming(e){
    if(presenter.enabled&&e?.type==='chat'&&question(e.text))
      return presenter.comment(e,e.source==='chat'&&!!e.liveQuestion&&game.live)
    return game.handle(e)
  }
  let make=(demo,seed,sample=false,fullDemo=false)=>{
    reel=null
    presenter.paused=false;presenter.reset()
    game=null
    events=[];paused=false;speed=1;lastPic=null;takePicAt=0;runNumber++
    hud.photo=null;hud.lastGame=null;hud.starPrint=null;hud.starFx=null
    game=new SchoolClass({demo,sample,live:!demo&&!sample,fullDemo,seed:seed||((Date.now()|0)>>>0)||2348,onReceipt:(e,id)=>{
      const confirmation=acceptedThanks(game,paused,e,id)
      if(embedded&&confirmation)report(confirmation)
      presenter.event(e,game)
    },notify:e=>{
      events.push(e);if(events.length>150)events.shift()
      if(e.type==='photo')takePicAt=e.time+1.25
      sound.play(e);presenter.event(e,game)
    }})
    game.teach=teach
  }
  make(false)
  function info(){
    return {...game.snapshot(),snowSeconds:Math.max(0,Math.ceil(game.winterAt+8-game.time)),tour:game.tour??null,showcase:!!reel&&!reel.jump,paused,speed,fps,quality,liveSlot:hud.liveSlot,liveNotice:hud.liveNotice,caps:world.caps,anonymous:!!hud.anonymous,fx:sound.fx,music:sound.music,captions:hud.captions,
      titleStyle:hud.titleStyle??DEFAULT_TITLE_STYLE,host:presenter.snapshot(),hasPic:!!lastPic,auto,runNumber,sequence:++sequence}
  }
  let mirror=null
  function setMirror(el){
    mirror=el;paintMirror()
    // Either of the two visible windows can drive the stage. Use a single clock,
    // otherwise a hidden control tab can pause a perfectly visible broadcast.
    const host=el?.ownerDocument.defaultView
    if(!host)return
    const drive=()=>{
      if(!running||mirror!==el||host.closed)return
      host.requestAnimationFrame(drive)
      if(document.hidden||performance.now()-last>55)advanceFrame(performance.now())
    }
    host.requestAnimationFrame(drive)
  }
  function paintMirror(){
    if(!mirror)return
    if(!mirror.ownerDocument.defaultView||mirror.ownerDocument.defaultView.closed){mirror=null;return}
    if(mirror.width!==layers[0].width||mirror.height!==layers[0].height){mirror.width=layers[0].width;mirror.height=layers[0].height}
    const ctx=mirror.getContext('2d')
    for(let layer of layers)ctx.drawImage(layer,0,0)
  }
  function draw(){
    const t=game.time
    events=events.filter(e=>t-e.time<5)
    hud.hostCaption=presenter.caption
    game.speaker=presenter.enabled?(hud.hostCaption?.role||''):null
    world.render(game,t,events,hud.liveSlot);hud.draw(game,t,events);paintMirror()
    if(hud.starPrint&&hud.starPrint!==lastPic){
      lastPic=hud.starPrint
      if(auto)exportPicture(true,true)
      report({type:'photoReady'})
    }
    if(takePicAt&&game.time>=takePicAt&&game.phase==='photo'){
      takePicAt=0;lastPic=hud.image()
      if(auto)exportPicture(true,true)
      report({type:'photoReady'})
    }
  }
  function exportPicture(photo=false,automatic=false){
    let canvas=photo?lastPic:hud.image()
    if(!canvas){report({type:'toast',text:'本班尚未合影'});return}
    const data=canvas.toDataURL('image/png')
    let local=new Date(),date=new Date(+local-local.getTimezoneOffset()*60000),fn='熊熊小学圣诞联欢会-'+(photo?'班级合影':'舞台')+'-'+date.toISOString().replace(/[T:.]/g,'-').slice(0,19)+'.png'
    if(embedded)report({type:'save',data,fn,automatic})
    else{
      const a=document.createElement('a');a.href=data;a.download=fn
      document.body.append(a);a.click();a.remove()
    }
  }
  function command(a){
    if(reel?.jump&&['event','batch','dismiss','check','quiz','celebrate'].includes(a.type)){
      if(!a.quiet)report({type:'toast',text:'礼物演练中，请先结束演练再手动互动'})
      return
    }
    let ok=true
    switch(a.type){
      case 'reset':make(!!a.demo,a.seed,a.sample);break
      case 'tour':if(game.demo){make(true,73219);reel=lessons(game,a.index||0)}break
      case 'jump':if(reel?.jump){presenter.reset();events=[];reel.jump(a.key)}break
      case 'reel':make(true,73219);reel=showcase(game);break
      case 'event':ok=incoming(a.data);break
      case 'dismiss':{
        // Only the desk can dismiss a pupil. Never resolve a nickname as a
        // seat number, or reuse a confirmation from an earlier class.
        const p=game.list().find(p=>!p.guest&&p.name===a.name)
        if(!game.active||!p||a.runNumber!==runNumber||a.route!==game.route)ok=false
        else game.leave(p)
        break
      }
      case 'host':presenter.configure(a.key,a.value);break
      case 'hostResult':presenter.result(a);break
      case 'forgetAvatars':
        for(const p of [...game.list(),...game.next.values()])p.avatar=''
        hud.photo=null;hud.lastGame=null;hud.starPrint=null;hud.starFx=null;lastPic=null
        break
      case 'batch':for(let e of a.events||[])incoming(e);break
      case 'next':presenter.reset();reel=null;game.tour=null;game.advance();break
      case 'pause':paused=!paused;presenter.paused=paused;presenter.reset();break
      case 'speed':speed=[.5,1,2,4,8].includes(+a.value)?+a.value:1;break
      case 'check':{
        let p=game.match(a.name)
        if(!p)p=game.list().find(o=>o.trouble&&!o.penalty&&game.atSeat(o))||game.list().find(o=>game.atSeat(o)&&!o.penalty)
        if(!p||!game.startCheck(p))ok=false
        break
      }
      case 'quiz':ok=game.startQuiz();break
      case 'celebrate':{
        let p=game.match(a.name)||game.list()[0];if(!p)ok=false;else game.clap(p,8-game.applause);break
      }
      case 'appearance':if(a.key==='anonymous'){presenter.anonymous=!!a.value;presenter.reset()}
        if(a.key==='anonymous'&&a.value&&hud.starPrint){hud.starPrint=null;lastPic=null}
        if(a.key==='caps')world.caps=!!a.value;else if(a.key==='teach')game.teach=teach=!!a.value;else if(['liveSlot','liveNotice','anonymous','captions'].includes(a.key))hud[a.key]=!!a.value;break
      case 'sound':sound.set(a.key,a.value);break
      case 'photo':exportPicture(a.photo);break
      case 'auto':auto=!!a.value;break
      case 'titleStyle':
        if(Number.isInteger(a.value)&&a.value>=0&&a.value<titleStyles.length)hud.titleStyle=a.value
        break
      case 'quality':{
        quality=a.value===.8?.8:1.2;world.resize(quality);hud.resize(quality);break
      }
      case 'probe':if(window.SchoolProbe){running=false;game.tick(11.5)}break
      case 'ping':break
      default:return
    }
    if(!ok&&!a.quiet)report({type:'toast',text:game.notice&&game.time-game.notice.at<.18?game.notice.text:'当前条件不满足，检查座位、指令或倒计时'})
    if(a.type!=='photo'&&a.type!=='ping'&&a.type!=='batch')draw()
    report({type:'state',state:info()})
  }
  function tick(delta){
    if(reel){if(!reel(delta))reel=null}
    else game.tick(delta)
  }
  let running=true
  function animate(){
    if(!running)return
    requestAnimationFrame(animate)
    advanceFrame(performance.now())
  }
  function advanceFrame(ts){
    if(last>0&&ts-last<1000/31)return
    let dt=last?Math.max(0,Math.min(.35,(ts-last)*.001)):0;last=ts
    if(!paused){tick(dt*speed);presenter.tick(game);draw();frames++}
    else if(hud.clockSecond!==Math.floor(Date.now()/1000)){
      // The WebGL frame is retained. Refresh the board and its mirror without
      // advancing the class or running export and sound callbacks again.
      hud.draw(game,game.time,events);paintMirror()
    }
    sound.update(paused,!!presenter.caption)
    if(ts-windowStart>=1300){fps=Math.round(frames*1000/(ts-windowStart));frames=0;windowStart=ts}
    if(ts-lastReport>=420){lastReport=ts;report({type:'state',state:info()})}
  }
  function exportAt(t,start,format='jpeg'){
    if(start){running=false;hud.exporting=true;make(format!=='standby'&&format!=='opening',73219,false,format==='full'||format==='classphoto');hud.liveSlot=false;sound.fx=false
      if(format==='jpeg'||format==='story')reel=showcase(game)
      if(format==='classphoto')reel=lessons(game,11)
      if(format==='clubs'||format==='clubstill')reel=lessons(game)
    }
    let target=t-game.time
    if(target>=0)tick(target)
    draw()
    const frame=format==='classphoto'&&hud.starPrint?hud.starPrint:hud.image()
    return frame.toDataURL(format==='clubs'||format==='jpeg'||format==='opening'?'image/jpeg':'image/png',.958)
  }
  draw();requestAnimationFrame(animate)
  if(!window.SchoolProbe||embedded){
    // WebKit can suspend rAF behind the companion, including a local HTML
    // window. The mirror, rAF and fallback all use the same frame clock.
    let pulse
    function syncPulse(){
      clearInterval(pulse)
      if(embedded||document.hidden) pulse=setInterval(()=>{
        const now=performance.now()
        if(running&&now-last>56)advanceFrame(now)
      },34)
    }
    syncPulse()
    if(!embedded)document.addEventListener('visibilitychange',syncPulse)
    window.addEventListener('pagehide',()=>clearInterval(pulse))
    window.addEventListener('pageshow',syncPulse)
  }
  return {command,exportAt,info,shell,setMirror}
}
