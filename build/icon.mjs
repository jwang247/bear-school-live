import {createRequire} from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import {reference} from '../src/landmarks.mjs'
const require=createRequire(import.meta.url)
const {createCanvas}=require(path.resolve(fs.existsSync('node_modules/@napi-rs/canvas')?'node_modules':'../deps/node_modules','@napi-rs/canvas'))
const output='dist/BearSchool.iconset'
fs.mkdirSync(output,{recursive:true})
function draw(n){
  const image=createCanvas(n,n),c=image.getContext('2d')
  c.scale(n/1024,n/1024);c.lineCap='round';c.lineJoin='round'
  function fill(f,s,w=8){
    if(f){c.fillStyle=f;c.fill()}
    if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}
  }
  function box(x,y,w,h,r,f,s,line){c.beginPath();c.roundRect(x,y,w,h,r);fill(f,s,line)}
  function dot(x,y,r,f,s,line){c.beginPath();c.arc(x,y,r,0,2*Math.PI);fill(f,s,line)}
  function gradient(y,h,a,b){const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g}
  c.save();c.shadowColor='#45211660';c.shadowBlur=n*.031;c.shadowOffsetY=n*.023
  box(73,72,878,870,195,'#804b30');c.restore()
  box(72,64,880,865,193,gradient(65,865,'#ffdfac','#c47a45'))
  box(92,84,840,820,177,'#ffdf9c','#ffedba',6)
  box(118,110,788,770,155,gradient(110,770,'#216552','#06372f'),'#965637',8)
  c.save();c.globalAlpha=.44
  box(138,130,748,730,139,null,'#c5e4cd',4)
  c.restore()
  function face(i,x,y,r,rot){
    const a=reference[i],h=a.ratio*r
    c.save();c.translate(x,y);c.rotate(rot)
    for(let s of [-1,1]){
      const cx=a.ear[0]*r*s,cy=-a.ear[1]*h,rad=r*a.ear[2]
      dot(cx,cy,rad,i?a.fur:a.ink,a.ink,12)
      if(i)dot(cx,cy,rad*.64,a.earInk)
    }
    const profile=[[1,0],[.981,.189],[.89,.48],[.72,.68],[.60,.79],...a.profile,[-.91,.738],[-.99,.45],[-1,0]]
    const p=[...profile.map(([y,x])=>[r*x,-h*y]),...profile.slice(1,-1).reverse().map(([y,x])=>[-r*x,-h*y])]
    c.beginPath();c.moveTo(p[0][0],p[0][1])
    for(let j=1;j<=p.length;j++){
      const v=p[j%p.length],b=p[(j+1)%p.length]
      c.quadraticCurveTo(...v,(v[0]+b[0])/2,(v[1]+b[1])/2)
    }
    c.closePath()
    fill(gradient(-h,2*h,i?'#f8c3a2':'white',a.fur),a.ink,11)
    for(let s of [-1,1]){
      dot(s*a.eye[0]*r,-a.eye[1]*h,a.eye[2]*r,a.ink)
      dot(s*a.cheek[0]*r,-a.cheek[1]*h,a.cheek[2]*r,a.blush)
    }
    const m=-a.mouth[1]*h,b=a.mouth[2]*r
    c.beginPath();c.moveTo(-b,m-4);c.quadraticCurveTo(-b,m+16,0,m);c.quadraticCurveTo(b,m+16,b,m-4);fill(null,a.ink,9)
    c.save();c.translate(0,-h*.83);c.scale(i?1:-1,1);c.rotate(-.15)
    c.beginPath();c.moveTo(-107,-2)
    c.bezierCurveTo(-102,-77,19,-186,105,-87)
    c.bezierCurveTo(124,-69,126,-45,126,-33)
    c.lineTo(95,-29);c.lineTo(79,-57);c.lineTo(101,4);c.closePath()
    fill(gradient(-109,117,'#f23834','#ac1828'),'#791b29',8)
    box(-112,-24,224,47,24,'#fff4df','#7d3931',6)
    dot(123,-35,32,'#fff6e4','#792a22',6)
    dot(-63,-2,14,'#12614e');dot(-78,-15,12,'#18855f')
    dot(-67,8,11,'#cd1b2b');dot(-82,1,10,'#ef3c27')
    c.restore();c.restore()
  }
  for(let i=0;i<3;i++){
    let x=[164,508,851][i],y=[332,174,316][i],r=i===1?36:23
    c.beginPath()
    for(let j=0;j<8;j++)c.lineTo(x+Math.sin(Math.PI*j/4)*(j%2?r*.37:r),y-Math.cos(Math.PI*j/4)*(j%2?r*.37:r))
    c.closePath();fill('#ffda7e')
  }
  face(1,669,487,177,.097);face(0,341,479,182,-.09)
  c.save();c.translate(512,611)
  for(let s of [-1,1]){
    c.save();c.scale(s,1)
    c.beginPath();c.moveTo(0,11);c.quadraticCurveTo(110,-62,287,-17);c.lineTo(287,149);c.quadraticCurveTo(118,111,0,179);c.closePath();fill('#c72537','#68352c',11)
    c.beginPath();c.moveTo(0,6);c.quadraticCurveTo(100,-63,260,-28);c.lineTo(260,115);c.quadraticCurveTo(97,89,0,147);c.closePath();fill('#fff4d5','#f6c689',7)
    for(let i=0;i<3;i++){c.beginPath();c.moveTo(42,19+i*37);c.quadraticCurveTo(125,-19+i*37,218,-1+i*37);fill(null,'#b6b995',8)}
    c.restore()
  }
  c.restore()
  dot(512,694,67,'#b12334','#fcce74',9)
  c.save();c.translate(512,694)
  for(let j=0;j<6;j++){
    c.rotate(Math.PI/3);c.beginPath();c.moveTo(0,0);c.lineTo(0,-48)
    c.moveTo(-12,-38);c.lineTo(0,-26);c.lineTo(12,-38);fill(null,'ivory',7)
  }
  c.restore()
  return image.toBuffer('image/png')
}
for(const n of [16,32,128,256,512])for(const scale of [1,2]){
  fs.writeFileSync(path.join(output,'icon_'+n+'x'+n+(scale===2?'@2x':'')+'.png'),draw(n*scale))
}
