// The portable edition contains its own Chinese OCR. Only a single selected
// application window is accepted. Display/screen/tab selections are stopped.
import {initialCrop,bounds,validCrop} from './crop.mjs'
const canRead=()=>!!(navigator.mediaDevices?.getDisplayMedia&&window.Worker&&window.WebAssembly&&window.isSecureContext)
const embedded=()=>!!document.getElementById('school-worker')
const bytes=id=>{
  const b=atob(document.getElementById('school-'+id).textContent.trim())
  const u=new Uint8Array(b.length)
  for(let i=0;i<u.length;i++)u[i]=b.charCodeAt(i)
  return u.buffer
}
// Whole-panel segmentation can change the spelling of an untouched nickname
// when a gift appears elsewhere. Reuse a reading only for an identical raster
// in the same place. Never merge similar names or match by text distance.
export function stableLines(words,current,previous){
  const {pixels,width}=current
  if(!previous?.words?.length||width!==previous.width||pixels.length!==previous.pixels.length)return words
  const h=pixels.length/width
  return words.map(row=>{
    const old=previous.words.find(r=>r.q>=.45 && Math.abs(r.x-row.x)*width<5 &&
      Math.abs(r.y+r.h*.5-row.y-row.h*.5)*h<5 && Math.abs(r.w-row.w)*width<7)
    if(!old||row.s===old.s)return row
    const left=Math.max(0,Math.floor(width*Math.min(row.x,old.x))-3)
    const right=Math.min(width,Math.ceil(width*Math.max(row.x+row.w,old.x+old.w))+3)
    const top=Math.max(0,Math.floor(h*Math.min(row.y,old.y))-2)
    const bottom=Math.min(h,Math.ceil(h*Math.max(row.y+row.h,old.y+old.h))+2)
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
      let p=y*width+x
      if(pixels[p]!==previous.pixels[p])return row
    }
    return {...row,s:old.s,q:old.q}
  })
}
export function browserReader(deliver){
  let session=0,worker=null,video=null,stream=null,timer=0,ready=false,url='',busy=false,last=null
  let region=null,choosing=false
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  function stop(){
    session+=1
    clearTimeout(timer)
    if(video){video.pause();video.srcObject=null;video=null}
    if(stream){for(let s of stream.getTracks())s.stop();stream=null}
    if(worker){worker.terminate();worker=null}
    if(url){URL.revokeObjectURL(url);url=''}
    canvas.width=canvas.height=1;region=null;choosing=false;last=null;ready=false;busy=false
  }
  function finish(message){stop();deliver({type:'stopped',message})}
  function setup(id,initial){
    const script=document.getElementById('school-worker').textContent
    url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}))
    worker=new Worker(url)
    let boot=setTimeout(()=>{if(id===session&&!ready)finish('中文识别加载过久。请用支持 WebAssembly 的桌面浏览器。')},17000)
    worker.onerror=()=>{clearTimeout(boot);if(id===session)finish('本地识别引擎没有启动，请用较新的桌面浏览器或 Mac 版。')}
    worker.onmessage=({data:d})=>{
      if(id!==session)return
      if(d.type==='error'){finish('本地识别已停止。'+d.message);return}
      if(d.type==='ready'){
        clearTimeout(boot);ready=true
        initial()
      }else if(d.type==='result'){
        busy=false
        const words=stableLines(d.words,last,last.previous)
        last.words=words;last.previous=null
        deliver({type:'panel',words,t:performance.now()/1000,ms:d.ms,jpeg:last.preview})
        if(session===id)timer=setTimeout(()=>frame(id),Math.max(65,365-d.ms))
      }
    }
    const wasm=bytes('wasm'),data=bytes('lang')
    worker.postMessage({type:'init',wasm,data},[wasm,data])
  }
  let sample=-1
  function drawSample(i){
    if(canvas.width!==840||canvas.height!==1440){canvas.width=840;canvas.height=1440}
    ctx.fillStyle='#191919';ctx.fillRect(0,0,840,1440)
    ctx.fillStyle='#2c2c2c';ctx.fillRect(15,78,810,1345)
    ctx.font='500 28px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle='#f7f7f7';ctx.fillText('互动消息    本地自测',44,48)
    ctx.fillStyle='#525252';ctx.fillRect(28,470,772,2)
    ctx.font='500 34px "PingFang SC","Microsoft YaHei",system-ui'
    function line(y,name,n,co){
      const dot=(x,y,r,f)=>{ctx.fillStyle=f;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
      dot(67,y-14,26,co);dot(67,y-12,15,'#fffcea')
      for(let s of [-1,1]){dot(67+s*10,y-23,5,'#fffcea');dot(67+s*6,y-14,2,'#492b21')}
      dot(67,y-8,3,'#ed8426')
      ctx.fillStyle='#ffdea0';ctx.fillText(name+'  送出了  小心心  × '+n,125,y)
    }
    if(i>=3)line(206,'小鹿',i>=6?3:1,'#eb6c85')
    if(i>=8)line(316,'小满',1,'#28bda4')
    if(i>=1){
      ctx.fillStyle='#95f2d3';ctx.fillText('小鹿：圣诞快乐',58,640)
      ctx.fillStyle='#fafafa';ctx.fillText('小满：点赞',58,732)
    }
    if(i>=10)ctx.fillText('小满：鼓掌',58,824)
    ctx.fillStyle='#393939';ctx.fillRect(40,1330,750,65)
    ctx.fillStyle='#bbb';ctx.font='26px system-ui';ctx.fillText('说点什么…',70,1372)
  }
  function frame(id){
    if(!ready||busy||session!==id)return
    try{
      if(sample>=0){
        if(sample>12){
          stop();deliver({type:'fixtureEnd'});return
        }
        drawSample(sample++)
      }else{
        if(!video||!video.videoWidth||!video.videoHeight||video.ended||!stream?.active){finish('取帧结束，请重新选窗。');return}
        const {x,y,w,h}=bounds(video.videoWidth,video.videoHeight,region)
        if(w<80||h<100){finish('框选区域太小，请放大互动消息窗口后重新选择。');return}
        let scale=Math.min(1320/w,2000/h,Math.max(1,876/w))
        let width=Math.round(w*scale),height=Math.round(h*scale)
        if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
        ctx.drawImage(video,x,y,w,h,0,0,width,height)
      }
      let {width,height}=canvas,img=ctx.getImageData(0,0,width,height)
      let rgba=img.data,old=last?.pixels
      if(old&&last.words&&old.length*4===rgba.length&&width===last.width){
        let diff=0
        for(let j=0;j<rgba.length;j+=4){
          if(Math.abs(rgba[j+1]-old[j/4])>16&&++diff>12)break
        }
        if(diff<=12){
          deliver({type:'panel',words:last.words,sameFrame:true,t:performance.now()/1000,ms:0})
          timer=setTimeout(()=>frame(id),370)
          return
        }
      }
      let pixels=new Uint8Array(width*height)
      for(let i=0;i<pixels.length;i++)pixels[i]=rgba[i*4+1]
      last={width,pixels,previous:last,preview:canvas.toDataURL('image/jpeg',.88).slice(23)}
      busy=true
      worker.postMessage({type:'scan',rgba,width,height},[rgba.buffer])
    }catch(error){finish('不能读取画面。请检查窗口是否仍在显示。')}
  }
  function crop(box){
    if(!choosing||!video||!validCrop(box))return
    choosing=false;region=box
    deliver({type:'capture',kind:'pop',label:'框选区域'})
    try{setup(session,()=>frame(session))}catch(e){finish('本地识别未能启动。请重试。')}
  }
  async function start(demo=false,layout='auto'){
    stop();sample=demo?0:-1
    const id=session
    try{
      if(!demo){
        if(!canRead()){finish('请用支持单窗口共享的桌面浏览器或 Mac 版。');return}
        let capture=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'window',frameRate:{ideal:4,max:6}},audio:false,
          monitorTypeSurfaces:'exclude',selfBrowserSurface:'exclude',surfaceSwitching:'exclude',systemAudio:'exclude'})
        if(id!==session){capture.getTracks().forEach(t=>t.stop());return}
        stream=capture
        const track=stream.getVideoTracks()[0]
        if(track.getSettings().displaySurface!=='window'){
          finish('仅支持共享一个应用窗口。整块屏幕或标签页已停止，请改选「窗口」。');return
        }
        track.onended=()=>{if(id===session)finish('窗口共享已由系统停止。')}
        video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream
        await video.play()
        if(id!==session)return
      }
      const {box,kind,label}=demo?{box:null,kind:'pop',label:'本地样本'}:initialCrop(layout,video.videoWidth,video.videoHeight)
      region=box
      deliver({type:'capture',kind,label})
      if(kind==='manual'){
        // One still for positioning only. OCR starts after the user confirms the box.
        const scale=Math.min(1,1440/video.videoWidth,1620/video.videoHeight)
        canvas.width=Math.round(scale*video.videoWidth);canvas.height=Math.round(scale*video.videoHeight)
        ctx.drawImage(video,0,0,canvas.width,canvas.height)
        const jpeg=canvas.toDataURL('image/jpeg',.9).slice(23)
        canvas.width=canvas.height=1;choosing=true
        deliver({type:'cropPreview',jpeg})
      }else setup(id,()=>frame(id))
    }catch(error){
      if(id===session)finish(error.name==='NotAllowedError'||error.name==='AbortError'?'未选择窗口或浏览器没有获得共享权限。':'当前浏览器未能读取窗口，可使用 Mac 应用或手动控场。')
    }
  }
  window.addEventListener('pagehide',stop)
  return {start,stop,crop,embedded:embedded(),available:canRead()}
}
