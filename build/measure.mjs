// Extract normalized front landmarks from two local, explicitly supplied drawings.
// The original files are read-only inputs, never copied into the distributable.
import {createRequire} from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
const require=createRequire(import.meta.url)
const {createCanvas,loadImage}=require(path.resolve(fs.existsSync('node_modules/@napi-rs/canvas')?'node_modules':'../deps/node_modules','@napi-rs/canvas'))
const inputs=process.argv.slice(2)
if(inputs.length!==2)throw Error('Pass paths to the two supplied 1280x1280 drawings.')
const out=[]
const refs=[
  {name:'一二',cx:661,width:904,yTop:49,yFoot:821,eye:[479,540,43],cheek:[349,663,87],ear:[332,129,96],mouth:[660,557,54],forehead:[611,229],earInk:[336,142]},
  {name:'布布',cx:637,width:858,yTop:192,yFoot:884,eye:[469,646,38],cheek:[347,747,78],ear:[349,284,103],mouth:[636,675,46],forehead:[570,408],earInk:[312,282]}
]
for(const [id,input] of inputs.entries()){
  const bitmap=await loadImage(input),d=refs[id]
  if(bitmap.width!==1280||bitmap.height!==1280)throw Error('Expected 1280x1280 source')
  const surface=createCanvas(1280,1280).getContext('2d')
  surface.drawImage(bitmap,0,0)
  const px=surface.getImageData(0,0,1280,1280).data
  const color=([x,y])=>{
    let rgb=[[],[],[]]
    for(let i=y-5;i<=y+5;i++)for(let j=x-5;j<=x+5;j++)for(let c=0;c<3;c++)rgb[c].push(px[(i*1280+j)*4+c])
    return '#'+rgb.map(ch=>ch.sort((a,b)=>a-b)[60].toString(16).padStart(2,'0')).join('')
  }
  const dim=d.width/2,h=d.yFoot-d.yTop
  const f=n=>Math.round(n*10000)/10000
  const mark=([x,y,r])=>[f(Math.abs(d.cx-x)/dim),f(1-2*(y-d.yTop)/h),f(r/dim)]
  const profile=[]
  for(let e of [.26,.33,.4,.48,.56,.62,.67,.7,.73,.76,.8,.83,.86,.89,.91]){
    const y=Math.round(d.yTop+e*h)
    let left=0
    for(let x=Math.floor(d.cx-dim*1.09);x<d.cx;x++){
      let p=(y*1280+x)*4
      if(px[p]<108&&px[p+1]<80&&px[p+2]<75){left=x;break}
    }
    profile.push([f(1-e*2),f((d.cx-left)/dim)])
  }
  const face=mark(d.mouth);face[0]=0
  out.push({name:d.name,ratio:f(h/d.width),eye:mark(d.eye),cheek:mark(d.cheek),ear:mark(d.ear),mouth:face,fur:color(d.forehead),blush:color(d.cheek),ink:color(d.eye),earInk:color(d.earInk),profile})
}
console.log(JSON.stringify(out))
