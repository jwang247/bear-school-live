import {createStage} from './stage.mjs'
import {browserReader} from './browser.mjs'
import {createDesk} from './desk.mjs'
import {rehearsalPage} from './mock.mjs'

const mount=document.querySelector('#mount')
const role=window.SchoolRole||'standalone'
const win=window.SchoolWindows && window.chrome?.webview
const native=e=>win?win.postMessage(e):window.webkit?.messageHandlers.schoolbridge.postMessage(JSON.parse(JSON.stringify(e)))
function toggleStage(){
  document.body.classList.remove('openDesk')
  document.body.classList.toggle('justStage')
}
const solo=role==='standalone'
document.documentElement.dataset.role=role
function container(id){
  let el=document.createElement('div');el.id=id;mount.append(el);return el
}
let game,desk,reader,remote=null,rehearsal=null
function stageWindow(){
  if(remote&&!remote.closed){remote.focus();return}
  remote=window.open('','_blank','popup,width=450,height=800,resizable=yes')
  if(!remote){desk({type:'toast',text:'浏览器没有打开新窗口，请允许此页面弹出舞台，或双击舞台切换全屏预览。'});return}
  const doc=remote.document
  doc.title='熊熊小学圣诞联欢会 · 舞台'
  doc.body.style.cssText='background:#103f47;margin:0;display:grid;place-items:center;overflow:hidden;height:100vh'
  const screen=doc.createElement('canvas')
  screen.style.cssText='height:min(100vh,177.7778vw);width:min(56.25vh,100vw);display:block'
  doc.body.append(screen);game.setMirror(screen)
  remote.addEventListener('pagehide',()=>{game.setMirror(null);remote=null},{once:true})
}
function browserAction(e){
  if(e.type==='showStage')toggleStage()
  else if(e.type==='second')stageWindow()
  else if(e.type==='mock'){
    if(rehearsal&&!rehearsal.closed){rehearsal.focus();return}
    rehearsal=window.open('','_blank','popup,width=420,height=720,resizable=yes')
    if(!rehearsal){desk({type:'toast',text:'浏览器没有弹出联调窗，可以单独打开「互动消息联调.html」。'});return}
    rehearsalPage(rehearsal.document)
    rehearsal.addEventListener('pagehide',()=>{rehearsal=null},{once:true})
    desk({type:'toast',text:'选择联调小窗，确认分区后开启触发，再去小窗播放样本。仅用于彩排。'})
  }
  else if(e.type==='stop')reader.stop()
  else if(e.type==='pick')reader.start(false,e.layout)
  else if(e.type==='crop')reader.crop(e.box)
  else if(e.type==='fixture')reader.start(true)
}
window.addEventListener('pagehide',()=>{if(remote&&!remote.closed)remote.close();if(rehearsal&&!rehearsal.closed)rehearsal.close()})
function fail(msg){
  const node=document.createElement('div')
  node.className='fail';node.textContent='载入遇到问题，请使用支持 WebGL 2 的浏览器或 Mac 应用。'+msg
  mount.replaceChildren(node)
  if(!solo)native({type:'error',message:String(msg).slice(0,300)})
}
try{
  if(role!=='desk'){
    const view=container('stage')
    game=createStage(view,e=>solo?desk?.(e):native(e),!solo)
    if(!solo)view.ondblclick=()=>native({type:'showDesk'})
    if(win)view.onmousedown=e=>{if(e.button===0&&e.detail===1)native({type:'drag'})}
  }
  if(role!=='stage'){
    if(solo)reader=browserReader(e=>desk(e))
    desk=createDesk(container('control'),e=>solo?game.command(e):native({type:'command',data:e}),
      e=>{if(!solo)native(e);else browserAction(e)},solo,reader)
  }
  if(solo){
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape')document.body.classList.remove('justStage','openDesk')
      if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||e.metaKey||e.ctrlKey||e.altKey)return
      if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();game.command({type:'pause'})}
    })
    const view=document.querySelector('#stage')
    view.ondblclick=toggleStage
    let toggle=document.createElement('button')
    toggle.className='mobileButton';toggle.textContent='控场'
    toggle.onclick=()=>{document.body.classList.toggle('openDesk');document.body.classList.remove('justStage')}
    mount.append(toggle)
    game.command({type:'ping'})
  }else{
    window.schoolReceive=e=>role==='desk'?desk(e):game.command(e)
    if(win)win.addEventListener('message',e=>window.schoolReceive(e.data))
    if(role==='stage'&&window.SchoolProbe)window.schoolRender=(t,start,format)=>game.exportAt(t,start,format)
    native({type:'ready'})
  }
}catch(err){fail(String(err.message||err))}
