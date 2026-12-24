import {createStage} from './stage.mjs'
import {paintPartyTitle,titleStyles,DEFAULT_TITLE_STYLE} from './title-styles.mjs'

const byId=id=>document.getElementById(id)
const number=i=>String(i).padStart(2,'0')
const buttons=[byId('original')]
let selected=DEFAULT_TITLE_STYLE,stage=null

function tile(c,index,x,y,w,flat=false){
  c.save();c.translate(x,y);c.scale(w/330,w/330)
  const bg=c.createLinearGradient(0,0,0,83)
  bg.addColorStop(0,'#0c3d37');bg.addColorStop(1,'#175445')
  c.fillStyle=flat?'#104a40':bg
  c.fillRect(0,0,330,83)
  c.translate(-285,-40)
  paintPartyTitle(c,index);c.restore()
}
function choose(i){
  selected=i
  buttons.forEach((button,n)=>button.setAttribute('aria-pressed',n===i?'true':'false'))
  byId('active').textContent=(stage?'舞台预览':'标题预览')+'　'+number(i)+' · '+titleStyles[i]
  stage?.command({type:'titleStyle',value:i})
}
for(let i=1;i<titleStyles.length;i++){
  const btn=document.createElement('button')
  btn.className='sample'
  const label=document.createElement('span')
  label.className='caption'
  const id=document.createElement('b')
  id.textContent=number(i)
  label.append(id,titleStyles[i])
  const canvas=document.createElement('canvas')
  canvas.width=990;canvas.height=249
  tile(canvas.getContext('2d'),i,0,0,990)
  btn.append(label,canvas);byId('samples').append(btn);buttons.push(btn)
}
buttons.forEach((button,i)=>button.onclick=()=>choose(i))
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowRight','ArrowLeft'].includes(e.key))return
  e.preventDefault()
  const i=(selected+buttons.length+(e.key==='ArrowRight'?1:-1))%buttons.length
  choose(i);buttons[i].focus({preventScroll:true})
})
// Pure title sketches remain available on machines without WebGL 2.
try{
  stage=createStage(byId('preview'),()=>{})
  stage.command({type:'pause'})
}catch{byId('preview').hidden=true}
choose(DEFAULT_TITLE_STYLE)

// Printable sheet uses the same vector marks and colours as the live stage.
function sheet(){
  const out=document.createElement('canvas')
  out.width=1600;out.height=1436
  const c=out.getContext('2d')
  c.scale(2,2)
  function rect(x,y,w,h,r,col){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill()
  }
  function type(s,x,y,size,col,weight=800){
    c.fillStyle=col;c.font=weight+' '+size+'px system-ui,"PingFang SC",sans-serif'
    c.textBaseline='middle';c.fillText(s,x,y)
  }
  rect(0,0,800,718,0,'#faf2df')
  rect(0,0,800,4,0,'#ae2535')
  rect(24,21,94,30,8,'#ad2534')
  type('熊熊小学',35,36,18,'#fff4c7')
  type('圣诞联欢会',132,36,27,'#124339',900)
  c.textAlign='right'
  type('可爱风标题　/　10 款',777,38,15,'#876343',730)
  c.textAlign='left'
  for(let i=1;i<=10;i++){
    const x=23+(i-1)%2*385,y=67+Math.floor((i-1)/2)*127
    rect(x,y,369,118,12,'#104a40')
    rect(x+12,y+8,31,19,6,'#ffdf98')
    type(number(i),x+19,y+18,13,'#6e2725')
    type(titleStyles[i],x+51,y+18,15,'#fff4d8')
    rect(x+255,y+17,95,1,0,'#598270')
    c.save()
    c.beginPath();c.roundRect(x,y,369,118,12);c.clip()
    tile(c,i,x+10,y+30,349,true)
    c.restore()
  }
  return out.toDataURL('image/png')
}
byId('save').onclick=()=>{
  const a=document.createElement('a')
  a.download='圣诞联欢会-十款可爱标题.png';a.href=sheet()
  document.body.append(a);a.click();a.remove()
}
