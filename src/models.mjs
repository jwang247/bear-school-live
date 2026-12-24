import * as T from 'three'
import {ceremonyModels} from './ceremony-models.mjs'
import {principalPose} from './ceremony.mjs'
import {basketballModels} from './basketball-models.mjs'
import {basketball} from './basketball.mjs'
import {LapCamera} from './lap-camera.mjs'
import {bearShape} from './bear.mjs'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {place,SEATS,AISLES,groupOf,PUPIL_SCALE,PAIR_GAP} from './engine.mjs'
import {ease,clamp} from './rules.mjs'
import {bossPose,FAREWELL,escortView} from './front.mjs'
import {playGesture,poseGuard,poseHost} from './gift-poses.mjs'
import {SN,CS,setFloor} from './projection.mjs'
export {ELEV,SN,CS,setFloor} from './projection.mjs'

const PI=Math.PI, TAU=2*PI
const {sin,cos}=Math
const geometry = new Map()
function cached(id,make){if(!geometry.has(id)) geometry.set(id,make());return geometry.get(id)}
const ballGeo=(s=16)=>cached('s'+s,()=>new T.SphereGeometry(1,s,Math.ceil(s*.67)))
const roundGeo=(r=.14)=>cached('r'+r,()=>new RoundedBoxGeometry(2,2,2,2,r))
const softGeo=cached('soft',()=>{
  const g=new T.SphereGeometry(1,32,24)
  const a=g.attributes.position,F=(n,k)=>Math.sign(n)*Math.pow(Math.abs(n),k)
  for(let i=0;i<a.count;i++){
    let y=a.getY(i);a.setXYZ(i,F(a.getX(i),.87)*(1-.06*y),F(y,.84),F(a.getZ(i),.88))
  }
  g.computeVertexNormals();return g
})
const cylGeo=cached('cyl',()=>new T.CylinderGeometry(1,1,2,20))
const taperGeo=cached('taper',()=>new T.CylinderGeometry(.68,1,2,20))
const coneGeo=cached('cone',()=>new T.ConeGeometry(1,2,16))
const triGeo=cached('tri',()=>new T.ConeGeometry(1,2,3))
function shapeGeo(key,points,bevel=0.08){
  return cached(key,()=>{
    let path=new T.Shape();path.moveTo(...points[0]);for(let p of points.slice(1))path.lineTo(...p);path.closePath()
    let g=new T.ExtrudeGeometry(path,{depth:.55,bevelEnabled:!!bevel,bevelSegments:4,steps:1,bevelSize:bevel,bevelThickness:bevel})
    g.center();return g
  })
}
const earGeo=shapeGeo('ear',[[-.88,-.8],[-.37,.85],[-.18,.96],[.02,.9],[.97,-.66]],.22)
const starGeo=shapeGeo('star',Array.from({length:10},(_,i)=>[sin(i*PI/5)*(i%2?.5:.88),cos(i*PI/5)*(i%2?.5:.88)]),.09)
const ringGeo=(thick,arc=TAU)=>cached('tor'+thick+'_'+arc,()=>new T.TorusGeometry(1,thick,7,26,arc))
const wingGeo=shapeGeo('wing',[[-.96,.42],[.82,.6],[.93,.32],[.51,-.53],[-.82,-.46]],.11)
const planeWing=shapeGeo('paperWing',[[0,1],[1,-1],[.03,-.55]],.006)
const makeNode=(parent,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
  let o=new T.Object3D();o.position.set(x,y,z);o.rotation.set(rx,ry,rz);if(parent)parent.add(o);return o
}
const colors = new Map()
const color=c=>{if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c)}
const shine=new T.MeshPhongMaterial({color:0xffffff,shininess:11,specular:0x171312})
const matte=new T.MeshLambertMaterial({color:0xffffff})
const enamel=new T.MeshPhongMaterial({color:0xffffff,shininess:42,specular:0x48434a})
const unlit=new T.MeshBasicMaterial({color:0xffffff})
const outline=new T.MeshBasicMaterial({color:0xffffff,side:T.BackSide})
const fur=new T.MeshPhongMaterial({color:0xffffff,shininess:5,specular:0x0d0907})
const mats={toy:shine,wood:matte,gloss:enamel,light:unlit,outline,fur}
function part(g,parent,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,material='toy'){
  let o=makeNode(parent,x,y,z,rx,ry,rz)
  o.scale.set(w,h,d);o.geo=g;o.ink=color(c);o.finish=material
  return o
}
const ball=(...args)=>part(ballGeo(),...args)
const peb=(...args)=>part(ballGeo(10),...args)
const soft=(...args)=>part(softGeo,...args)
const box=(...args)=>part(roundGeo(.18),...args)
const slab=(...args)=>part(roundGeo(.07),...args)
const cyl=(...args)=>part(cylGeo,...args)
const cone=(...args)=>part(coneGeo,...args)
const taper=(...args)=>part(taperGeo,...args)
const star=(...args)=>part(starGeo,...args)
function ring(p,c,x,y,z,r,t=.14,rx=0,ry=0,rz=0,arc=TAU){
  return part(ringGeo(t,arc),p,c,x,y,z,r,r,r,rx,ry,rz)
}
// Joint transforms are updated on CPU. The renderer instantiates all identical solids in one draw per material.
export class Pool{
  constructor(scene,dynamic){this.scene=scene;this.map=new Map();this.dynamic=dynamic;this.colorBuf=new T.Color()}
  begin(){for(let v of this.map.values())v.n=0}
  write(root){
    if(!root.visible)return
    root.updateMatrixWorld(true)
    root.traverseVisible(o=>{
      if(!o.geo)return
      let key=o.geo.id+'.'+o.finish,v=this.map.get(key)
      if(!v){v={g:o.geo,finish:o.finish,n:0,items:[],mesh:null,cap:0};this.map.set(key,v)}
      v.items[v.n++]=o
    })
  }
  finish(){
    for(let v of this.map.values()){
      if(v.n>v.cap){
        if(v.mesh){this.scene.remove(v.mesh);v.mesh.dispose()}
        v.cap=Math.max(12,Math.ceil(v.n*1.25))
        let m=v.mesh=new T.InstancedMesh(v.g,mats[v.finish],v.cap)
        if(this.dynamic)m.instanceMatrix.setUsage(T.DynamicDrawUsage)
        m.frustumCulled=false
        m.castShadow=m.receiveShadow=!['light','outline'].includes(v.finish)
        this.scene.add(m)
      }
      if(!v.mesh)continue
      v.mesh.count=v.n
      for(let i=0;i<v.n;i++){let o=v.items[i];v.mesh.setMatrixAt(i,o.matrixWorld);v.mesh.setColorAt(i,o.ink)}
      v.mesh.instanceMatrix.needsUpdate=true
      if(v.mesh.instanceColor)v.mesh.instanceColor.needsUpdate=true
      v.items.length=0
    }
  }
}
const ink=0x3f2731, pearl=0xfff9e8, dark=0x293854, gold=0xffb63f, coral=0xfb5b48, mint=0x31c6b0
const cloth=[0x21b6a8,0xf17449,0xcf546a,0x428ad2,0xe7b036]
const trim=[0x006d72,0xb63d2d,0x872d51,0x205187,0xa7641a]
function badge(p,x,y,z,r=1){
  cyl(p,0x9f5426,x,y,z,8*r,2*r,8*r,PI/2)
  cyl(p,gold,x,y,z+1,7*r,2*r,7*r,PI/2)
  star(p,pearl,x,y,z+3,5*r,5*r,2*r)
}
// Cloth is swept along a bent spine. Mirror the pattern in the vertex data,
// since InstancedMesh needs positive scales to keep front faces consistent.
function nightCapShape(side){
  return cached('santa'+side,()=>{
    const rows=[
      [0,-1,0,26.7,24.6,.00],[0,4,0,26,23,.04],[.3,9,0,24,21,.09],
      [1.3,13.4,0,21,18.6,.19],[3.7,17.5,0,17,15,.37],[7.1,20.8,.8,13.2,12.7,.68],
      [12.2,22,2,10,10,1.16],[17.3,21.7,4,7.5,8.1,1.60],
      [22.8,19.6,6,6.3,6.3,2],[27.1,16,9.8,4.2,4.6,2.48],
      [30,10,14,.8,1,2.77],[30.3,9,15,.01,.01,2.77]
    ]
    const n=28,pos=[],indices=[]
    rows.forEach(([x,y,z,w,d,a],j)=>{
      for(let i=0;i<n;i++){
        const rad=i*TAU/n,wrinkle=1+(.012+.012*cos(j*.8))*sin(6*rad+.28*j)
        const offset=sin(rad)*w*wrinkle
        pos.push(side*(x+cos(a)*offset),y-sin(a)*offset,z+cos(rad)*d*wrinkle)
        const u=j*n+i,v=j*n+(i+1)%n
        if(j)indices.push(...(side===1?[u-n,v-n,u,u,v-n,v]:[u-n,u,v-n,u,v,v-n]))
      }
    })
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere()
    return geo
  })
}
function santaCap(head,seed,big,white,suit){
  const side=big?(white?-1:1):(seed%2?1:-1)
  const hat=makeNode(head,0,big?29:27,3,.085)
  hat.userData.lean=.115*side+(seed%5-2)*.017
  const cloth=[0xd62638,0xd1162e,0xb01a39,0xe52d27,0xb72b34][suit]||0xcb2330
  part(nightCapShape(side),hat,cloth,0,0,0,1,big?1.07:.86,1,0,0,0,'fur')
  soft(hat,0xf6ddc4,0,-1.6,0,29.9,6.3,27.8,0,0,0,'fur')
  soft(hat,0xfff7e5,0,.1,.6,30.5,6.3,28.2,0,0,0,'fur')
  const puff=hat.userData.puff=makeNode(hat,29.4*side,14.8,14)
  soft(puff,0xfff9ed,.9*side,-5,3,8.5,8.6,8.5,0,0,0,'fur')
  for(let i=0;i<5;i++)peb(puff,0xfff8eb,.9*side+5.8*sin(i*TAU/5),-5+5.8*cos(i*TAU/5),4.2,3.36,3.4,3.28,0,0,0,'fur')
  for(const s of [-1,1])peb(hat,s>0?0x29835f:0x166648,(-16+s*4)*side,3,24,3.5,6.3,1.6,0,-.36*side,-(.85*s+.14)*side)
  for(let i=0;i<3;i++)peb(hat,i===2?0xff4742:0xc61e32,(-16+(i-1)*2.92)*side,i===1?1.1:-1.9,26,2.88,2.91,2.64,0,0,0,'gloss')
  star(hat,0xffde77,1*side,12,19.8,4.8,4.8,2,-.43,0,.24,'light')
  return hat
}
function makeFace(p,k){
  const shape=bearShape(k),{ref,radius,height,facial}=shape,ears=[],eyes=[],lids=[]
  const head=makeNode(p,0,87,2,-.65)
  const isWhite=k===0||k===3,accent=ref.ink
  const flush=makeNode(head)
  flush.visible=false
  const put=(g,parent,c,m='light')=>part(g,parent,c,0,0,0,1,1,1,0,0,0,m)
  put(shape.skull,head,ref.fur,'fur')
  part(shape.skull,head,accent,0,0,0,1.025,1.025,1.025,0,0,0,'outline')
  for(let i=0;i<2;i++){
    const s=2*i-1
    const pivot=makeNode(head,s*ref.ear[0]*radius,ref.ear[1]*height,-5.6,0,.10*s)
    ears.push(pivot)
    const r=ref.ear[2]*radius
    ball(pivot,accent,0,0,0,r*1.07,r*1.07,r*.84,0,0,0,'outline')
    ball(pivot,isWhite?ref.earInk:ref.fur,0,0,0,r,r,r*.8,0,0,0,'fur')
    if(!isWhite)ball(pivot,ref.earInk,0,-.7,r*.60,r*.72,r*.705,r*.335,0,0,0,'fur')
    const eye=makeNode(head);eyes.push(eye)
    put(facial[i].eyes,eye,accent)
    put(facial[i].sparkle,eye,0xffede5)
    const closed=makeNode(head);lids.push(closed)
    put(facial[i].closed,closed,accent)
    put(facial[i].blush,head,ref.blush)
    put(facial[i].flush,flush,isWhite?0xff7885:0xf8616f)
    for(const stripe of facial[i].marks)put(stripe,flush,0xb42e4c)
    const t=shape.mouthTip;peb(head,accent,t.x*s,t.y,t.z,.77,.77,.77,0,0,0,'light')
  }
  const smile=makeNode(head),talk=makeNode(head)
  put(shape.mouth,smile,accent)
  put(shape.open,talk,accent);put(shape.tongue,talk,0xfc9783)
  return {head,eyes,ears,lids,smile,talk,flush}
}
export function pupilRig(kind=0,suit=0,seed=0,caps=true){
  const r=makeNode(),body=makeNode(r),big=kind>2,white=kind===0||kind===3
  const palette=bearShape(kind).ref
  const uniform=[]
  const coat=big?(white?0xcc243c:0x14634e):suit?cloth[suit]:(white?0xd8424d:0x249477)
  const hem=big?(white?0x852432:0x103b35):suit?trim[suit]:(white?0xab3446:0x16604f)
  const legs=[],arms=[]
  const tail=makeNode(body,0,22,-17)
  ball(tail,palette.fur,0,0,-5,7,7.5,8)
  for(let s of [-1,1]){
    const leg=makeNode(body,12*s,21,0);legs.push(leg)
    soft(leg,palette.fur,0,-9,0,8.8,11.4,11,0,0,0,'fur')
    soft(leg,white?palette.ink:0xb97756,0,-18,2,8.5,3.8,11.4)
    const arm=makeNode(body,s*21,49,0,0,0,s*.23);arms.push(arm)
    uniform.push(soft(arm,coat,0,-10,0,8.6,14,9,0,0,0,'fur'))
    cyl(arm,pearl,0,-17,0,9.2,2.4,9.6)
    ball(arm,palette.fur,0,-22,1,8.8,8.74,9,0,0,0,'fur')
    if(!big){
      const pads=arm.userData.pads=makeNode(arm,0,-22,1)
      pads.visible=false
      const pink=white?0xee8795:0xd86a61
      peb(pads,pink,0,-1.3,8.63,3.2,2.63,.91)
      for(let j=-1;j<=1;j++)peb(pads,pink,j*3.63,4-j*j,7.92-j*j*.6,1.45,1.61,1)
    }
    if(big&&s===1){
      if(kind===4){
        const paper=makeNode(arm,-1,-22,7,.1,-.3)
        box(paper,0x99482d,0,-4,0,13,15,2.8)
        box(paper,pearl,0,-2,2,11,13,2)
        star(paper,0xe37322,0,-1,4.6,6,6,1)
        box(paper,0x266067,0,11,5,6,2.8,1)
      }else{
        cyl(arm,0x704230,0,-21,7,1.65,38,1.65,.37,0,-.9)
        peb(arm,coral,29,1,20,2.6,3.5,2.6)
      }
    }
  }
  uniform.push(soft(body,coat,0,33,-1,25.8,25.9,21.8,0,0,0,'fur'))
  uniform.push(ball(body,hem,0,21,0,25,8.6,21.6))
  const scarf=makeNode(body,0,46,16)
  // The two halves of a Peter Pan collar frame a red school bow.
  for(let s of [-1,1]){
    ball(scarf,pearl,s*10,0,3.4,10.6,6.4,4.2,0,0,s*.3)
    ball(scarf,white?0x197156:0xcb2834,s*5,-5,6,5.8,4.7,3.4,0,0,s*.48)
  }
  ball(scarf,gold,0,-4,8,4.4,4.4,3.2)
  const buttons=[27,33].map(y=>peb(body,pearl,0,y,21.4,1.85,1.85,1.7))
  let bag
  if(big){
    badge(body,-12,33,18,.56)
    ball(body,pearl,0,50,-8,23,5.6,17.6)
  }else{
    bag=makeNode(body,0,32,-22)
    const bagColor=suit?trim[suit]:white?0xc94b44:0x3c6191
    soft(bag,bagColor,0,0,-1,19,19,8)
    box(bag,pearl,0,-2,-9,10,5,.6)
    box(bag,0xffae5d,0,1,-10,11,1.4,.6)
    ring(bag,bagColor,0,15,0,6,.27,0,0,0,PI)
    for(let s of [-1,1])uniform.push(ball(body,bagColor,s*16,41,11,2.1,11.4,5,0,0,-.13*s))
  }
  const face=makeFace(body,kind)
  // Glasses stay on the teacher when the host changes the class dress code.
  if(kind===4){
    for(let s of [-1,1]){
      const lens=makeNode(face.head,17.8*s,-11.3,33.1,.05,.20*s)
      ring(lens,0x613d36,0,0,0,12.0,.093)
      ball(lens,pearl,-6,7,1.6,2.45,.75,.6,0,0,.64,'light')
    }
    box(face.head,0x73483a,0,-9.6,35,6.8,.98,.88)
  }
  const hat=santaCap(face.head,seed,big,white,suit)
  hat.visible=caps
  return {r,kind,suit,seed,body,legs,arms,scarf,hat,...face,tail,big,caps,bag,uniform,buttons}
}

// These accessories inherit the head and shoulder transforms, including every
// blink, salute and footfall. Keep one copy per actor and restore the exact
// fabric colors if the host cuts away or changes the outfit mid-performance.
function makeTuxedo(a,starGuest){
  const glasses=makeNode(a.head,0,-10,0),jacket=makeNode(a.body)
  const metal=starGuest?0xffcb59:0x424a62
  for(let s of [-1,1]){
    const frame=makeNode(glasses,s*17.9,0,34.65,.02,.266*s,-s*.036)
    box(frame,metal,0,0,0,16.4,10.3,2.15,0,0,0,'gloss')
    box(frame,0x111729,0,.1,1.5,15.2,9.12,2.4,0,0,0,'gloss')
    box(frame,0x495571,-3.4,1.7,4,1.9,6.8,.24,0,0,-.59,'light')
    box(frame,0xd1ebff,1.5,2.9,4,1,5.4,.26,0,0,-.59,'light')
    box(glasses,0x272438,s*37,3,18,1.77,1.88,15,.1,-.25*s)
    box(jacket,0x363a46,s*9.6,36,20,3.5,13.5,1.77,0,0,-s*.51)
    if(starGuest)box(jacket,0xf6b545,s*9,34.8,22,1.05,10.3,.8,0,0,-s*.51)
  }
  box(glasses,metal,0,4,37,4.2,1.93,1.6)
  box(jacket,0xf7e9d7,0,40,21.7,7.5,7,1.28)
  box(jacket,starGuest?0xf13045:0x516077,0,35,24,3.8,8.8,1.3)
  box(jacket,starGuest?0xb7283a:0x2a3043,0,42,25,4.25,3.9,1.6,0,0,.7)
  if(starGuest)badge(jacket,14,34,20,.53)
  return {glasses,jacket}
}
const ceremony=ceremonyModels({makeNode,part,ball,soft,cyl,box,slab,ring,star,peb})
const gym=basketballModels({makeNode,soft,box,slab,ring,ball,cyl,star,peb})
function costume(a,style,player){
  const guard=style==='guard',basket=style==='player'
  const principal=style==='principal'||!!player?.principal&&!basket&&style!=='boss'
  const suit=style==='boss'||guard||!!player?.bossSuit&&!basket
  const shades=suit||!!player?.glasses
  if(a.style===style&&a.shades===shades&&a.blackSuit===suit&&a.headmaster===principal)return
  a.shades=shades;a.blackSuit=suit;a.headmaster=principal
  if(shades&&!a.tux)a.tux=makeTuxedo(a,!guard)
  if(principal&&!a.regalia)a.regalia=ceremony.dress(a)
  if(a.regalia)a.regalia.cap.visible=a.regalia.robe.visible=principal
  if(basket&&!a.jersey)a.jersey=gym.kit(a)
  if(a.tux){a.tux.glasses.visible=shades;a.tux.jacket.visible=suit}
  if(a.jersey)for(const part of a.jersey)part.visible=basket
  if(a.tux||a.jersey||a.regalia){
    a.schoolColors??=a.uniform.map(m=>m.ink)
    a.uniform.forEach((m,i)=>{
      m.visible=!(basket||principal)||i<4
      m.ink=principal?color(i===3?0x0c1534:0x123563):basket?color(i===2?0x1878cc:0x113665):suit?color(i===3?0x141520:0x1d202c):a.schoolColors[i]
    })
    for(const button of a.buttons)button.visible=!basket&&!principal
    a.bag.visible=a.scarf.visible=!suit&&!basket&&!principal
  }
  a.hat.visible=a.caps&&!suit&&!principal&&!basket
  a.style=style
}

export function animateActor(a,p,g,t){
  const {r,body,head,eyes,lids,legs,arms,tail,ears,hat,big}=a
  a.flush.visible=false
  if(a.regalia)a.regalia.tassel.rotation.z=.16*sin(t*4.2)
  const seed=a.seed,phase=seed*2.37,b=sin(t*2.23+phase),sway=sin(t*1.78+phase)
  let walking=(p.walk>0||p.path.length>0)&&!(p.wait>0),step=sin(t*14.4+phase)
  let pose=p.actEnd>g.time?p.act:'idle'
  const student=!big,seated=student&&g.active&&!walking&&!p.penalty
  if(student&&g.honors&&g.phase!=='exit')pose='cheer'
  if(student&&p.trouble&&pose==='idle')pose=p.trouble.kind
  const actionSource=p.trouble?.kind===pose?p.trouble:null
  let dt=Math.max(0,g.time-(actionSource?.start??p.actStart))
  let mix=pose==='idle'?0:!g.active?1:ease(clamp(Math.min(dt*3,((actionSource?.until??p.actEnd)-g.time)*3),0,1))
  if(seated&&pose==='idle'&&!p.portrait){
    const span=10+(seed%8),local=(t+phase*2.7)%span
    if(local<2.7){
      pose=['write','look','sniff','nod','wiggle','write'][p.job]
      dt=local;mix=ease(clamp(Math.min(local,2.7-local)*2.75,0,1))
    }
  }
  const nap=pose==='nap'&&!walking?mix:0
  const wave=['happy','raise','cheer','watch'].includes(pose)
  const partner=(p.seat%2===0?1:-1)
  const snack=['pot','chips'].includes(pose)&&seated
  let turn=pose==='turn'?TAU*ease(clamp(dt/1.5,0,1)):0
  let bounce=walking?Math.abs(step)*5:0
  if(pose==='happy'||pose==='cheer'||pose==='clap')bounce+=Math.abs(sin(dt*9))*10*mix
  if(g.phase==='photo'){bounce=0;turn=0}
  const look=sin(t*1.13+phase)
  let yaw=0,tilt=0,pitch=0
  if(!walking&&g.phase!=='photo'){
    yaw=(pose==='look'?.57*look*mix:.11*sway)
    if(big&&g.active){
      if(g.check&&p===g.guide)yaw=g.players.get(g.check.id)?.x<p.x?-.96:.96
      else if(p===g.guide&&pose!=='caught')yaw=sin(t*.88)*.54
      else yaw=.31*cos(t*.75)
    }
    tilt=pose==='wiggle'?.16*sin(t*5)*mix:.057*b
    if(pose==='nod')pitch=.16*mix*(1+sin(dt*5))
    if(pose==='sniff'){pitch=.15*mix*cos(dt*8);tilt+=.16*mix*partner}
    if(big&&(g.speaker??g.dialog?.who)===(p===g.teacher?'一二':'布布')){pitch+=.07*sin(t*10);yaw*=.72}
    if(p.penalty){pitch=.32;tilt=.11}
    if(pose==='write'){pitch=.33*mix;tilt+=.1}
    if(snack)pitch=.22+.09*sin(t*9)
  }
  setFloor(r,p.x,p.y,bounce)
  r.rotation.set(0,p.angle+turn,0)
  const atFront=ease(clamp((p.y-998)/116,0,1))
  r.scale.setScalar(big?.64+atFront*.5:p.penalty&&p.y>1080?.86:PUPIL_SCALE*(walking?.96:1))
  body.position.x=0
  body.position.y=(seated?-.6:0)+1.2*b-5*nap
  body.position.z=16*nap
  body.rotation.x=(walking?.09:0)+nap*.36+(pose==='write'?.11*mix:0)
  body.rotation.z=(walking?.055*step:0)
  head.position.set(0,(big?83:82)+1.28*b-12*nap,(big?-2:1)+12*nap)
  head.rotation.set(-.634+pitch+nap*1.1+(walking?.055*cos(t*14):0),yaw,tilt+(nap?.13*partner:0))
  hat.rotation.z=hat.userData.lean+.032*sway+(walking?.045*step:0)
  hat.userData.puff.rotation.z=.115*sway+(walking?.35*step:0)
  const speaking=big&&(g.speaker??g.dialog?.who)===(p===g.teacher?'一二':'布布')
  a.talk.visible=!!((speaking&&sin(t*18)>.12||snack&&sin(t*7)>.38||pose==='happy'&&cos(t*5)>.1)&&g.phase!=='photo')
  a.smile.visible=!a.talk.visible
  let blink=nap>.32||((t+.8*seed)%4.18<.156&&g.phase!=='photo')||pose==='cheer'&&!big&&seed%3===0
  for(let i=0;i<2;i++){
    const s=i===0?-1:1,arm=arms[i],leg=legs[i]
    if(!big){
      arm.position.set(s*21,49,0)
      arm.scale.y=1
      arm.userData.pads.visible=false
    }
    eyes[i].visible=!blink;lids[i].visible=blink
    ears[i].rotation.z=-s*(.19+.051*sin(t*3.4+phase)+.22*nap+(walking?.11*step:0))
    leg.rotation.x=walking?step*.71*s:seated?-.73:0
    arm.rotation.x=walking?-s*step*.61:seated?-1.04+.08*b:-.21
    arm.rotation.z=s*(.31+.06*sway)
    if(wave&&!walking&&(s===1||pose==='cheer')){
      arm.rotation.z=s*(.34+mix*(1.81+.3*sin(t*10+phase)))
      arm.rotation.x=-1.05
    }
    if(nap){arm.rotation.x=-1.47;arm.rotation.z=s*.19}
    if(snack){arm.rotation.x=-1.6+sin(t*7+s)*.41;arm.rotation.z=-s*.43}
    if(pose==='write'&&s===1){arm.rotation.x-=mix*(.57-.14*sin(t*8));arm.rotation.z+=mix*(-.9+.2*sin(t*11))}
    if(pose==='sniff'&&s===-1){arm.rotation.x-=1.06*mix;arm.rotation.z+=.85*mix}
    if(pose==='clap'&&!walking){
      const close=Math.abs(sin(dt*9)),inward=.3+.69*close
      arm.rotation.x=-1.37;arm.rotation.z=-s*inward
    }
    if(big&&pose==='caught')arm.rotation.x=-1.35
  }
  tail.rotation.y=.32*sin(t*3.1+phase)
}
function chairDesk(root,i){
  let center=place(i),g=makeNode(root);setFloor(g,center.x,center.y)
  g.scale.set(.778,.722,.735)
  const c=[0x5f9f86,0xd0a763,0x609da0,0xc96161][groupOf(i)]
  const line=[0x326858,0x93653d,0x306576,0x8f3f49][groupOf(i)]
  const wood=0xc99570
  for(let s of [-1,1]){
    box(g,line,s*29,25,-18,3.5,23,4,-.09)
    box(g,wood,s*37,21,62,4.6,21,5)
    box(g,wood,s*37,21,98,4.6,21,5)
    box(g,line,s*37,5,100,5,5,6)
    box(g,0xc68663,s*37,14,80,3.7,3,22)
  }
  box(g,wood,0,22,-3,36,4,27)
  box(g,c,0,27,-5,35,5.5,27)
  box(g,c,0,52,-26,37,19,4.6,-.08)
  box(g,0xf0caa4,0,60,-26,35,2.7,5,-.07)
  slab(g,line,0,35,78,44,7.4,24)
  box(g,c,0,31,97,42,7.3,6)
  slab(g,0xb67852,0,43,76,51,4.7,31)
  slab(g,0xe2ad77,0,47,76,51,4.7,31)
  slab(g,0xf9d2a2,0,50,76,49,2.5,30)
  let paper=makeNode(g,i%2?6:-6,54,74,0,(i%5-2)*.036,0)
  slab(paper,c,0,0,0,24,1.4,17)
  slab(paper,pearl,0,1.3,0,22,1,15.6)
  for(let n=0;n<3;n++)slab(paper,0xb7d0c7,-3,2.37,6-n*6,13-n*2,.23,.58)
  slab(paper,coral,15,2.5,-8,3.4,.32,3.6)
  let pencil=makeNode(g,(i%2?-31:31),55,78,0,(i%3-1)*.17)
  cyl(pencil,i%3?0x2d7977:0xf46545,0,0,0,1.7,12,1.7,PI/2)
  cone(pencil,0x533630,0,0,-14,1.8,2.2,1.8,-PI/2)
  if(i%4===1){
    cyl(g,0x59828a,38,62,65,5.9,10,5.9)
    cyl(g,0xffbf54,38,73,65,5.4,2.1,5.4)
  }
}
function book(parent,x,y,z,w,h,d,cover,rotation=0){
  const b=makeNode(parent,x,y,z,0,rotation)
  box(b,0xead9bd,0,0,0,w-1,h-.9,d-.7)
  for(let s of [-1,1])box(b,cover,0,s*(h-.45),0,w,.8,d)
  box(b,cover,-w+1,0,0,1.4,h,d)
  return b
}
function bookcase(root){
  const g=makeNode(root);setFloor(g,87,1147);g.rotation.y=-.14
  box(g,0xac714d,0,32,-19,61,32,4)
  for(let s of [-1,1])box(g,0xd89c64,s*57,34,0,5,34,25)
  box(g,0xdda371,0,5,0,60,5,25)
  box(g,0xf5c98d,0,65,0,65,5,27)
  const cs=[0xe57858,0x629692,0xffc75f,0x5598b9,0xe1a8ad,0x76a369]
  for(let i=0;i<7;i++){
    let h=19+(i*4)%7,x=i*11.5-45
    let b=makeNode(g,x,h+9,6,0,0,i===6?-.15:0)
    box(b,cs[i%6],0,0,0,5,h,15);box(b,pearl,0,-6,15,3,4,1)
    box(b,pearl,0,h-5,15,4,.86,.6)
  }
  for(let i=0;i<3;i++)book(g,34,13+i*8,9,16,3.7,12,cs[i],.05*i)
  book(g,31,75,2,24,5,17,0x62876f,-.18)
  book(g,32,83,1,21,3,15,0xf67557,.07)
  const snow=snowman(g)
  snow.position.set(-21,72,1);snow.rotation.set(-.38,.16,0)
  parcel(g,35,87,0,16,13,0x188675,0xffc24e)
}
function snowman(g){
  // Wool scarf and coal buttons on the bookcase snowman.
  const snow=makeNode(g)
  cyl(snow,0xaf3432,0,2,0,30,2.8,24)
  ball(snow,0xf6ffff,0,19,0,27,22,24,0,0,0,'fur')
  ball(snow,0xffffff,0,47,1,22,21,21,0,0,0,'fur')
  soft(snow,0xbf1e28,0,32,0,24,6.6,21)
  box(snow,0xd1252c,11,22,21,5,13,3,.1,0,.21)
  box(snow,0xffcc60,13,14,24,5,1.2,1,.1,0,.21)
  for(let i=0;i<2;i++)peb(snow,ink,-3,13+i*9,23,2.46,2.6,2.8)
  for(let s of [-1,1]){
    peb(snow,ink,9*s,50,19.8,2.6,3,2.68)
    peb(snow,0xf28b7b,14*s,44,17.2,3.6,2.7,1)
    cyl(snow,0x8b5240,27*s,23,0,1.8,14,1.9,0,0,-s*.82)
  }
  cone(snow,0xff792e,2,44,25,4.3,9,4.3,1.57,.52)
  const hat=makeNode(snow,3,63,0,.1,0,-.17)
  cyl(hat,0x184838,0,0,0,22,2.5,21)
  cyl(hat,0x155344,0,9,0,15,9.8,15)
  cyl(hat,0xe13c35,0,5,0,15.4,2.6,15.4)
  star(hat,gold,-9,7,13,5.3,5.3,2)
  return snow
}
function parcel(parent,x,y,z,w,h,wrap,ribbon){
  const a=makeNode(parent,x,y,z,0,x*.007)
  box(a,wrap,0,h,0,w,h,w*.91)
  box(a,wrap,0,h*1.81,0,w*1.055,h*.23,w*.97)
  box(a,ribbon,0,h,0,w*.17,h*1.06,w)
  box(a,ribbon,0,h,0,w*1.067,h*1.06,w*.17)
  for(let s of [-1,1]){
    let bow=ring(a,ribbon,s*w*.28,2*h+.24*w,0,w*.27,.28,-.47,0,s*.41)
    bow.scale.y*=.7
  }
  ball(a,ribbon,0,2*h+1.9,0,4,4,4)
  return a
}
// Scalloped skirts give each tier of the fir a distinct silhouette. Smaller
// instanced lights follow the edges so the decorations stay attached in 3D.
function firGeometry(){
  return cached('fir',()=>{
    const n=60,pts=[],idx=[]
    const rows=[[.01,.01],[.83,.02],[.972,.05],[1,.09],[.96,.145],[.71,.315],[.5,.5],[.32,.69],[.07,.97],[.01,1]]
    rows.forEach(([r,y],j)=>{
      for(let i=0;i<n;i++){
        const a=TAU*i/n,u=j*n+i,v=j*n+(i+1)%n
        const dip=.5+.5*cos(10*a),w=r*(1+.045*dip*r)
        pts.push(w*sin(a),y-.1*dip*r**3,w*cos(a))
        if(j)idx.push(u-n,v-n,u,u,v-n,v)
      }
    })
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
  })
}
function christmasTree(root){
  const base=makeNode(root);setFloor(base,810,1146)
  cyl(base,0x8a4929,0,17,0,16,17,16)
  cyl(base,0xbe3831,0,8,0,32,8,32)
  cyl(base,0xf7c048,0,16,0,33,2,33)
  const tree=makeNode(base,0,14,0,-.32)
  tree.scale.y=.9
  const bulbs=[0xffd153,0xea3342,0xffedc4,0xb2eced,0xf35e39]
  for(const [tier,w,h,c] of [[0,66,90,0x116049],[1,53,82,0x18785a],[2,39,78,0x219267]]){
    const b=makeNode(tree,0,9+tier*30,0,0,.26*tier)
    part(firGeometry(),b,c,0,0,0,w,h,w*.79,0,0,0,'wood')
    for(let i=0;i<18;i++){
      const a=TAU*i/18,r=w*(.84+.04*cos(a*5))
      const hook=makeNode(b,sin(a)*r,14-3*cos(a*5),cos(a)*r*.79,0,a)
      if(i%2===0){
        cyl(hook,0xffcc66,0,2,2,2,3.2,2)
        ball(hook,bulbs[(i/2+tier)%5],0,-3,5,6.2,6.8,6.2,0,0,0,'gloss')
        peb(hook,0xfff8db,-2,-.3,10.1,1.6,1.7,1.4,0,0,0,'light')
      }else peb(hook,0xffdc80,0,1,4,3.6,3.6,3.6,0,0,0,'light')
    }
    for(let j=0;j<21;j++){
      const a=-1.61+j*.161,r=w*(.62+.095*sin(a*4+.4))
      peb(b,0xffd46e,sin(a)*r,h*.35-6*sin(a*4+.4),cos(a)*r*.82+3,2.42,2.42,2.42,0,0,0,'light')
    }
  }
  const top=makeNode(tree,0,140,0,-.31,0,-.08)
  star(top,0xb45b25,0,0,0,19,19,7)
  star(top,0xffc237,0,0,3,18.5,18.5,6)
  star(top,0xfff5a6,0,0,6,12,12,3,0,0,0,'light')
  parcel(base,-47,0,20,23,20,0xe73336,0xffd064)
  parcel(base,-12,0,46,17,13,0xffca4c,0xd62434)
  parcel(base,42,0,28,20,14,0x37a995,0xfff1c7)
}
export function props(type){
  let r=makeNode()
  if(type==='pot'){
    cyl(r,0xcc4326,0,4,0,31,5,31)
    taper(r,0xf96a32,0,12,0,30,8,30,PI)
    ring(r,0xffdb6b,0,20,0,30,.10,PI/2)
    cyl(r,0xff8c22,0,19.2,0,28,1.6,28)
    for(let i=0;i<11;i++){
      let d=i<8?21:9,a=i*2.36
      peb(r,[0xffe2ab,0x54bb52,0xf74026,0xfff5d4,0x83bd31][i%5],sin(a)*d,21,cos(a)*d,6,4.3,5)
    }
    for(let s of [-1,1])box(r,0x9b3b25,31*s,14,0,7,3.5,6)
  }else if(type==='chips'){
    soft(r,0xf26d21,0,17,0,15,17,9,-.12)
    for(let n of [-1,1])box(r,0xffbe3b,0,17+n*15,0,17,2,10)
    cyl(r,pearl,0,17,9,9,1,9,PI/2);star(r,0xef4b26,0,17,11,6,7,4)
    for(let i=-1;i<=1;i++)peb(r,0xffdb5c,8*i,35-i*i*2,0,5.5,8,2,-.27,0,-i*.31)
  }else if(type==='plane'){
    for(let s of [-1,1]){
      let h=part(planeWing,r,s>0?0xfffcf1:0xb2e4ed,s*20,0,0,40,38,1,-PI/2,0,0)
      h.rotation.order='YXZ';if(s<0)h.rotation.y=PI,h.rotation.x=PI/2
    }
    box(r,0xee6450,0,-2,1,2,3,31)
  }
  return r
}

// Floor canvas is generated once, receiving the same directional shadows as the desks.
function classroomFloor(scene){
  const cw=900,ch=942,top=256
  const bmp=document.createElement('canvas');bmp.width=cw*2;bmp.height=ch*2
  const c=bmp.getContext('2d');c.scale(2,2)
  let seed=4913;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  c.fillStyle='#cfad90';c.fillRect(0,0,cw,ch)
  const wood=['#efcfad','#f7d9b3','#ecc29a','#f3cfa5','#eac8a5','#f8dcbc']
  for(let row=0;row<23;row++){
    const h=42,y=row*h
    let x=-random()*230
    while(x<cw){
      let w=182+random()*175
      c.fillStyle=wood[Math.floor(random()*6)];c.fillRect(x+.6,y+.7,w-.6,h-.7)
      c.fillStyle='#fffbe858';c.fillRect(x+1,y+1,w-2,1.2)
      for(let j=0;j<22;j++){
        c.fillStyle=random()>.5?'#a2673412':'#fffbe732'
        c.fillRect(x+random()*(w-96),y+2+random()*(h-4),19+random()*74,.3+random()*.65)
      }
      x+=w
    }
  }
  let shade=c.createLinearGradient(0,0,70,270)
  shade.addColorStop(0,'#80534082');shade.addColorStop(.3,'#87503625');shade.addColorStop(1,'#c1a3a400')
  c.fillStyle=shade;c.fillRect(0,0,cw,ch)
  let cool=c.createLinearGradient(0,0,cw,0)
  cool.addColorStop(0,'#ffffc318');cool.addColorStop(.68,'#98859a08');cool.addColorStop(1,'#8b778b47')
  c.fillStyle=cool;c.fillRect(0,0,cw,ch)
  // Attenuated sunlight from a row of classroom windows.
  c.save();c.transform(1,.36,0,1,-4,-15)
  let sun=c.createLinearGradient(0,0,760,0)
  sun.addColorStop(0,'#fff7cc76');sun.addColorStop(.36,'#ffffe94d');sun.addColorStop(1,'#fff6d800')
  c.fillStyle=sun
  for(let i=0;i<5;i++){
    for(let h of [0,1])c.fillRect(0,i*242+h*91,760,81)
  }
  c.restore()
  // Woven stair runners and a Nordic oval carpet at the front of the room.
  for(const x of AISLES.slice(1,-1)){
    c.save();c.translate(x,0);c.scale(.69,1);c.translate(-x,0)
    c.fillStyle='#a6543cd0';c.fillRect(x-29,0,58,755)
    c.fillStyle='#b34038';c.fillRect(x-26,0,52,754)
    c.fillStyle='#ffdc93'
    for(const s of [-1,1])c.fillRect(x+s*22-1,0,2,754)
    c.setLineDash([3,6]);c.strokeStyle='#ffc886';c.lineWidth=1.6
    for(const s of [-1,1]){c.beginPath();c.moveTo(x+s*17,0);c.lineTo(x+s*17,754);c.stroke()}
    c.setLineDash([])
    for(let i=0;i<26;i++){
      const y=16+i*29
      c.fillStyle=i%2?'#de8461':'#f3c397'
      c.beginPath();c.moveTo(x-7,y);c.lineTo(x,y-6);c.lineTo(x+7,y);c.lineTo(x,y+6);c.closePath();c.fill()
    }
    for(let j=-8;j<=8;j++){c.fillStyle='#fcd08b';c.fillRect(x+j*3.2,754,1.9,5+j%2*2)}
    c.restore()
  }
  function oval(x,y,w,h,fill){c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fillStyle=fill;c.fill()}
  oval(450,862,244,74,'#895e4040')
  for(const [rx,ry,col] of [[241,74,'#144d43'],[235,71,'#feda91'],[230,68,'#165850'],[216,62,'#ffedc5'],[212,60,'#ac2732'],[197,53,'#ce4144']])oval(450,856,rx,ry,col)
  for(let i=0;i<70;i++){
    const a=TAU*i/70
    oval(450+223*cos(a),856+65*sin(a),3.2,1.42,'#f2d190')
    oval(450+204*cos(a),856+56*sin(a),2,1.05,'#fff3cd')
  }
  for(const [x,s] of [[450,1],[379,.43],[521,.43]]){
    c.save();c.translate(x,856);c.scale(s,s*.74)
    c.lineCap='round';c.lineJoin='round'
    for(let i=0;i<6;i++){
      c.rotate(PI/3);c.strokeStyle='#fff2cb';c.lineWidth=5
      c.beginPath();c.moveTo(0,0);c.lineTo(0,-45);c.moveTo(-11,-37);c.lineTo(0,-26);c.lineTo(11,-37);c.stroke()
      c.strokeStyle='#ffc36c';c.lineWidth=3
      c.beginPath();c.moveTo(12,-18);c.lineTo(16,-27);c.stroke()
    }
    oval(0,0,8,8,'#ffc05e');c.restore()
  }
  const tex=new T.CanvasTexture(bmp);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  const board=new T.Mesh(new T.PlaneGeometry(cw,ch/SN),new T.MeshLambertMaterial({map:tex,color:0xedeae7}))
  setFloor(board,450,top+ch/2);board.rotation.x=-PI/2;board.receiveShadow=true;scene.add(board)
}
function environment(){
  const r=makeNode(),eq=(y)=>(y-800)/SN
  const baseboard=makeNode(r,0,0,eq(261))
  slab(baseboard,0xc98865,0,10,0,451,10,6)
  box(baseboard,0xf1bf88,0,19,1,451,3,7)
  bookcase(r);christmasTree(r)
  for(let s of [-1,1]){
    slab(r,0xc78f6b,s*448,0,eq(726),2,3,466/SN)
    for(let i=0;i<5;i++)slab(r,0xf4d2ad,s*446,3,eq(360+181*i),3,3,46)
  }
  return r
}
export class World{
  constructor(canvas,scale=1.2){
    this.canvas=canvas;this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true,preserveDrawingBuffer:true})
    const renderer=this.renderer
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0,0)
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
    this.scene=new T.Scene()
    this.room=new T.Group();this.scene.add(this.room)
    classroomFloor(this.room)
    const cam=this.cam=new T.OrthographicCamera(-450,450,800,-800,10,6000)
    cam.position.set(0,2700*SN,2700*CS);cam.lookAt(0,0,0)
    const hemi=new T.HemisphereLight(0xfffbfd,0xffe9e0,1.96);this.scene.add(hemi)
    let key=this.light=new T.DirectionalLight(0xfff5e5,1.82)
    key.position.set(-710,1510,453);key.castShadow=true;this.scene.add(key)
    Object.assign(key.shadow.camera,{left:-955,right:955,bottom:-1040,top:1040,near:80,far:3300})
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00019;key.shadow.normalBias=1.12;key.shadow.radius=3
    const rim=new T.DirectionalLight(0xd2edff,1.15);rim.position.set(400,440,-720);this.scene.add(rim)
    // Desks and decorations share a single static room. No gift controls
    // the positions, visibility or scale of the furnishings.
    const base=new Pool(this.room,false),room=environment()
    for(let n=0;n<SEATS;n++)chairDesk(room,n)
    base.begin();base.write(room);base.finish()
    this.dynamic=new Pool(this.scene,true)
    this.actors=new Map();this.things=new Map();this.caps=true
    this.teacher=pupilRig(3,0,1);this.guide=pupilRig(4,3,2)
    this.shadows=this.contactShadows()
    this.resize(scale)
  }
  resize(scale){let w=Math.round(scale*900),h=Math.round(scale*1600);this.renderer.setSize(w,h,false)}
  contactShadows(){
    const tex=document.createElement('canvas');tex.width=128;tex.height=128
    let c=tex.getContext('2d'),gr=c.createRadialGradient(64,64,5,64,64,64)
    gr.addColorStop(0,'rgba(67,29,22,.40)');gr.addColorStop(.6,'rgba(87,35,25,.23)');gr.addColorStop(1,'rgba(90,26,10,0)')
    c.fillStyle=gr;c.fillRect(0,0,128,128)
    let map=new T.CanvasTexture(tex);map.colorSpace=T.SRGBColorSpace
    let geo=new T.PlaneGeometry(1,1);geo.rotateX(-PI/2)
    let mat=new T.MeshBasicMaterial({transparent:true,map,depthWrite:false})
    let m=new T.InstancedMesh(geo,mat,SEATS*2+8);m.frustumCulled=false;m.renderOrder=1;this.scene.add(m)
    this.sha=new T.Object3D();return m
  }
  shadow(x,y,w,d,h=1.4){
    let s=this.sha;setFloor(s,x,y,h);s.scale.set(w,1,d);s.updateMatrix();this.shadows.setMatrixAt(this.shadows.count++,s.matrix)
  }
  prop(type,x,y,h=0,scale=1,rot=0){
    let id=type+':'+this.nc[type]++,obj=this.things.get(id)
    if(!obj){obj=props(type);this.things.set(id,obj)}
    setFloor(obj,x,y,h);obj.scale.setScalar(scale);obj.rotation.set(.01,rot,0)
    this.dynamic.write(obj)
  }
  entourage(g,t,d,lead,q,track){
    if(d<1.19||d>=FAREWELL)return
    this.guards??=Array.from({length:4},(_,i)=>pupilRig((i+(i>>1))%2,0,i+3,false))
    for(const [i,a] of this.guards.entries()){
      costume(a,'guard')
      animateActor(a,lead,g,t)
      const {x,y,size}=poseGuard(a,q,d,i)
      if(size<.02)continue
      if(!track)this.dynamic.write(a.r)
      this.shadow(x,y,88*size,79*size,6)
    }
  }
  render(g,t,events=[],liveSlot=false){
    let pool=this.dynamic,seen=new Set();pool.begin();this.shadows.count=0
    this.nc={pot:0,chips:0,plane:0}
    const fx=g.giftFx,d=fx?t-fx.at:0,lead=g.players.get(fx?.id)
    const game=lead&&fx?.kind==='duck'?basketball(lead,d):null
    const sport=game?.player.front
    const boss=lead&&fx.kind==='glasses'
    const escort=boss&&bossPose(lead,d)
    const following=this.canvas&&escort?.tracking>0
    const photo=lead&&fx.kind==='principal'
    const parade=photo&&principalPose(lead,d)
    const balloon=parade?.balloon?.visible?ceremony.balloon(this,parade.balloon,d):null
    const procession=this.canvas&&(balloon||parade?.tracking>0)
    if(balloon&&!procession)pool.write(balloon)
    if(game)gym.playCourt(this,game)
    else if(boss)this.entourage(g,t,d,lead,escort,following)
    for(let n=0;n<SEATS;n++){
      const pos=place(n)
      this.shadow(pos.x,pos.y+27,106,113)
    }
    for(let p of g.players.values()){
      if(g.phase==='exit'&&p.y<240||p.wait>0&&(p.x<0||p.x>900))continue
      let a=this.actors.get(p.key)
      if(!a||a.kind!==p.look||a.suit!==p.suit||a.caps!==this.caps){a=pupilRig(p.look,p.suit,p.seed,this.caps);this.actors.set(p.key,a)}
      seen.add(p.key)
      costume(a,lead===p?(sport?'player':boss?'boss':photo?'principal':null):null,p)
      animateActor(a,p,g,t)
      if(lead)playGesture(a,p,g,d,game)
      if(!(p===lead&&this.canvas&&(game?.tracking>0||following||procession)))pool.write(a.r)
      this.shadow(a.r.position.x+450,a.r.position.z*SN+800,77*a.r.scale.x/PUPIL_SCALE,68,6)
      if(fx?.kind==='bouquet')continue
      if(!p.trouble||p.path.length||p.penalty)continue
      let q=p.trouble
      if(q.kind==='pot'&&(q.owner===p.key||!q.linked)){
        let x=p.x+(q.linked?(p.seat%2?-PAIR_GAP/2:PAIR_GAP/2):0)
        this.prop('pot',x,p.y+34,42,.79+.02*sin(t*4.2))
      }
      if(q.kind==='chips')this.prop('chips',p.x+15,p.y+29,42+1.5*sin(t*5.2),.8,.16*sin(t*2))
    }
    for(let k of this.actors.keys())if(!seen.has(k))this.actors.delete(k)
    const subject=g.players.get(g.focus?.id)
    if(!photo&&g.active&&subject){
      const p=subject
      let a=this.portrait
      if(!a||a.kind!==p.look||a.suit!==p.suit||a.seed!==p.seed||a.caps!==this.caps)a=this.portrait=pupilRig(p.look,p.suit,p.seed,this.caps)
      // A second rig poses independently in the class portrait, using the actual outfit.
      const v={...p,portrait:true,x:72,y:240,angle:.17*sin(t*3),path:[],walk:0,penalty:null,trouble:null,
        act:'raise',actStart:g.focus.at,actEnd:g.focus.until+.2}
      costume(a,subject===lead&&(boss||sport)?(sport?'player':'boss'):null,subject)
      animateActor(a,v,g,t)
      a.r.scale.setScalar(1.035)
      a.head.rotation.x=-.686+.033*cos(t*5)
      if(p.trouble?.kind==='nap'&&g.check?.id!==p.key){
        a.head.rotation.z=-.24
        for(let n=0;n<2;n++){a.eyes[n].visible=false;a.lids[n].visible=true}
      }
      pool.write(a.r)
    }
    for(let [av,p] of [[this.teacher,g.teacher],[this.guide,g.guide]]){
      av.hat.visible=!!this.caps;animateActor(av,p,g,t)
      const pos=lead&&poseHost(av,p,g,d)
      if(p===g.teacher&&fx?.kind==='bouquet'&&d>=10.1){
        this.snow??=snowman()
        const pop=1+.19*sin(clamp((d-10.1)/.38,0,1)*PI)
        setFloor(this.snow,p.x,p.y)
        this.snow.scale.setScalar(1.71*pop)
        this.snow.rotation.set(-.4,.11*sin(d*8),.12*sin(d*5))
        pool.write(this.snow)
      }else pool.write(av.r)
      this.shadow(pos?.x??p.x,pos?.y??p.y,138*av.r.scale.x/1.14,104,6)
    }
    if(g.guide.act==='caught'&&g.guide.actEnd>g.time){
      let type=g.guide.evidence
      if(type==='pot'||type==='chips')this.prop(type,g.guide.x,g.guide.y+22,58,.77)
      if(type==='plane')this.prop(type,g.guide.x,g.guide.y,165,.72,t*2)
    }
    for(let e of events){
      if(e.type!=='paper')continue
      let f=(g.time-e.time)/1.95
      if(f<0||f>1)continue
      this.prop('plane',e.x+(e.tx-e.x)*f+100*sin(f*PI),e.y+(e.ty-e.y)*f+90,85+sin(PI*f)*125,.74,PI+sin(f*6)*.62)
    }
    pool.finish();this.shadows.instanceMatrix.needsUpdate=true
    this.renderer.render(this.scene,this.cam)
    if(this.canvas&&(game?.tracking>0||following||procession)){
      const camera=this.lapCamera??=new LapCamera(Pool)
      const companions=parade?(balloon?[balloon]:[]):following?this.guards.map(a=>a.r):[this.gym.ball]
      const focus=parade?(parade.tracking?{...parade,scale:.55}:null):following?escortView(escort):game.player
      camera.render(this.renderer,this.cam,this.actors.get(lead.key).r,companions,focus,this.canvas.width,this.canvas.height)
    }

  }
}
